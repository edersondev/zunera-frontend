import { useSessionStore } from '@/stores/auth/sessionStore'

export function safeReturnRoute(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) {
    return { name: 'dashboard' }
  }

  const pathname = value.split(/[?#]/, 1)[0]
  if (value.includes('\\') || [...value].some((character) => character.codePointAt(0) < 32)
    || /%(?:2f|5c|00|0[0-9a-f]|1[0-9a-f])/i.test(pathname)) {
    return { name: 'dashboard' }
  }

  try {
    if (new URL(value, 'http://local.invalid').origin !== 'http://local.invalid') {
      return { name: 'dashboard' }
    }
  } catch {
    return { name: 'dashboard' }
  }

  return value
}

export async function authGuard(to) {
  const sessionStore = useSessionStore()

  await sessionStore.bootstrap()

  if (to.meta.requiresAuth && !sessionStore.isAuthenticated) {
    return {
      name: 'sign-in',
      query: { redirect: to.fullPath },
    }
  }

  if (to.meta.guestOnly && sessionStore.isAuthenticated) {
    return { name: 'dashboard' }
  }

  return true
}
