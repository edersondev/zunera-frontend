import { execFileSync } from 'node:child_process'
import process from 'node:process'
import { expect, test } from '@playwright/test'
import { pinLocale } from './support/locale.js'
import { mailLink, password, registerAndActivate, signIn, testEmail, updateProfileAndSignOut } from './support/gatewayAuth.js'
import { relayPublicGateway } from './support/publicGatewayRelay.js'

const liveOrigin = process.env.GATEWAY_PUBLIC_ORIGIN
const publicOrigin = liveOrigin || 'https://simulated.ngrok-free.app'

function setLease(origin) {
  execFileSync('docker', ['exec', '-u', 'www-data', 'zunera-backend-app-1', 'php', 'artisan', 'access:tunnel:set', origin])
}

test.beforeEach(async ({ page }) => {
  if (!liveOrigin) setLease(publicOrigin)
  await pinLocale(page, 'en')
  if (liveOrigin) {
    await page.setExtraHTTPHeaders({ 'ngrok-skip-browser-warning': '1' })
  } else {
    await relayPublicGateway(page)
  }
})

test.afterAll(() => {
  if (!liveOrigin) {
    execFileSync('docker', ['exec', '-u', 'www-data', 'zunera-backend-app-1', 'php', 'artisan', 'access:tunnel:clear'])
  }
})

test('public host completes activation, protected change, recovery, and sign-out with one build', async ({ page }) => {
  const email = testEmail('public')
  const requests = []
  const mixedRequests = []
  page.on('request', (request) => {
    if (request.url().includes('/api/') || request.url().includes('/sanctum/')) requests.push(request.url())
    if (request.url().startsWith('http://')) mixedRequests.push(request.url())
  })

  await page.goto(`${publicOrigin}/register`)
  await registerAndActivate(page, email, 'Gateway Public', publicOrigin)
  await signIn(page, email)
  const host = new URL(publicOrigin).hostname
  const authCookies = (await page.context().cookies(publicOrigin))
    .filter((cookie) => ['XSRF-TOKEN', 'zunera-session'].includes(cookie.name))
  expect(authCookies).toHaveLength(2)
  expect(authCookies.every((cookie) => cookie.secure && cookie.domain === host)).toBe(true)
  await updateProfileAndSignOut(page, 'Gateway Public Updated')

  await page.goto(`${publicOrigin}/forgot-password`)
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
  await page.getByRole('button', { name: 'Send recovery instructions' }).click()
  await expect(page.getByText('Check your email')).toBeVisible()
  const recoveryLink = await mailLink(email, 'reset-password')
  expect(new URL(recoveryLink).origin).toBe(publicOrigin)
  await page.goto(recoveryLink)
  await page.locator('input[name="password"]').fill(password)
  await page.locator('input[name="password_confirmation"]').fill(password)
  await page.getByRole('button', { name: 'Reset password' }).click()
  await expect(page.getByRole('button', { name: 'Sign in now' })).toBeVisible()
  await signIn(page, email)

  expect(requests.length).toBeGreaterThan(8)
  expect(requests.every((url) => url.startsWith(`${publicOrigin}/`))).toBe(true)
  expect(requests.some((url) => url.includes('localhost'))).toBe(false)
  expect(mixedRequests).toEqual([])
  expect((await fetch('http://localhost:8001/api/v1/auth/session')).status).toBe(401)
})

if (liveOrigin) {
  for (let run = 2; run <= 10; run += 1) {
    test(`live HTTPS auth journey ${run}`, async ({ page }) => {
      const email = testEmail(`live-${run}`)
      const requests = []
      page.on('request', (request) => requests.push(request.url()))
      await registerAndActivate(page, email, `Live Public ${run}`, publicOrigin)
      await signIn(page, email)
      await expect(page.locator('#main-content')).toBeVisible()
      const authCookies = (await page.context().cookies(publicOrigin))
        .filter((cookie) => ['XSRF-TOKEN', 'zunera-session'].includes(cookie.name))
      expect(authCookies).toHaveLength(2)
      expect(authCookies.every((cookie) => cookie.secure && cookie.domain === new URL(publicOrigin).hostname)).toBe(true)
      await updateProfileAndSignOut(page, `Live Public Updated ${run}`)
      expect(requests.filter((url) => url.includes('/api/') || url.includes('/sanctum/'))
        .every((url) => url.startsWith(`${publicOrigin}/`))).toBe(true)
      expect(requests.some((url) => url.startsWith('http://'))).toBe(false)
      expect((await fetch('http://localhost:8001/login')).status).toBe(200)
    })
  }
} else {
  test('rotating the lease rejects the old host while local access remains', async ({ page }) => {
    await page.goto(`${publicOrigin}/login`)
    setLease('https://rotated.ngrok-free.app')
    const rejected = await page.goto(`${publicOrigin}/api/v1/auth/session`)
    expect(rejected.status()).toBe(400)
    await expect(page.getByText(/Invalid request origin/)).toBeVisible()
    expect((await fetch('http://localhost:8001/login')).status).toBe(200)
  })
}
