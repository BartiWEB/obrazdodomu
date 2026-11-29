import {
  Body,
  type CanActivate,
  Controller,
  type ExecutionContext,
  Get,
  HttpCode,
  Inject,
  Injectable,
  Param,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PrintPartnerStatusUpdateSchema, type PrintPartnerStatusUpdate } from '@odd/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { Public } from '../common/auth.decorators';
import { sha256, verifyLinkToken } from '../common/crypto';
import { ZodPipe } from '../common/zod';
import { ENV, type Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { PRINT_LINK_SCOPE, PrintJobsService } from './print-jobs.service';

const IdSchema = z.string().cuid();
const TokenSchema = z.string().min(20).max(1000);

// =====================================================================
// 1) Panel zlecenia przez podpisany link z maila (bez logowania)
// =====================================================================

@Controller('partner-portal/jobs')
export class PartnerPortalController {
  constructor(
    @Inject(PrintJobsService) private readonly jobs: PrintJobsService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  private assertToken(jobId: string, token: string): void {
    const payload = verifyLinkToken(token, this.env.PRINT_PARTNER_LINK_SECRET, PRINT_LINK_SCOPE);
    if (!payload || payload.sub !== jobId) {
      throw new UnauthorizedException({ code: 'INVALID_LINK', message: 'Link wygasł lub jest nieprawidłowy' });
    }
  }

  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get(':id')
  async get(@Param('id', new ZodPipe(IdSchema)) id: string, @Query('token', new ZodPipe(TokenSchema)) token: string) {
    this.assertToken(id, token);
    return this.jobs.getForPartner(id);
  }

  @Public()
  @Get(':id/download')
  async download(
    @Param('id', new ZodPipe(IdSchema)) id: string,
    @Query('token', new ZodPipe(TokenSchema)) token: string,
    @Res() res: Response,
  ) {
    this.assertToken(id, token);
    res.redirect(302, await this.jobs.freshDownloadUrl(id));
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(204)
  @Post(':id/status')
  async status(
    @Param('id', new ZodPipe(IdSchema)) id: string,
    @Query('token', new ZodPipe(TokenSchema)) token: string,
    @Body(new ZodPipe(PrintPartnerStatusUpdateSchema)) body: PrintPartnerStatusUpdate,
  ) {
    this.assertToken(id, token);
    await this.jobs.updateStatusByPartner(id, body);
  }
}

// =====================================================================
// 2) API dla drukarni zintegrowanych systemowo (klucz API w nagłówku)
// =====================================================================

interface PartnerRequest extends Request {
  partnerId?: string;
}

@Injectable()
export class PartnerApiKeyGuard implements CanActivate {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<PartnerRequest>();
    const header = req.headers.authorization ?? '';
    const match = /^Bearer\s+(oddp_[A-Za-z0-9_-]{32,})$/.exec(header);
    if (!match?.[1]) throw new UnauthorizedException({ code: 'INVALID_API_KEY', message: 'Brak lub nieprawidłowy klucz API' });
    const partner = await this.prisma.printPartner.findUnique({ where: { apiKeyHash: sha256(match[1]) } });
    if (!partner || !partner.isActive) throw new UnauthorizedException({ code: 'INVALID_API_KEY', message: 'Nieprawidłowy klucz API' });
    req.partnerId = partner.id;
    return true;
  }
}

const JobsQuerySchema = z.object({
  status: z.enum(['SENT_TO_PARTNER', 'IN_PRINT', 'SHIPPED']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

@Public() // pomija JWT — uwierzytelnienie kluczem API
@UseGuards(PartnerApiKeyGuard)
@Throttle({ default: { limit: 120, ttl: 60_000 } })
@Controller('partner-api/jobs')
export class PartnerApiController {
  constructor(
    @Inject(PrintJobsService) private readonly jobs: PrintJobsService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  @Get()
  async list(@Req() req: PartnerRequest, @Query(new ZodPipe(JobsQuerySchema)) q: z.infer<typeof JobsQuerySchema>) {
    const rows = await this.prisma.printJob.findMany({
      where: { partnerId: req.partnerId!, ...(q.status ? { status: q.status } : { status: { in: ['SENT_TO_PARTNER', 'IN_PRINT'] } }) },
      orderBy: { sentAt: 'asc' },
      take: q.limit,
      select: { id: true, status: true, sentAt: true, productionSpec: true, trackingNumber: true },
    });
    return { items: rows.map((r) => ({ ...r, spec: r.productionSpec, productionSpec: undefined })) };
  }

  @Get(':id')
  get(@Req() req: PartnerRequest, @Param('id', new ZodPipe(IdSchema)) id: string) {
    return this.jobs.getForPartner(id, req.partnerId);
  }

  @Get(':id/download-url')
  async downloadUrl(@Req() req: PartnerRequest, @Param('id', new ZodPipe(IdSchema)) id: string) {
    return { url: await this.jobs.freshDownloadUrl(id, req.partnerId), expiresInSeconds: 3600 };
  }

  @HttpCode(204)
  @Post(':id/status')
  async status(
    @Req() req: PartnerRequest,
    @Param('id', new ZodPipe(IdSchema)) id: string,
    @Body(new ZodPipe(PrintPartnerStatusUpdateSchema)) body: PrintPartnerStatusUpdate,
  ) {
    await this.jobs.updateStatusByPartner(id, body, req.partnerId);
  }
}
