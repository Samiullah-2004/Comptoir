<div align="center">

# Comptoir

**Online ordering for a restaurant: a menu people enjoy using, live order tracking, and a kitchen screen for the staff.**

[Open the live demo](https://comptoir-food.vercel.app/)

<img src="images/home-dark.jpg" alt="Comptoir home page: a crispy chicken burger on black slate, with its price, an Order now button and Chef Comti in the corner" width="860">

</div>

> The demo API runs on a free server that sleeps when nobody uses it. The first visit after a quiet spell can take up to a minute to load the menu. The page says so and retries by itself.

## What it does

### For customers

- **Order without an account.** Browse, search, add notes such as "no onions", then choose delivery or pickup.
- **Pay by card or cash.** Cards go through Stripe Checkout. An order only counts as paid once Stripe has confirmed it to the server.
- **A lost connection never makes two orders.** Pressing the button again finds the first one.
- **Follow the order live.** Every order has a private tracking link. Guests get one too, and the page updates while the kitchen works.
- **Order again in one tap** from past orders. Dishes that have sold out are left out, and the page says which.

### For the restaurant

- **Kitchen board.** New orders arrive by themselves with a chime, oldest first, with a timer on each ticket. One button moves an order on, and a mistake can be undone.
- **Pause orders or change the waiting time** when the kitchen is full. The shop updates for everyone straight away.
- **Menu editor.** Mark a dish sold out with one tap, and edit prices, photos, descriptions and categories.
- **Insights.** Sales, order count, average order and preparation time compared with the previous period, plus busy hours and best sellers.

### How it is made

- Works on phones, tablets and desktops, in a dark and a light theme.
- Keyboard and screen reader support are built in. Anyone can turn the animations off, from the opening or the footer, and gets a still version of every page.
- The opening card and the order pass are real 3D objects. That code loads separately, and a device that cannot draw 3D gets the same card, with the same swing, without it.

## Screenshots

| Home | Dish | Checkout |
| :---: | :---: | :---: |
| <img src="images/home-light.jpg" alt="Home page in the light theme" width="280"> | <img src="images/dish.jpg" alt="Dish details with spice level, note and quantity" width="280"> | <img src="images/checkout.jpg" alt="Checkout with delivery, contact and payment choices" width="280"> |

| Order tracking | Kitchen board | Insights |
| :---: | :---: | :---: |
| <img src="images/track.jpg" alt="Live order tracking page" width="280"> | <img src="images/kitchen.jpg" alt="Kitchen board with new, preparing and ready orders" width="280"> | <img src="images/insights.jpg" alt="Sales insights page" width="280"> |

## How an order travels

```text
Customer places an order            the server checks stock and works out the prices itself
   cash  ->  goes to the kitchen now
   card  ->  Stripe Checkout  ->  Stripe confirms the payment  ->  goes to the kitchen
Kitchen board                       New  ->  Preparing  ->  Ready  ->  Completed
Tracking page                       follows each step live
```

An unpaid card order never reaches the kitchen and never counts as a sale. The customer can pay again, switch to cash, or cancel it from the tracking page.

## Built with

| Part | Technology |
| --- | --- |
| Website | React 19, TypeScript, Vite, Tailwind CSS 4, Framer Motion |
| 3D | three.js, with a small physics simulation of its own |
| API | Node.js, Express 5, Apollo Server 5 (GraphQL), Socket.IO |
| Data | PostgreSQL with Prisma 6 |
| Payments and photos | Stripe Checkout, Cloudinary |
| Tests | Vitest, Supertest, Playwright, GitHub Actions |

## Run it on your computer

You need Node.js 22 and a PostgreSQL database.

```bash
git clone https://github.com/Samiullah-2004/Comptoir.git
cd Comptoir/backend
npm install
cp .env.example .env        # fill in the values, see the table below
npm run db:deploy           # create the tables
npm run db:seed             # load the menu
npm run dev                 # API on http://localhost:4000

# in a second terminal
cd Comptoir/frontend
npm install
npm run dev                 # site on http://localhost:5173
```

`db:seed` replaces the whole menu. It refuses to run on a database that already has orders. To fill it only when there is no menu yet, run `node prisma/seed.js --if-empty` instead.

### Sample orders and a staff login

This fills the kitchen board and the insights page for a demonstration. It also creates two accounts that use the password you choose: `owner@comptoir.demo` (staff) and `guest@comptoir.demo` (customer).

```bash
cd backend
DEMO_PASSWORD=choose-one npm run db:seed-demo -- --yes
npm run db:seed-demo -- --yes --remove      # take it all out again
```

In PowerShell, set the password first: `$env:DEMO_PASSWORD = 'choose-one'`.

To make a real account staff, register on the site, run `npx prisma studio`, and change that user's `role` to `ADMIN`.

### Settings

Backend, in `backend/.env` ([example](backend/.env.example)):

| Name | Needed | What it is for |
| --- | --- | --- |
| `DATABASE_URL` | yes | Connection the app uses |
| `DIRECT_URL` | yes | Connection migrations use. Same value as above if you have no connection pooler |
| `JWT_SECRET` | yes | Signs logins. Use a long random string |
| `FRONTEND_URL` | for cards | Where Stripe sends people back to |
| `STRIPE_SECRET_KEY` | for cards | Leave empty to take cash only |
| `STRIPE_WEBHOOK_SECRET` | for cards | Lets Stripe report a payment even if the customer closes the page |
| `CORS_ORIGINS` | no | Sites allowed to call the API, separated by commas |
| `STORE_TIMEZONE` | no | Decides when a day starts in the sales figures. Default `Asia/Karachi` |
| `TRUST_PROXY_HOPS` | no | Number of proxies in front of the server. Default `1` |
| `CHATSPARK_URL`, `CHATSPARK_BOT_ID` | no | Chatbot service for questions the chef in the corner cannot answer by himself. Set one to empty to do without it |

Frontend, in `frontend/.env`: `VITE_GRAPHQL_URL`, the address of the API (default `http://localhost:4000/graphql`). Live updates use the same server; set `VITE_SOCKET_URL` only if they run somewhere else.

### With Docker

`docker compose up --build` starts the site on http://localhost:8080 with its own database.

## Run the tests

```bash
cd backend && npm test                      # API tests, no database needed
cd frontend && npm run lint && npm run build
```

The browser tests place real orders, so they need a throwaway database on your own machine and refuse to run against any other.

```bash
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/comptoir_test
export DIRECT_URL=$DATABASE_URL
export DEMO_PASSWORD=demo-password

cd backend && npm run db:deploy && npm run db:seed && npm run db:seed-demo -- --yes
cd ../frontend && npx playwright install chromium && npx playwright test
```

Set `E2E_STRIPE_KEY` to a Stripe test key to include the card tests.

## Make it yours

1. **Name, phone, address, hours, delivery areas, home page dishes:** [`frontend/src/config/brand.ts`](frontend/src/config/brand.ts)
2. **Colours and fonts:** the top of [`frontend/src/index.css`](frontend/src/index.css)
3. **Menu:** [`backend/prisma/menu-data.js`](backend/prisma/menu-data.js), or the menu editor in the admin
4. **Page title and description:** [`frontend/index.html`](frontend/index.html). **Logo:** `frontend/public`

The design notes are in [`docs/UPGRADE_PLAN.md`](docs/UPGRADE_PLAN.md).

## Put it online

The demo runs on Vercel (site), Render (API), Supabase (database) and Cloudinary (photos).

1. **Database first.** Run `npm run db:deploy` before the new API starts. When updating an older Comptoir, also run `npm run db:update-menu`, which refreshes descriptions and keeps prices and orders.
2. **API.** Start it with `npm start` and set the values above.
3. **Stripe.** Add a webhook for `https://<your API>/webhooks/stripe` with the events `checkout.session.completed` and `checkout.session.async_payment_succeeded`, then put its secret in `STRIPE_WEBHOOK_SECRET`.
4. **Site.** Build `frontend/` with `VITE_GRAPHQL_URL` pointing at the API.
5. **Only when updating a Comptoir from before December 2026:** run `npm run db:recover-paid`. It lists orders that were paid on the old version but had not reached the kitchen yet. Check them in Stripe, then run it again with `-- --yes`.
6. **Check the log.** Open the site once. If the API log shows a `[proxy]` warning, set `TRUST_PROXY_HOPS` to the number it suggests, or all customers will share one rate limit.

Refunds are made in the Stripe dashboard. Cancelling a paid order does not refund it.

## When something is wrong

- **"The kitchen is temporarily offline", or `tenant/user not found` in the log.** Supabase pauses free databases after about a week without use. Open its dashboard and choose Restore project. The Keep alive workflow visits the API every other day to prevent this.
- **Is the API up?** `GET /health` answers `{"status":"ok","database":"up"}`.
- **The browser tests stop at once.** `DATABASE_URL` is missing or does not point at `localhost`.

## Where things are

```text
backend/
  prisma/            tables, migrations, menu, sample orders
  src/graphql/       API schema and resolvers
  src/services/      orders, payments, sales figures, shop settings
  src/webhooks.js    payment messages from Stripe
  src/realtime.js    live updates
  tests/
frontend/
  src/pages/         one file per page, staff pages in admin/
  src/components/    grouped by page: home, checkout, track, account, admin, insights
  src/config/        everything specific to one restaurant
  tests/             browser tests
```

The full API is described in [`backend/src/graphql/typeDefs.js`](backend/src/graphql/typeDefs.js).

## Author

**Samiullah Akram**
Full Stack Web Developer from Lahore, Pakistan 🇵🇰

[![GitHub](https://img.shields.io/badge/GitHub-Samiullah--2004-181717?style=flat-square&logo=github)](https://github.com/Samiullah-2004)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-samiullah--akram-0A66C2?style=flat-square&logo=linkedin)](https://www.linkedin.com/in/samiullah-akram-a28461404/)
[![Email](https://img.shields.io/badge/Email-samiullah.akram.3009@gmail.com-EA4335?style=flat-square&logo=gmail)](mailto:samiullah.akram.3009@gmail.com)
[![Upwork](https://img.shields.io/badge/Upwork-Hire_Me-6FDA44?style=flat-square&logo=upwork)](https://www.upwork.com/freelancers/~01ffa5cf678d8eff63)

## License

Open source for personal and educational use. Credit appreciated if used as reference.
