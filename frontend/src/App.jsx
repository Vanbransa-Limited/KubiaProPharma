import React, { Suspense, lazy } from 'react';
import { ThemeProvider } from 'next-themes';
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ProtectedRoute from '@/components/ProtectedRoute';
import ScrollToTop from './components/ScrollToTop';

// Auth pages
const Login = lazy(() => import('@/pages/Login'));
const Register = lazy(() => import('@/pages/Register'));
const ForgotPassword = lazy(() => import('@/pages/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/ResetPassword'));

// App pages
import AppLayout from '@/components/layout/AppLayout';
import PlatformLayout from '@/components/layout/platform/PlatformLayout';
import WorkerDock from '@/components/layout/WorkerDock';
import { roleHome, isWorkerRole } from '@/lib/roles';
const Landing = lazy(() => import('@/pages/Landing'));
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const POS = lazy(() => import('@/pages/POS'));
const Products = lazy(() => import('@/pages/Products'));
const Inventory = lazy(() => import('@/pages/Inventory'));
const BulkStockUpdate = lazy(() => import('@/pages/BulkStockUpdate'));
const StockTake = lazy(() => import('@/pages/StockTake'));
const BatchTraceability = lazy(() => import('@/pages/BatchTraceability'));
const ShelfLabels = lazy(() => import('@/pages/ShelfLabels'));
const Sales = lazy(() => import('@/pages/Sales'));
const Returns = lazy(() => import('@/pages/Returns'));
const Discounts = lazy(() => import('@/pages/Discounts'));
const Purchases = lazy(() => import('@/pages/Purchases'));
const Customers = lazy(() => import('@/pages/Customers'));
const Suppliers = lazy(() => import('@/pages/Suppliers'));
const Reports = lazy(() => import('@/pages/Reports'));
const Alerts = lazy(() => import('@/pages/Alerts'));
const PrescriptionCheck = lazy(() => import('@/pages/PrescriptionCheck'));
const Prescriptions = lazy(() => import('@/pages/Prescriptions'));
const Hospitals = lazy(() => import('@/pages/Hospitals'));
const Expenses = lazy(() => import('@/pages/Expenses'));
const SupplierPayments = lazy(() => import('@/pages/SupplierPayments'));
const ControlledDrugs = lazy(() => import('@/pages/ControlledDrugs'));
const ControlledDrugReport = lazy(() => import('@/pages/ControlledDrugReport'));
const Shifts = lazy(() => import('@/pages/Shifts'));
const TaxReport = lazy(() => import('@/pages/TaxReport'));
const Settings = lazy(() => import('@/pages/Settings'));
const Staff = lazy(() => import('@/pages/Staff'));
const Finance = lazy(() => import('@/pages/Finance'));
const DemandForecasting = lazy(() => import('@/pages/DemandForecasting'));
const FileToPDF = lazy(() => import('@/pages/FileToPDF'));
const Pricing = lazy(() => import('@/pages/Pricing'));
const RevenueDashboard = lazy(() => import('@/pages/RevenueDashboard'));
const PlatformOverview = lazy(() => import('@/pages/PlatformOverview'));
const PlatformOrganizations = lazy(() => import('@/pages/PlatformOrganizations'));
const PlatformSupport = lazy(() => import('@/pages/PlatformSupport'));
const PlatformStaff = lazy(() => import('@/pages/PlatformStaff'));
const PlatformSettings = lazy(() => import('@/pages/PlatformSettings'));
const PlatformMarketers = lazy(() => import('@/pages/PlatformMarketers'));
const PlatformRevenue = lazy(() => import('@/pages/PlatformRevenue'));

const PageLoader = () => (
  <div className="fixed inset-0 flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
  </div>
);

const HomeRoute = () => {
  const { isAuthenticated, isPlatformUser, user } = useAuth();
  if (!isAuthenticated) return <Landing />;
  return <Navigate to={isPlatformUser ? "/platform" : roleHome(user?.role)} replace />;
};

const PlatformOnly = ({ children }) => {
  const { isPlatformUser } = useAuth();
  return isPlatformUser ? children : <Navigate to="/dashboard" replace />;
};

const TenantOnly = ({ children }) => {
  const { isPlatformUser } = useAuth();
  return isPlatformUser ? <Navigate to="/platform" replace /> : children;
};

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin, isPlatformUser, user } = useAuth();
  const isWorker = !isPlatformUser && isWorkerRole(user?.role);

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  return (
    <Suspense fallback={<PageLoader />}>
      {isWorker && <WorkerDock />}
      <Routes>
        <Route path="/" element={<HomeRoute />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
          <Route element={<PlatformOnly><PlatformLayout /></PlatformOnly>}>
            <Route path="/platform" element={<PlatformOverview />} />
            <Route path="/platform/organizations" element={<PlatformOrganizations />} />
            <Route path="/platform/support" element={<PlatformSupport />} />
            <Route path="/platform/revenue" element={<PlatformRevenue />} />
            <Route path="/platform/staff" element={<PlatformStaff />} />
            <Route path="/platform/marketers" element={<PlatformMarketers />} />
            <Route path="/platform/settings" element={<PlatformSettings />} />
          </Route>

          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<TenantOnly><Dashboard /></TenantOnly>} />
            <Route path="/products" element={<TenantOnly><Products /></TenantOnly>} />
            <Route path="/inventory" element={<TenantOnly><Inventory /></TenantOnly>} />
            <Route path="/bulk-stock-update" element={<TenantOnly><BulkStockUpdate /></TenantOnly>} />
            <Route path="/stock-take" element={<TenantOnly><StockTake /></TenantOnly>} />
            <Route path="/batch-traceability" element={<TenantOnly><BatchTraceability /></TenantOnly>} />
            <Route path="/shelf-labels" element={<TenantOnly><ShelfLabels /></TenantOnly>} />
            <Route path="/sales" element={<TenantOnly><Sales /></TenantOnly>} />
            <Route path="/returns" element={<TenantOnly><Returns /></TenantOnly>} />
            <Route path="/discounts" element={<TenantOnly><Discounts /></TenantOnly>} />
            <Route path="/purchases" element={<TenantOnly><Purchases /></TenantOnly>} />
            <Route path="/customers" element={<TenantOnly><Customers /></TenantOnly>} />
            <Route path="/suppliers" element={<TenantOnly><Suppliers /></TenantOnly>} />
            <Route path="/reports" element={<TenantOnly><Reports /></TenantOnly>} />
            <Route path="/alerts" element={<TenantOnly><Alerts /></TenantOnly>} />
            <Route path="/prescriptions" element={<TenantOnly><Prescriptions /></TenantOnly>} />
            <Route path="/hospitals" element={<TenantOnly><Hospitals /></TenantOnly>} />
            <Route path="/prescription-check" element={<TenantOnly><PrescriptionCheck /></TenantOnly>} />
            <Route path="/expenses" element={<TenantOnly><Expenses /></TenantOnly>} />
            <Route path="/supplier-payments" element={<TenantOnly><SupplierPayments /></TenantOnly>} />
            <Route path="/controlled-drugs" element={<TenantOnly><ControlledDrugs /></TenantOnly>} />
            <Route path="/controlled-drug-report" element={<TenantOnly><ControlledDrugReport /></TenantOnly>} />
            <Route path="/shifts" element={<TenantOnly><Shifts /></TenantOnly>} />
            <Route path="/tax-report" element={<TenantOnly><TaxReport /></TenantOnly>} />
            <Route path="/settings" element={<TenantOnly><Settings /></TenantOnly>} />
            <Route path="/staff" element={<TenantOnly><Staff /></TenantOnly>} />
            <Route path="/demand-forecasting" element={<TenantOnly><DemandForecasting /></TenantOnly>} />
            <Route path="/file-to-pdf" element={<TenantOnly><FileToPDF /></TenantOnly>} />
            {/* Billing moved into Settings; old links keep working. */}
            <Route path="/billing" element={<Navigate to="/settings?s=plan" replace />} />
            <Route path="/revenue-dashboard" element={<TenantOnly><RevenueDashboard /></TenantOnly>} />
            <Route path="/finance" element={<TenantOnly><Finance /></TenantOnly>} />
          </Route>
          <Route path="/pos" element={<TenantOnly><POS /></TenantOnly>} />
          {/* OTC Sales merged into the single POS register. */}
          <Route path="/otc-sales" element={<Navigate to="/pos" replace />} />
        </Route>

        <Route path="*" element={<PageNotFound />} />
      </Routes>
    </Suspense>
  );
};

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
      <AuthProvider>
        <QueryClientProvider client={queryClientInstance}>
          <Router>
            <ScrollToTop />
            <AuthenticatedApp />
          </Router>
          <Toaster />
        </QueryClientProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
