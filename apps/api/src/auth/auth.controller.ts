import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { LoginSchema, RegisterSchema, type LoginInput } from '@odd/shared';
import type { CookieOptions, Request, Response } from 'express';
import type { z } from 'zod';
import { CurrentUser, Public, type AuthUser } from '../common/auth.decorators';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '../common/guards';
import { ZodPipe } from '../common/zod';
import { ENV, type Env } from '../config/env';
import { AuthService, type IssuedTokens } from './auth.service';
import { TokensService } from './tokens.service';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(TokensService) private readonly tokens: TokensService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  async register(
    @Body(new ZodPipe(RegisterSchema)) body: z.infer<typeof RegisterSchema>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const issued = await this.auth.register(body, this.meta(req));
    this.setCookies(res, issued);
    return { user: issued.user };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('login')
  async login(
    @Body(new ZodPipe(LoginSchema)) body: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const issued = await this.auth.login(body, this.meta(req));
    this.setCookies(res, issued);
    return { user: issued.user };
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];
    if (!token) throw new UnauthorizedException({ code: 'SESSION_EXPIRED', message: 'Sesja wygasła' });
    const issued = await this.auth.refresh(token, this.meta(req));
    this.setCookies(res, issued);
    return { user: issued.user };
  }

  @Public()
  @HttpCode(204)
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout((req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE]);
    const base = this.baseCookie();
    res.clearCookie(ACCESS_COOKIE, base);
    res.clearCookie(REFRESH_COOKIE, { ...base, path: '/auth' });
  }

  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    return { user: await this.auth.me(user.id) };
  }

  private meta(req: Request) {
    return { userAgent: req.headers['user-agent'], ipAddress: req.ip };
  }

  private baseCookie(): CookieOptions {
    const isProd = this.env.NODE_ENV === 'production';
    return {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      domain: this.env.COOKIE_DOMAIN === 'localhost' ? undefined : this.env.COOKIE_DOMAIN,
    };
  }

  private setCookies(res: Response, issued: IssuedTokens): void {
    const base = this.baseCookie();
    res.cookie(ACCESS_COOKIE, issued.accessToken, { ...base, path: '/', maxAge: this.tokens.accessTtlSeconds() * 1000 });
    // Refresh token wysyłany wyłącznie do /auth — minimalizuje ekspozycję
    res.cookie(REFRESH_COOKIE, issued.refreshToken, {
      ...base,
      path: '/auth',
      expires: issued.refreshExpiresAt,
    });
  }
}
