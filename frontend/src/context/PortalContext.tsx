import { createContext, useContext, useState, type ReactNode } from 'react'

interface PortalContextValue {
  sidebarCollapsed: boolean
  setSidebarCollapsed: (v: boolean) => void
  darkMode: boolean
  toggleDarkMode: () => void
  notificationCount: number
  messageCount: number
}

const PortalContext = createContext<PortalContextValue | null>(null)

export function PortalProvider({ children }: { children: ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [darkMode, setDarkMode] = useState(false)

  return (
    <PortalContext.Provider
      value={{
        sidebarCollapsed,
        setSidebarCollapsed,
        darkMode,
        toggleDarkMode: () => setDarkMode((v) => !v),
        notificationCount: 0,
        messageCount: 0,
      }}
    >
      {children}
    </PortalContext.Provider>
  )
}

export function usePortal() {
  const ctx = useContext(PortalContext)
  if (!ctx) throw new Error('usePortal must be used within PortalProvider')
  return ctx
}
