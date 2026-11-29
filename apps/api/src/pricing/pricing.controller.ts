import { Body, Controller, Get, HttpCode, Inject, Post } from '@nestjs/common';
import { PrintConfigurationSchema, type PrintConfiguration } from '@odd/shared';
import { Public } from '../common/auth.decorators';
import { ZodPipe } from '../common/zod';
import { PricingService } from './pricing.service';

@Controller('pricing')
export class PricingController {
  constructor(@Inject(PricingService) private readonly pricing: PricingService) {}

  /** Aktywny cennik — frontend liczy cenę na żywo tą samą funkcją co backend. */
  @Public()
  @Get('table')
  table() {
    return this.pricing.getActiveTable();
  }

  @Public()
  @HttpCode(200)
  @Post('quote')
  quote(@Body(new ZodPipe(PrintConfigurationSchema)) body: PrintConfiguration) {
    return this.pricing.quote(body);
  }
}
