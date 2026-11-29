import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Queue, Worker, type Job } from 'bullmq';
import { ENV, type Env } from '../config/env';
import { PrintJobsService } from './print-jobs.service';

export const PRINT_QUEUE = 'print-jobs';
const MAX_ATTEMPTS = 6;

interface PrintQueueData {
  printJobId: string;
}

function redisConnection(url: string) {
  const u = new URL(url);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    username: u.username || undefined,
    password: u.password ? decodeURIComponent(u.password) : undefined,
    tls: u.protocol === 'rediss:' ? {} : undefined,
    maxRetriesPerRequest: null,
  };
}

/**
 * Kolejka Redis (BullMQ) dla generowania paczek i wysyłki do drukarni.
 * Generowanie pliku 300 DPI trwa i zużywa pamięć — nie robimy tego w żądaniu HTTP.
 * Ponowienia z backoffem wykładniczym: 30 s, 1 min, 2 min, 4 min...
 */
@Injectable()
export class PrintQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrintQueueService.name);
  private queue!: Queue<PrintQueueData>;
  private worker?: Worker<PrintQueueData>;

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(PrintJobsService) private readonly jobs: PrintJobsService,
  ) {}

  onModuleInit(): void {
    const connection = redisConnection(this.env.REDIS_URL);
    this.queue = new Queue<PrintQueueData>(PRINT_QUEUE, {
      connection,
      defaultJobOptions: {
        attempts: MAX_ATTEMPTS,
        backoff: { type: 'exponential', delay: 30_000 },
        removeOnComplete: { age: 7 * 86_400 },
        removeOnFail: { age: 30 * 86_400 },
      },
    });
    if (process.env['DISABLE_WORKERS'] === 'true') return;

    this.worker = new Worker<PrintQueueData>(
      PRINT_QUEUE,
      async (job: Job<PrintQueueData>) => {
        await this.jobs.process(job.data.printJobId);
      },
      // Concurrency 1: renderowanie dużych plików jest pamięciożerne
      { connection, concurrency: 1 },
    );
    this.worker.on('failed', (job, err) => {
      if (!job) return;
      const final = job.attemptsMade >= MAX_ATTEMPTS;
      this.logger.error(`Print job ${job.data.printJobId} attempt ${job.attemptsMade}: ${err.message}`);
      void this.jobs.markFailed(job.data.printJobId, err, job.attemptsMade, final);
    });
  }

  async enqueue(printJobIds: string[]): Promise<void> {
    await this.queue.addBulk(
      // jobId = printJobId -> deduplikacja: to samo zlecenie nie trafi do kolejki dwa razy
      printJobIds.map((id) => ({ name: 'process', data: { printJobId: id }, opts: { jobId: id } })),
    );
  }

  /** Ponowna wysyłka (np. z panelu admina po poprawieniu danych drukarni). */
  async retry(printJobId: string): Promise<void> {
    const existing = await this.queue.getJob(printJobId);
    if (existing) await existing.remove();
    await this.enqueue([printJobId]);
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
  }
}
