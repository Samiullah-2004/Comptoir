const { PrismaClient } = require('@prisma/client');
const { categories } = require('./menu-data');

//   --if-empty   do nothing when there is a menu already
//   --force      wipe the orders as well
async function seed(prisma, args) {
  if (args.includes('--if-empty') && (await prisma.category.count()) > 0) {
    console.log('There is a menu already, left alone.');
    return;
  }

  const orders = await prisma.order.count();
  if (orders > 0 && !args.includes('--force')) {
    throw new Error(
      `This database holds ${orders} orders, and seeding deletes every order and the whole menu.\n` +
        'To refresh the menu texts and keep the orders, run: npm run db:update-menu\n' +
        'To wipe everything anyway, run: node prisma/seed.js --force',
    );
  }

  await prisma.orderItem.deleteMany();
  await prisma.orderStatusHistory.deleteMany();
  await prisma.order.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.category.deleteMany();

  for (const { name, sortOrder, dishes } of categories) {
    await prisma.category.create({
      data: {
        name,
        sortOrder,
        menuItems: {
          create: dishes.map(({ details, price, imageUrl }) => ({ ...details, price, imageUrl })),
        },
      },
    });
  }

  console.log('Full menu seed data created.');
}

if (require.main === module) {
  const prisma = new PrismaClient();
  seed(prisma, process.argv)
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}

module.exports = { seed };
