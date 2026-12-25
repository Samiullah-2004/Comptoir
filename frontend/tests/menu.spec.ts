import { expect, test } from '@playwright/test'
import { addDish, prepare } from './helpers'

test.beforeEach(({ page }) => prepare(page))

test('search understands other spellings', async ({ page, isMobile }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Burgers', level: 2, exact: true })).toBeVisible()
  if (isMobile) await page.getByRole('button', { name: 'Search the menu' }).click()
  await page.getByRole('searchbox', { name: 'Search the menu' }).fill('kebab pizza')
  await expect(page.getByRole('button', { name: 'Kabab Pizza', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Burgers', level: 2, exact: true })).toHaveCount(0)

  await page.getByRole('searchbox', { name: 'Search the menu' }).fill('sushi')
  await page.getByRole('button', { name: 'Show the full menu' }).click()
  await expect(page.getByRole('heading', { name: 'Burgers', level: 2, exact: true })).toBeVisible()
})

test('a dish opens with its own link, takes a note, and Back closes it', async ({ page }) => {
  await page.goto('/')
  const dish = page.locator('#menu').getByRole('button', { name: 'Cheese Lover', exact: true })
  await dish.click()
  const sheet = page.getByRole('dialog', { name: 'Cheese Lover' })
  await expect(sheet).toBeVisible()
  await expect(page).toHaveURL(/\?dish=/)
  await page.goBack()
  await expect(sheet).toHaveCount(0)

  await dish.click()
  await sheet.getByRole('button', { name: 'No onions' }).click()
  await sheet.getByRole('button', { name: /^Add/ }).click()
  await page.getByRole('button', { name: /^Your order, 1 item/ }).click()
  await expect(page.getByRole('dialog', { name: /Your order/ })).toContainText('No onions')
})

test('a dish removed from the open cart can be put back', async ({ page }) => {
  await page.goto('/')
  await addDish(page, 'French Fries')
  await page.getByRole('button', { name: /^Your order, 1 item/ }).click()
  const cart = page.getByRole('dialog', { name: /Your order/ })
  await cart.getByRole('button', { name: 'Remove French Fries' }).click()
  await expect(cart).toContainText('Nothing here yet')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(cart.getByRole('group', { name: 'Quantity of French Fries' })).toBeVisible()
})

test('a page that cannot be loaded says so', async ({ page }) => {
  await page.route(/pages\/Orders/, (route) => route.abort())
  await page.goto('/orders')
  await expect(page.getByRole('heading', { name: 'This page didn’t load' })).toBeVisible()
  await page.getByRole('link', { name: 'Go to the menu' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Pizza')
})

test('no page scrolls sideways', async ({ page }) => {
  for (const path of ['/', '/checkout', '/orders', '/login', '/register', '/nothing-here']) {
    await page.goto(path)
    await page.waitForTimeout(400)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
  }
})

// Chrome jumps instead where the device has animations off, so the site does this scroll itself.
test('Order now glides to the menu where the device has animations off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Burgers', level: 2, exact: true })).toBeAttached()
  await page.evaluate(() => {
    const seen = new Set<number>()
    addEventListener('scroll', () => { seen.add(Math.round(scrollY)); document.body.dataset.stops = String(seen.size) })
  })
  await page.getByRole('button', { name: 'Order now' }).click()
  await expect(page.locator('#menu')).toBeInViewport({ ratio: 0.01 })
  await expect.poll(() => page.evaluate(() => Math.round(document.getElementById('menu')!.getBoundingClientRect().top))).toBe(56)
  expect(Number(await page.evaluate(() => document.body.dataset.stops))).toBeGreaterThan(3)
})
