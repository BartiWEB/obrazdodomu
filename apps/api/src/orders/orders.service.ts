import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  AddressSchema,
  availableShippingMethods,
  shippingCost,
  splitCommission,
  type CheckoutSchema,
} from '@odd/shared';
import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { ENV, type Env } from '../config/env';
import { PricingService } from '../pricing/pricing.service';
import { PrismaService } from '../prisma/prisma.service';

type Checkout = z.infer<typeof CheckoutSchema>;

interface PreparedItem {
  data: Omit<Prisma.OrderItemCreateWithoutOrderInput, 'order'>;
  longestSideCm: number;
}

@Injectable()
export class OrdersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PricingService) private readonly pricing: PricingService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /**
   * Tworzy zamówienie oczekujące na płatność. CENY ZAWSZE LICZYMY NA SERWERZE —
   * nigdy nie ufamy kwotom z przeglądarki.
   */
  async createPendingOrder(input: Checkout, userId: string | undefined) {
    const prepared: PreparedItem[] = [];
    const originalIds = new Set<string>();

    for (const line of input.lines) {
      if (line.kind === 'PRINT') {
        const artwork = await this.prisma.artwork.findFirst({
          where: { id: line.artworkId, OR: [{ status: 'PUBLISHED' }, { source: { in: ['AI_CUSTOM', 'CUSTOMER_UPLOAD'] }, createdById: userId ?? '__none__' }] },
        });
        if (!artwork) throw new BadRequestException({ code: 'ARTWORK_UNAVAILABLE', message: 'Wybrana grafika jest niedostępna' });
        if (!artwork.productTypes.includes(line.configuration.productType)) {
          throw new BadRequestException({ code: 'PRODUCT_TYPE_UNAVAILABLE', message: 'Ta grafika nie jest dostępna w wybranej formie' });
        }
        if (!artwork.orientations.includes(line.configuration.orientation)) {
          throw new BadRequestException({ code: 'ORIENTATION_UNAVAILABLE', message: 'Niedostępna orientacja dla tej grafiki' });
        }
        const quote = await this.pricing.quote(line.configuration);
        prepared.push({
          longestSideCm: Math.max(quote.dimensions.outer.widthCm, quote.dimensions.outer.heightCm),
          data: {
            kind: 'PRINT',
            channel: 'PRINT_PARTNER',
            title: `${artwork.title} — ${quote.lines[0]?.label ?? ''}`.slice(0, 250),
            quantity: quote.quantity,
            unitPrice: quote.unitPrice,
            total: quote.total,
            configuration: quote.configuration as unknown as Prisma.InputJsonValue,
            priceBreakdown: { lines: quote.lines, dimensions: quote.dimensions } as unknown as Prisma.InputJsonValue,
            artwork: { connect: { id: artwork.id } },
          },
        });
      } else {
        if (originalIds.has(line.originalId)) {
          throw new BadRequestException({ code: 'DUPLICATE_ORIGINAL', message: 'Oryginał może wystąpić w koszyku tylko raz' });
        }
        originalIds.add(line.originalId);
        const original = await this.prisma.original.findFirst({
          where: { id: line.originalId, status: 'PUBLISHED', isSold: false, artist: { status: 'APPROVED' } },
          include: { artist: true },
        });
        if (!original) throw new BadRequestException({ code: 'ORIGINAL_UNAVAILABLE', message: 'Ten obraz został już sprzedany lub jest niedostępny' });
        const split = splitCommission(original.price, original.artist.commissionBps ?? this.env.PLATFORM_COMMISSION_BPS);
        prepared.push({
          longestSideCm: Math.max(Number(original.widthCm), Number(original.heightCm)),
          data: {
            kind: 'ORIGINAL',
            channel: 'ARTIST',
            title: `${original.title} — ${original.artist.displayName}`.slice(0, 250),
            quantity: 1,
            unitPrice: original.price,
            total: original.price,
            platformFee: split.platformFee,
            artistNet: split.artistNet,
            original: { connect: { id: original.id } },
          },
        });
      }
    }

    const longest = Math.max(...prepared.map((p) => p.longestSideCm));
    const allowed = availableShippingMethods(longest).map((m) => m.method);
    if (!allowed.includes(input.shippingMethod)) {
      throw new BadRequestException({
        code: 'SHIPPING_METHOD_UNAVAILABLE',
        message: 'Wybrana metoda wysyłki nie obsługuje paczek tej wielkości',
        allowed,
      });
    }

    const subtotal = prepared.reduce((s, p) => s + (p.data.total as number), 0);
    const shippingTotal = shippingCost(input.shippingMethod, subtotal);
    const number = await this.nextOrderNumber();

    return this.prisma.order.create({
      data: {
        number,
        userId: userId ?? null,
        email: input.email,
        subtotal,
        shippingTotal,
        total: subtotal + shippingTotal,
        shippingMethod: input.shippingMethod,
        lockerCode: input.lockerCode ?? null,
        shippingAddress: AddressSchema.parse(input.shippingAddress) as unknown as Prisma.InputJsonValue,
        billingAddress: input.billingAddress ? (input.billingAddress as unknown as Prisma.InputJsonValue) : undefined,
        notes: input.notes ?? null,
        items: { create: prepared.map((p) => p.data) },
        events: { create: { type: 'CREATED', message: 'Zamówienie utworzone, oczekuje na płatność' } },
      },
      include: { items: true },
    });
  }

  /** Numer w formacie ODD-2026-000123 (sekwencja per rok, odporna na wyścigi dzięki unikalności). */
  private async nextOrderNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `ODD-${year}-`;
    const last = await this.prisma.order.findFirst({
      where: { number: { startsWith: prefix } },
      orderBy: { number: 'desc' },
      select: { number: true },
    });
    const next = last ? Number(last.number.slice(prefix.length)) + 1 : 1;
    return `${prefix}${String(next).padStart(6, '0')}`;
  }

  async getForUser(orderNumber: string, userId: string) {
    const order = await this.prisma.order.findFirst({
      where: { number: orderNumber, userId },
      include: {
        items: { select: { id: true, title: true, quantity: true, unitPrice: true, total: true, kind: true, priceBreakdown: true } },
        shipments: true,
      },
    });
    if (!order) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Nie znaleziono zamówienia' });
    return order;
  }

  listForUser(userId: string) {
    return this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { number: true, status: true, total: true, createdAt: true, _count: { select: { items: true } } },
      take: 100,
    });
  }
}
