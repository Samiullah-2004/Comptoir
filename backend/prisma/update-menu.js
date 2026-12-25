// Brings a live menu up to date with menu-data.js: descriptions, spice, vegetarian and
// featured flags, category order and corrected names. Matches by name and never adds,
// deletes, reprices or changes availability, so it is safe to run on production and to
// run twice. It does overwrite descriptions and flags edited in the admin.
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { categories } = require('./menu-data');

const prisma = new PrismaClient();

async function main() {
  console.log(`Updating the menu on ${new URL(process.env.DATABASE_URL).host}`);
  const missing = [];
  let updated = 0;

  for (const { name, sortOrder, dishes } of categories) {
    const { count } = await prisma.category.updateMany({ where: { name }, data: { sortOrder } });
    if (count === 0) missing.push(`category "${name}"`);

    for (const { formerName, details } of dishes) {
      const names = formerName ? [details.name, formerName] : [details.name];
      const result = await prisma.menuItem.updateMany({
        where: { name: { in: names } },
        data: details,
      });
      if (result.count === 0) missing.push(`dish "${details.name}"`);
      updated += result.count;
    }
  }

  console.log(`${updated} dishes updated.`);
  if (missing.length > 0) {
    console.log(`Not on this menu (renamed or removed), left alone: ${missing.join(', ')}`);
  }
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
