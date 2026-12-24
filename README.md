# AETHRIX

A multi-category e-commerce platform — **Electronics, Fashion, Smart Gadgets, Home Decor, Fitness & Accessories** — built with a **Brutalist × Symbiote** visual identity and a serverless Firebase + Supabase architecture alongside the legacy Express/MongoDB backend.

```text
aethrix/
├── frontend/    React + Vite customer storefront (GitHub Pages root)
├── admin/       React + Vite admin console (GitHub Pages /admin, port 5174)
├── shared/      Shared Brutalist × Symbiote design system CSS & toggle logic
├── functions/   Firebase Cloud Functions v2 (asia-south1) + rules/unit tests
├── migration/   MongoDB Atlas → Firestore migration & rollback scripts
└── backend/     Legacy Node.js + Express + MongoDB API (retained for rollback)
```

---

## Features

**Customer Storefront (`frontend/`)**
- Brutalist × Symbiote homepage: asymmetric hero with live catalog cards, marquee, trusted-brands strip, department matrix, featured drops, flash sale callout, protocol pillars, animated stats, story banner, testimonials, and newsletter dispatch
- Smart search bar with instant Firestore token suggestions + mobile search drawer
- Shop grid with category/subcategory/price/sort filters, Grid/List toggle, and **Flash Sale Only** Symbiote toggle
- Product detail page: image gallery + lightbox, size guide, quantity, reviews, frequently bought together bundle, and related items
- Cart + wishlist (persisted in `localStorage` and synced to Firestore when authenticated)
- Resilient catalog lookup (document ID with slug fallback) and wishlist loading that skips inactive/missing items without deleting saved records
- Checkout with **Razorpay** (UPI/cards/net banking/wallets) or Cash on Delivery, coupon validation, and server-authoritative order creation
- Order history, client-side invoice download, order cancellation, and live order tracking timeline
- Floating **Nova** quick-help chat shell (rule-based UI — no LLM backend wired)
- Firebase Auth (register, login, forgot/reset password, profile, addresses with default-address Symbiote toggle)

**Admin Console (`admin/`)**
- Firebase Auth login gated by `admin` custom claims
- Responsive desktop sidebar rail + mobile overlay drawer
- Dashboard with live revenue, orders, customers, average order value, 7-day trend chart (Recharts), and recent orders table
- Product CRUD, bulk actions, Amazon URL fetch, Supabase product image upload/deletion (JPEG/PNG/WebP, max 5 MB), and **Symbiote toggles** for `Featured`, `Today's Deal`, `Flash Sale`, and `Active` availability
- Order ledger with status filtering, search, 7-day chart (Chart.js), courier/tracking updates, and print-ready Tax Invoice view
- Customer directory with **Symbiote toggle** for enabling/disabling accounts
- Coupon management with **Symbiote toggle** for active state
- Customer support messages inbox
- Universal Amazon product search & import tool
- Analytics overview

**Serverless Backend (`functions/`)**
- Cloud Functions v2 callables and HTTP webhook (`asia-south1`)
- Firestore Security Rules (`firestore.rules`) with default-deny, strict product read rules, owner-only cart/wishlist/orders, and active-parent validation on review creation
- Composite indexes (`firestore.indexes.json`)
- Firestore trigger (`onReviewWritten`) for review aggregation and verified-purchase flags
- Supabase Storage integration for product image uploads/deletions

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Storefront | React 18, Vite 5, Tailwind CSS 3, React Router 6, Framer Motion, React Icons, Firebase Web SDK |
| Admin Console | React 18, Vite 5, Tailwind CSS 3, React Router 6, Recharts, Chart.js, React Icons, Firebase Web SDK |
| Shared Design System | `shared/symbiote.css` (CSS custom properties, brutalist components, Symbiote toggle states, print & reduced-motion rules) + `shared/symbioteToggleLogic.js` |
| Backend (Active) | Firebase Cloud Functions v2 (Node 22), Cloud Firestore, Firebase Auth, Razorpay, Nodemailer |
| Media Storage | Supabase Storage (`product-images` bucket via service role in Cloud Functions) |
| Legacy Backend | Node.js, Express, MongoDB, Mongoose, JWT, Cloudinary (`backend/`, kept for rollback) |
| CI/CD | GitHub Actions (`ci.yml`, `deploy-pages.yml`) → GitHub Pages |

---

## Brutalist × Symbiote Design System

Both the storefront and admin console share one stylesheet ([shared/symbiote.css](shared/symbiote.css)) and one color palette:

| Token | Name | Hex | Usage |
|---|---|---|---|
| `--sym-charcoal` | Charcoal Black | `#171717` | Primary canvas, OFF toggle state, structural base |
| `--sym-forest` | Forest Green | `#2D493B` | Primary actions, ON toggle surface, active states, offset shadows |
| `--sym-crimson` | Crimson Red | `#A31C1B` | Secondary accent, active borders/badges, urgency highlights, focus rings, ON toggle core |
| `--sym-void` | Void Obsidian | `#0d0d0d` | Inset panels, inputs, navigation chrome, table headers |
| `--sym-ink` | Bone White | `#f2f1ec` | High-contrast primary typography |
| `--sym-muted` | Ash Muted | `#a6a49d` | Secondary copy and labels |

### Typography
- **Display:** `Bebas Neue` — uppercase structural headlines and metrics
- **Headings:** `Space Grotesk` — product titles and UI headers
- **Body:** `Inter` — readable descriptions and forms
- **Mono:** `JetBrains Mono` — prices, order numbers, SKUs, navigation links, eyebrows, badges

### Symbiote Toggle Component
Implemented via `frontend/src/components/ui/SymbioteToggle/SymbioteToggle.jsx` and `admin/src/components/SymbioteToggle.jsx`, sharing `shared/symbiote.css` and `shared/symbioteToggleLogic.js`:
- **OFF:** Charcoal black (`#171717`), muted border, subtle glossy specular highlight, `OFF` state label
- **ON:** Forest green (`#2D493B`), subtle crimson accent vein (`#A31C1B`), organic glossy thumb, `ON` state label
- **Accessibility:** `role="switch"`, `aria-checked`, keyboard `Space`/`Enter` support, visible `:focus-visible` ring, disabled states, and full `prefers-reduced-motion: reduce` support
- **Used on:** Shop `Flash Sale Only` filter, Profile `Set as default address`, Admin product flags/availability (modal & table), Customer account active status, and Coupon active status

---

## Development Setup

### Prerequisites
- Node.js 20/22+ and npm
- Java 17/21+ (for local Firestore/Storage emulator tests)
- Firebase project (`(default)` Firestore database in `asia-south1`)
- Supabase project with `product-images` bucket (for admin image uploads)
- Razorpay test credentials (for checkout)

### 1. Install dependencies

Install per package as needed:
```bash
npm --prefix frontend ci
npm --prefix admin ci
npm --prefix functions ci
```

### 2. Configure environment variables (placeholders only)

Never commit real `.env` files, API keys, tokens, or service-account JSON files.

**Storefront (`frontend/.env` from `frontend/.env.example`):**
```text
VITE_FIREBASE_API_KEY=<your_firebase_api_key>
VITE_FIREBASE_AUTH_DOMAIN=<your_project>.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=<your_project_id>
VITE_FIREBASE_MESSAGING_SENDER_ID=<your_sender_id>
VITE_FIREBASE_APP_ID=<your_app_id>
VITE_FIREBASE_FUNCTIONS_REGION=asia-south1
VITE_RAZORPAY_KEY_ID=<rzp_test_key_id>
VITE_ADMIN_URL=http://localhost:5174
VITE_USE_FIREBASE_EMULATOR=false
```

**Admin Console (`admin/.env` from `admin/.env.example`):**
```text
VITE_FIREBASE_API_KEY=<your_firebase_api_key>
VITE_FIREBASE_AUTH_DOMAIN=<your_project>.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=<your_project_id>
VITE_FIREBASE_MESSAGING_SENDER_ID=<your_sender_id>
VITE_FIREBASE_APP_ID=<your_app_id>
VITE_FIREBASE_FUNCTIONS_REGION=asia-south1
VITE_USE_FIREBASE_EMULATOR=false
```

**Cloud Functions (`functions/.env` from `functions/.env.example`):**
```text
SMTP_HOST=<smtp_host>
SMTP_PORT=587
SMTP_USER=<smtp_user>
EMAIL_FROM=<sender_display_and_email>
SUPABASE_URL=<your_supabase_project_url>
SUPABASE_STORAGE_BUCKET=product-images
```

**Cloud Functions Secrets (set via Firebase Secret Manager, never in code):**
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `RAINFOREST_API_KEY`
- `SMTP_PASS`
- `SUPABASE_SERVICE_ROLE_KEY`

**Legacy Express Backend (`backend/.env` from `backend/.env.example`):**
- Retained for rollback/reference (`MONGO_URI`, `JWT_SECRET`, `RAZORPAY_*`, `CLOUDINARY_*`, `SMTP_*`, `RAINFOREST_API_KEY`).

### 3. Run locally

```bash
# Storefront (http://localhost:5173)
cd frontend && npm run dev

# Admin console (http://localhost:5174)
cd admin && npm run dev
```

*(Legacy full-stack script: `npm run dev` from repo root runs the legacy Express setup if configured.)*

---

## Build & Test Commands

```bash
# Storefront
cd frontend && npm run lint && npm test && npm run build

# Admin Console
cd admin && npm test && npm run build

# Cloud Functions
cd functions && npm run check && npm test

# Firestore & Storage Security Rules (requires local Java)
cd functions && npm run test:emulators
```

---

## Deployment Architecture

- **Storefront & Admin (GitHub Pages):** `.github/workflows/deploy-pages.yml` builds `frontend/` into `/` and `admin/` into `/admin/` on pushes to `main` using repository `vars` (`VITE_FIREBASE_*`, `VITE_RAZORPAY_KEY_ID`).
- **Firestore Rules & Indexes:** Deployed via Firebase CLI targeting only `firestore:rules,firestore:indexes` (`--project <your_project_id> --non-interactive`).
- **Cloud Functions v2:** Deployed separately (`--only functions`) after configuring Secret Manager secrets and Blaze billing.
- **Product Images:** Uploaded through Cloud Functions to Supabase Storage (`product-images` bucket) using `SUPABASE_SERVICE_ROLE_KEY`.
- **Data Migration & Rollback:** See [migration/MIGRATION_PLAN.md](migration/MIGRATION_PLAN.md) for the dry-run-first MongoDB Atlas → Firestore migration and rollback procedure.

---

## Security Reminder

Before pushing any changes:
- Run `git status` and confirm no `.env`, service-account JSON, or secret files are staged.
- Only `.env.example` files with placeholders should be tracked in Git.
- Rotate any secret immediately if it is ever accidentally committed.
