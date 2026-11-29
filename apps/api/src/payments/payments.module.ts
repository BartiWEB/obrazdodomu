import { BadRequestException, Controller, Headers, HttpCode, Inject, Module, Post, type RawBodyRequest, Req } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../common/auth.decorators';
import { PrintRoutingModule } from '../print-routing/print-routing.module';
import { PaymentsService } from './payments.service';

@Controller('webhooks')
export class StripeWebhookController {
  constructor(@Inject(PaymentsService) private readonly payments: PaymentsService) {}

  @Public()
  @SkipThrottle()
  @HttpCode(200)
  @Post('stripe')
  async stripe(@Req() req: RawBodyRequest<Request>, @Headers('stripe-signature') signature: string | undefined) {
    if (!signature || !req.rawBody) throw new BadRequestException('Missing signature');
    let event;
    try {
      event = this.payments.constructEvent(req.rawBody, signature);
    } catch {
      throw new BadRequestException('Invalid signature');
    }
    await this.payments.handleEvent(event);
    return { received: true };
  }
}

@Module({
  imports: [PrintRoutingModule],
  controllers: [StripeWebhookController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
