# 07 — Marketing Site

All pages are in the **Website** page of the design canvas 🎨. Build them pixel-close, mobile-first, with the motion described in §3. Copy can be edited later; put page copy in `content/*.ts` so it's easy to change without touching components.

## 1. Shared
- **Nav** 🎨: sticky, blurred ink background, logo, links (Home, About, Products & services, Markets, Help, Legal), Sign in, **Open account**. Active link: white text + crimson underline. Mobile: hamburger → full-height sheet with large links staggered in, CTA buttons at bottom.
- **Footer** 🎨: crimson CTA card ("Take the right direction.") with converging-lines SVG, then brand column + newsletter input (stores email in a `newsletterSubscribers` table — add it: `{ email, createdAt }` unique), link columns, risk warning, company block (values from `settings.public`), © year, legal links.
- **Tawk.to** widget on all marketing pages.
- Contact details, company register details, and referral % always come from `settings.public` — never hardcode.
- SEO: per-page `metadata`, OG image (generated with `next/og` using the logo + headline), `sitemap.ts`, `robots.ts`.

## 2. Pages

| Route | Sections (in order) |
|---|---|
| `/` Home | Hero (headline "Capital, converged.", sub, CTAs, trust row, animated converging-lines SVG + floating portfolio/BTC cards) · live ticker marquee (prices from `/api/market`, labelled live) · security notice · About + contact card · Five markets grid · Services (light section) · EV charging band · 3 steps (line draws on scroll) · Built for trust grid · *Recent transactions* (see note) · *Testimonials* (see note) · Exchanges marquee ("Buy crypto on any major exchange") · Support/FAQ cards · Footer |
| `/about` | Hero · word marquee · Who we are · Journey timeline (line draws on scroll; milestone copy in `content/about.ts`) · Why Meriverge grid (8) · Footer |
| `/services` | Hero · market tabs with detail panel + illustrative trend line · Services bento grid · EV "how a spot earns" steps · Footer |
| `/markets` | Hero · featured chart (TradingView advanced chart widget, BTCUSD default, symbol switch) · heat tiles (from `/api/market`) · market overview tabs (TradingView market overview / screener widgets per category) · Buy crypto on exchanges · Footer |
| `/help` | Hero with search (client-side filter over FAQ content) · contact channels (from settings) · FAQ accordion with category chips (content in `content/faq.ts`) · contact form (stores to `contactMessages` table `{ name, email, phone, subject, message, createdAt, handled }` and emails the admin notify address; rate-limited by IP hash) · Footer |
| `/legal` | Hero + Company register card (settings) · document list + reader (content from `content/legal/*.mdx`) · licences & certificates cards (images in `/public/legal/`) · Footer |
| `/legal/[doc]` | Standalone readable page per document (same MDX), print-friendly |
| `/sign-up`, `/sign-in` | See `05-user-dashboard.md §20` |

**Notes on sections that need real data before launch**
- **Recent transactions** (home): build the component reading `public.activityFeed` (latest 6 approved deposits/completed withdrawals, account numbers masked to first 5 digits + •••, amounts rounded to $10). Render the section **only** when `settings.showActivityFeed` is true (default false). Never ship hardcoded rows.
- **Testimonials** (home): render only when `content/testimonials.ts` has entries (real, permissioned reviews). Ship empty → section hidden.
- **Community fund** blocks from the design are **not built in v1** (feature is out of scope). Replace the home "Community fund" card with nothing (the Support/FAQ cards expand to full width) and drop the About-page fund section.
- `/api/market`: Next route handler, fetches CoinGecko simple price for BTC, ETH, SOL, XRP, BNB + metals/FX from a free source or TradingView-only; `revalidate: 60`. If the fetch fails, the ticker hides price numbers and shows symbols only.

## 3. Motion system (marketing)

Implement as reusable components in `components/motion/`:

| Component | Behaviour |
|---|---|
| `<Reveal variant="rise|scale|left">` | Fades + translates (56px) / scales (0.9) / slides (−70px) in when 20% in view. CSS `animation-timeline: view()` when supported (`@supports`), else Framer `whileInView` with `once: true`. |
| `<Stagger>` | Children reveal 60ms apart. |
| `<DrawPath>` | SVG path with `pathLength=1`; on load (`trigger="mount"`) or on scroll (`trigger="view"`, scrubbed by `useScroll` progress). Used by hero lines, step connector, timeline, CTA lines. |
| `<Marquee speed duration pauseOnHover>` | Infinite horizontal loop (duplicated children, translateX −50%), edge mask fade. |
| `<Float>` | Gentle y ±16px loop, 6–7s, offset delays. |
| `<Pulse>` | Expanding ring from a point (hero convergence node, EV charger). |
| `<LiftCard>` | Hover: translateY(−8px), crimson border + glow shadow; on touch devices no lift. |
| `<MagneticButton>` | Primary CTAs follow the pointer by ≤ 6px; disabled on touch. |
| `<CountUp>` | Numbers count up when in view (used for any real stat later). |
| Hero intro | Eyebrow → headline (word-by-word blur-in) → sub → CTAs → trust row, 120ms apart. |

All motion off under `prefers-reduced-motion: reduce` (content visible immediately).

## 4. Performance budget
LCP < 2.5 s on 4G mobile; hero text is server-rendered; TradingView widgets lazy-load in view; fonts via `next/font` (Sora, Inter, JetBrains Mono) with `display: swap`; images via `next/image`.
