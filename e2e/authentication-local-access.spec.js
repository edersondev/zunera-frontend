import { expect, test } from '@playwright/test'
import { pinLocale } from './support/locale.js'
import { registerAndActivate, signIn, testEmail, updateProfileAndSignOut } from './support/gatewayAuth.js'

for (let run = 1; run <= 10; run += 1) {
  test(`local HTTP auth journey ${run}`, async ({ page }) => {
    await pinLocale(page, 'en')
    const email = testEmail(`local-${run}`)
    const requests = []
    page.on('request', (request) => {
      if (request.url().includes('/api/') || request.url().includes('/sanctum/')) requests.push(request.url())
    })

    await registerAndActivate(page, email)
    await signIn(page, email)
    await expect(page.locator('#main-content')).toBeVisible()
    await updateProfileAndSignOut(page, `Gateway Local ${run}`)
    const deniedStatus = await page.evaluate(async () => {
      const response = await fetch('/api/v1/auth/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': 'invalid' },
        body: JSON.stringify({ name: 'Unauthorized Change' }),
      })
      return response.status
    })
    expect([401, 419]).toContain(deniedStatus)
    await signIn(page, email)
    await expect(page.getByRole('button', { name: `Account menu for Gateway Local ${run}` })).toBeVisible()
    expect(requests).toContain('http://localhost:8001/sanctum/csrf-cookie')
    expect(requests.every((url) => url.startsWith('http://localhost:8001/'))).toBe(true)
    expect(requests.some((url) => url.includes('localhost:8002'))).toBe(false)
  })
}

test('local keyboard and narrow viewport keep sign-in usable', async ({ page }) => {
  await pinLocale(page, 'en')
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/login')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('lost local session returns a protected view to sign-in on the same address', async ({ page, context }) => {
  await pinLocale(page, 'en')
  const email = testEmail('local-expiry')
  await registerAndActivate(page, email)
  await signIn(page, email)
  await context.clearCookies()
  await page.goto('/app')

  await expect(page).toHaveURL(/http:\/\/localhost:8001\/login\?redirect=/)
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
})
