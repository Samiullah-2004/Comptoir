import { expect, test } from '@playwright/test'
import { addDish, prepare } from './helpers'

test.beforeEach(({ page }) => prepare(page))

test('a new customer can sign up, and is kept out of the staff pages', async ({ page }, info) => {
  await page.goto('/register')
  await page.getByLabel('Name').fill('New Customer')
  await page.getByLabel('Email').fill(`e2e-${info.project.name}-${Date.now()}@example.com`)
  await page.getByRole('textbox', { name: 'Password' }).fill('testpassword123')
  await page.locator('form button[type=submit]').click()
  await expect(page).toHaveURL(/\/$/)

  await page.goto('/orders')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'This page is for staff' })).toBeVisible()
})

test('a login the server no longer accepts ends cleanly and keeps the cart', async ({ page }) => {
  const claims = Buffer.from(JSON.stringify({ exp: Date.now() / 1000 + 3600 })).toString('base64url')
  await page.goto('/')
  await addDish(page, 'French Fries')
  await page.evaluate((token) => {
    localStorage.setItem('user', JSON.stringify({ id: 'x', name: 'Old Login', email: 'old@example.com', role: 'CUSTOMER' }))
    localStorage.setItem('token', token)
  }, `x.${claims}.x`)
  await page.goto('/orders')
  await expect(page.getByText('Your login has expired')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Track your order')
  await expect(page.getByRole('button', { name: /^Your order, 1 item/ })).toBeVisible()
})
