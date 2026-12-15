import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import {
  continueSession as continueSessionRequest,
  getSession,
  registerAccount,
  requestPasswordRecovery,
  resetPassword,
  signIn,
  signOut,
  updateProfileName as updateProfileNameRequest,
  changeCurrentPassword as changeCurrentPasswordRequest,
} from '@/services/authService'

export const useSessionStore = defineStore('auth.session', () => {
  const user = shallowRef(null)
  const session = shallowRef(null)
  const bootstrapped = shallowRef(false)
  const loading = shallowRef(false)
  const error = shallowRef(null)

  const isAuthenticated = computed(() => Boolean(user.value))

  function applySession(payload) {
    user.value = payload.user
    session.value = payload.session
    error.value = null
    bootstrapped.value = true
  }

  function clearSession() {
    user.value = null
    session.value = null
  }

  async function bootstrap() {
    if (bootstrapped.value) {
      return
    }

    loading.value = true

    try {
      applySession(await getSession())
    } catch (requestError) {
      clearSession()
      const retryable = requestError.status === 0 || requestError.status >= 500
      error.value = retryable ? requestError : null
      bootstrapped.value = !retryable
    } finally {
      loading.value = false
    }
  }

  async function register(payload) {
    loading.value = true
    error.value = null

    try {
      return await registerAccount(payload)
    } catch (requestError) {
      error.value = requestError
      throw requestError
    } finally {
      loading.value = false
    }
  }

  async function login(payload) {
    loading.value = true
    error.value = null

    try {
      applySession(await signIn(payload))
    } catch (requestError) {
      error.value = requestError
      throw requestError
    } finally {
      loading.value = false
    }
  }

  async function logout() {
    loading.value = true

    try {
      await signOut()
    } finally {
      clearSession()
      loading.value = false
    }
  }

  async function updateProfileName(name) {
    const updatedUser = await updateProfileNameRequest(name)
    user.value = updatedUser
    return updatedUser
  }

  async function changeCurrentPassword(payload) {
    await changeCurrentPasswordRequest(payload)
  }

  async function continueCurrentSession() {
    error.value = null

    try {
      const nextSession = await continueSessionRequest()
      session.value = nextSession
    } catch (requestError) {
      error.value = requestError
      if (requestError.status === 401 || requestError.status === 419) {
        clearSession()
      }
      throw requestError
    }
  }

  return {
    user,
    session,
    bootstrapped,
    loading,
    error,
    isAuthenticated,
    bootstrap,
    register,
    login,
    logout,
    continueCurrentSession,
    updateProfileName,
    changeCurrentPassword,
    requestPasswordRecovery,
    resetPassword,
    clearSession,
  }
})
