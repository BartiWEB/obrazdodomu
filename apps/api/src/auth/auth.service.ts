import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { slugify, type LoginInput, type RegisterSchema } from '@odd/shared';
import type { User } from '@prisma/client';
import type { z } from 'zod';
import type { AuthUser } from '../common/auth.decorators';
import { randomToken, sha256 } from '../common/crypto';
import { ENV, type Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { TokensService } from './tokens.service';

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
/** Parametry Argon2id zgodne z rekomendacją OWASP. */
const ARGON_OPTS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: PublicUser;
}

export interface PublicUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: User['role'];
}

interface SessionMeta {
  userAgent?: string | undefined;
  ipAddress?: string | undefined;
}

@Injectable()
export class AuthService {
  /** Hash do porównania, gdy użytkownik nie istnieje — wyrównuje czas odpowiedzi (anty-enumeracja kont). */
  private dummyHash: Promise<string>;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TokensService) private readonly tokens: TokensService,
    @Inject(ENV) private readonly env: Env,
  ) {
    this.dummyHash = hash('dummy-password-for-timing', ARGON_OPTS);
  }

  async register(input: z.infer<typeof RegisterSchema>, meta: SessionMeta): Promise<IssuedTokens> {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) throw new ConflictException({ code: 'EMAIL_TAKEN', message: 'Konto z tym adresem już istnieje' });

    const passwordHash = await hash(input.password, ARGON_OPTS);
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          firstName: input.firstName,
          lastName: input.lastName,
          marketingConsent: input.marketingConsent,
          termsAcceptedAt: new Date(),
          role: input.asArtist ? 'ARTIST' : 'CUSTOMER',
        },
      });
      if (input.asArtist) {
        const base = slugify(`${input.firstName} ${input.lastName}`);
        await tx.artistProfile.create({
          data: {
            userId: created.id,
            displayName: `${input.firstName} ${input.lastName}`,
            slug: `${base}-${created.id.slice(-6)}`,
            status: 'PENDING',
          },
        });
      }
      return created;
    });

    return this.issueTokens(user, meta);
  }

  async login(input: LoginInput, meta: SessionMeta): Promise<IssuedTokens> {
    const invalid = new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Nieprawidłowy e-mail lub hasło' });
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });

    if (!user) {
      await verify(await this.dummyHash, input.password).catch(() => false);
      throw invalid;
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_LOCKED',
        message: 'Zbyt wiele nieudanych prób. Spróbuj ponownie za kilkanaście minut.',
      });
    }

    const ok = await verify(user.passwordHash, input.password).catch(() => false);
    if (!ok) {
      const failed = user.failedLoginCount + 1;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: failed >= MAX_FAILED_LOGINS ? 0 : failed,
          lockedUntil: failed >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
        },
      });
      throw invalid;
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    return this.issueTokens(user, meta);
  }

  /**
   * Rotacja refresh tokena. Użycie już unieważnionego tokena = podejrzenie kradzieży:
   * unieważniamy WSZYSTKIE sesje użytkownika.
   */
  async refresh(refreshToken: string, meta: SessionMeta): Promise<IssuedTokens> {
    const unauthorized = new UnauthorizedException({ code: 'SESSION_EXPIRED', message: 'Sesja wygasła' });
    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: sha256(refreshToken) },
      include: { user: true },
    });
    if (!session) throw unauthorized;

    if (session.revokedAt) {
      await this.prisma.session.updateMany({
        where: { userId: session.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw unauthorized;
    }
    if (session.expiresAt < new Date()) throw unauthorized;

    await this.prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
    return this.issueTokens(session.user, meta);
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    await this.prisma.session.updateMany({
      where: { refreshTokenHash: sha256(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string): Promise<PublicUser | null> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    return user ? this.toPublic(user) : null;
  }

  private async issueTokens(user: User, meta: SessionMeta): Promise<IssuedTokens> {
    const authUser: AuthUser = { id: user.id, role: user.role, email: user.email };
    const refreshToken = randomToken(48);
    const refreshExpiresAt = new Date(Date.now() + this.env.JWT_REFRESH_TTL_DAYS * 86_400_000);
    await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: sha256(refreshToken),
        userAgent: meta.userAgent?.slice(0, 255),
        ipAddress: meta.ipAddress,
        expiresAt: refreshExpiresAt,
      },
    });
    return {
      accessToken: await this.tokens.signAccessToken(authUser),
      refreshToken,
      refreshExpiresAt,
      user: this.toPublic(user),
    };
  }

  private toPublic(user: User): PublicUser {
    return { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName, role: user.role };
  }
}
