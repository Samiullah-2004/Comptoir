import { expect, test } from '@playwright/test'

// These open the site the way a visitor does, so they do not use the helpers that skip the opening.

test('the opening plays on every visit and hands over to the page', async ({ page }) => {
  for (const visit of ['first', 'second']) {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Skip' }), `${visit} visit`).toBeVisible()
    await expect(page.locator('.intro canvas').first(), 'the card').toBeVisible()
    await expect(page.locator('.intro')).toHaveCount(0, { timeout: 15_000 })
    await expect(page.getByRole('button', { name: 'Order now' })).toBeVisible()
  }
})

// On a slow connection the page once opened before the card had come.
test('the card also drops when its logo never arrives', async ({ page }) => {
  await page.route('**/logo-card.webp', () => {})
  await page.goto('/', { waitUntil: 'commit' })
  await expect(page.locator('.intro canvas').first()).toBeVisible({ timeout: 25_000 })
  await expect(page.locator('.intro')).toHaveCount(0, { timeout: 25_000 })
  await expect(page.getByRole('button', { name: 'Order now' })).toBeVisible()
})

test('the opening can be skipped', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.locator('.intro')).toHaveCount(0, { timeout: 3_000 })
})

test('no opening on a link to one dish', async ({ page }) => {
  await page.goto('/?dish=none')
  await expect(page.getByRole('button', { name: 'Order now' })).toBeVisible()
  await expect(page.locator('.intro')).toHaveCount(0)
})

// Windows says "reduce motion" on every computer with its animation effects off.
test('the opening also plays where the device has animations off, and can be turned off for good', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.intro canvas').first()).toBeVisible()
  await page.getByRole('button', { name: 'No animations' }).click()
  await expect(page.locator('.intro')).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('button', { name: 'Order now' })).toBeVisible()
  await expect(page.locator('.intro')).toHaveCount(0)

  await page.getByRole('button', { name: 'Turn animations on' }).click()
  await page.reload()
  await expect(page.locator('.intro')).toBeVisible()
})
