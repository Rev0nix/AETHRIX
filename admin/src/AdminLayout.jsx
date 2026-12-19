import { useEffect, useState } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import { adminService } from './services/adminService';

const AdminLayout = () => {
  const [authState, setAuthState] = useState({ loading: true, isAdmin: false });

  useEffect(() => {
    const unsubscribe = adminService.subscribeAdminAuth((state) => {
      setAuthState({ loading: state.loading, isAdmin: state.isAdmin });
    });
    return () => unsubscribe();
  }, []);

  if (authState.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-base-black text-white/50 text-sm">
        Verifying admin session...
      </div>
    );
  }

  if (!authState.isAdmin) return <Navigate to="/login" replace />;

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 p-10 bg-base-black">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
