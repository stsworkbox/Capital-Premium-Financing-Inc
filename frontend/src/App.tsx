import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Suspense, lazy } from 'react'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { ToastProvider } from '@/components/ui/Toast'
import LoadingSpinner from '@/components/ui/LoadingSpinner'

// ─── Layouts (small, eagerly loaded) ─────────────────────────────────────────
import PublicLayout from '@/components/layout/PublicLayout'
import AuthLayout from '@/components/layout/AuthLayout'
import ProtectedRoute from '@/components/layout/ProtectedRoute'
import GuestRoute from '@/components/layout/GuestRoute'
import DashboardLayout from '@/components/portal/DashboardLayout'
import AdminLayout from '@/components/admin/AdminLayout'

// ─── Eagerly loaded landing (above-the-fold critical path) ───────────────────
import HomePage from '@/pages/landing/HomePage'

// ─── Lazy-loaded pages ───────────────────────────────────────────────────────
const AboutPage          = lazy(() => import('@/pages/landing/AboutPage'))
const LoanProductsPage   = lazy(() => import('@/pages/landing/LoanProductsPage'))
const HowItWorksPage     = lazy(() => import('@/pages/landing/HowItWorksPage'))
const FAQPage            = lazy(() => import('@/pages/landing/FAQPage'))
const ContactPage        = lazy(() => import('@/pages/landing/ContactPage'))
const EligibilityPage    = lazy(() => import('@/pages/landing/EligibilityPage'))

const LoginPage          = lazy(() => import('@/pages/auth/LoginPage'))
const RegisterPage       = lazy(() => import('@/pages/auth/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'))
const ResetPasswordPage  = lazy(() => import('@/pages/auth/ResetPasswordPage'))
const VerifyEmailPage    = lazy(() => import('@/pages/auth/VerifyEmailPage'))

const DashboardPage      = lazy(() => import('@/pages/portal/DashboardPage'))
const ApplyPage          = lazy(() => import('@/pages/portal/ApplyPage'))
const ApplicationsPage   = lazy(() => import('@/pages/portal/ApplicationsPage'))
const DocumentsPage      = lazy(() => import('@/pages/portal/DocumentsPage'))
const MessagesPage       = lazy(() => import('@/pages/portal/MessagesPage'))
const NotificationsPage  = lazy(() => import('@/pages/portal/NotificationsPage'))
const ProfilePage        = lazy(() => import('@/pages/portal/ProfilePage'))
const SettingsPage       = lazy(() => import('@/pages/portal/SettingsPage'))

const AdminDashboardPage         = lazy(() => import('@/pages/admin/AdminDashboardPage'))
const AdminApplicationsPage      = lazy(() => import('@/pages/admin/AdminApplicationsPage'))
const AdminApplicationDetailsPage = lazy(() => import('@/pages/admin/AdminApplicationDetailsPage'))
const AdminUsersPage             = lazy(() => import('@/pages/admin/AdminUsersPage'))
const AdminSettingsPage          = lazy(() => import('@/pages/admin/AdminSettingsPage'))

// ─── Suspense fallback ────────────────────────────────────────────────────────
function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <LoadingSpinner size="lg" label="Loading…" />
    </div>
  )
}

// ─── Admin guard ──────────────────────────────────────────────────────────────
function AdminGuard() {
  const { isAuthenticated, isLoading, user } = useAuth()
  if (isLoading) return <PageLoader />
  if (!isAuthenticated) return <Navigate to="/auth/login" replace />
  if (user?.role !== 'admin' && user?.role !== 'advisor') {
    return <Navigate to="/portal" replace />
  }
  return <AdminLayout />
}

// ─── App ─────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* ── Public landing ── */}
              <Route element={<PublicLayout />}>
                <Route index element={<HomePage />} />
                <Route path="/about"        element={<AboutPage />} />
                <Route path="/loan-products" element={<LoanProductsPage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/faq"          element={<FAQPage />} />
                <Route path="/contact"      element={<ContactPage />} />
                <Route path="/eligibility"  element={<EligibilityPage />} />
              </Route>

              {/* ── Auth (guest-only) ── */}
              <Route element={<GuestRoute />}>
                <Route element={<AuthLayout />}>
                  <Route path="/auth/login"            element={<LoginPage />} />
                  <Route path="/auth/register"         element={<RegisterPage />} />
                  <Route path="/auth/forgot-password"  element={<ForgotPasswordPage />} />
                  <Route path="/auth/reset-password"   element={<ResetPasswordPage />} />
                </Route>
              </Route>

              {/* Verify email — accessible regardless of auth state */}
              <Route path="/auth/verify-email" element={<VerifyEmailPage />} />

              {/* ── Customer portal ── */}
              <Route path="/portal" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
                <Route index            element={<DashboardPage />} />
                <Route path="apply"         element={<ApplyPage />} />
                <Route path="applications"  element={<ApplicationsPage />} />
                <Route path="documents"     element={<DocumentsPage />} />
                <Route path="messages"      element={<MessagesPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="profile"       element={<ProfilePage />} />
                <Route path="settings"      element={<SettingsPage />} />
              </Route>

              {/* ── Admin portal ── */}
              <Route path="/admin" element={<AdminGuard />}>
                <Route index                   element={<AdminDashboardPage />} />
                <Route path="applications"     element={<AdminApplicationsPage />} />
                <Route path="applications/:id" element={<AdminApplicationDetailsPage />} />
                <Route path="users"            element={<AdminUsersPage />} />
                <Route path="settings"         element={<AdminSettingsPage />} />
              </Route>

              {/* Legacy redirect */}
              <Route path="/dashboard" element={<Navigate to="/portal" replace />} />
              <Route path="*"          element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
