import { Body, Controller, Get, Header, Inject, Module, NotFoundException, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ORDER_STATUSES, PaginationSchema, type PriceTable } from '@odd/shared';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { ClientIp, CurrentUser, Roles, type AuthUser } from '../common/auth.decorators';
import { encryptSecret, randomToken, sha256 } from '../common/crypto';
import { ZodPipe } from '../common/zod';
import { ENV, type Env } from '../config/env';
import { PriceTableSchema, PricingService } from '../pricing/pricing.service';
import { PricingModule } from '../pricing/pricing.module';
import { PrintJobsService } from '../print-routing/print-jobs.service';
import { PrintQueueService } from '../print-routing/print-queue.service';
import { PrintRoutingModule } from '../print-routing/print-routing.module';
import { renderPrintOrderEmail } from '../print-routing/templates/print-order-email';
import { PrismaService } from '../prisma/prisma.service';
import { SAMPLE_SPEC } from './sample-spec';

const IdSchema = z.string().cuid();

const OrdersQuerySchema = PaginationSchema.extend({
  status: z.enum(ORDER_STATUSES).optional(),
  q: z.string().trim().max(120).optional(),
});

const PartnerBaseSchema = z.object({
  name: z.string().trim().min(2).max(120),
  contactEmail: z.string().trim().toLowerCase().email(),
  deliveryMode: z.enum(['EMAIL_ZIP', 'WEBHOOK', 'PORTAL_ONLY']),
  webhookUrl: z
    .string()
    .url()
    .refine((u) => u.startsWith('https://'), 'Webhook musi używać HTTPS')
    .nullable()
    .optional(),
  /** Sekret HMAC uzgodniony z drukarnią — zapisywany zaszyfrowany. */
  webhookSecret: z.string().min(24).max(200).nullable().optional(),
  handlesTypes: z.array(z.enum(['CANVAS', 'POSTER', 'CALENDAR'])).min(1),
  isActive: z.boolean().default(true),
  priority: z.number().int().min(0).max(100).default(0),
});
const PartnerCreateSchema = PartnerBaseSchema.strict().superRefine((v, ctx) => {
  if (v.deliveryMode === 'WEBHOOK' && (!v.webhookUrl || !v.webhookSecret)) {
    ctx.addIssue({ code: 'custom', path: ['webhookUrl'], message: 'Tryb WEBHOOK wymaga URL i sekretu' });
  }
});
const PartnerUpdateSchema = PartnerBaseSchema.partial().strict();

const ModerationSchema = z
  .object({ decision: z.enum(['APPROVE', 'REJECT']), reason: z.string().trim().max(500).optional() })
  .strict();

@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PricingService) private readonly pricing: PricingService,
    @Inject(PrintJobsService) private readonly printJobs: PrintJobsService,
    @Inject(PrintQueueService) private readonly printQueue: PrintQueueService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  // ---------- Dashboard ----------

  /** Karty analityczne: GMV, przychód z druku, prowizje z marketplace (ostatnie 30 dni). */
  @Get('stats')
  async stats() {
    const since = new Date(Date.now() - 30 * 86_400_000);
    const paid = { order: { paidAt: { gte: since }, status: { notIn: ['CANCELLED', 'REFUNDED'] as const } } } satisfies Prisma.OrderItemWhereInput;
    const [gmv, printRevenue, marketplace, ordersCount, pendingArtists, pendingOriginals, failedJobs] = await Promise.all([
      this.prisma.order.aggregate({ _sum: { total: true }, where: paid.order }),
      this.prisma.orderItem.aggregate({ _sum: { total: true }, where: { ...paid, channel: 'PRINT_PARTNER' } }),
      this.prisma.orderItem.aggregate({ _sum: { total: true, platformFee: true }, where: { ...paid, channel: 'ARTIST' } }),
      this.prisma.order.count({ where: paid.order }),
      this.prisma.artistProfile.count({ where: { status: 'PENDING' } }),
      this.prisma.original.count({ where: { status: 'PENDING_REVIEW' } }),
      this.prisma.printJob.count({ where: { status: 'FAILED' } }),
    ]);
    return {
      periodDays: 30,
      gmv: gmv._sum.total ?? 0,
      printRevenue: printRevenue._sum.total ?? 0,
      marketplaceSales: marketplace._sum.total ?? 0,
      commissionEarned: marketplace._sum.platformFee ?? 0,
      ordersCount,
      todo: { pendingArtists, pendingOriginals, failedJobs },
    };
  }

  // ---------- Zamówienia ----------

  @Get('orders')
  async orders(@Query(new ZodPipe(OrdersQuerySchema)) q: z.infer<typeof OrdersQuerySchema>) {
    const where: Prisma.OrderWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.q ? { OR: [{ number: { contains: q.q, mode: 'insensitive' } }, { email: { contains: q.q, mode: 'insensitive' } }] } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.perPage,
        take: q.perPage,
        select: {
          id: true, number: true, email: true, status: true, total: true, createdAt: true, shippingMethod: true,
          items: { select: { channel: true, printJob: { select: { status: true } } } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items, total, page: q.page, perPage: q.perPage };
  }

  @Get('orders/:id')
  async order(@Param('id', new ZodPipe(IdSchema)) id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        items: { include: { printJob: { include: { partner: { select: { id: true, name: true } } } }, original: { include: { artist: true } } } },
        shipments: true,
        events: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order) throw new NotFoundException();
    return order;
  }

  // ---------- Cennik ----------

  @Get('price-table')
  priceTable() {
    return this.pricing.getActiveTable();
  }

  @Put('price-table')
  async publishPriceTable(@Body(new ZodPipe(PriceTableSchema)) body: PriceTable, @CurrentUser() user: AuthUser) {
    await this.pricing.publishTable(body, user.id);
    return { ok: true };
  }

  // ---------- Drukarnie partnerskie ----------

  @Get('print-partners')
  partners() {
    return this.prisma.printPartner.findMany({
      orderBy: [{ isActive: 'desc' }, { priority: 'desc' }],
      select: {
        id: true, name: true, contactEmail: true, deliveryMode: true, webhookUrl: true, handlesTypes: true,
        isActive: true, priority: true, createdAt: true, apiKeyHash: true, webhookSecret: true,
      },
    }).then((rows) =>
      // Nigdy nie zwracamy sekretów — tylko informację, czy są ustawione
      rows.map(({ apiKeyHash, webhookSecret, ...r }) => ({ ...r, hasApiKey: Boolean(apiKeyHash), hasWebhookSecret: Boolean(webhookSecret) })),
    );
  }

  @Post('print-partners')
  async createPartner(@Body(new ZodPipe(PartnerCreateSchema)) body: z.infer<typeof PartnerCreateSchema>, @CurrentUser() user: AuthUser, @ClientIp() ip?: string) {
    const partner = await this.prisma.printPartner.create({
      data: {
        ...body,
        webhookUrl: body.webhookUrl ?? null,
        webhookSecret: body.webhookSecret ? encryptSecret(body.webhookSecret, this.env.ENCRYPTION_KEY) : null,
      },
    });
    await this.audit(user.id, 'PRINT_PARTNER_CREATED', partner.id, ip);
    return { id: partner.id };
  }

  @Patch('print-partners/:id')
  async updatePartner(
    @Param('id', new ZodPipe(IdSchema)) id: string,
    @Body(new ZodPipe(PartnerUpdateSchema)) body: z.infer<typeof PartnerUpdateSchema>,
    @CurrentUser() user: AuthUser,
    @ClientIp() ip?: string,
  ) {
    const { webhookSecret, ...rest } = body;
    await this.prisma.printPartner.update({
      where: { id },
      data: {
        ...rest,
        ...(webhookSecret !== undefined
          ? { webhookSecret: webhookSecret ? encryptSecret(webhookSecret, this.env.ENCRYPTION_KEY) : null }
          : {}),
      },
    });
    await this.audit(user.id, 'PRINT_PARTNER_UPDATED', id, ip);
    return { ok: true };
  }

  /** Generuje nowy klucz API dla drukarni. Klucz widoczny JEDEN raz — w bazie tylko hash. */
  @Post('print-partners/:id/api-key')
  async rotateApiKey(@Param('id', new ZodPipe(IdSchema)) id: string, @CurrentUser() user: AuthUser, @ClientIp() ip?: string) {
    const apiKey = `oddp_${randomToken(32)}`;
    await this.prisma.printPartner.update({ where: { id }, data: { apiKeyHash: sha256(apiKey) } });
    await this.audit(user.id, 'PRINT_PARTNER_API_KEY_ROTATED', id, ip);
    return { apiKey, note: 'Zapisz klucz teraz — nie będzie można go ponownie wyświetlić.' };
  }

  /** Podgląd maila do drukarni na przykładowych danych (do akceptacji wyglądu w panelu). */
  @Get('print-partners/:id/email-preview')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:")
  async emailPreview(@Param('id', new ZodPipe(IdSchema)) id: string) {
    const partner = await this.prisma.printPartner.findUniqueOrThrow({ where: { id } });
    return renderPrintOrderEmail({
      partnerName: partner.name,
      spec: SAMPLE_SPEC,
      portalUrl: `${this.env.WEB_URL}/drukarnia/zlecenie/przyklad`,
      downloadUrl: `${this.env.WEB_URL}/#przyklad-pobrania`,
      downloadExpiresAt: new Date(Date.now() + 7 * 86_400_000),
      supportEmail: this.env.ADMIN_NOTIFY_EMAIL,
    }).html;
  }

  // ---------- Zlecenia druku ----------

  @Get('print-jobs')
  printJobsList(@Query('status') status?: string) {
    const parsed = z.enum(['QUEUED', 'FILES_READY', 'SENT_TO_PARTNER', 'IN_PRINT', 'SHIPPED', 'FAILED']).optional().parse(status);
    return this.prisma.printJob.findMany({
      where: parsed ? { status: parsed } : {},
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { partner: { select: { name: true } }, orderItem: { select: { title: true, quantity: true, order: { select: { number: true } } } } },
    });
  }

  @Post('print-jobs/:id/retry')
  async retryJob(@Param('id', new ZodPipe(IdSchema)) id: string, @CurrentUser() user: AuthUser) {
    await this.prisma.printJob.update({ where: { id }, data: { status: 'QUEUED', lastError: null } });
    await this.printQueue.retry(id);
    await this.audit(user.id, 'PRINT_JOB_RETRY', id);
    return { ok: true };
  }

  @Post('print-jobs/:id/reassign')
  async reassign(
    @Param('id', new ZodPipe(IdSchema)) id: string,
    @Body(new ZodPipe(z.object({ partnerId: IdSchema }).strict())) body: { partnerId: string },
    @CurrentUser() user: AuthUser,
  ) {
    await this.prisma.printJob.update({ where: { id }, data: { partnerId: body.partnerId, status: 'QUEUED' } });
    await this.printQueue.retry(id);
    await this.audit(user.id, 'PRINT_JOB_REASSIGNED', id);
    return { ok: true };
  }

  // ---------- Moderacja marketplace ----------

  @Get('moderation')
  async moderation() {
    const [artists, originals] = await Promise.all([
      this.prisma.artistProfile.findMany({ where: { status: 'PENDING' }, include: { user: { select: { email: true, createdAt: true } } } }),
      this.prisma.original.findMany({ where: { status: 'PENDING_REVIEW' }, include: { images: true, artist: { select: { displayName: true } } } }),
    ]);
    return { artists, originals };
  }

  @Post('moderation/artists/:id')
  async moderateArtist(
    @Param('id', new ZodPipe(IdSchema)) id: string,
    @Body(new ZodPipe(ModerationSchema)) body: z.infer<typeof ModerationSchema>,
    @CurrentUser() user: AuthUser,
  ) {
    await this.prisma.artistProfile.update({ where: { id }, data: { status: body.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED' } });
    await this.audit(user.id, `ARTIST_${body.decision}`, id);
    return { ok: true };
  }

  @Post('moderation/originals/:id')
  async moderateOriginal(
    @Param('id', new ZodPipe(IdSchema)) id: string,
    @Body(new ZodPipe(ModerationSchema)) body: z.infer<typeof ModerationSchema>,
    @CurrentUser() user: AuthUser,
  ) {
    await this.prisma.original.update({
      where: { id },
      data:
        body.decision === 'APPROVE'
          ? { status: 'PUBLISHED', publishedAt: new Date(), rejectionReason: null }
          : { status: 'REJECTED', rejectionReason: body.reason ?? null },
    });
    await this.audit(user.id, `ORIGINAL_${body.decision}`, id);
    return { ok: true };
  }

  private async audit(actorId: string, action: string, entityId: string, ipAddress?: string): Promise<void> {
    await this.prisma.auditLog.create({ data: { actorId, action, entity: action.split('_')[0] ?? 'ADMIN', entityId, ipAddress: ipAddress ?? null } });
  }
}

@Module({
  imports: [PricingModule, PrintRoutingModule],
  controllers: [AdminController],
})
export class AdminModule {}
