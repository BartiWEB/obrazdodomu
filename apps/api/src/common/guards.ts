import { type CanActivate, type ExecutionContext, ForbiddenException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@prisma/client';
import { TokensService } from '../auth/tokens.service';
import { IS_PUBLIC, ROLES, type AuthedRequest } from './auth.decorators';

export const ACCESS_COOKIE = 'odd_at';
export const REFRESH_COOKIE = 'odd_rt';

/**
 * Globalny guard: każdy endpoint wymaga ważnego access tokena (httpOnly cookie),
 * chyba że oznaczono go @Public(). Na publicznych endpointach użytkownik jest
 * rozpoznawany opcjonalnie (np. checkout zalogowanego klienta).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(TokensService) private readonly tokens: TokensService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const token = (req.cookies as Record<string, string> | undefined)?.[ACCESS_COOKIE];

    if (token) {
      const user = await this.tokens.verifyAccessToken(token);
      if (user) req.user = user;
    }
    if (isPublic) return true;
    if (!req.user) throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Zaloguj się' });
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (!roles || roles.length === 0) return true;
    const user = ctx.switchToHttp().getRequest<AuthedRequest>().user;
    if (!user || !roles.includes(user.role)) {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Brak uprawnień' });
    }
    return true;
  }
}
