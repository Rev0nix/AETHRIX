import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import logo from '../../../../shared/assets/aethrix-logo.webp';
import logo2x from '../../../../shared/assets/aethrix-logo-2x.webp';
import {
  TbHeart,
  TbShoppingBag,
  TbMenu2,
  TbX,
  TbSearch,
  TbChevronDown,
} from 'react-icons/tb';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../hooks/useCart';
import { useWishlist } from '../../context/WishlistContext';
import SearchBar from '../SearchBar';
import SearchDrawer from '../SearchDrawer/SearchDrawer';
import { categories } from '../../data/staticContent';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/shop', label: 'Shop' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
  { to: '/track-order', label: 'Track' },
];

const Navbar = () => {
  const { user, isAuthenticated } = useAuth();
  const { itemCount } = useCart();
  const { wishlist } = useWishlist();
  const location = useLocation();

  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [showCategories, setShowCategories] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setShowCategories(false);
  }, [location.pathname, location.search]);

  return (
    <>
      <nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-200 ${
          scrolled ? 'sym-navbar-scrolled' : 'sym-navbar-base'
        }`}
        aria-label="Primary navigation"
      >
        {/* Thin crimson symbiote pulse accent bar */}
        <div
          className="h-[2px] w-full"
          style={{
            background: 'linear-gradient(90deg, #2D493B 0%, #2D493B 55%, #A31C1B 82%, #171717 100%)',
          }}
        />

        <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 xl:px-8 h-[68px] flex items-center justify-between gap-4">
          {/* LEFT: Logo */}
          <Link to="/" className="flex items-center shrink-0 group py-1" aria-label="AETHRIX Home">
            <img
              src={logo}
              srcSet={`${logo} 1x, ${logo2x} 2x`}
              alt="AETHRIX"
              width="640"
              height="212"
              className="sym-logo-mark h-9 sm:h-11 w-auto shrink-0 transition-transform duration-200 group-hover:scale-[1.02]"
            />
          </Link>

          {/* CENTER: Desktop Links */}
          <ul className="hidden xl:flex items-center justify-center gap-6 2xl:gap-8 flex-1 min-w-0 mx-4 list-none">
            {NAV_LINKS.map((link) => {
              const isActive = location.pathname === link.to;
              return (
                <li key={link.to} className="shrink-0">
                  <Link
                    to={link.to}
                    className={`font-mono text-[11px] tracking-[0.18em] uppercase pb-1 border-b-2 transition-colors whitespace-nowrap ${
                      isActive
                        ? 'text-sym-ink border-sym-crimson'
                        : 'text-sym-muted border-transparent hover:text-sym-ink hover:border-sym-forest'
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}

            <li
              className="relative shrink-0"
              onMouseEnter={() => setShowCategories(true)}
              onMouseLeave={() => setShowCategories(false)}
            >
              <button
                type="button"
                aria-expanded={showCategories}
                onClick={() => setShowCategories((prev) => !prev)}
                className="font-mono text-[11px] tracking-[0.18em] uppercase pb-1 border-b-2 border-transparent hover:border-sym-forest text-sym-muted hover:text-sym-ink transition-colors inline-flex items-center gap-1 whitespace-nowrap"
              >
                Categories
                <TbChevronDown
                  size={14}
                  className={`transition-transform duration-200 ${showCategories ? 'rotate-180 text-sym-crimson' : ''}`}
                />
              </button>

              {showCategories && (
                <div className="absolute top-full pt-4 left-1/2 -translate-x-1/2 z-[100]">
                  <div className="bg-sym-void border border-white/25 shadow-[6px_6px_0_#2D493B] p-6 w-[760px] max-h-[70vh] overflow-y-auto grid grid-cols-4 gap-6">
                    {categories.map((cat) => (
                      <div key={cat.slug} className="border-l border-white/10 pl-3">
                        <Link
                          to={`/shop?category=${cat.slug}`}
                          onClick={() => setShowCategories(false)}
                          className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#7cc09e] hover:text-sym-ink mb-3 block"
                        >
                          {cat.name}
                        </Link>
                        <div className="space-y-1.5">
                          {cat.subCategories?.map((sub) => (
                            <Link
                              key={sub}
                              to={`/shop?category=${cat.slug}&subCategory=${encodeURIComponent(sub)}`}
                              onClick={() => setShowCategories(false)}
                              className="block text-xs text-sym-muted hover:text-sym-ink transition-colors"
                            >
                              {sub}
                            </Link>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </li>
          </ul>

          {/* RIGHT: Search + Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden xl:block w-[260px] 2xl:w-[340px]">
              <SearchBar />
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="xl:hidden flex items-center justify-center w-9 h-9 border border-white/15 bg-sym-void text-sym-ink hover:border-sym-forest transition-colors shrink-0"
              aria-label="Search products"
            >
              <TbSearch size={18} />
            </button>

            <Link
              to="/wishlist"
              className="relative flex items-center justify-center w-9 h-9 border border-white/15 bg-sym-void text-sym-ink hover:border-sym-crimson transition-colors shrink-0"
              aria-label="Wishlist"
            >
              <TbHeart size={18} />
              {wishlist.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-sym-crimson text-sym-ink font-mono text-[9px] font-bold min-w-[17px] h-[17px] px-1 flex items-center justify-center border border-sym-void">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <Link
              to="/cart"
              className="relative flex items-center justify-center w-9 h-9 border border-white/15 bg-sym-void text-sym-ink hover:border-sym-forest transition-colors shrink-0"
              aria-label="Shopping cart"
            >
              <TbShoppingBag size={18} />
              {itemCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-sym-forest text-sym-ink font-mono text-[9px] font-bold min-w-[17px] h-[17px] px-1 flex items-center justify-center border border-sym-void">
                  {itemCount}
                </span>
              )}
            </Link>

            <Link
              to={isAuthenticated ? '/profile' : '/login'}
              className="hidden xl:inline-flex items-center justify-center h-9 px-3.5 font-mono text-[10px] font-bold tracking-[0.18em] uppercase bg-sym-forest hover:bg-sym-forest-bright border border-white/20 text-sym-ink transition-colors whitespace-nowrap"
            >
              {isAuthenticated ? user?.name?.split(' ')[0] || 'Account' : 'Sign In'}
            </Link>

            <button
              type="button"
              className="xl:hidden flex items-center justify-center w-9 h-9 border border-white/20 bg-sym-void text-sym-ink hover:border-sym-crimson transition-colors shrink-0"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <TbMenu2 size={21} />
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[120] bg-sym-void border-l-2 border-sym-forest flex flex-col p-6 sm:p-8 overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-white/15 pb-5 mb-8">
              <span className="font-display text-2xl tracking-[0.22em] text-sym-ink">AETHRIX</span>
              <button
                type="button"
                className="w-10 h-10 border border-white/20 flex items-center justify-center text-sym-ink hover:border-sym-crimson"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
              >
                <TbX size={22} />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {NAV_LINKS.map((link, idx) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileOpen(false)}
                  className="font-display text-4xl tracking-[0.12em] text-sym-ink border-b border-white/10 pb-3 flex items-baseline justify-between hover:text-[#7cc09e] transition-colors"
                >
                  <span>{link.label}</span>
                  <span className="font-mono text-xs text-sym-muted">0{idx + 1}</span>
                </Link>
              ))}
              {isAuthenticated && (
                <Link
                  to="/orders"
                  onClick={() => setMobileOpen(false)}
                  className="font-display text-4xl tracking-[0.12em] text-sym-ink border-b border-white/10 pb-3 flex items-baseline justify-between hover:text-[#7cc09e]"
                >
                  <span>My Orders</span>
                  <span className="font-mono text-xs text-sym-muted">06</span>
                </Link>
              )}
              <Link
                to={isAuthenticated ? '/profile' : '/login'}
                onClick={() => setMobileOpen(false)}
                className="btn-primary mt-6 w-full text-center"
              >
                {isAuthenticated ? 'My Account →' : 'Sign In →'}
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <SearchDrawer open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
};

export default Navbar;
