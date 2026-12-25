import { expect, test } from '@playwright/test'
import { addDish, fillContact, prepare } from './helpers'

test.beforeEach(({ page }) => prepare(page))

test('a guest orders with cash, and sees the kitchen move the order along', async ({ page, browser }, info) => {
  const customer = `Test ${info.project.name} ${Date.now()}`
  await page.goto('/')
  await addDish(page, 'Afghani Pizza')
  await addDish(page, 'French Fries')
  await page.goto('/checkout')

  // Nothing filled in: say what is missing, and go there.
  await page.getByRole('button', { name: /^Place order/ }).click()
  await expect(page.getByLabel('Name')).toBeFocused()

  await fillContact(page, customer)
  await page.getByLabel('Area').selectOption({ index: 1 })
  await page.getByLabel('Address').fill('House 1, Test Street')
  await page.getByRole('button', { name: /^Place order/ }).click()

  await expect(page).toHaveURL(/\/track\/[\w-]+$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const orderNumber = (await page.getByText(/^Order \d+$/).first().innerText()).replace(/\D/g, '')

  // The kitchen, on its own device.
  const kitchen = await (await browser.newContext()).newPage()
  await prepare(kitchen)
  await kitchen.goto('/admin')
  await kitchen.getByLabel('Email').fill('owner@comptoir.demo')
  await kitchen.getByRole('textbox', { name: 'Password' }).fill(process.env.DEMO_PASSWORD ?? 'demo-password')
  await kitchen.getByRole('button', { name: 'Log in', exact: true }).click()
  const ticket = kitchen.getByRole('article', { name: `Order ${orderNumber}` })
  await expect(ticket).toContainText(customer)
  await expect(ticket).toContainText('cash')
  await ticket.getByRole('button', { name: 'Start preparing' }).click()

  // The customer's page changes on its own.
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/prepar/i)
})

test('pickup is free of delivery charges', async ({ page }) => {
  await page.goto('/')
  await addDish(page, 'French Fries')
  await page.goto('/checkout')
  await page.getByRole('radio', { name: /Pickup/ }).check({ force: true })
  await expect(page.getByLabel('Address')).toHaveCount(0)
  await fillContact(page, 'Pickup Test')
  await page.getByRole('button', { name: /^Place order Rs\. 315/ }).click()
  await expect(page).toHaveURL(/\/track\//)
})

test('a lost connection never turns into two orders', async ({ page }) => {
  await page.goto('/')
  await addDish(page, 'French Fries')
  await page.goto('/checkout')
  await page.getByRole('radio', { name: /Pickup/ }).check({ force: true })
  await fillContact(page, 'Lost Answer')

  // The server gets the first order, but its answer never arrives.
  const placed: number[] = []
  await page.route(/\/graphql$/, async (route) => {
    if (route.request().postDataJSON()?.operationName !== 'PlaceOrder') return route.continue()
    const response = await route.fetch()
    placed.push((await response.json()).data.placeOrder.order.orderNumber)
    return placed.length === 1 ? route.abort() : route.fulfill({ response })
  })
  await page.getByRole('button', { name: /^Place order/ }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Press the button again' })).toBeVisible()
  await page.getByRole('button', { name: /^Place order/ }).click()

  await expect(page).toHaveURL(/\/track\//)
  expect(placed).toHaveLength(2)
  expect(placed[1]).toBe(placed[0])
})

test('card payment opens Stripe and keeps the order in the cart', async ({ page }) => {
  test.skip(!process.env.E2E_STRIPE_KEY?.startsWith('sk_test_'), 'Needs a Stripe test key in E2E_STRIPE_KEY')
  await page.goto('/')
  await addDish(page, 'French Fries')
  await page.goto('/checkout')
  await page.getByRole('radio', { name: /Pickup/ }).check({ force: true })
  await page.getByRole('radio', { name: /Card/ }).check({ force: true })
  await fillContact(page, 'Card Test')
  await page.getByRole('button', { name: /^Pay/ }).click()
  await page.waitForURL(/checkout\.stripe\.com/, { waitUntil: 'commit', timeout: 30_000 })
  await page.goto('/checkout')
  await expect(page.getByRole('button', { name: /^Pay/ })).toBeVisible()
})
