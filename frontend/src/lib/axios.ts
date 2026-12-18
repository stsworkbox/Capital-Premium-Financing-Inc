import axios from 'axios'

const apiBaseURL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'
const api = axios.create({
  baseURL: apiBaseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: false,
})

// Request interceptor: attach JWT
api.interceptors.request.use(
  (config) => {
    if (!['get','head','options'].includes((config.method ?? 'get').toLowerCase()) && /(?:^|\/)(?:transfers?|deposits?|withdrawals?|payments?)(?:\/|$)/i.test(config.url ?? '')) return Promise.reject(new Error('Banking operations are unavailable in this demonstration.'))
    const token = sessionStorage.getItem('access_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error),
)

// Response interceptor: handle 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config

    // Invalid credentials are an expected login-form response. Let the page
    // display its error instead of reloading the login route and clearing it.
    if (original?.url === '/auth/login') {
      return Promise.reject(error)
    }

    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true

      const refreshToken = sessionStorage.getItem('refresh_token')
      if (refreshToken) {
        try {
          const res = await axios.post(
            `${apiBaseURL}/auth/refresh`,
            { refresh_token: refreshToken },
          )
          const { access_token } = res.data
          sessionStorage.setItem('access_token', access_token)
          original.headers.Authorization = `Bearer ${access_token}`
          return api(original)
        } catch {
          sessionStorage.removeItem('access_token')
          sessionStorage.removeItem('refresh_token')
          window.location.href = '/auth/login'
        }
      } else {
        window.location.href = '/auth/login'
      }
    }

    return Promise.reject(error)
  },
)

export default api
