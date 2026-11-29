import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { PricingError } from '@odd/shared';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { ZodError } from 'zod';

/**
 * Jednolity format błędów. Na produkcji nigdy nie zwracamy stack trace ani
 * szczegółów bazy danych — tylko kod i bezpieczny komunikat.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      res.status(status).json(
        typeof body === 'string' ? { code: HttpStatus[status] ?? 'ERROR', message: body } : body,
      );
      return;
    }

    if (exception instanceof PricingError) {
      res.status(HttpStatus.UNPROCESSABLE_ENTITY).json({ code: exception.code, message: exception.message });
      return;
    }

    if (exception instanceof ZodError) {
      res.status(HttpStatus.BAD_REQUEST).json({
        code: 'VALIDATION_ERROR',
        message: 'Nieprawidłowe dane',
        issues: exception.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        res.status(HttpStatus.CONFLICT).json({ code: 'CONFLICT', message: 'Rekord już istnieje' });
        return;
      }
      if (exception.code === 'P2025') {
        res.status(HttpStatus.NOT_FOUND).json({ code: 'NOT_FOUND', message: 'Nie znaleziono' });
        return;
      }
    }

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ code: 'INTERNAL_ERROR', message: 'Wystąpił błąd serwera' });
  }
}
