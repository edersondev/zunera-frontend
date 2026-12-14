import { expect } from '@playwright/test'

export const password = 'Mountain!Copper9Harbor!2026'

export function testEmail(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`
}

export async function mailLink(email, routeName) {
  const deadline = Date.now() + 30_000

  while (Date.now() < deadline) {
    const list = await fetch('http://127.0.0.1:8026/api/v1/messages').then((response) => response.json())
    for (const item of list.messages ?? []) {
      if (!item.To?.some((recipient) => recipient.Address === email)) continue
      const message = await fetch(`http://127.0.0.1:8026/api/v1/message/${item.ID}`)
        .then((response) => response.json())
      const link = message.Text?.match(new RegExp(`https?://[^\\s<>"']+/${routeName}\\?[^\\s<>"']+`))?.[0]
      if (link) return link.replace(/&amp;/g, '&')
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }

  throw new Error(`No ${routeName} email received for ${email}`)
}

export async function registerAndActivate(page, email, name = 'Gateway Browser', expectedOrigin = 'http://localhost:8001') {
  await page.goto(`${expectedOrigin}/register`)
  await page.getByRole('textbox', { name: 'Full name' }).fill(name)
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
  await page.locator('input[name="password"]').fill(password)
  await page.locator('input[name="password_confirmation"]').fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText('Check your email to activate your account')).toBeVisible()

  const link = await mailLink(email, 'activate-account')
  expect(new URL(link).origin).toBe(expectedOrigin)
  await page.goto(link)
  await expect(page.getByText('Your account is active')).toBeVisible()
  return link
}

export async function signIn(page, email, secret = password) {
  await page.goto(`${new URL(page.url()).origin}/login`)
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
  await page.locator('input[name="password"]').fill(secret)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/app(?:\?|$)/)
}

export async function updateProfileAndSignOut(page, name) {
  await page.getByRole('button', { name: /Account menu/i }).click()
  await page.getByRole('menuitem', { name: 'Edit profile' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit profile' })
  await dialog.locator('input[name="name"]').fill(name)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('button', { name: new RegExp(name) })).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: /Account menu/i }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login$/)
}
