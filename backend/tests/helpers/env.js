// Runs before every test file. dotenv never overrides a variable that is already set,
// so these keep a developer's real .env (live database, Stripe key) out of the tests.
Object.assign(process.env, {
  DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/none',
  DIRECT_URL: 'postgresql://test:test@127.0.0.1:1/none',
  JWT_SECRET: 'test-secret',
  STRIPE_SECRET_KEY: 'sk_test_fake',
  STRIPE_WEBHOOK_SECRET: 'whsec_test',
  FRONTEND_URL: 'https://shop.test',
  STORE_TIMEZONE: 'Asia/Karachi',
  CORS_ORIGINS: '',
});
