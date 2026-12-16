# 08 — Design System

Source of truth: the Design canvas (Logo & brand board + all screens). Implement tokens as CSS variables in `app/globals.css` and map them in `tailwind.config.ts`.

## 1. Brand
- **Name:** Meriverge. **Tagline:** "Capital, converged."
- **Logo mark** (40×40 viewBox): two round-capped strokes forming an M that meet on the centre axis, plus a diamond (the "verge") above.
```svg
<svg viewBox="0 0 40 40"><path d="M8 32V11l12 12.5" fill="none" stroke="#D7263D" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 23.5L32 11v21" fill="none" stroke="currentColor" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 3.5l3.4 3.4L20 10.3l-3.4-3.4z" fill="#FF4D5E"/></svg>
```
- Components: `<LogoMark size />`, `<Logo variant="full|mark" tone="dark|light|mono" />`. Wordmark: Sora 700, letter-spacing −0.035em.
- Favicon/app icons: crimson rounded square with white mark (`app/icon.svg`, `apple-icon.png` 180, `icon-192/512` for manifest).

## 2. Colour tokens

| Token | Hex | Use |
|---|---|---|
| `--mv-ink` | #07080C | page background |
| `--mv-ink-2` | #0A0C12 | sidebar, inputs |
| `--mv-surface` | #0E1118 | cards |
| `--mv-surface-2` | #141822 | raised / selected |
| `--mv-line` | rgba(255,255,255,.07) | borders |
| `--mv-text` | #F4F5F7 | primary text |
| `--mv-text-2` | #C9CED8 | secondary |
| `--mv-muted` | #9AA3B2 | labels |
| `--mv-dim` | #7E8799 | captions (min size 12px) |
| `--mv-crimson` | #D7263D | primary actions (white text passes AA) |
| `--mv-ember` | #FF4D5E | accents, chart primary |
| `--mv-rose` | #FF8A94 | links on dark |
| `--mv-ivory` | #F4F1EC | light sections |
| `--mv-signal` | #3DDC97 | success / positive / EV |
| `--mv-gold` | #E8B86B | pending / warning / metals |
| `--mv-blue` | #7AA2FF | info / forex |
| `--mv-violet` | #C08BFF | real estate |
| `--mv-amber` | #F7A23B | energy / BTC |
| `--mv-teal` | #5CC8D6 | retirement |
| `--mv-danger` | #FF6B76 | errors / negative |

Status pills: background = colour at 12–14% alpha, text = lighter tint (`#7DEBB9` success, `#F1D29E` pending, `#FF9AA2` danger, `#B4C8FF` info, `#9AA3B2` neutral).

## 3. Typography
- Display/headings: **Sora** 600/700, tight tracking (−0.02 to −0.045em).
- Body/UI: **Inter** 400/500/600.
- Figures, refs, hashes, addresses: **JetBrains Mono** 500, `font-variant-numeric: tabular-nums`.
- Scale (mobile → desktop): Display `clamp(48px, 7vw, 112px)`, H1 26–34, H2 `clamp(32px, 4.2vw, 58px)` marketing / 18–22 dashboard card titles, body 15–17, small 13, caption 12. Eyebrows: 12–13px, uppercase, 0.16–0.2em tracking, ember.

## 4. Shape, spacing, elevation
Radii: inputs 12, buttons 12–14, cards 20–22, marketing panels 28–40, pills 999. Spacing scale 4/8. Card padding 20–28 (16 on mobile). Shadows only for hover glow (`0 30px 70px -24px rgba(215,38,61,.5)`) and floating elements. Borders do the rest.

## 5. Components (build in `components/`)

- **Buttons:** `primary` (crimson), `secondary` (outline white 18%), `ghost`, `success` (signal, dark text), `danger-outline`, sizes sm/md/lg, loading state with spinner, `asChild` for links.
- **Inputs:** `Input`, `MoneyInput` (USD mask, cents out), `OtpInput` (6 boxes, paste), `AddressInput` (mono, paste button, network validation), `Select`, `Textarea`, `Switch`, `Checkbox`, `FileDrop` (drag/drop, preview, progress, replace/remove, camera capture).
- **Data display:** `StatCard` (+ sparkline slot), `StatusPill`, `RefCode` (mono + copy), `HashLink` (truncated mono + copy + explorer), `AmountText` (sign + colour), `Timeline`, `KeyValueList`, `EmptyState`, `DataTable` (TanStack Table; desktop table / mobile card list via `renderMobileRow`), `Pagination`.
- **Shell:** `Sidebar`, `MobileDrawer`, `Topbar`, `BottomTabBar`, `NotificationBell`, `UserMenu`, `PageHeader`.
- **Domain:** `PlanCard`, `InvestPanel`, `InvestmentRow`, `WalletPicker`, `DepositQR`, `WithdrawQuote`, `KycUploadTile`, `TicketThread`, `EmailComposer`, `EmailPreview`, `BalanceAdjustDrawer`, `ReviewPanel` (admin).
- Overlays: shadcn `Dialog` (confirmations), `Sheet` (mobile drawers and invest panel), `Popover`, `Tooltip`, `sonner` toasts (dark theme, crimson accent).

## 6. Charts (Recharts) — `components/charts/`
All wrapped in `ResponsiveContainer`, dark theme, no default grid verticals.
- `PortfolioAreaChart` — `AreaChart` with `<defs>` gradient (ember 38% → 0), `Area` stroke 2.6, second `Line` dashed gold for invested, custom `Tooltip` card (#161A25, 10px radius), `CartesianGrid strokeDasharray="4 4" vertical={false}` at 6% white, axis ticks 11px `#7E8799`, `$Xk` formatter. Range tabs control data.
- `AllocationDonut` — `PieChart` + `Pie innerRadius 70% outerRadius 100% paddingAngle 2 cornerRadius 4`, centre label via absolutely positioned div, legend list beside/below.
- `EarningsBars` — `BarChart`, `radius [6,6,0,0]`, current month full ember, others 38% alpha, `animationDuration 900`.
- `MoneyInOutBars` (admin) — grouped bars signal vs ember.
- `SignupsLine` (admin) — two `Line`s blue/gold with area under blue.
- `Sparkline` — tiny `LineChart` for stat cards.
- Charts animate on mount (Recharts built-in) and re-animate on range change. Under reduced motion set `isAnimationActive={false}`.
- Mobile: charts full width, height 200–240, fewer ticks (`interval="preserveStartEnd"`), tooltips on tap.

## 7. Motion (dashboard)
Subtle only: page content fades up 18px (stagger 60ms) on route change via Framer `AnimatePresence`; cards lift 3px on hover; status changes animate pill colour; number changes tween with `CountUp`. Keep the marketing-level motion (see `07`) for the marketing site and auth panel.

## 8. Responsive rules (mobile-first)
- Breakpoints: `sm 640`, `md 768`, `lg 1024` (sidebar appears), `xl 1280` (side panels appear), `2xl 1536` (max content width 1240 marketing / fluid dashboard).
- Dashboard grids: KPI cards `grid-cols-1 sm:grid-cols-2 xl:grid-cols-4`; chart rows stack below `xl`.
- Tables become card lists below `md` (DataTable `renderMobileRow`). Admin tables may keep horizontal scroll inside the card.
- Forms single-column below `md`; two-column grids from `md`.
- Sticky bottom primary CTA on mobile for multi-step flows (deposit, withdraw, invest sheet, KYC submit).
- Touch targets ≥ 44px; no hover-only affordances.
- Respect `env(safe-area-inset-bottom)` for the tab bar and sticky CTAs.

## 9. Iconography
lucide-react, stroke 1.8–2, sizes 16/18/20/24. Coin badges: coloured circle with symbol (₿ Ξ ₮ B S) — `components/brand/CoinBadge.tsx` keyed by coin.
