import { ForbiddenException, Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Ochrona CSRF dla endpointów opartych o ciasteczka: żądania zmieniające stan
 * muszą pochodzić z naszej domeny (nagłówek Origin/Referer). Uzupełnia SameSite=Lax.
 * Wyjątki: webhooki i API partnerów, które uwierzytelniają się podpisem/kluczem, nie ciasteczkiem.
 */
@Injectable()
export class OriginCheckMiddleware implements NestMiddleware {
  private readonly allowed: Set<string>;
  private static readonly EXEMPT_PREFIXES = ['/webhooks/', '/partner-api/'];

  constructor(allowedOrigins: string[]) {
    this.allowed = new Set(allowedOrigins.map((o) => new URL(o).origin));
  }

  use(req: Request, _res: Response, next: NextFunction): void {
    if (SAFE_METHODS.has(req.method)) return next();
    if (OriginCheckMiddleware.EXEMPT_PREFIXES.some((p) => req.path.startsWith(p))) return next();

    const source = req.headers.origin ?? req.headers.referer;
    if (!source) throw new ForbiddenException({ code: 'CSRF', message: 'Brak nagłówka Origin' });
    let origin: string;
    try {
      origin = new URL(source).origin;
    } catch {
      throw new ForbiddenException({ code: 'CSRF', message: 'Nieprawidłowy Origin' });
    }
    if (!this.allowed.has(origin)) throw new ForbiddenException({ code: 'CSRF', message: 'Niedozwolony Origin' });
    next();
  }
}
