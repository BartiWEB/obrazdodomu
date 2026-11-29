import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  PrintConfigurationSchema,
  TARGET_DPI,
  dimensionsFor,
  productionCanvas,
  type PrintConfiguration,
} from '@odd/shared';
import archiver from 'archiver';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { z } from 'zod';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { specToPlainText, type ProductionSpec } from './production-spec';

/** Bardzo duże pliki (100×140 cm @300 DPI ≈ 200 Mpx) — podnosimy limit sharp. */
sharp.cache(false);
const PIXEL_LIMIT = 400_000_000;

const ShippingAddressSnapshot = z.object({
  fullName: z.string(),
  company: z.string().optional(),
  street: z.string(),
  postalCode: z.string(),
  city: z.string(),
  country: z.string(),
  phone: z.string(),
});

@Injectable()
export class PrintPackageService {
  private readonly logger = new Logger(PrintPackageService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(StorageService) private readonly storage: StorageService,
  ) {}

  /** Buduje specyfikację z danych zamówienia (snapshot konfiguracji z momentu zakupu). */
  async buildSpec(printJobId: string): Promise<{ spec: ProductionSpec; config: PrintConfiguration; masterKey: string }> {
    const job = await this.prisma.printJob.findUniqueOrThrow({
      where: { id: printJobId },
      include: { orderItem: { include: { order: true, artwork: true } } },
    });
    const item = job.orderItem;
    if (item.kind !== 'PRINT' || !item.artwork) {
      throw new Error(`PrintJob ${printJobId}: pozycja nie jest wydrukiem z grafiki`);
    }
    const config = PrintConfigurationSchema.parse(item.configuration);
    const fmt = /^(\d+)x(\d+)$/.exec(config.formatCode);
    if (!fmt) throw new Error(`Invalid format ${config.formatCode}`);
    const format = { code: config.formatCode, shortCm: Number(fmt[1]), longCm: Number(fmt[2]) };
    const dims = dimensionsFor(format, config.orientation);
    const canvas = productionCanvas(config.productType, dims.widthCm, dims.heightCm);
    const address = ShippingAddressSnapshot.parse(item.order.shippingAddress);
    const fileName = `${item.order.number}_${job.id.slice(-6)}_${config.productType}_${dims.widthCm}x${dims.heightCm}.jpg`;

    const spec: ProductionSpec = {
      version: 1,
      jobId: job.id,
      orderNumber: item.order.number,
      orderedAt: item.order.createdAt.toISOString(),
      item: {
        title: item.title,
        productType: config.productType,
        formatCode: config.formatCode,
        orientation: config.orientation,
        widthCm: dims.widthCm,
        heightCm: dims.heightCm,
        finish: config.finish,
        frame: config.frame,
        passePartout: config.passePartout,
        quantity: item.quantity,
      },
      file: {
        name: fileName,
        widthPx: canvas.widthPx,
        heightPx: canvas.heightPx,
        dpi: TARGET_DPI,
        bleedCm: canvas.bleedCm,
        colorSpace: 'sRGB',
        format: 'JPEG',
      },
      shipping: {
        method: item.order.shippingMethod as ProductionSpec['shipping']['method'],
        lockerCode: item.order.lockerCode,
        recipient: { ...address, email: item.order.email },
      },
      customerNotes: item.order.notes,
    };
    return { spec, config, masterKey: item.artwork.masterFileKey };
  }

  /**
   * Generuje plik print-ready:
   * - plakat: grafika dopasowana do formatu + spad 3 mm (krawędź rozciągnięta lustrzanie),
   * - płótno GALLERY_WRAP: lustrzane odbicie krawędzi na boki krosna,
   * - płótno PRINTED_SIDES: grafika „zawija się” na boki (cover na cały arkusz),
   * - płótno WHITE_SIDES: białe boki.
   */
  async renderProductionImage(masterKey: string, spec: ProductionSpec, config: PrintConfiguration): Promise<Buffer> {
    const master = await this.storage.getPrivateBuffer(masterKey);
    const bleedPx = Math.round((spec.file.bleedCm / 2.54) * spec.file.dpi);
    const innerW = spec.file.widthPx - 2 * bleedPx;
    const innerH = spec.file.heightPx - 2 * bleedPx;
    const base = sharp(master, { limitInputPixels: PIXEL_LIMIT }).rotate().toColorspace('srgb');

    let pipeline: sharp.Sharp;
    if (config.productType === 'CANVAS' && config.finish === 'PRINTED_SIDES') {
      pipeline = base.resize(spec.file.widthPx, spec.file.heightPx, { fit: 'cover', kernel: 'lanczos3' });
    } else {
      const resized = await base.resize(innerW, innerH, { fit: 'cover', kernel: 'lanczos3' }).toBuffer();
      const white = config.productType === 'CANVAS' && config.finish === 'WHITE_SIDES';
      pipeline = sharp(resized, { limitInputPixels: PIXEL_LIMIT }).extend({
        top: bleedPx,
        bottom: bleedPx,
        left: bleedPx,
        right: bleedPx,
        ...(white ? { background: '#FFFFFF' } : { extendWith: 'mirror' as const }),
      });
    }

    return pipeline
      .withMetadata({ density: spec.file.dpi })
      .jpeg({ quality: 95, chromaSubsampling: '4:4:4', mozjpeg: false })
      .toBuffer();
  }

  /** Tworzy paczkę ZIP (plik + spec.json + ZLECENIE.txt), wysyła do prywatnego bucketa, zwraca klucz. */
  async buildAndUpload(printJobId: string): Promise<{ key: string; spec: ProductionSpec }> {
    const { spec, config, masterKey } = await this.buildSpec(printJobId);
    const image = await this.renderProductionImage(masterKey, spec, config);

    const dir = await mkdtemp(join(tmpdir(), 'odd-pkg-'));
    const zipPath = join(dir, 'package.zip');
    try {
      await new Promise<void>((resolve, reject) => {
        const out = createWriteStream(zipPath);
        // Obrazy JPEG są już skompresowane — "store" oszczędza CPU
        const zip = archiver('zip', { store: true });
        out.on('close', () => resolve());
        zip.on('error', reject);
        zip.pipe(out);
        zip.append(image, { name: spec.file.name });
        zip.append(JSON.stringify(spec, null, 2), { name: 'spec.json' });
        zip.append(specToPlainText(spec), { name: 'ZLECENIE.txt' });
        void zip.finalize();
      });

      const { size } = await stat(zipPath);
      const key = `print-packages/${spec.orderNumber}/${spec.jobId}.zip`;
      await this.storage.putPrivate(key, createReadStream(zipPath), 'application/zip', size);
      this.logger.log(`Paczka ${key} (${(size / 1_048_576).toFixed(1)} MB)`);
      return { key, spec };
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}
