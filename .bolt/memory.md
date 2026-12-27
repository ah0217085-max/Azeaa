# Project memory

## Product intent & audience

- MODEX — PWA (Vite + React) for an exclusive B2B fashion & luxury bags marketplace: designs transfer with 100% exclusive rights; buyers are wholesale/commercial (Gulf + international).
- Two workspaces: Brand Showroom (public buyer experience) and AI Design Studio (admin-only tech-pack generator), plus a public certificate verification route (`#/verify/<sku>`).
- Backend is Supabase (schema/functions already deployed); current scope is frontend-only work. Empty catalog intentionally shows an editorial empty state — no fake data.

## Brand personality & voice

- Ultra-refined minimalist European luxury (Loro Piana / The Row / Net-a-Porter register): quiet, editorial, precise — never flashy or cookie-cutter.
- Bilingual: Arabic (default, RTL) and English (LTR) with instant toggle; all copy localized, including status badges and CTAs.
- Voice emphasizes exclusivity, verification, and craftsmanship (e.g. "Acquire 100% Exclusive Rights", "PENDING / قيد التحقق").

## Visual design & UX direction

- Palette via CSS variables/Tailwind: Alabaster `#F9F8F6` canvas, Ivory `#FFFFFF` surfaces, Soft Stone `#F2F0EC` inputs/table headers, Obsidian `#0D0D0D` text/buttons, Warm Slate `#6B6661` muted text, Champagne Gold `#BFA05E` accent, hairline borders `1px solid #E6E2DC`.
- Status colors: Available forest `#1F4E3D`/`#EDF5F2`; Pending amber `#9A6B16`/`#FBF4E6`; Sold = obsidian bg with gold text.
- Typography: AR — Tajawal (body) + Cairo (headings, 500–700); EN — Inter (body) + Playfair Display (editorial headings, logo, prices). `tabular-nums` for all prices, SKUs, GSM, measurements.
- Geometry/depth: sharp luxury look, `rounded-sm` (2–4px); `rounded-full` only for pills/toggles. Flat depth via hairline borders + whitespace; delicate shadows only on modals/sticky bars (`0 20px 50px rgba(13,13,13,0.08)`).
- Motion: `duration-300 ease-out`; image zoom `scale-[1.03]` on card hover, sliding underlines on tabs, blurred sticky header (`backdrop-blur-md bg-[#F9F8F6]/85`).
- Layout: sticky `h-16` nav with MODEX serif wordmark (gold dot + "B2B DESIGN & TECH PACK" subtitle), centered workspace switcher pill, language toggle + auth indicator. Mobile-first, 375px → 1440px+; filters collapse to horizontal scroll chips on mobile.
- Product grid: 3:4 aspect images, shimmer skeletons + retry on error, "MODEX PREVIEW" watermark, sold/pending badges, hover-reveal "Inspect Tech Pack" CTA.
- Tech pack modal: two-column (visual stage: render/CAD toggle + zoom | tabs: BOM, graded size chart XS–XL with CM/IN toggle, sewing notes, auto leather-spec tab for bags). Print view is A4 `@media print`, black-and-gold, with QR linking to verify page.
- Accessibility/clarity: disabled states carry explanatory labels (e.g. sold items, PDF print gated on verified ownership).

## Decisions, constraints & rationale

- Frontend-only scope now; deployed Supabase schema/functions are frozen — no further migration/backend changes.
- Auth: Supabase Auth gates the AI Design Studio behind an `admin` role check; unauthenticated users see an elegant login prompt. JSON export/import and PDF print unlock only when authenticated/verified. Keep auth requirements referenced; no credentials in code or memory.
- Data flows: generation via `/api/generate-tech-pack` with stepped progress; reservations via `/api/orders/reserve` → status `pending_verification` + order reference screen; catalog persists to Supabase. Reference images upload (drag & drop) to Supabase Storage.
- Payment methods as radio cards: bank wire/exchange, WhatsApp Business reservation, Sham Cash local payment.
- Catalog import/export as JSON files for admin portability.
- Routing is hash-based (`#/verify/<sku>` etc.); PWA manifest (`standalone`, theme `#0D0D0D`, bg `#F9F8F6`) and mobile/apple meta tags live in `index.html`.
- Stack per `.bolt/prompt`: JSX + Tailwind + lucide-react icons, `@/` alias; avoid extra UI/icon packages.
- Build and typecheck pass cleanly; async config checks (e.g. `isConfigured`) must be awaited.

## Open questions & assumptions

- Catalog is empty; real designs will come from the backend once connected — confirm seeding strategy.
- `/verify/[sku]` QR target assumes a canonical (non-hash) route exists or will be mapped; confirm final verification URL shape.
- Backend endpoints (`/api/generate-tech-pack`, `/api/orders/reserve`) are assumed live and contract-stable; confirm response shapes match the editable tech-pack model.
- Ownership verification flow that unlocks PDF printing needs real data to validate end-to-end.