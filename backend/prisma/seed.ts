import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const seedProducts = [
  {
    name: 'MacBook Pro 14"',
    sku: 'laptops-MBP14',
    category: 'Laptops',
    prices: [
      { price: 2100, date: new Date('2026-01-15T00:00:00.000Z') },
      { price: 2050, date: new Date('2026-02-15T00:00:00.000Z') },
      { price: 1950, date: new Date('2026-03-15T00:00:00.000Z') },
      { price: 1899, date: new Date('2026-04-15T00:00:00.000Z') },
    ],
  },
  {
    name: 'Sony WH-1000XM5',
    sku: 'headphones-SONYXM5',
    category: 'Headphones',
    prices: [
      { price: 320, date: new Date('2026-01-15T00:00:00.000Z') },
      { price: 335, date: new Date('2026-02-15T00:00:00.000Z') },
      { price: 342, date: new Date('2026-03-15T00:00:00.000Z') },
      { price: 349, date: new Date('2026-04-15T00:00:00.000Z') },
    ],
  },
  {
    name: 'Dell XPS 13',
    sku: 'laptops-DELLXPS13',
    category: 'Laptops',
    prices: [
      { price: 1450, date: new Date('2026-01-15T00:00:00.000Z') },
      { price: 1380, date: new Date('2026-02-15T00:00:00.000Z') },
      { price: 1250, date: new Date('2026-03-15T00:00:00.000Z') },
      { price: 1199, date: new Date('2026-04-15T00:00:00.000Z') },
    ],
  },
];

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seeding is disabled in production');
  }
  const existing =
    (await prisma.product.count()) + (await prisma.priceAlert.count());
  if (existing > 0 && process.env.SEED_RESET !== 'true') {
    console.log(
      'Database not empty: seed skipped. SEED_RESET=true erases products, prices and alerts.',
    );
    return;
  }

  console.log('Seeding database...');

  await prisma.priceAlert.deleteMany();
  await prisma.priceHistory.deleteMany();
  await prisma.offer.deleteMany();
  await prisma.product.deleteMany();

  for (const { prices, ...product } of seedProducts) {
    await prisma.product.create({
      data: {
        ...product,
        offers: { create: { prices: { create: prices } } },
      },
    });
  }

  console.log(`Seeded ${seedProducts.length} products with price history.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
