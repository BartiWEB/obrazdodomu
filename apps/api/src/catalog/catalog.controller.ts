import { Controller, Get, Inject, NotFoundException, Param, Query } from '@nestjs/common';
import { PaginationSchema } from '@odd/shared';
import { z } from 'zod';
import { Public } from '../common/auth.decorators';
import { ZodPipe } from '../common/zod';
import { PrismaService } from '../prisma/prisma.service';

const ListQuerySchema = PaginationSchema.extend({
  category: z.string().regex(/^[a-z0-9-]{1,80}$/).optional(),
  q: z.string().trim().max(80).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  sort: z.enum(['newest', 'title']).default('newest'),
});
type ListQuery = z.infer<typeof ListQuerySchema>;

const SlugSchema = z.string().regex(/^[a-z0-9-]{1,120}$/);

const PUBLIC_ARTWORK_SELECT = {
  id: true,
  slug: true,
  title: true,
  description: true,
  tags: true,
  dominantColors: true,
  previewUrl: true,
  thumbnailUrl: true,
  masterWidthPx: true,
  masterHeightPx: true,
  orientations: true,
  productTypes: true,
  seoTitle: true,
  seoDescription: true,
  category: { select: { slug: true, name: true } },
} as const;

@Controller('catalog')
export class CatalogController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Public()
  @Get('categories')
  categories() {
    return this.prisma.category.findMany({
      orderBy: { sortOrder: 'asc' },
      select: { slug: true, name: true, description: true, parentId: true },
    });
  }

  @Public()
  @Get('artworks')
  async list(@Query(new ZodPipe(ListQuerySchema)) query: ListQuery) {
    const where = {
      status: 'PUBLISHED' as const,
      source: 'STORE' as const,
      ...(query.category ? { category: { slug: query.category } } : {}),
      ...(query.color ? { dominantColors: { has: query.color.toUpperCase() } } : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' as const } },
              { tags: { has: query.q.toLowerCase() } },
            ],
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.artwork.findMany({
        where,
        select: PUBLIC_ARTWORK_SELECT,
        orderBy: query.sort === 'title' ? { title: 'asc' } : { createdAt: 'desc' },
        skip: (query.page - 1) * query.perPage,
        take: query.perPage,
      }),
      this.prisma.artwork.count({ where }),
    ]);
    return { items, total, page: query.page, perPage: query.perPage, pages: Math.ceil(total / query.perPage) };
  }

  @Public()
  @Get('artworks/:slug')
  async bySlug(@Param('slug', new ZodPipe(SlugSchema)) slug: string) {
    const artwork = await this.prisma.artwork.findFirst({
      where: { slug, status: 'PUBLISHED', source: 'STORE' },
      select: PUBLIC_ARTWORK_SELECT,
    });
    if (!artwork) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Nie znaleziono obrazu' });
    return artwork;
  }
}
