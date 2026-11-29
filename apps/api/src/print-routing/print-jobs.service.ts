import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { PrintPartnerStatusUpdate } from '@odd/shared';
import type { PrintJob, PrintPartner, Prisma } from '@prisma/client';
import { decryptSecret, hmacSha256, signLinkToken } from '../common/crypto';
import { esc } from '../common/html';
import { ENV, type Env } from '../config/env';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { PrintPackageService } from './print-package.service';
import type { ProductionSpec } from './production-spec';
import { renderPrintOrderEmail } from './templates/print-order-email';

export const PRINT_LINK_SCOPE = 'print-job';
const PORTAL_LINK_TTL_DAYS = 30;
const DOWNLOAD_LINK_TTL_SECONDS = 7 * 86_400;

/** Dozwolone przejścia statusów zmienianych przez drukarnię. */
const PARTNER_TRANSITIONS: Record<string, ReadonlyArray<PrintJob['status']>> = {
  IN_PRINT: ['FILES_READY', 'SENT_TO_PARTNER'],
  SHIPPED: ['FILES_READY', 'SENT_TO_PARTNER', 'IN_PRINT'],
};

@Injectable()
export class PrintJobsService {
  private readonly logger = new Logger(PrintJobsService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PrintPackageService) private readonly packages: PrintPackageService,
    @Inject(StorageService) private readonly storage: StorageService,
    @Inject(MailService) private readonly mail: MailService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Tworzy zlecenia druku dla opłaconego zamówienia (idempotentnie). Zwraca ID zleceń do kolejki. */
  async createJobsForOrder(orderId: string, tx: Prisma.TransactionClient = this.prisma): Promise<string[]> {
    const items = await tx.orderItem.findMany({
      where: { orderId, channel: 'PRINT_PARTNER', printJob: null },
    });
    const ids: string[] = [];
    for (const item of items) {
      const job = await tx.printJob.create({ data: { orderItemId: item.id, status: 'QUEUED' } });
      ids.push(job.id);
    }
    return ids;
  }

  /** Wybór drukarni: aktywna, obsługuje dany typ produktu, najwyższy priorytet. */
  async selectPartner(productType: string): Promise<PrintPartner | null> {
    return this.prisma.printPartner.findFirst({
      where: { isActive: true, handlesTypes: { has: productType } },
      orderBy: { priority: 'desc' },
    });
  }

  /**
   * Główny krok przetwarzania (wywoływany przez worker kolejki, z ponowieniami):
   * 1) budowa paczki ZIP, 2) przypisanie drukarni, 3) wysyłka mailem / webhookiem.
   */
  async process(printJobId: string): Promise<void> {
    let job = await this.prisma.printJob.findUniqueOrThrow({ where: { id: printJobId } });
    if (['SENT_TO_PARTNER', 'IN_PRINT', 'SHIPPED'].includes(job.status)) return;

    let spec: ProductionSpec;
    if (!job.packageFileKey) {
      const built = await this.packages.buildAndUpload(printJobId);
      spec = built.spec;
      job = await this.prisma.printJob.update({
        where: { id: job.id },
        data: { packageFileKey: built.key, productionSpec: spec as unknown as Prisma.InputJsonValue, status: 'FILES_READY' },
      });
    } else {
      spec = job.productionSpec as unknown as ProductionSpec;
    }

    const partner = job.partnerId
      ? await this.prisma.printPartner.findUnique({ where: { id: job.partnerId } })
      : await this.selectPartner(spec.item.productType);
    if (!partner) {
      await this.notifyAdmin(
        `Brak drukarni dla zlecenia ${spec.orderNumber}`,
        `Brak aktywnej drukarni obsługującej typ ${spec.item.productType}. Zlecenie ${job.id} czeka w statusie FILES_READY.`,
      );
      return;
    }

    await this.dispatch(job.id, partner, spec, job.packageFileKey!);
    await this.prisma.printJob.update({
      where: { id: job.id },
      data: { partnerId: partner.id, status: 'SENT_TO_PARTNER', sentAt: new Date(), lastError: null },
    });
    await this.addOrderEvent(job.id, 'PRINT_JOB_SENT', `Zlecenie wysłane do drukarni ${partner.name}`);
  }

  /** Wysyłka zlecenia do drukarni zgodnie z jej trybem. */
  async dispatch(jobId: string, partner: PrintPartner, spec: ProductionSpec, packageKey: string): Promise<void> {
    const portalUrl = this.portalUrl(jobId);
    const downloadUrl = await this.storage.signedDownloadUrl(packageKey, DOWNLOAD_LINK_TTL_SECONDS, `${spec.orderNumber}_${jobId.slice(-6)}.zip`);
    const downloadExpiresAt = new Date(Date.now() + DOWNLOAD_LINK_TTL_SECONDS * 1000);

    if (partner.deliveryMode === 'WEBHOOK') {
      if (!partner.webhookUrl || !partner.webhookSecret) throw new Error(`Drukarnia ${partner.name}: brak URL lub sekretu webhooka`);
      const secret = decryptSecret(partner.webhookSecret, this.env.ENCRYPTION_KEY);
      const body = JSON.stringify({
        event: 'print_job.created',
        job: spec,
        downloadUrl,
        downloadExpiresAt: downloadExpiresAt.toISOString(),
        portalUrl,
        statusCallback: `${this.env.API_URL}/partner-api/jobs/${jobId}/status`,
      });
      const timestamp = Math.floor(Date.now() / 1000);
      const res = await fetch(partner.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'ObrazDoDomu-PrintRouting/1.0',
          'X-ODD-Event': 'print_job.created',
          'X-ODD-Delivery': jobId,
          // Weryfikacja po stronie drukarni: HMAC_SHA256(secret, `${t}.${body}`)
          'X-ODD-Signature': `t=${timestamp},v1=${hmacSha256(secret, `${timestamp}.${body}`)}`,
        },
        body,
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) throw new Error(`Webhook drukarni ${partner.name} zwrócił HTTP ${res.status}`);
      return;
    }

    // EMAIL_ZIP i PORTAL_ONLY: mail z linkami (PORTAL_ONLY dostaje ten sam mail — to jedyne powiadomienie)
    const email = renderPrintOrderEmail({
      partnerName: partner.name,
      spec,
      portalUrl,
      downloadUrl,
      downloadExpiresAt,
      supportEmail: this.env.ADMIN_NOTIFY_EMAIL,
    });
    await this.mail.send({ to: partner.contactEmail, replyTo: this.env.ADMIN_NOTIFY_EMAIL, ...email });
  }

  /** Link do panelu zlecenia dla drukarni (bez logowania, podpisany HMAC, wygasa po 30 dniach). */
  portalUrl(jobId: string): string {
    const token = signLinkToken(
      { sub: jobId, scope: PRINT_LINK_SCOPE, exp: Math.floor(Date.now() / 1000) + PORTAL_LINK_TTL_DAYS * 86_400 },
      this.env.PRINT_PARTNER_LINK_SECRET,
    );
    return `${this.env.WEB_URL}/drukarnia/zlecenie/${jobId}?token=${encodeURIComponent(token)}`;
  }

  async getForPartner(jobId: string, partnerId?: string) {
    const job = await this.prisma.printJob.findUnique({ where: { id: jobId } });
    if (!job || (partnerId && job.partnerId !== partnerId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Zlecenie nie istnieje' });
    }
    return {
      id: job.id,
      status: job.status,
      spec: job.productionSpec as unknown as ProductionSpec | null,
      carrier: job.carrier,
      trackingNumber: job.trackingNumber,
      sentAt: job.sentAt,
      shippedAt: job.shippedAt,
      hasPackage: Boolean(job.packageFileKey),
    };
  }

  async freshDownloadUrl(jobId: string, partnerId?: string): Promise<string> {
    const job = await this.prisma.printJob.findUnique({ where: { id: jobId } });
    if (!job || (partnerId && job.partnerId !== partnerId) || !job.packageFileKey) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Paczka niedostępna' });
    }
    return this.storage.signedDownloadUrl(job.packageFileKey, 3600, `zlecenie_${job.id.slice(-6)}.zip`);
  }

  /** Zmiana statusu przez drukarnię (panel lub API). */
  async updateStatusByPartner(jobId: string, update: PrintPartnerStatusUpdate, partnerId?: string): Promise<void> {
    const job = await this.prisma.printJob.findUnique({
      where: { id: jobId },
      include: { orderItem: { include: { order: true } } },
    });
    if (!job || (partnerId && job.partnerId !== partnerId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Zlecenie nie istnieje' });
    }
    if (job.status === update.status) return; // idempotencja
    const allowedFrom = PARTNER_TRANSITIONS[update.status] ?? [];
    if (!allowedFrom.includes(job.status)) {
      throw new BadRequestException({ code: 'INVALID_TRANSITION', message: `Nie można zmienić statusu z ${job.status} na ${update.status}` });
    }

    const order = job.orderItem.order;
    await this.prisma.$transaction(async (tx) => {
      await tx.printJob.update({
        where: { id: job.id },
        data: {
          status: update.status,
          ...(update.status === 'SHIPPED'
            ? { carrier: update.carrier ?? order.shippingMethod, trackingNumber: update.trackingNumber ?? null, shippedAt: new Date() }
            : {}),
        },
      });
      if (update.status === 'SHIPPED' && update.trackingNumber) {
        await tx.shipment.create({
          data: { orderId: order.id, carrier: update.carrier ?? order.shippingMethod, trackingNumber: update.trackingNumber },
        });
      }
      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          type: update.status === 'SHIPPED' ? 'PRINT_JOB_SHIPPED' : 'PRINT_JOB_IN_PRINT',
          message: update.status === 'SHIPPED' ? `Drukarnia nadała paczkę (${update.trackingNumber ?? 'bez numeru'})` : 'Drukarnia rozpoczęła druk',
        },
      });
      await this.recomputeOrderStatus(order.id, tx);
    });
  }

  /** Status zamówienia wynika ze statusów wszystkich pozycji (druk + oryginały). */
  async recomputeOrderStatus(orderId: string, tx: Prisma.TransactionClient = this.prisma): Promise<void> {
    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: { include: { printJob: true } }, shipments: true },
    });
    if (['PENDING_PAYMENT', 'CANCELLED', 'REFUNDED', 'DELIVERED'].includes(order.status)) return;

    const printItems = order.items.filter((i) => i.channel === 'PRINT_PARTNER');
    const shippedPrint = printItems.filter((i) => i.printJob?.status === 'SHIPPED').length;
    const total = order.items.length;
    // Oryginały: wysyłkę rejestruje malarz (etap 4) — liczymy przesyłki spoza druku
    const shippedOriginals = Math.min(order.items.length - printItems.length, Math.max(0, order.shipments.length - shippedPrint));
    const shipped = shippedPrint + shippedOriginals;

    const next = shipped === 0 ? 'IN_PRODUCTION' : shipped >= total ? 'SHIPPED' : 'PARTIALLY_SHIPPED';
    if (next !== order.status) await tx.order.update({ where: { id: orderId }, data: { status: next } });
  }

  async markFailed(jobId: string, error: unknown, attempts: number, final: boolean): Promise<void> {
    const message = error instanceof Error ? error.message : String(error);
    await this.prisma.printJob.update({
      where: { id: jobId },
      data: { attempts, lastError: message.slice(0, 1000), ...(final ? { status: 'FAILED' } : {}) },
    });
    if (final) await this.notifyAdmin(`Zlecenie druku ${jobId} nie powiodło się`, `Po ${attempts} próbach: ${message}`);
  }

  private async addOrderEvent(jobId: string, type: string, message: string): Promise<void> {
    const job = await this.prisma.printJob.findUnique({ where: { id: jobId }, include: { orderItem: true } });
    if (job) await this.prisma.orderEvent.create({ data: { orderId: job.orderItem.orderId, type, message } });
  }

  private async notifyAdmin(subject: string, text: string): Promise<void> {
    this.logger.warn(`${subject}: ${text}`);
    try {
      await this.mail.send({ to: this.env.ADMIN_NOTIFY_EMAIL, subject: `[ObrazDoDomu] ${subject}`, text, html: `<p>${esc(text)}</p>` });
    } catch (e) {
      this.logger.error(`Nie udało się wysłać powiadomienia: ${String(e)}`);
    }
  }
}
