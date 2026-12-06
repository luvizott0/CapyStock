import axios from 'axios'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest'
  }
})

apiClient.interceptors.request.use((config) => {
  const token =
    localStorage.getItem('capystock_token') ||
    localStorage.getItem('capihouse_token')

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  const activeHouseholdId = localStorage.getItem('capystock_household_id')
  if (activeHouseholdId) {
    config.headers['X-Household-Id'] = activeHouseholdId
  }

  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('capystock_token')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default apiClient
