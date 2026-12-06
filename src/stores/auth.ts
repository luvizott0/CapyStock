import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import apiClient from '@/api/client'

export interface User {
  id: number
  name: string
  username: string
  email: string
  avatar_url?: string | null
  status: string
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const token = ref<string | null>(
    localStorage.getItem('capystock_token') ||
    localStorage.getItem('capihouse_token')
  )
  const isLoading = ref(false)

  const isAuthenticated = computed(() => !!token.value && !!user.value)
  const firstName = computed(() => {
    const raw = user.value?.name || user.value?.username || 'Morador'
    return raw.trim().split(' ')[0]
  })

  async function checkAuth() {
    if (!token.value) {
      user.value = null
      return false
    }

    try {
      isLoading.value = true
      const response = await apiClient.get('/auth/me')
      user.value = response.data
      return true
    } catch {
      clearAuth()
      return false
    } finally {
      isLoading.value = false
    }
  }

  async function login(loginInput: string, passwordInput: string) {
    isLoading.value = true
    try {
      const response = await apiClient.post('/auth/login', {
        login: loginInput,
        password: passwordInput,
        device_name: 'CapyStock PWA'
      })

      const newToken = response.data.token || response.data.access_token
      token.value = newToken
      localStorage.setItem('capystock_token', newToken)
      user.value = response.data.user

      return { success: true }
    } catch (err: any) {
      if (!err.response) {
        return {
          success: false,
          message: 'API da CapiHouse indisponível (verifique se o capihouse-api está rodando).'
        }
      }
      return {
        success: false,
        message: err.response?.data?.message || 'Credenciais inválidas.'
      }
    } finally {
      isLoading.value = false
    }
  }

  async function getDevUsers() {
    return apiClient.get('/auth/dev-users')
  }

  async function impersonate(userId: number) {
    isLoading.value = true
    try {
      const response = await apiClient.post('/auth/impersonate', { user_id: userId })
      const newToken = response.data.token || response.data.access_token
      token.value = newToken
      localStorage.setItem('capystock_token', newToken)
      user.value = response.data.user
      return { success: true }
    } catch (err: any) {
      return {
        success: false,
        message: err.response?.data?.message || 'Erro ao entrar com usuário de teste.'
      }
    } finally {
      isLoading.value = false
    }
  }

  function clearAuth() {
    token.value = null
    user.value = null
    localStorage.removeItem('capystock_token')
    localStorage.removeItem('capystock_household_id')
  }

  async function logout() {
    try {
      await apiClient.post('/auth/logout')
    } catch {
      // ignore
    } finally {
      clearAuth()
    }
  }

  return {
    user,
    token,
    isLoading,
    isAuthenticated,
    firstName,
    checkAuth,
    login,
    getDevUsers,
    impersonate,
    logout,
    clearAuth
  }
})
