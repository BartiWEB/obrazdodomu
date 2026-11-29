import { Module } from '@nestjs/common';
import { PartnerApiController, PartnerApiKeyGuard, PartnerPortalController } from './partner.controllers';
import { PrintJobsService } from './print-jobs.service';
import { PrintPackageService } from './print-package.service';
import { PrintQueueService } from './print-queue.service';

@Module({
  controllers: [PartnerPortalController, PartnerApiController],
  providers: [PrintPackageService, PrintJobsService, PrintQueueService, PartnerApiKeyGuard],
  exports: [PrintJobsService, PrintQueueService],
})
export class PrintRoutingModule {}
