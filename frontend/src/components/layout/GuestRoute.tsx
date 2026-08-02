import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import LoadingSpinner from '@/components/ui/LoadingSpinner'

/** Wraps auth routes — redirects authenticated users to their destination based on role */
export default function GuestRoute() {
  const { isAuthenticated, isLoading, user } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (isAuthenticated) {
    const dest = user?.role === 'admin' || user?.role === 'advisor' ? '/admin' : '/portal'
    return <Navigate to={dest} replace />
  }

  return <Outlet />
}
