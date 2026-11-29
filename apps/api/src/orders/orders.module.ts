import { Body, Controller, Get, Inject, Module, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CheckoutSchema } from '@odd/shared';
import { z } from 'zod';
import { CurrentUser, Public, type AuthUser } from '../common/auth.decorators';
import { ZodPipe } from '../common/zod';
import { PaymentsModule } from '../payments/payments.module';
import { PaymentsService } from '../payments/payments.service';
import { PricingModule } from '../pricing/pricing.module';
import { OrdersService } from './orders.service';

const OrderNumberSchema = z.string().regex(/^ODD-\d{4}-\d{6}$/);

@Controller()
export class OrdersController {
  constructor(
    @Inject(OrdersService) private readonly orders: OrdersService,
    @Inject(PaymentsService) private readonly payments: PaymentsService,
  ) {}

  /** Checkout dostępny także dla gości. Zwraca URL płatności Stripe. */
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('checkout')
  async checkout(@Body(new ZodPipe(CheckoutSchema)) body: z.infer<typeof CheckoutSchema>, @CurrentUser() user?: AuthUser) {
    const order = await this.orders.createPendingOrder(body, user?.id);
    const paymentUrl = await this.payments.createCheckoutSession(order);
    return { orderNumber: order.number, total: order.total, paymentUrl };
  }

  @Get('orders')
  list(@CurrentUser() user: AuthUser) {
    return this.orders.listForUser(user.id);
  }

  @Get('orders/:number')
  get(@CurrentUser() user: AuthUser, @Param('number', new ZodPipe(OrderNumberSchema)) number: string) {
    return this.orders.getForUser(number, user.id);
  }
}

@Module({
  imports: [PricingModule, PaymentsModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
