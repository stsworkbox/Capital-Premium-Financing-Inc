import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react'
import { authService } from '@/services/authService'
import type { User, LoginRequest, RegisterRequest } from '@/types'

interface AuthContextValue {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (data: LoginRequest) => Promise<User>
  register: (data: RegisterRequest) => Promise<void>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    try {
      const profile = await authService.getProfile()
      setUser(profile)
    } catch {
      setUser(null)
      sessionStorage.removeItem('access_token')
      sessionStorage.removeItem('refresh_token')
    }
  }, [])

  useEffect(() => {
    const token = sessionStorage.getItem('access_token')
    if (token) {
      refreshUser().finally(() => setIsLoading(false))
    } else {
      setIsLoading(false)
    }
  }, [refreshUser])

  const login = useCallback(async (data: LoginRequest) => {
    const tokens = await authService.login(data)
    sessionStorage.setItem('access_token', tokens.access_token)
    sessionStorage.setItem('refresh_token', tokens.refresh_token)
    if (data.remember_me) {
      sessionStorage.setItem('remember_me', 'true')
    }
    const profile = await authService.getProfile()
    setUser(profile)
    return profile
  }, [])

  const register = useCallback(async (data: RegisterRequest) => {
    await authService.register(data)
    // After registration, auto-login
    const tokens = await authService.login({
      email: data.email,
      password: data.password,
    })
    sessionStorage.setItem('access_token', tokens.access_token)
    sessionStorage.setItem('refresh_token', tokens.refresh_token)
    const profile = await authService.getProfile()
    setUser(profile)
  }, [])

  const logout = useCallback(async () => {
    await authService.logout()
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
