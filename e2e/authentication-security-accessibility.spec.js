import { test, expect } from '@playwright/test'

import { pinLocale } from './support/locale.js'
import { registerAndActivate, signIn, testEmail } from './support/gatewayAuth.js'

test.beforeEach(async ({ page }) => {
  await pinLocale(page, 'en')
})

test('signed-out views keep privacy links available at compact width', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/login')

  await expect(page.getByText('Privacy notice')).toBeVisible()
  await expect(page.getByText('Privacy rights')).toBeVisible()
})

test('hostile redirect cannot leave the current address after real sign-in', async ({ page, baseURL }) => {
  test.skip(baseURL !== 'http://localhost:8001', 'Requires the live gateway')
  const email = testEmail('security')
  await registerAndActivate(page, email)
  await page.goto('/login?redirect=https%3A%2F%2Fattacker.example%2Fcollect')
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
  await page.locator('input[name="password"]').fill('Mountain!Copper9Harbor!2026')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL('http://localhost:8001/app')
  await expect(page.locator('#main-content')).toBeVisible()
})

test('signed-out protected view and failed protected change disclose no account data', async ({ page, baseURL }) => {
  test.skip(baseURL !== 'http://localhost:8001', 'Requires the live gateway')
  await page.goto('/app/account-data')
  await expect(page).toHaveURL(/\/login\?redirect=/)
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()

  const email = testEmail('csrf')
  await registerAndActivate(page, email, 'CSRF Original')
  await signIn(page, email)
  const result = await page.evaluate(async () => {
    const response = await fetch('/api/v1/auth/profile', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': 'invalid' },
      body: JSON.stringify({ name: 'Attacker Changed' }),
    })
    return response.status
  })
  expect(result).toBe(419)
  await page.getByRole('button', { name: /Account menu.*CSRF Original/i }).click()
  await page.getByRole('menuitem', { name: 'Edit profile' }).click()
  await expect(page.getByRole('dialog', { name: 'Edit profile' }).locator('input[name="name"]')).toHaveValue('CSRF Original')
})

test('keyboard, narrow viewport, and 200 percent zoom keep auth actions reachable', async ({ page, baseURL }) => {
  test.skip(baseURL !== 'http://localhost:8001', 'Requires the live gateway')
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/login')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible()
  await page.evaluate(() => { document.body.style.zoom = '200%' })
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toBeVisible()
})
