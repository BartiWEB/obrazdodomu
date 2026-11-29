import { Inject, Injectable } from '@nestjs/common';
import { DEFAULT_PRICE_TABLE, quotePrint, type PriceQuote, type PriceTable, type PrintConfigurationInput } from '@odd/shared';
import { z } from 'zod';
import { PrismaService } from '../prisma/prisma.service';

const grosze = z.number().int().min(0).max(100_000_000);
const bps = z.number().int().min(0).max(10_000);

/** Walidacja cennika zapisywanego z panelu admina. */
export const PriceTableSchema: z.ZodType<PriceTable> = z
  .object({
    formats: z
      .array(
        z.object({
          code: z.string().regex(/^\d{2,3}x\d{2,3}$/),
          shortCm: z.number().positive().max(300),
          longCm: z.number().positive().max(300),
          basePrice: z.object({ CANVAS: grosze.nullable(), POSTER: grosze.nullable() }),
        }),
      )
      .min(1)
      .max(50),
    canvasFinishSurchargeBps: z.object({ GALLERY_WRAP: bps, PRINTED_SIDES: bps, WHITE_SIDES: bps }),
    framePricePerMeter: z.object({
      NONE: z.literal(0),
      OAK_NATURAL: grosze,
      BLACK_MATTE: grosze,
      GOLD: grosze,
      WHITE_MATTE: grosze,
    }),
    passePartoutPricePerMeter: grosze,
    framesAllowedForCanvas: z.boolean(),
  })
  .strict()
  .superRefine((t, ctx) => {
    const codes = new Set<string>();
    t.formats.forEach((f, i) => {
      if (f.shortCm > f.longCm) ctx.addIssue({ code: 'custom', path: ['formats', i], message: 'shortCm > longCm' });
      if (codes.has(f.code)) ctx.addIssue({ code: 'custom', path: ['formats', i], message: 'Duplikat formatu' });
      codes.add(f.code);
    });
  });

@Injectable()
export class PricingService {
  private cache: { table: PriceTable; loadedAt: number } | null = null;
  private static readonly CACHE_MS = 30_000;

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getActiveTable(): Promise<PriceTable> {
    if (this.cache && Date.now() - this.cache.loadedAt < PricingService.CACHE_MS) return this.cache.table;
    const row = await this.prisma.priceTableVersion.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'desc' } });
    const table = row ? PriceTableSchema.parse(row.data) : DEFAULT_PRICE_TABLE;
    this.cache = { table, loadedAt: Date.now() };
    return table;
  }

  async quote(config: PrintConfigurationInput): Promise<PriceQuote> {
    return quotePrint(await this.getActiveTable(), config);
  }

  /** Nowa wersja cennika (stare zostają w historii — zamówienia mają własny snapshot cen). */
  async publishTable(table: PriceTable, actorId: string, note?: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.priceTableVersion.updateMany({ where: { isActive: true }, data: { isActive: false } }),
      this.prisma.priceTableVersion.create({
        data: { data: table as unknown as object, isActive: true, note: note ?? null, createdById: actorId },
      }),
      this.prisma.auditLog.create({ data: { actorId, action: 'PRICE_TABLE_PUBLISHED', entity: 'PriceTable' } }),
    ]);
    this.cache = null;
  }
}
