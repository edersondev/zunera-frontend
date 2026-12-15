<script setup>
import { computed, reactive, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AuthFormAlert from './AuthFormAlert.vue'
import { useSessionStore } from '@/stores/auth/sessionStore'
import { safeReturnRoute } from '@/router/authGuard'
import { useI18n } from 'vue-i18n'

const route = useRoute()
const router = useRouter()
const sessionStore = useSessionStore()
const { t } = useI18n()
const formRef = shallowRef(null)
const serverError = shallowRef(null)
const form = reactive({
  email: '',
  password: '',
})
const rules = computed(() => ({
  email: [
    { required: true, message: t('auth.emailRequired'), trigger: 'blur' },
    { type: 'email', message: t('auth.emailInvalid'), trigger: 'blur' },
  ],
  password: [{ required: true, message: t('auth.passwordRequired'), trigger: 'blur' }],
}))

const activeError = computed(() => serverError.value ?? (!sessionStore.bootstrapped ? sessionStore.error : null))

const alertMessage = computed(() => {
  if (activeError.value?.status === 429) {
    return t('auth.tooManyAttempts')
  }

  if (activeError.value?.status === 401) {
    return t('auth.invalidCredentials')
  }

  if (activeError.value?.code === 'account_inactive') {
    return t('auth.accountInactive')
  }

  if (activeError.value && (activeError.value.status === 0 || activeError.value.status >= 500)) {
    return t('auth.connectionUnavailable')
  }

  return activeError.value?.message ?? (route.query.expired ? t('auth.sessionExpired') : '')
})

async function retryBootstrap() {
  await sessionStore.bootstrap()
  if (sessionStore.isAuthenticated) {
    await router.push(safeReturnRoute(route.query.redirect))
  }
}

async function submit() {
  serverError.value = null
  await formRef.value?.validate()

  try {
    await sessionStore.login({ ...form })
    form.password = ''
    await router.push(safeReturnRoute(route.query.redirect))
  } catch (error) {
    form.password = ''
    serverError.value = error
  }
}
</script>

<template>
  <AuthFormAlert :message="alertMessage" :type="route.query.expired && !activeError ? 'warning' : 'error'" />
  <ElButton
    v-if="!sessionStore.bootstrapped && sessionStore.error"
    class="bootstrap-retry"
    :loading="sessionStore.loading"
    @click="retryBootstrap"
  >{{ t('common.retry') }}</ElButton>
  <RouterLink
    v-if="serverError?.code === 'account_inactive'"
    class="auth-link activation-link"
    :to="{ name: 'activate-account', query: { email: form.email } }"
  >{{ t('auth.resendActivation') }}</RouterLink>
  <ElForm ref="formRef" :model="form" :rules="rules" label-position="top" @submit.prevent="submit">
    <ElFormItem :label="t('common.email')" prop="email" :error="serverError?.errors?.email?.[0]">
      <ElInput v-model="form.email" name="email" autocomplete="email" />
    </ElFormItem>
    <ElFormItem :label="t('common.password')" prop="password">
      <ElInput
        v-model="form.password"
        name="password"
        type="password"
        autocomplete="current-password"
        show-password
      />
    </ElFormItem>
    <ElButton class="auth-submit" native-type="submit" type="primary" :loading="sessionStore.loading">
      {{ t('common.signIn') }}
    </ElButton>
  </ElForm>
  <nav class="form-links" :aria-label="t('auth.accountOptions')">
    <RouterLink class="auth-link" :to="{ name: 'forgot-password' }">{{ t('auth.forgotPassword') }}</RouterLink>
    <RouterLink class="auth-link" :to="{ name: 'register' }">{{ t('auth.createAccount') }}</RouterLink>
    <RouterLink class="auth-link" :to="{ name: 'activate-account' }">{{ t('auth.resendActivation') }}</RouterLink>
  </nav>
</template>

<style scoped>
.auth-submit {
  width: 100%;
  min-height: 44px;
}

.bootstrap-retry {
  margin-bottom: 16px;
}

.form-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 16px;
  margin-top: 20px;
  font-size: 14px;
  line-height: 20px;
}

.activation-link {
  display: inline-block;
  margin-bottom: 16px;
}
</style>
