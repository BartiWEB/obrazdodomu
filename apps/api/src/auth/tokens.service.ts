import { Inject, Injectable } from '@nestjs/common';
import type { Role } from '@prisma/client';
import { jwtVerify, SignJWT } from 'jose';
import type { AuthUser } from '../common/auth.decorators';
import { ENV, type Env } from '../config/env';

const ISSUER = 'obrazdodomu.pl';
const AUDIENCE = 'odd-web';
const ROLES: readonly Role[] = ['CUSTOMER', 'ARTIST', 'ADMIN', 'PRINT_PARTNER'];

@Injectable()
export class TokensService {
  private readonly accessKey: Uint8Array;

  constructor(@Inject(ENV) private readonly env: Env) {
    this.accessKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
  }

  async signAccessToken(user: AuthUser): Promise<string> {
    return new SignJWT({ role: user.role, email: user.email })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(this.env.JWT_ACCESS_TTL)
      .sign(this.accessKey);
  }

  async verifyAccessToken(token: string): Promise<AuthUser | null> {
    try {
      const { payload } = await jwtVerify(token, this.accessKey, {
        issuer: ISSUER,
        audience: AUDIENCE,
        algorithms: ['HS256'],
      });
      const role = payload['role'];
      const email = payload['email'];
      if (!payload.sub || typeof email !== 'string' || !ROLES.includes(role as Role)) return null;
      return { id: payload.sub, role: role as Role, email };
    } catch {
      return null;
    }
  }

  /** Czas życia access tokena w sekundach (do maxAge ciasteczka). */
  accessTtlSeconds(): number {
    const m = /^(\d+)([smhd])$/.exec(this.env.JWT_ACCESS_TTL);
    if (!m) return 900;
    const n = Number(m[1]);
    const unit = { s: 1, m: 60, h: 3600, d: 86400 }[m[2] as 's' | 'm' | 'h' | 'd'];
    return n * unit;
  }
}
