import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Global, Inject, Injectable, Module } from '@nestjs/common';
import type { Readable } from 'node:stream';
import { ENV, type Env } from '../config/env';

/**
 * Warstwa storage zgodna z S3 (AWS S3, Cloudflare R2, lokalnie MinIO).
 * Bucket prywatny: pliki master i paczki produkcyjne — dostęp wyłącznie przez podpisane, wygasające URL-e.
 * Bucket publiczny: podglądy webp/miniatury.
 */
@Injectable()
export class StorageService {
  private readonly s3: S3Client;

  constructor(@Inject(ENV) private readonly env: Env) {
    this.s3 = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
    });
  }

  async putPrivate(key: string, body: Buffer | Readable, contentType: string, contentLength?: number): Promise<void> {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.env.S3_BUCKET_PRIVATE,
        Key: key,
        Body: body,
        ContentType: contentType,
        ContentLength: contentLength,
      }),
    );
  }

  async putPublic(key: string, body: Buffer, contentType: string): Promise<string> {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.env.S3_BUCKET_PUBLIC,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return `${this.env.S3_PUBLIC_BASE_URL}/${key}`;
  }

  async getPrivateBuffer(key: string): Promise<Buffer> {
    const res = await this.s3.send(new GetObjectCommand({ Bucket: this.env.S3_BUCKET_PRIVATE, Key: key }));
    if (!res.Body) throw new Error(`Empty object ${key}`);
    return Buffer.from(await res.Body.transformToByteArray());
  }

  /** Podpisany link do pobrania pliku prywatnego (max 7 dni — limit S3). */
  async signedDownloadUrl(key: string, expiresInSeconds: number, downloadName?: string): Promise<string> {
    return getSignedUrl(
      this.s3,
      new GetObjectCommand({
        Bucket: this.env.S3_BUCKET_PRIVATE,
        Key: key,
        ResponseContentDisposition: downloadName ? `attachment; filename="${downloadName}"` : undefined,
      }),
      { expiresIn: Math.min(expiresInSeconds, 7 * 86_400) },
    );
  }
}

@Global()
@Module({ providers: [StorageService], exports: [StorageService] })
export class StorageModule {}
