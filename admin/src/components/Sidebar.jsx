import { NavLink, useNavigate } from 'react-router-dom';
import { adminService } from '../services/adminService';
import emblem from '../../../shared/assets/aethrix-emblem.webp';
import {
  TbLayoutDashboard,
  TbShoppingCart,
  TbShirt,
  TbUsers,
  TbTag,
  TbChartLine,
  TbMessage,
  TbArrowLeft,
  TbDownload,
  TbX,
} from 'react-icons/tb';

const NAV_ITEMS = [
  { to: '/', icon: TbLayoutDashboard, label: 'Dashboard' },
  { to: '/orders', icon: TbShoppingCart, label: 'Orders' },
  { to: '/products', icon: TbShirt, label: 'Products' },
  { to: '/customers', icon: TbUsers, label: 'Customers' },
  { to: '/messages', icon: TbMessage, label: 'Messages' },
  { to: '/auto-import', icon: TbDownload, label: 'Auto Import' },
  { to: '/coupons', icon: TbTag, label: 'Coupons' },
  { to: '/analytics', icon: TbChartLine, label: 'Analytics' },
];

const SidebarContent = ({ onNavigate, onCloseMobile }) => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col h-full">
      <div
        className="h-[3px] w-full shrink-0"
        style={{ background: 'linear-gradient(90deg, #2D493B 0%, #A31C1B 100%)' }}
      />

      <div className="px-5 py-6 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={emblem}
            alt="AETHRIX"
            width="256"
            height="256"
            className="sym-emblem-mark w-10 h-10 shrink-0"
          />
          <div className="min-w-0">
            <div className="font-display text-2xl tracking-[0.2em] text-sym-ink leading-none">
              AETHRIX
            </div>
            <div className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#7cc09e] mt-1">
              Admin Console
            </div>
          </div>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden w-8 h-8 border border-white/20 flex items-center justify-center text-sym-ink hover:border-sym-crimson"
          >
            <TbX size={18} />
          </button>
        )}
      </div>

      <nav className="flex-1 py-4 overflow-y-auto" aria-label="Admin navigation">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-6 py-3 font-mono text-[11px] uppercase tracking-[0.14em] border-l-2 transition-colors ${
                isActive
                  ? 'bg-sym-forest/35 border-sym-crimson text-sym-ink font-bold'
                  : 'border-transparent text-sym-muted hover:text-sym-ink hover:bg-white/[0.04]'
              }`
            }
          >
            <item.icon className="text-base shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <button
          type="button"
          onClick={async () => {
            await adminService.logout();
            navigate('/login');
          }}
          className="w-full flex items-center justify-center gap-2 py-2.5 border border-white/15 hover:border-sym-crimson hover:bg-sym-crimson/15 font-mono text-[10px] uppercase tracking-[0.18em] text-sym-muted hover:text-sym-ink transition-colors"
        >
          <TbArrowLeft className="text-sm" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
};

const Sidebar = ({ mobileOpen = false, onCloseMobile }) => {
  return (
    <>
      {/* Desktop Rail */}
      <aside className="sidebar hidden lg:flex w-[236px] shrink-0 bg-sym-void border-r border-white/15 flex-col sticky top-0 h-screen no-print">
        <SidebarContent />
      </aside>

      {/* Mobile Overlay Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div className="fixed inset-0 bg-black/75" onClick={onCloseMobile} />
          <aside className="relative z-10 w-[260px] max-w-[82vw] h-full bg-sym-void border-r-2 border-sym-forest flex flex-col">
            <SidebarContent onNavigate={onCloseMobile} onCloseMobile={onCloseMobile} />
          </aside>
        </div>
      )}
    </>
  );
};

export default Sidebar;
