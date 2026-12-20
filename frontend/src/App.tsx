import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import CorporateHeader from '@/components/layout/CorporateHeader'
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
const ServicesPage       = lazy(() => import('@/pages/landing/ServicesPage'))
const ContactPage        = lazy(() => import('@/pages/landing/ContactPage'))
const PrivacyPage        = lazy(() => import('@/pages/landing/LegalPages').then(module => ({ default: module.PrivacyPage })))
const TermsPage          = lazy(() => import('@/pages/landing/LegalPages').then(module => ({ default: module.TermsPage })))

const LoginPage          = lazy(() => import('@/pages/auth/LoginPage'))
const RegisterPage       = lazy(() => import('@/pages/auth/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'))
const ResetPasswordPage  = lazy(() => import('@/pages/auth/ResetPasswordPage'))
const VerifyEmailPage    = lazy(() => import('@/pages/auth/VerifyEmailPage'))

const DashboardPage      = lazy(() => import('@/pages/portal/DashboardPage'))
const TransfersPage      = lazy(() => import('@/pages/portal/TransfersPage'))
const NotificationsPage  = lazy(() => import('@/pages/portal/NotificationsPage'))
const SupportPage        = lazy(() => import('@/pages/portal/SupportPage'))
const ProfilePage        = lazy(() => import('@/pages/portal/ProfilePage'))
const OnboardingPage     = lazy(() => import('@/pages/portal/OnboardingPage'))
const SettingsPage       = lazy(() => import('@/pages/portal/SettingsPage'))

const AdminDashboardPage         = lazy(() => import('@/pages/admin/AdminDashboardPage'))
const AdminApplicationsPage      = lazy(() => import('@/pages/admin/AdminApplicationsPage'))
const AdminApplicationDetailsPage = lazy(() => import('@/pages/admin/AdminApplicationDetailsPage'))
const AdminUsersPage             = lazy(() => import('@/pages/admin/AdminUsersPage'))
const AdminOnboardingPage        = lazy(() => import('@/pages/admin/AdminOnboardingPage'))
const AdminSettingsPage          = lazy(() => import('@/pages/admin/AdminSettingsPage'))
const AdminDemoBankingPage       = lazy(() => import('@/pages/admin/AdminDemoBankingPage'))
const AdminSupportPage           = lazy(() => import('@/pages/admin/AdminSupportPage'))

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
  if (user?.role !== 'admin') {
    return <Navigate to="/portal" replace />
  }
  return <AdminLayout />
}

// ─── App ─────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter><div className="ecosystem-shell"><CorporateHeader />
      <ToastProvider>
        <AuthProvider>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* ── Public landing ── */}
              <Route element={<PublicLayout />}>
                <Route index element={<HomePage />} />
                <Route path="/about"        element={<AboutPage />} />
                <Route path="/services"     element={<ServicesPage />} />
                <Route path="/contact"      element={<ContactPage />} />
                <Route path="/privacy"      element={<PrivacyPage />} />
                <Route path="/terms"        element={<TermsPage />} />
                <Route path="/loan-products" element={<Navigate to="/" replace />} />
                <Route path="/how-it-works" element={<Navigate to="/" replace />} />
                <Route path="/faq"          element={<Navigate to="/" replace />} />
                <Route path="/eligibility"  element={<Navigate to="/" replace />} />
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
                <Route path="transfers"     element={<TransfersPage />} />
                <Route path="apply"         element={<Navigate to="/portal" replace />} />
                <Route path="applications"  element={<Navigate to="/portal" replace />} />
                <Route path="documents"     element={<Navigate to="/portal" replace />} />
                <Route path="messages"      element={<Navigate to="/portal/support" replace />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="support"       element={<SupportPage />} />
                <Route path="profile"       element={<ProfilePage />} />
                <Route path="onboarding"    element={<OnboardingPage />} />
                <Route path="settings"      element={<SettingsPage />} />
              </Route>

              {/* ── Admin portal ── */}
              <Route path="/admin" element={<AdminGuard />}>
                <Route index                   element={<AdminDashboardPage />} />
                <Route path="applications"     element={<AdminApplicationsPage />} />
                <Route path="applications/:id" element={<AdminApplicationDetailsPage />} />
                <Route path="users"            element={<AdminUsersPage />} />
                <Route path="onboarding"       element={<AdminOnboardingPage />} />
                <Route path="demo-banking"     element={<AdminDemoBankingPage />} />
                <Route path="support"          element={<AdminSupportPage />} />
                <Route path="settings"         element={<AdminSettingsPage />} />
              </Route>

              {/* Legacy redirect */}
              <Route path="/dashboard" element={<Navigate to="/portal" replace />} />
              <Route path="*"          element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </ToastProvider>
    </div></BrowserRouter>
  )
}
