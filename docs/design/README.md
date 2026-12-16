# Design source files

These are the exact source files of the Meriverge design canvas — one file per screen. They are the **visual source of truth**: colours, spacing, radii, font sizes, copy, layout and motion are all written out as inline styles and CSS in each file. When a page in `05`, `06` or `07` says 🎨, open its file here and match it.

The live canvas (only viewable by the project owner) is https://claude.ai/artifact/Nn1LoVj1EsdNbENypYnevf. If you're Claude Code, you can't open that link — use these files.

## How to read a `.dc.html` file

They're HTML with a small template layer. Read them as a spec, not as code to copy verbatim:

| In the file | Meaning | In the Next.js build |
|---|---|---|
| `<helmet><style>…</style></helmet>` | Page-level CSS: keyframes (`mvRise`, `mvDraw`, `mvMarq`…), hover classes (`.lift`, `.btn`, `.ul`), scroll-driven animation classes (`.rv`, `.rvs`, `.rvl`, `.drw`) | Tokens → `globals.css`; animations → `components/motion/*` (see `07 §3`) |
| `style="…"` inline | Exact visual values | Tailwind classes / tokens (`08-design-system.md`) |
| `{{name}}` | Value from the page's script (`renderVals()`) | Props / Convex data |
| `<sc-for list="{{items}}" as="x">` | Repeat for each item | `.map()` |
| `<sc-if value="{{cond}}">` | Conditional block | `{cond && …}` |
| `<dc-import name="Sidebar" active="plans">` | Shared component (`Sidebar.dc.html`) with props | React component |
| `<script type="text/x-dc">class Component …` | Sample data + UI state (tabs, selections). **All numbers here are sample data** | Replace with real queries; keep the state logic (tabs, selected row, toggles) |
| `data-props='{…}'` | Design tweak controls (e.g. KYC `status` form/pending/rejected) | Component states/props |
| `href="Plans.dc.html"` | Link between screens | Real route (table below) |

Chart SVGs in `Dash`, `AdminOverview` and `Markets` show how the Recharts charts should look (gridlines, gradients, tooltip card, colours, bar radius). Rebuild them with Recharts, don't port the SVG.

## File → route map

**Brand & shared**
| File | Build target |
|---|---|
| `Brand.dc.html` | Logo, colours, type — `components/brand`, tokens |
| `Nav.dc.html` | Marketing nav |
| `Footer.dc.html` | Marketing CTA card + footer |
| `Sidebar.dc.html` | Dashboard + admin sidebar (`mode="user"|"admin"`, `locked` for KYC) |
| `Topbar.dc.html` | Dashboard/admin top bar |

**Marketing**
| File | Route |
|---|---|
| `Main.dc.html` | `/` |
| `About.dc.html` | `/about` |
| `Services.dc.html` | `/services` |
| `Markets.dc.html` | `/markets` |
| `Help.dc.html` | `/help` |
| `Legal.dc.html` | `/legal` |
| `Auth.dc.html` | `/sign-up`, `/sign-in` (and base layout for other auth pages) |

**User dashboard**
| File | Route |
|---|---|
| `Kyc.dc.html` | `/dashboard/verification` |
| `Dash.dc.html` | `/dashboard` |
| `Plans.dc.html` | `/dashboard/plans` |
| `Deposit.dc.html` | `/dashboard/deposit` |
| `Withdraw.dc.html` | `/dashboard/withdraw` |
| `Transactions.dc.html` | `/dashboard/transactions` |
| `Referrals.dc.html` | `/dashboard/referrals` |
| `Support.dc.html` | `/dashboard/support` |
| `Settings.dc.html` | `/dashboard/settings/*` |
| `MobileDash.dc.html` | `/dashboard` below 1024px (incl. bottom tab bar) |
| `MobileDeposit.dc.html` | `/dashboard/deposit` below 1024px |
| `MobilePlans.dc.html` | `/dashboard/plans` below 1024px |

**Admin**
| File | Route |
|---|---|
| `AdminOverview.dc.html` | `/admin` |
| `AdminUsers.dc.html` | `/admin/users` (+ quick-view panel, adjust balance form) |
| `AdminKyc.dc.html` | `/admin/kyc` |
| `AdminPayments.dc.html` | `/admin/payments` |
| `AdminWallets.dc.html` | `/admin/wallets` |
| `AdminPlans.dc.html` | `/admin/plans`, `/admin/plans/[planId]` |

`canvas.json` is the canvas layout index (frame sizes, titles, design notes) — reference only.

## Things in the designs that are NOT built as shown

- **Homepage "Recent transactions" and "Investor stories"**: sample content only. Build them as described in `07-marketing-site.md` (hidden until real data/reviews exist).
- **Community fund** blocks (Home, About): out of v1 — skip.
- **Sample plan names, rates, prices, balances, names and emails**: placeholders. Everything comes from Convex.
- **Bracketed text** like `[Phone number]`, `[RC number]`, `[fee]`: comes from admin settings.
