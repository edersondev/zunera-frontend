import axios from 'axios'
import { i18n } from '@/i18n'

export class HttpClientError extends Error {
  constructor(message, { status = 0, code = null, errors = {}, retryAfter = null, payload = null } = {}) {
    super(message)
    this.name = 'HttpClientError'
    this.status = status
    this.code = code
    this.errors = errors
    this.retryAfter = retryAfter
    // Typed error bodies (for example the credit-card over-limit confirmation)
    // keep their extra fields so callers never parse the message text.
    this.payload = payload
  }
}

export const httpClient = axios.create({
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
})

httpClient.interceptors.request.use((config) => {
  config.headers['Accept-Language'] = i18n.global.locale.value
  return config
})

let csrfPromise = null

export async function refreshCsrfCookie() {
  csrfPromise ??= httpClient.get('/sanctum/csrf-cookie').finally(() => {
    csrfPromise = null
  })

  return csrfPromise
}

export function normalizeHttpError(error) {
  const response = error?.response
  const data = response?.data ?? {}

  return new HttpClientError(data.message ?? 'Request failed.', {
    status: response?.status ?? 0,
    code: data.code ?? null,
    errors: data.errors ?? {},
    retryAfter: response?.headers?.['retry-after'] ?? null,
    payload: data,
  })
}

export async function apiRequest(config, { csrf = false } = {}) {
  try {
    if (csrf) {
      await refreshCsrfCookie()
    }

    try {
      return await httpClient.request(config)
    } catch (error) {
      if (!csrf || error?.response?.status !== 419) {
        throw error
      }

      await refreshCsrfCookie()
      return await httpClient.request(config)
    }
  } catch (error) {
    throw normalizeHttpError(error)
  }
}
