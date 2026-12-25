import { Link } from 'react-router-dom';
import {
  TbBrandInstagram,
  TbBrandX,
  TbBrandYoutube,
} from 'react-icons/tb';
import logo from '../../../../shared/assets/aethrix-logo.webp';
import logo2x from '../../../../shared/assets/aethrix-logo-2x.webp';

const SOCIAL_LINKS = [
  { icon: TbBrandInstagram, label: 'Instagram', href: 'https://instagram.com/aethrixofficial' },
  { icon: TbBrandX, label: 'X', href: 'https://x.com' },
  { icon: TbBrandYoutube, label: 'YouTube', href: 'https://youtube.com' },
];

const Footer = () => {
  const adminLoginUrl = import.meta.env.VITE_ADMIN_URL
    ? `${import.meta.env.VITE_ADMIN_URL.replace(/\/+$/, '')}/login`
    : import.meta.env.DEV
      ? 'http://localhost:5174/login'
      : `${import.meta.env.BASE_URL}admin/login`;

  return (
    <footer className="w-full bg-sym-void/85 border-t-2 border-sym-forest overflow-hidden">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-14 pb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr] gap-10 pb-12 border-b border-white/15">
          {/* Brand Block */}
          <div className="min-w-0">
            <Link to="/" className="inline-block mb-5" aria-label="AETHRIX Home">
              <img
                src={logo}
                srcSet={`${logo} 1x, ${logo2x} 2x`}
                alt="AETHRIX"
                width="640"
                height="212"
                className="sym-logo-mark h-12 sm:h-14 w-auto"
              />
            </Link>

            <p className="text-sm text-sym-muted leading-7 mb-6 max-w-md">
              Multi-category commerce built on sharp utility — electronics, fashion,
              smart gadgets, home essentials, and fitness gear under one obsidian roof.
            </p>

            <div className="flex gap-2.5">
              {SOCIAL_LINKS.map(({ icon: Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="w-10 h-10 shrink-0 border border-white/20 bg-sym-charcoal flex items-center justify-center text-sym-muted hover:text-sym-ink hover:border-sym-crimson hover:bg-sym-forest/40 transition-colors"
                >
                  <Icon size={18} />
                </a>
              ))}
            </div>
          </div>

          <FooterCol
            title="Shop"
            links={[
              { label: 'All Products', to: '/shop' },
              { label: 'New Arrivals', to: '/shop?badge=NEW' },
              { label: 'Flash Sale', to: '/shop?badge=SALE' },
              { label: 'Bestsellers', to: '/shop?badge=BESTSELLER' },
            ]}
          />

          <FooterCol
            title="Help"
            links={[
              { label: 'Track Order', to: '/track-order' },
              { label: 'Shipping Policy', to: '/contact' },
              { label: 'Returns', to: '/contact' },
              { label: 'Contact Us', to: '/contact' },
            ]}
          />

          <FooterCol
            title="System"
            links={[
              { label: 'About Us', to: '/about' },
              { label: 'My Account', to: '/profile' },
              { label: 'Admin Console', href: adminLoginUrl },
            ]}
          />
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-sym-dim">
          <span>© {new Date().getFullYear()} AETHRIX. All rights reserved.</span>
          <span className="flex items-center gap-2">
            <span className="w-2 h-2 bg-sym-crimson inline-block" aria-hidden="true" />
            Charcoal · Forest · Crimson
          </span>
        </div>
      </div>
    </footer>
  );
};

const FooterCol = ({ title, links }) => (
  <div className="min-w-0">
    <h4 className="font-mono text-[10px] tracking-[0.26em] uppercase text-[#7cc09e] font-bold mb-5 pb-2 border-b border-white/10">
      {title}
    </h4>
    <ul className="flex flex-col gap-3">
      {links.map((link) => (
        <li key={link.label}>
          {link.href ? (
            <a
              href={link.href}
              className="inline-block text-sm text-sym-muted hover:text-sym-ink transition-colors break-words"
            >
              {link.label}
            </a>
          ) : (
            <Link
              to={link.to}
              className="inline-block text-sm text-sym-muted hover:text-sym-ink transition-colors break-words"
            >
              {link.label}
            </Link>
          )}
        </li>
      ))}
    </ul>
  </div>
);

export default Footer;
