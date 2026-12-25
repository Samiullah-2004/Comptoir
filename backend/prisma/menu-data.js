// The menu, shared by seed.js (fresh database) and update-menu.js (live database).
// Categories are listed in the order customers see them.
//
// Dish columns: name, price, image, spice level (0-3), description, extras.
// extras.formerName lets update-menu.js find a dish that was seeded under a typo.

const CLOUD = 'uzxk7ify';
const img = (publicId) => `https://res.cloudinary.com/${CLOUD}/image/upload/${publicId}`;

const veg = { vegetarian: true };
const featured = { featured: true };

const MENU = [
  {
    category: 'Burgers',
    dishes: [
      ['Zinger Burger Reg', 450, 'Zinger_Burger_Reg', 1, 'Crispy fried chicken fillet with lettuce and creamy sauce in a toasted sesame bun.'],
      ['Jumbo Zinger', 650, 'Jumbo_Zinger', 1, 'Our zinger made bigger: a thick, extra-crunchy chicken fillet with lettuce and creamy sauce.'],
      ['Jumbo Patty Burger', 600, 'Jumbo_Patty_Burger', 0, 'A thick grilled patty under melted cheese, with tomato, onion and crisp lettuce.'],
      ['Fish Burger', 550, 'Fish_Burger', 0, 'Golden crumbed fish fillet with lettuce and a cool, creamy white sauce.'],
    ],
  },
  {
    category: 'Classic Pizza',
    dishes: [
      ['Kabab Pizza', 1200, 'Kabab_Pizza', 1, 'Chunks of seasoned kabab baked into melted cheese with onion and green herbs.'],
      ['Malai Boti Pizza', 1300, 'Malai_Boti_Pizza', 0, 'Mild, creamy malai boti chicken on a white, cheesy base with a scatter of herbs.', featured],
      ['Afghani Pizza', 1350, 'Afghani_Pizza', 1, 'Tender chicken over a herby green sauce, sealed under golden, bubbling cheese.', featured],
      ['Peri Peri Pizza', 1300, 'Peri_Peri_Pizza', 3, 'Chicken tossed in fiery peri peri sauce with red onion and melted cheese. Our hottest pizza.', featured],
      ['Euro Pizza', 1400, 'Euro_Pizza', 1, 'Pepperoni slices, black olives, peppers and onion on a rich tomato base.', featured],
      ['Chicken Supreme', 1450, 'Chicken_Supreme', 1, 'Chicken, black olives, peppers, tomato and onion, loaded right up to the crust.', featured],
      ['Cheese Lover', 1200, 'Cheese_Lover', 0, 'Nothing but cheese, baked until it bubbles and browns from edge to edge.', veg],
      ['Veggie Pizza', 1100, 'Veggie_Pizza', 0, 'Peppers, black olives, red onion, tomato and sweetcorn over melted cheese.', veg],
    ],
  },
  {
    category: 'Special Pizza',
    dishes: [
      ['Crown Crust Pizza', 2200, 'Crown_Crust_Pizza', 1, 'Chicken and peppers ringed by a crown of soft, golden pull-apart crust bites.'],
      ['Donner Pizza', 1900, 'Donner_Pizza', 1, 'Thin, savoury shavings of doner meat piled over cheese with sliced onion.'],
      ['Lazani Pizza', 1700, 'Lazani_Pizza', 0, 'Everything you want from a lasagne, on a pizza: meat sauce, white sauce and browned cheese.'],
      ['Chicken Tikka Pizza', 1400, 'Chicken_Tikka_Pizza', 2, 'Smoky chicken tikka with onion and green pepper on a tomato and cheese base.'],
      ['Chicken Fajita Pizza', 1450, 'Chicken_Fajita_Pizza', 2, 'Fajita-spiced chicken strips with sliced peppers and onion over melted cheese.'],
    ],
  },
  {
    category: 'Bar-B-Q',
    dishes: [
      ['Beef Kabab', 600, 'Beef_Kabab', 2, 'Minced beef seekh kababs with onion and spices, charred on the outside and juicy inside.'],
      ['Chicken Kabab', 500, 'Chicken_Kabab', 1, 'Soft minced chicken seekh kababs with herbs, grilled until lightly golden.'],
      ['Chicken Tikka Boti', 550, 'Chicken_Tikka_Boti', 2, 'Chicken pieces in a red tikka marinade, grilled on skewers until the edges char.'],
      ['Chicken Malai Boti', 600, 'Chicken_Malai_Boti', 0, 'Chicken marinated in cream and mild spices, grilled on skewers until meltingly soft.'],
      ['Chicken Boneless Boti', 650, 'Chicken_Boneless_Boti', 2, 'Boneless chicken cubes in a spicy barbecue marinade, straight off the skewer.'],
      ['Chicken Breast Piece', 500, 'Chicken_Breast_Piece', 2, 'A whole chicken breast piece, scored deep so the tikka spices reach the middle.'],
      ['Chicken Leg Piece', 450, 'Chicken_Leg_Piece', 2, 'Juicy leg piece in tikka spices, grilled on the bone with a smoky char.'],
    ],
  },
  {
    category: 'Wraps, Shawarma & Paratha',
    dishes: [
      ['Zinger Paratha', 400, 'Zinger_Paratha', 1, 'Crispy zinger chicken, lettuce and sauce rolled up in a hot, flaky paratha.'],
      ['Zinger Shawarma', 450, 'Zinger_Shawarma', 1, 'Crunchy zinger strips with salad and garlicky sauce, wrapped in soft shawarma bread.'],
      ['Pizza Paratha', 400, 'Pizza_Paratha', 1, 'A crisp paratha folded over chicken, peppers and plenty of stretchy melted cheese.'],
    ],
  },
  {
    category: 'Sandwiches',
    dishes: [
      ['Club Sandwich', 500, 'Club_Sandwich', 0, 'Toasted layers of chicken, lettuce and tomato with mayo, cut into triangles.'],
      ['Tikka Sandwich', 450, 'Tikka_Sandwich', 2, 'Spicy chicken tikka and salad pressed between slices of grilled, golden toast.'],
      ['Mexican Sandwich', 480, 'Mexican_Sandwich', 2, 'A soft roll filled with spiced meat, tomato salsa, lettuce and crumbled white cheese.'],
    ],
  },
  {
    category: 'Fries, Pasta & Sides',
    dishes: [
      ['French Fries', 300, 'French_Fries', 0, 'Golden potato fries, crisp outside and fluffy inside, with a pinch of salt.', veg],
      ['Loaded Fries', 600, 'Loaded_Fries', 1, 'Crisp fries buried under melted cheese, chicken pieces and a drizzle of sauce.'],
      ['Crunchy Pasta', 550, 'Crunchy_Pasta', 1, 'Pasta in a spiced tomato and cheese sauce, finished with a crunchy golden topping.'],
      ['Macroni Creamy Pasta', 550, 'Macroni_Creamy_Pasta', 0, 'Macaroni folded through a smooth white cream sauce with black pepper and herbs.'],
      ['Wings (10 Pcs)', 800, 'Wings', 2, 'Ten chicken wings in a sticky, spicy glaze with sesame. Napkins recommended.'],
      ['Nuggets (10 Pcs)', 700, 'Nuggets', 0, 'Ten crunchy, golden chicken nuggets, made for dipping and sharing.'],
    ],
  },
  {
    category: 'Fish',
    dishes: [
      ['Grilled Fish', 900, 'Grilled_Fish', 1, 'Fish fillet with lemon and light spices, seared until the grill marks turn crisp.'],
      ['Tandoori Fish', 950, 'Tandoori_Fish', 2, 'Whole fish rubbed with red tandoori spices and roasted until smoky and flaky.'],
    ],
  },
  {
    category: 'Drinks',
    dishes: [
      ['Coca-Cola 500ml', 100, 'Cola_500ml', 0, 'An ice-cold half-litre bottle, just right for one.', { ...veg, formerName: 'Cola-Cola 500ml' }],
      ['Coca-Cola 1 Litre', 150, 'Cola_1_Litre', 0, 'A chilled one-litre bottle to share between two or three.', { ...veg, formerName: 'Cola-Cola 1 Litre' }],
      ['Coca-Cola 1.5 Litre', 200, 'Cola_1.5_Litre', 0, 'The big chilled bottle for the whole table.', { ...veg, formerName: 'Cola-Cola 1.5 Litre' }],
      ['Sprite 500ml', 100, 'Sprite_500ml', 0, 'Crisp lemon and lime in an ice-cold half-litre bottle.', veg],
      ['Sprite 1 Litre', 150, 'Sprite_1L', 0, 'Chilled lemon and lime, one litre, enough for two or three.', veg],
      ['Sprite 1.5 Litre', 200, 'Sprite_1.5L', 0, 'Chilled lemon and lime in the big bottle, for the whole table.', veg],
    ],
  },
];

const categories = MENU.map(({ category, dishes }, index) => ({
  name: category,
  sortOrder: index + 1,
  dishes: dishes.map(([name, price, image, spiceLevel, description, extras = {}]) => {
    const { formerName = null, ...flags } = extras;
    return {
      formerName,
      // What update-menu.js may change on a live menu. Prices and photos are not here.
      details: { name, description, spiceLevel, vegetarian: false, featured: false, ...flags },
      price,
      imageUrl: img(image),
    };
  }),
}));

module.exports = { categories };
