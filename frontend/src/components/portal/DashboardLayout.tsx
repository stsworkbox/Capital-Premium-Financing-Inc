import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { PortalProvider } from '@/context/PortalContext'
import PortalSidebar from './PortalSidebar'
import PortalTopNav from './PortalTopNav'

const pageTitles: Record<string, string> = {
  '/portal': 'Dashboard',
  '/portal/apply': 'Apply for a Loan',
  '/portal/applications': 'My Applications',
  '/portal/documents': 'My Documents',
  '/portal/messages': 'Messages',
  '/portal/notifications': 'Notifications',
  '/portal/support': 'Customer Support',
  '/portal/profile': 'My Profile',
  '/portal/settings': 'Settings',
}

function PortalShell() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const title = pageTitles[pathname] ?? 'Portal'

  return (
    <div className="flex min-h-screen bg-gray-50">
      <PortalSidebar
        mobileOpen={mobileMenuOpen}
        onMobileClose={() => setMobileMenuOpen(false)}
      />

      {/* Main content area — shifts right on desktop */}
      <div className="flex-1 flex flex-col min-w-0">
        <PortalTopNav
          onMobileMenuOpen={() => setMobileMenuOpen(true)}
          pageTitle={title}
        />
        <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default function DashboardLayout() {
  return (
    <PortalProvider>
      <PortalShell />
    </PortalProvider>
  )
}
