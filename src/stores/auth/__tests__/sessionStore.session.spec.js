import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('@/services/authService', () => ({
  getSession: vi.fn(),
  registerAccount: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  continueSession: vi.fn(),
  requestPasswordRecovery: vi.fn(),
  resetPassword: vi.fn(),
}))

const authService = await import('@/services/authService')
const { useSessionStore } = await import('../sessionStore')

describe('sessionStore session', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('bootstraps authenticated state once and clears on logout', async () => {
    authService.getSession.mockResolvedValue({
      user: { id: 1, email: 'person@example.com' },
      session: { idle_expires_at: 'soon', absolute_expires_at: 'later' },
    })
    authService.signOut.mockResolvedValue()

    const store = useSessionStore()
    await store.bootstrap()
    await store.bootstrap()

    expect(authService.getSession).toHaveBeenCalledTimes(1)
    expect(store.isAuthenticated).toBe(true)

    await store.logout()
    expect(store.isAuthenticated).toBe(false)
  })

  it('updates authoritative expiry on continuation', async () => {
    authService.continueSession.mockResolvedValue({ idle_expires_at: 'later', absolute_expires_at: 'absolute' })

    const store = useSessionStore()
    await store.continueCurrentSession()

    expect(store.session).toEqual({ idle_expires_at: 'later', absolute_expires_at: 'absolute' })
  })

  it('keeps the current session after a temporary continuation failure and allows retry', async () => {
    authService.continueSession.mockRejectedValueOnce({ status: 0 })
      .mockResolvedValueOnce({ idle_expires_at: 'later' })

    const store = useSessionStore()
    store.user = { id: 1 }
    store.session = { idle_expires_at: 'soon' }

    await expect(store.continueCurrentSession()).rejects.toEqual({ status: 0 })
    expect(store.isAuthenticated).toBe(true)
    expect(store.session.idle_expires_at).toBe('soon')
    expect(store.error.status).toBe(0)

    await store.continueCurrentSession()
    expect(store.session.idle_expires_at).toBe('later')
    expect(store.error).toBeNull()
  })

  it('clears expired session after the server rejects continuation', async () => {
    authService.continueSession.mockRejectedValue({ status: 401 })
    const store = useSessionStore()
    store.user = { id: 1 }

    await expect(store.continueCurrentSession()).rejects.toEqual({ status: 401 })
    expect(store.isAuthenticated).toBe(false)
  })

  it('shows a recoverable bootstrap error when the gateway is unavailable', async () => {
    authService.getSession.mockRejectedValueOnce({ status: 0 }).mockResolvedValueOnce({
      user: { id: 1 }, session: { idle_expires_at: 'later' },
    })
    const store = useSessionStore()

    await store.bootstrap()
    expect(store.error.status).toBe(0)
    expect(store.isAuthenticated).toBe(false)
    expect(store.bootstrapped).toBe(false)

    await store.bootstrap()
    expect(authService.getSession).toHaveBeenCalledTimes(2)
    expect(store.isAuthenticated).toBe(true)
    expect(store.bootstrapped).toBe(true)
    expect(store.error).toBeNull()
  })
})
