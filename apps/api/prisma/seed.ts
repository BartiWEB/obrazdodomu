/**
 * Dane startowe: konto administratora, cennik, kategorie, przykładowa drukarnia.
 * Uruchom: pnpm db:seed
 * Hasło admina podaj w zmiennej SEED_ADMIN_PASSWORD (min. 10 znaków) — nie trzymamy go w repo.
 */
import { hash } from '@node-rs/argon2';
import { DEFAULT_PRICE_TABLE } from '@odd/shared';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const adminEmail = (process.env['SEED_ADMIN_EMAIL'] ?? 'admin@obrazdodomu.pl').toLowerCase();
  const adminPassword = process.env['SEED_ADMIN_PASSWORD'];
  if (!adminPassword || adminPassword.length < 10) {
    throw new Error('Ustaw SEED_ADMIN_PASSWORD (min. 10 znaków), np.: SEED_ADMIN_PASSWORD="..." pnpm db:seed');
  }

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash: await hash(adminPassword, { memoryCost: 19456, timeCost: 2, parallelism: 1 }),
      firstName: 'Administrator',
      lastName: 'ObrazDoDomu',
      role: 'ADMIN',
      termsAcceptedAt: new Date(),
      emailVerifiedAt: new Date(),
    },
  });

  const activePrices = await prisma.priceTableVersion.findFirst({ where: { isActive: true } });
  if (!activePrices) {
    await prisma.priceTableVersion.create({
      data: { data: DEFAULT_PRICE_TABLE as unknown as object, isActive: true, note: 'Cennik startowy' },
    });
  }

  const categories = [
    { slug: 'abstrakcja', name: 'Abstrakcja', sortOrder: 1 },
    { slug: 'krajobrazy', name: 'Krajobrazy', sortOrder: 2 },
    { slug: 'botanika', name: 'Botanika', sortOrder: 3 },
    { slug: 'minimalizm', name: 'Minimalizm', sortOrder: 4 },
    { slug: 'miasta', name: 'Miasta i architektura', sortOrder: 5 },
    { slug: 'portrety', name: 'Portrety i postacie', sortOrder: 6 },
  ];
  for (const c of categories) {
    await prisma.category.upsert({ where: { slug: c.slug }, update: {}, create: c });
  }

  const partnerCount = await prisma.printPartner.count();
  if (partnerCount === 0) {
    await prisma.printPartner.create({
      data: {
        name: 'Drukarnia Testowa (zmień w panelu)',
        contactEmail: 'drukarnia@example.com',
        deliveryMode: 'EMAIL_ZIP',
        handlesTypes: ['CANVAS', 'POSTER'],
        priority: 10,
      },
    });
  }

  console.log(`Seed zakończony. Admin: ${adminEmail}`);
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
