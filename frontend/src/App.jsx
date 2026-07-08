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
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';

// App pages
import AppLayout from '@/components/layout/AppLayout';
import Landing from '@/pages/Landing';
import Dashboard from '@/pages/Dashboard';
import POS from '@/pages/POS';
import OTCSales from '@/pages/OTCSales';
import Products from '@/pages/Products';
import Inventory from '@/pages/Inventory';
import BulkStockUpdate from '@/pages/BulkStockUpdate';
import StockTake from '@/pages/StockTake';
import BatchTraceability from '@/pages/BatchTraceability';
import ShelfLabels from '@/pages/ShelfLabels';
import Sales from '@/pages/Sales';
import Returns from '@/pages/Returns';
import Discounts from '@/pages/Discounts';
import Purchases from '@/pages/Purchases';
import Customers from '@/pages/Customers';
import Suppliers from '@/pages/Suppliers';
import Reports from '@/pages/Reports';
import Alerts from '@/pages/Alerts';
import PrescriptionCheck from '@/pages/PrescriptionCheck';
import Prescriptions from '@/pages/Prescriptions';
import Hospitals from '@/pages/Hospitals';
import Expenses from '@/pages/Expenses';
import SupplierPayments from '@/pages/SupplierPayments';
import ControlledDrugs from '@/pages/ControlledDrugs';
import ControlledDrugReport from '@/pages/ControlledDrugReport';
import Shifts from '@/pages/Shifts';
import TaxReport from '@/pages/TaxReport';
import Settings from '@/pages/Settings';
import DemandForecasting from '@/pages/DemandForecasting';
import FileToPDF from '@/pages/FileToPDF';
import Pricing from '@/pages/Pricing';
import Billing from '@/pages/Billing';
import RevenueDashboard from '@/pages/RevenueDashboard';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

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
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/products" element={<Products />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/bulk-stock-update" element={<BulkStockUpdate />} />
          <Route path="/stock-take" element={<StockTake />} />
          <Route path="/batch-traceability" element={<BatchTraceability />} />
          <Route path="/shelf-labels" element={<ShelfLabels />} />
          <Route path="/sales" element={<Sales />} />
          <Route path="/returns" element={<Returns />} />
          <Route path="/discounts" element={<Discounts />} />
          <Route path="/purchases" element={<Purchases />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/suppliers" element={<Suppliers />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/prescriptions" element={<Prescriptions />} />
          <Route path="/hospitals" element={<Hospitals />} />
          <Route path="/prescription-check" element={<PrescriptionCheck />} />
          <Route path="/expenses" element={<Expenses />} />
          <Route path="/supplier-payments" element={<SupplierPayments />} />
          <Route path="/controlled-drugs" element={<ControlledDrugs />} />
          <Route path="/controlled-drug-report" element={<ControlledDrugReport />} />
          <Route path="/shifts" element={<Shifts />} />
          <Route path="/tax-report" element={<TaxReport />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/demand-forecasting" element={<DemandForecasting />} />
          <Route path="/file-to-pdf" element={<FileToPDF />} />
          <Route path="/billing" element={<Billing />} />
          <Route path="/revenue-dashboard" element={<RevenueDashboard />} />
        </Route>
        <Route path="/pos" element={<POS />} />
        <Route path="/otc-sales" element={<OTCSales />} />
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App