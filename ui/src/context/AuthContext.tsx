import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  api,
  clearStoredAuth,
  getStoredToken,
  getStoredUserJson,
  registerUnauthorizedHandler,
  setStoredAuth,
} from '@/lib/api'
import type { User } from '@/types/pos'

interface AuthContextValue {
  user: User | null
  loading: boolean
  isAdmin: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const raw = getStoredUserJson()
    if (!raw) return null
    try {
      return JSON.parse(raw) as User
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState<boolean>(() => Boolean(getStoredToken()))

  const resetAuth = useCallback(() => {
    clearStoredAuth()
    setUser(null)
  }, [])

  useEffect(() => {
    registerUnauthorizedHandler(resetAuth)
  }, [resetAuth])

  useEffect(() => {
    const token = getStoredToken()
    if (!token) {
      setLoading(false)
      return
    }

    api
      .get<{ data: User }>('/auth/me')
      .then((res) => {
        setUser(res.data.data)
        setStoredAuth(token, JSON.stringify(res.data.data))
      })
      .catch(() => {
        resetAuth()
      })
      .finally(() => {
        setLoading(false)
      })
  }, [resetAuth])

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const response = await api.post<{ token: string; user: User }>('/auth/login', {
      email,
      password,
    })
    const { token, user: loggedInUser } = response.data
    setStoredAuth(token, JSON.stringify(loggedInUser))
    setUser(loggedInUser)
    return loggedInUser
  }, [])

  const logout = useCallback(async (): Promise<void> => {
    try {
      if (getStoredToken()) {
        await api.post('/auth/logout')
      }
    } finally {
      resetAuth()
    }
  }, [resetAuth])

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin: user?.role === 'admin',
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
