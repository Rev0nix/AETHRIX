import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import AdminLogin from './AdminLogin';

// Route-level code splitting for authenticated admin pages
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Orders = lazy(() => import('./pages/Orders'));
const Products = lazy(() => import('./pages/Products'));
const Customers = lazy(() => import('./pages/Customers'));
const Coupons = lazy(() => import('./pages/Coupons'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Messages = lazy(() => import('./pages/Messages'));
const AutoImport = lazy(() => import('./pages/AutoImport'));
const OrderDetails = lazy(() => import('./pages/OrderDetails'));
const Invoice = lazy(() => import('./pages/Invoice'));

const AdminFallback = () => (
  <div
    className="min-h-[60vh] flex flex-col items-center justify-center gap-4 text-sym-muted font-mono text-xs uppercase tracking-[0.2em]"
    role="status"
    aria-label="Loading module"
  >
    <div className="w-8 h-8 border-2 border-sym-forest border-t-sym-crimson animate-spin" />
    <span>Loading module...</span>
  </div>
);

function App() {
  return (
    <Suspense fallback={<AdminFallback />}>
      <Routes>
        <Route path="/login" element={<AdminLogin />} />
        <Route element={<AdminLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/products" element={<Products />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/coupons" element={<Coupons />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/auto-import" element={<AutoImport />} />
          <Route path="/orders/:id" element={<OrderDetails />} />
          <Route path="/invoice/:id" element={<Invoice />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default App;
