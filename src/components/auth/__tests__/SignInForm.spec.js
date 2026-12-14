import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import SignInForm from '../SignInForm.vue'

const { login, push, route, store } = vi.hoisted(() => {
  const login = vi.fn()
  return {
    login,
    push: vi.fn(),
    route: { query: {} },
    store: { loading: false, login, bootstrap: vi.fn(), isAuthenticated: false, bootstrapped: true, error: null },
  }
})

vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ push }),
}))

vi.mock('@/stores/auth/sessionStore', () => ({
  useSessionStore: () => store,
}))

const stubs = {
  RouterLink: RouterLinkStub,
  ElForm: {
    props: ['labelPosition'],
    methods: {
      validate: () => Promise.resolve(true),
    },
    template: '<form :label-position="labelPosition"><slot /></form>',
  },
  ElFormItem: {
    props: ['label'],
    template: '<label><span>{{ label }}</span><slot /></label>',
  },
  ElInput: {
    props: ['modelValue'],
    template: '<input :value="modelValue" />',
  },
  ElButton: {
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>',
  },
  ElAlert: {
    props: ['title'],
    template: '<div role="alert">{{ title }}</div>',
  },
}

describe('SignInForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    route.query = {}
    push.mockResolvedValue(undefined)
    login.mockResolvedValue(undefined)
    store.bootstrapped = true
    store.isAuthenticated = false
    store.error = null
  })

  it('uses Element Plus top-label form and account links', () => {
    const wrapper = mount(SignInForm, { global: { stubs } })

    expect(wrapper.get('form').attributes('label-position')).toBe('top')
    expect(wrapper.text()).toContain('E-mail')
    expect(wrapper.text()).toContain('Senha')
    expect(wrapper.text()).toContain('Esqueceu sua senha?')
    expect(wrapper.text()).toContain('Criar conta')
    expect(wrapper.text()).toContain('Reenviar link de ativação')
  })

  it('shows activation guidance for an inactive account response', async () => {
    login.mockRejectedValueOnce({ code: 'account_inactive', status: 403 })
    const wrapper = mount(SignInForm, { global: { stubs } })
    wrapper.vm.form.email = 'person@example.com'
    wrapper.vm.form.password = 'correct horse battery staple'
    await wrapper.vm.submit()

    expect(wrapper.text()).toContain('Sua conta está inativa')
    expect(wrapper.text()).toContain('Reenviar link de ativação')
  })

  it('shows a recoverable connection error and retains focusable form controls', async () => {
    login.mockRejectedValueOnce({ status: 0 })
    const wrapper = mount(SignInForm, { global: { stubs } })
    wrapper.vm.form.email = 'person@example.com'
    wrapper.vm.form.password = 'password'
    await wrapper.vm.submit()

    expect(wrapper.get('[role="alert"]').text()).toContain('Confira sua conexão')
    expect(wrapper.findAll('input')).toHaveLength(2)
    expect(push).not.toHaveBeenCalled()
  })

  it('shows a bootstrap connection error and retries the existing session', async () => {
    store.bootstrapped = false
    store.error = { status: 0 }
    route.query = { redirect: '/app/transactions?q=rent%2Futilities' }
    store.bootstrap.mockImplementationOnce(async () => {
      store.bootstrapped = true
      store.isAuthenticated = true
      store.error = null
    })
    const wrapper = mount(SignInForm, { global: { stubs } })

    expect(wrapper.get('[role="alert"]').text()).toContain('Confira sua conexão')
    await wrapper.findAll('button')[0].trigger('click')

    expect(store.bootstrap).toHaveBeenCalledOnce()
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith('/app/transactions?q=rent%2Futilities'))
  })

  it('shows the latest sign-in error after an expiry notice', async () => {
    route.query = { expired: '1' }
    login.mockRejectedValueOnce({ status: 401 })
    const wrapper = mount(SignInForm, { global: { stubs } })
    expect(wrapper.get('[role="alert"]').text()).toContain('sessão expirou')

    wrapper.vm.form.email = 'person@example.com'
    wrapper.vm.form.password = 'wrong password'
    await wrapper.vm.submit()

    expect(wrapper.get('[role="alert"]').text()).toContain('E-mail ou senha incorretos')
    expect(wrapper.get('[role="alert"]').text()).not.toContain('sessão expirou')
  })

  it.each([
    'https://attacker.example/path',
    '//attacker.example/path',
    '/%2f%2fattacker.example/path',
    '/\\attacker.example/path',
    'https://stale.ngrok-free.app/app',
  ])('rejects hostile return path %s', async (redirect) => {
    route.query = { redirect }
    const wrapper = mount(SignInForm, { global: { stubs } })
    wrapper.vm.form.email = 'person@example.com'
    wrapper.vm.form.password = 'password'
    await wrapper.vm.submit()

    expect(push).toHaveBeenCalledWith({ name: 'dashboard' })
  })

  it('returns to the requested internal route after sign in', async () => {
    route.query = { redirect: '/app/reports?period=month&q=rent%2Futilities' }
    const wrapper = mount(SignInForm, { global: { stubs } })
    wrapper.vm.form.email = 'person@example.com'
    wrapper.vm.form.password = 'password'
    await wrapper.vm.submit()

    expect(push).toHaveBeenCalledWith('/app/reports?period=month&q=rent%2Futilities')
  })
})
