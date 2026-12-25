import type { Page } from '@playwright/test'

/** Skip the opening card. */
export async function prepare(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem('skip-intro', '1'))
}

/** Finds a dish by name and adds one to the order. */
export async function addDish(page: Page, name: string) {
  const section = page.locator('#menu')
  await section.getByRole('button', { name: `Add ${name} to your order` }).click()
  await section.getByRole('group', { name: `Quantity of ${name}` }).waitFor()
}

export async function fillContact(page: Page, name: string) {
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Mobile number').fill('+92 300 1234567')
}
