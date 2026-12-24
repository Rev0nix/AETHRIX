import { useEffect, useState } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { TbMenu2 } from 'react-icons/tb';
import Sidebar from './components/Sidebar';
import { adminService } from './services/adminService';
import emblem from '../../shared/assets/aethrix-emblem.webp';

const AdminLayout = () => {
  const [authState, setAuthState] = useState({ loading: true, isAdmin: false });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = adminService.subscribeAdminAuth((state) => {
      setAuthState({ loading: state.loading, isAdmin: state.isAdmin });
    });
    return () => unsubscribe();
  }, []);

  if (authState.loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-sym-void text-sym-muted font-mono text-xs uppercase tracking-[0.2em]">
        <div className="w-8 h-8 border-2 border-sym-forest border-t-sym-crimson animate-spin" />
        <span>Verifying admin session...</span>
      </div>
    );
  }

  if (!authState.isAdmin) return <Navigate to="/login" replace />;

  return (
    <div className="flex min-h-screen bg-sym-charcoal text-sym-ink overflow-x-hidden">
      <Sidebar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Admin Header */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-sym-void border-b border-white/15 no-print">
          <div className="flex items-center gap-2.5">
            <img
              src={emblem}
              alt="AETHRIX"
              width="256"
              height="256"
              className="sym-emblem-mark w-7 h-7 shrink-0"
            />
            <span className="font-display text-xl tracking-[0.2em]">AETHRIX</span>
            <span className="sym-badge sym-badge-forest">Admin</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            className="w-9 h-9 border border-white/20 flex items-center justify-center text-sym-ink hover:border-sym-crimson"
          >
            <TbMenu2 size={20} />
          </button>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-10 bg-sym-charcoal">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
