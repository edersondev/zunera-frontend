import { afterEach, describe, expect, it, vi } from 'vitest'
import { HttpClientError, apiRequest, httpClient, normalizeHttpError, refreshCsrfCookie } from '../httpClient'
import { i18n } from '@/i18n'

describe('httpClient', () => {
  const originalAdapter = httpClient.defaults.adapter

  afterEach(() => {
    i18n.global.locale.value = 'pt-BR'
    httpClient.defaults.adapter = originalAdapter
  })

  it('keeps API and CSRF URLs relative to the current browser origin', async () => {
    const requests = []
    httpClient.defaults.adapter = vi.fn(async (config) => {
      requests.push(config.url)
      return { config, data: {}, headers: {}, status: 204, statusText: 'No Content' }
    })

    await refreshCsrfCookie()
    await apiRequest({ method: 'get', url: '/api/v1/auth/session' })

    expect(httpClient.defaults.baseURL).toBeUndefined()
    expect(requests).toEqual(['/sanctum/csrf-cookie', '/api/v1/auth/session'])
    expect(requests.map((path) => new URL(path, 'https://another-public.example').origin))
      .toEqual(['https://another-public.example', 'https://another-public.example'])
    expect(requests.join(' ')).not.toContain('localhost:8001')
  })

  it('refreshes CSRF once and retries a 419 on the same relative API path', async () => {
    const requests = []
    let apiAttempts = 0
    httpClient.defaults.adapter = vi.fn(async (config) => {
      requests.push(config.url)
      if (config.url === '/api/v1/auth/login' && apiAttempts++ === 0) {
        throw { response: { status: 419, data: { message: 'CSRF expired.' } } }
      }

      return { config, data: { ok: true }, headers: {}, status: 200, statusText: 'OK' }
    })

    await expect(apiRequest({ method: 'post', url: '/api/v1/auth/login', data: {} }, { csrf: true }))
      .resolves.toMatchObject({ data: { ok: true } })
    expect(requests).toEqual([
      '/sanctum/csrf-cookie',
      '/api/v1/auth/login',
      '/sanctum/csrf-cookie',
      '/api/v1/auth/login',
    ])
  })

  it('normalizes a failed CSRF bootstrap request', async () => {
    httpClient.defaults.adapter = vi.fn(async () => {
      throw new Error('Network unavailable')
    })

    await expect(apiRequest({ method: 'post', url: '/api/v1/auth/login' }, { csrf: true }))
      .rejects.toMatchObject({ name: 'HttpClientError', status: 0 })
    expect(httpClient.defaults.adapter).toHaveBeenCalledOnce()
  })

  it('normalizes a failed request after the one allowed CSRF retry', async () => {
    const requests = []
    httpClient.defaults.adapter = vi.fn(async (config) => {
      requests.push(config.url)
      if (config.url === '/api/v1/auth/login') {
        throw { response: { status: requests.length === 2 ? 419 : 401, data: { message: 'Unauthorized.' } } }
      }

      return { config, data: {}, headers: {}, status: 204, statusText: 'No Content' }
    })

    await expect(apiRequest({ method: 'post', url: '/api/v1/auth/login' }, { csrf: true }))
      .rejects.toMatchObject({ name: 'HttpClientError', status: 401 })
    expect(requests).toEqual([
      '/sanctum/csrf-cookie', '/api/v1/auth/login', '/sanctum/csrf-cookie', '/api/v1/auth/login',
    ])
  })

  it('normalizes stable backend error payloads without secrets', () => {
    const error = normalizeHttpError({
      response: {
        status: 422,
        headers: { 'retry-after': '60' },
        data: {
          message: 'The given data was invalid.',
          code: 'recovery_link_invalid',
          errors: { email: ['Email is required.'] },
        },
      },
    })

    expect(error).toBeInstanceOf(HttpClientError)
    expect(error.status).toBe(422)
    expect(error.code).toBe('recovery_link_invalid')
    expect(error.retryAfter).toBe('60')
    expect(error.errors.email).toEqual(['Email is required.'])
  })

  it('sends the selected locale on API and CSRF requests', () => {
    i18n.global.locale.value = 'en'
    const interceptor = httpClient.interceptors.request.handlers.at(-1).fulfilled

    expect(interceptor({ headers: {} }).headers['Accept-Language']).toBe('en')
  })
})
