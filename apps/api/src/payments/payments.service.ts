import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { formatPLN } from '@odd/shared';
import type { Order, OrderItem, Prisma } from '@prisma/client';
import Stripe from 'stripe';
import { esc } from '../common/html';
import { ENV, type Env } from '../config/env';
import { MailService } from '../mail/mail.service';
import { PrintJobsService } from '../print-routing/print-jobs.service';
import { PrintQueueService } from '../print-routing/print-queue.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly stripe: Stripe | null;

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PrintJobsService) private readonly printJobs: PrintJobsService,
    @Inject(PrintQueueService) private readonly printQueue: PrintQueueService,
    @Inject(MailService) private readonly mail: MailService,
  ) {
    this.stripe = env.STRIPE_SECRET_KEY ? new Stripe(env.STRIPE_SECRET_KEY, { maxNetworkRetries: 2 }) : null;
  }

  private requireStripe(): Stripe {
    if (!this.stripe) {
      throw new ServiceUnavailableException({ code: 'PAYMENTS_NOT_CONFIGURED', message: 'Płatności nie są jeszcze skonfigurowane (STRIPE_SECRET_KEY)' });
    }
    return this.stripe;
  }

  /** Stripe Checkout: karta, BLIK, Apple/Google Pay (w ramach "card"). Kwoty w groszach. */
  async createCheckoutSession(order: Order & { items: OrderItem[] }): Promise<string> {
    const stripe = this.requireStripe();
    const session = await stripe.checkout.sessions.create(
      {
        mode: 'payment',
        currency: 'pln',
        payment_method_types: ['card', 'blik'],
        customer_email: order.email,
        client_reference_id: order.id,
        locale: 'pl',
        line_items: [
          ...order.items.map((i) => ({
            quantity: i.quantity,
            price_data: { currency: 'pln', unit_amount: i.unitPrice, product_data: { name: i.title.slice(0, 250) } },
          })),
          ...(order.shippingTotal > 0
            ? [{ quantity: 1, price_data: { currency: 'pln', unit_amount: order.shippingTotal, product_data: { name: 'Dostawa' } } }]
            : []),
        ],
        payment_intent_data: {
          // Grupa transferów — w etapie 4 z tej płatności przelejemy udział malarzy (Stripe Connect)
          transfer_group: order.number,
          metadata: { orderId: order.id, orderNumber: order.number },
        },
        metadata: { orderId: order.id, orderNumber: order.number },
        success_url: `${this.env.WEB_URL}/zamowienie/dziekujemy?nr=${encodeURIComponent(order.number)}`,
        cancel_url: `${this.env.WEB_URL}/koszyk?anulowano=1`,
        expires_at: Math.floor(Date.now() / 1000) + 60 * 60, // 1 h
      },
      { idempotencyKey: `checkout-${order.id}` },
    );
    await this.prisma.order.update({ where: { id: order.id }, data: { stripeCheckoutSessionId: session.id } });
    if (!session.url) throw new Error('Stripe nie zwrócił URL sesji');
    return session.url;
  }

  /** Weryfikacja podpisu webhooka — bez poprawnego podpisu żądanie jest odrzucane. */
  constructEvent(rawBody: Buffer, signature: string): Stripe.Event {
    const stripe = this.requireStripe();
    if (!this.env.STRIPE_WEBHOOK_SECRET) throw new ServiceUnavailableException('STRIPE_WEBHOOK_SECRET not set');
    return stripe.webhooks.constructEvent(rawBody, signature, this.env.STRIPE_WEBHOOK_SECRET);
  }

  async handleEvent(event: Stripe.Event): Promise<void> {
    // Idempotencja: Stripe może dostarczyć to samo zdarzenie wielokrotnie
    const already = await this.prisma.processedWebhookEvent.findUnique({ where: { id: event.id } });
    if (already) return;

    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object;
        if (session.payment_status === 'paid') await this.markPaid(session, event.id);
        else await this.recordEvent(event.id, event.type);
        break;
      }
      case 'checkout.session.expired':
      case 'checkout.session.async_payment_failed': {
        const session = event.data.object;
        await this.prisma.$transaction(async (tx) => {
          await tx.processedWebhookEvent.create({ data: { id: event.id, type: event.type } });
          const orderId = session.metadata?.['orderId'];
          if (orderId) {
            await tx.order.updateMany({ where: { id: orderId, status: 'PENDING_PAYMENT' }, data: { status: 'CANCELLED' } });
            await tx.orderEvent.create({ data: { orderId, type: 'PAYMENT_FAILED', message: 'Płatność nieudana lub sesja wygasła' } });
          }
        });
        break;
      }
      default:
        await this.recordEvent(event.id, event.type);
    }
  }

  private async recordEvent(id: string, type: string): Promise<void> {
    await this.prisma.processedWebhookEvent.create({ data: { id, type } }).catch(() => undefined);
  }

  private async markPaid(session: Stripe.Checkout.Session, eventId: string): Promise<void> {
    const orderId = session.metadata?.['orderId'];
    if (!orderId) {
      this.logger.warn(`Session ${session.id} bez orderId`);
      return this.recordEvent(eventId, 'checkout.session.completed');
    }

    let printJobIds: string[] = [];
    const conflicts: string[] = [];

    const order = await this.prisma.$transaction(async (tx) => {
      await tx.processedWebhookEvent.create({ data: { id: eventId, type: 'checkout.session.completed' } });
      const current = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
      if (current.status !== 'PENDING_PAYMENT' && current.status !== 'CANCELLED') return null;
      if (session.amount_total !== current.total) {
        // Nigdy nie powinno się zdarzyć — ale to sygnał manipulacji lub błędu; nie realizujemy automatycznie
        await tx.orderEvent.create({
          data: { orderId, type: 'AMOUNT_MISMATCH', message: `Kwota płatności ${session.amount_total} ≠ ${current.total}` },
        });
        conflicts.push('AMOUNT_MISMATCH');
        return null;
      }

      const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
      await tx.order.update({
        where: { id: orderId },
        data: { status: 'IN_PRODUCTION', paidAt: new Date(), stripePaymentIntentId: paymentIntentId ?? null },
      });
      await tx.orderEvent.create({ data: { orderId, type: 'PAID', message: 'Płatność potwierdzona przez Stripe' } });

      // Oryginały: oznacz jako sprzedane atomowo (ochrona przed podwójną sprzedażą)
      for (const item of current.items.filter((i) => i.kind === 'ORIGINAL' && i.originalId)) {
        const res = await tx.original.updateMany({ where: { id: item.originalId!, isSold: false }, data: { isSold: true } });
        if (res.count === 0) conflicts.push(`ORIGINAL_ALREADY_SOLD:${item.originalId}`);
        else {
          const original = await tx.original.findUniqueOrThrow({ where: { id: item.originalId! } });
          await tx.payoutLedgerEntry.create({
            data: { artistId: original.artistId, type: 'SALE', amount: item.artistNet ?? 0, orderItemId: item.id, note: current.number },
          });
        }
      }

      printJobIds = await this.printJobs.createJobsForOrder(orderId, tx as Prisma.TransactionClient);
      return current;
    });

    if (!order) {
      if (conflicts.length) await this.alertAdmin(orderId, conflicts);
      return;
    }
    if (conflicts.length) await this.alertAdmin(orderId, conflicts);
    if (printJobIds.length) await this.printQueue.enqueue(printJobIds);
    await this.sendConfirmation(order);
  }

  private async alertAdmin(orderId: string, conflicts: string[]): Promise<void> {
    const text = `Zamówienie ${orderId} wymaga ręcznej weryfikacji: ${conflicts.join(', ')}`;
    this.logger.error(text);
    await this.mail
      .send({ to: this.env.ADMIN_NOTIFY_EMAIL, subject: '[ObrazDoDomu] Zamówienie wymaga weryfikacji', text, html: `<p>${esc(text)}</p>` })
      .catch(() => undefined);
  }

  private async sendConfirmation(order: Order & { items: OrderItem[] }): Promise<void> {
    const rows = order.items
      .map((i) => `<tr><td style="padding:8px 0;border-bottom:1px solid #E7E3DA;">${esc(i.title)} × ${i.quantity}</td><td style="padding:8px 0;border-bottom:1px solid #E7E3DA;text-align:right;">${esc(formatPLN(i.total))}</td></tr>`)
      .join('');
    const html = `<!DOCTYPE html><html lang="pl"><body style="margin:0;background:#FAF9F6;font-family:Helvetica,Arial,sans-serif;color:#111;">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px;">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border:1px solid #E7E3DA;padding:32px;">
<tr><td>
<div style="font-family:Georgia,serif;font-size:22px;">ObrazDoDomu<span style="color:#A8875A;">.pl</span></div>
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:26px;margin:24px 0 8px;">Dziękujemy za zamówienie</h1>
<p style="color:#6B6760;margin:0 0 24px;">Numer zamówienia: <strong style="color:#111;">${esc(order.number)}</strong>. Płatność została potwierdzona — przekazujemy zamówienie do realizacji.</p>
<table width="100%" cellpadding="0" cellspacing="0">${rows}
<tr><td style="padding:8px 0;">Dostawa</td><td style="padding:8px 0;text-align:right;">${esc(formatPLN(order.shippingTotal))}</td></tr>
<tr><td style="padding:12px 0;font-weight:600;">Razem</td><td style="padding:12px 0;text-align:right;font-weight:600;">${esc(formatPLN(order.total))}</td></tr>
</table>
<p style="color:#6B6760;font-size:13px;margin-top:24px;">Gdy paczka zostanie nadana, wyślemy numer do śledzenia przesyłki.</p>
</td></tr></table></td></tr></table></body></html>`;
    const text = `Dziękujemy za zamówienie ${order.number}.\n\n${order.items.map((i) => `${i.title} x${i.quantity}: ${formatPLN(i.total)}`).join('\n')}\nDostawa: ${formatPLN(order.shippingTotal)}\nRazem: ${formatPLN(order.total)}`;
    await this.mail.send({ to: order.email, subject: `Potwierdzenie zamówienia ${order.number}`, html, text }).catch((e: unknown) => {
      this.logger.error(`Potwierdzenie ${order.number} nie wysłane: ${String(e)}`);
    });
  }
}
