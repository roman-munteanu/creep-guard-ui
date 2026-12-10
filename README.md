# CreepGuard — Frontend (`creep-guard-ui`)

> Web app for **CreepGuard**, the supplier price-creep and food-cost guard for independent restaurants, cafés and bakeries.
> Vue 3 + TypeScript + Vite + Bootstrap 5. Backend, infrastructure and Terraform live in **`creep-guard-be`**.
>
> **Scope:** UI in English, Romanian and Russian (Step 9) at **`https://creepguard.gemheap.com`** (Step 7; the AWS-generated CloudFront URL keeps working), with CSV / XLSX / PDF upload and photos (Step 8). Paddle billing is live (Step 10). The public product page, pricing and legal pages live on **gemheap.com** (`/creepguard`, `/terms`, `/privacy`, `/refund`, `/support`). Step numbers refer to the implementation plan in the `creep-guard-be` README.

---

## Table of Contents

1. [Project Description](#1-project-description)
2. [How It Works](#2-how-it-works)
3. [UI Technical Stack](#3-ui-technical-stack)
4. [Project Structure](#4-project-structure)
5. [Build & Deploy](#5-build--deploy)

---

## 1. Project Description

Independent food businesses get invoices from many distributors every week. Prices creep up a line at a time, or packs
shrink at the same price (a 5 kg butter block becomes 4.5 kg). **CreepGuard** turns those invoices into a per-vendor,
per-item price history. It flags increases above a threshold (default **3%**) and pack shrinkage, and shows what each
change does to the **food-cost % of every dish**.

This repository is the **single-page web application** that owners, chefs and bookkeepers use to:

- sign in with an **email + 6-digit code** (no passwords);
- **upload invoices** (CSV / XLSX / PDF in the MVP, phone photos later) and **review** the extracted lines;
- **map** supplier items to canonical ingredients once (e.g. *"Unt 82% bloc 5kg"* → *Butter 82%, kg*);
- browse and filter the **full item history** and **price trends**;
- maintain **recipes** and watch **food-cost %** update automatically;
- manage **alert settings**, profile and (after the MVP) **billing** through Paddle.

Design principles:

- **Desktop/tablet first, fully responsive.** Mapping and recipe work happens on a laptop. Checking an alert or uploading a photo happens on a phone. There is no native mobile app.
- **Trust over automation.** Anything the parser is unsure about is highlighted for review before it affects prices or alerts.
- **Languages:** English, Romanian, Russian (Step 9). Every string goes through `vue-i18n` (`t('…')`). First visit: browser language (`ro-MD` → ro), otherwise English. The switcher (navbar and public header) remembers the choice in `localStorage` (`cg_locale`) and saves it on the account (`PUT /api/me {locale}`), which also sets the language of alert emails. Without an explicit choice, the UI follows the account's language after login. Every API request sends `Accept-Language`, so error messages and the login-code email come back in the same language. Numbers, prices and dates use the current locale (`1.220,50` ro, `1 220,50` ru), unit labels too (`buc`, `кг`, `шт`). Russian and Romanian use 3 plural forms (`pluralRules` in `src/i18n/index.ts`).
- **No secrets in the browser.** The session lives in an HttpOnly cookie set by the API. The SPA never reads or stores a token.

---

## 2. How It Works

### 2.1 Runtime model

```
Browser ──► https://creepguard.gemheap.com  (CloudFront; also https://dXXXXXXXXXXXXX.cloudfront.net)
              ├── /*        → S3 bucket with this app's dist/ (index.html + hashed assets)
              └── /api/*    → API Gateway → Go Lambdas (creep-guard-be)
Browser ──► S3 uploads bucket                       (direct file upload via presigned POST)
```

- **Same origin.** The SPA and the API are served from the same domain, so API calls are plain relative requests to `/api/...` with `credentials: 'include'`. No CORS, and no token handling in JS.
- **Session.** The API sets a host-only `__Host-cg_session` cookie (HttpOnly, Secure, SameSite=Strict). On start-up the app calls `GET /api/me`: a `200` means the user is logged in, a `401` sends them to `/login`. Any `401` later also redirects to `/login?redirect=<current>`.
- **Uploads.** `POST /api/invoices/upload` returns a presigned POST. The browser posts the file straight to S3, then polls `GET /api/invoices/{id}` every 2 s (for up to ~60 s) until the status leaves `PROCESSING`.
- **Invoice statuses** shown everywhere as badges: `UPLOADED` · `PROCESSING` · `EXTRACTED` · `NEEDS_REVIEW` · `CONFIRMED` · `FAILED`.
- **Line flags:** `PRICE_UP` 🔺, `PRICE_DOWN` 🔽, `PACK_SHRINK` 📦, shown as coloured badges with the % delta.

### 2.2 Typical user journey

1. **Log in** with an email and code. A first-time user goes through a 30-second onboarding (business name, currency, alert threshold).
2. **Upload** last month's and this week's invoices.
3. **Review** any invoice marked *Needs review*: fix misread cells and confirm.
4. **Map** new supplier items in the *Unmapped items* inbox (once per item, reused forever).
5. **Add recipes** for the top dishes.
6. From then on: upload invoices as they arrive, and get an **email** whenever a supplier raises a price or shrinks a pack, showing which dishes are affected.

### 2.3 Pages

#### Public pages (no login)

**Landing**, **Login**, a short **Privacy notice** and **Not Found**. Pricing and the full legal pages are on gemheap.com (the Paddle-approved site), linked from the landing, the login page and the public footer (`src/utils/links.ts`).

| Route | Page | Purpose |
|-------|------|---------|
| `/` *(Step 7)* | **Landing** | Logged-out visitors only (logged-in users go to the dashboard): what the product does, an example alert, how it works in 3 steps, features, "Start free" → `/login`, and links to pricing on `gemheap.com/creepguard#pricing`. The app stays `noindex`; the indexed product page is `gemheap.com/creepguard`. |
| `/privacy` | **Privacy notice** | A short in-app notice (what is stored, raw files deleted after confirmation, AI for photos, how to delete your account) with a link to the full Privacy Policy on gemheap.com. Terms, Privacy Policy and Refund Policy are on gemheap.com; the login page links Terms and Privacy. |
| `/login` | **Login** | Step 1: enter your email (`POST /api/auth/request-code`). Step 2: enter the 6-digit code (`POST /api/auth/verify-code`). Includes "resend code" with a cooldown timer and shows a clear error after too many attempts. The same screen handles both sign-up and sign-in. |
| `/:pathMatch(.*)*` | **Not Found** | 404 page with a link back to the dashboard. |

#### Application pages (login required)

| Route | Page | Purpose |
|-------|------|---------|
| `/onboarding` | **Onboarding** | Shown once after the first login, or while the business name is empty. Asks for business name, default currency (MDL/EUR/USD/RON) and alert threshold % (language selection arrives in Step 9). Can be skipped; a banner then reminds the user. |
| `/dashboard` | **Dashboard** | Home screen with **recent alerts** (latest flagged invoices), **biggest movers this month** (ingredients with the largest % change), **dishes with the worst food-cost %**, counters (invoices this month, unmapped items, invoices needing review) and a quick **Upload** button. |
| `/invoices` | **Invoices** | All uploaded invoices, newest first. Filters: date range, vendor, status. Columns: date, vendor, invoice number, net total, status badge, number of flagged lines. Row actions: open, delete. |
| `/invoices/upload` | **Upload** | Drag-and-drop or file picker accepting **`.csv`, `.xlsx`, `.pdf`**, plus **photos** (`.jpg`, `.png`, `.webp`, `.heic`) and a **camera button on phones** from Step 8 when `/api/me` reports `features.photo_upload`. Photos are downscaled to 2400 px and re-encoded as JPEG in the browser (smaller uploads, lower AI cost, HEIC converted, EXIF dropped). Checks file type and size limits (10 MB; 5 MB for photos) before upload, shows progress and status, and rejects duplicates with a link to the existing invoice. Several files can be queued at once; each one shows hashing → upload % → processing → result status with a link to its review page. |
| `/invoices/:id` | **Invoice review / detail** | Header (vendor, number, date, totals, status) and an **editable line table** (edit or delete a line inline). Cells that fail validation (`qty × price ≠ total`, missing unit, totals mismatch) are highlighted with the reason as tooltip. If a CSV/XLSX layout is unknown, a **column-mapping panel** opens with a preview of the first rows (which column is description, quantity, unit, price, total, VAT, code); the mapping is saved for that supplier's future files. FAILED invoices explain why (scanned PDF, unreadable file, duplicate number, AI could not read it, monthly AI limit) and offer a retry. *(Step 8)* AI-read invoices show a **Parsed by AI, please verify** badge, the original photo (or a link to the PDF) next to the table on wide screens via `GET /api/invoices/{id}/file`, and mark unsure lines with a **Checked** button. *(Step 4)* **Confirm** sends `POST /api/invoices/{id}/confirm`. After confirmation it shows each line's **Δ vs previous purchase** and **Δ vs previous month**, the flags, and the affected recipes. |
| `/items` | **Item History** | The longitudinal price database: every confirmed invoice line across all invoices. Filters: **date range** (with presets: this month, last month, last 90 days), vendor, ingredient, *flagged only*. Shows normalized unit price (e.g. MDL/kg), Δ badges and pack changes. Cursor-paginated, with CSV export. |
| `/items/unmapped` | **Unmapped items** | Inbox of supplier items not yet linked to an ingredient. The mapping dialog suggests matching ingredients, lets the user create a new one, and asks for the pack size (e.g. `5 kg`, `10 × 1 L`). Saving a mapping back-fills that item's history. |
| `/ingredients` | **Ingredients** | Canonical ingredient list (name, unit, latest unit cost, change vs last month, number of supplier items mapped). Create, rename, merge, delete. |
| `/ingredients/:id` | **Ingredient detail** | **Price trend chart** (one line per vendor) for a selectable date range, purchase history table, mapped supplier items, and the recipes that use this ingredient. |
| `/recipes` | **Recipes** | Dishes with menu price, portion cost and **food-cost %** colour bands: green < 30%, amber 30–35%, red > 35% (configurable in Settings). Sortable by food-cost %. |
| `/recipes/new`, `/recipes/:id` | **Recipe editor** | Dish name, menu price (gross) and VAT rate, then ingredient rows (ingredient, quantity per portion, unit, yield %). Shows a **live cost breakdown** per row, the total portion cost and the food-cost %, plus a small history of how this dish's food cost changed over time. |
| `/alerts` | **Alerts** | Log of every price-creep alert (date, vendor, invoice, flagged items, affected dishes, whether the email was sent), filterable by date range and vendor. |
| `/settings` | **Settings / Profile** | Business name, alert recipient email, currency, language, **alert threshold %**, *email alerts on/off*, *detect pack shrinkage on/off*, food-cost colour-band limits. Account section: email (read-only), log out. **Your data** (Step 6): download all data (JSON) and the price history (CSV); **delete account** after typing DELETE (redirects to login with a confirmation notice). |
| `/billing` *(Step 10)* | **Billing** | Current plan and status, free-trial usage ("3 of 5 free invoices used") or the monthly quota bar, upgrade (`POST /api/billing/checkout` → redirect to the Paddle checkout page on `gemheap.com/pay`, back to `/billing?paid=1`), and a "Manage subscription" button that opens the Paddle customer portal (update card, cancel, download receipts). Also shows banners when the free invoices are used up, payment is past due, or the quota is reached. |

#### Shared layout

- **Top navbar:** logo, main navigation (Dashboard · Invoices · Items · Ingredients · Recipes · Alerts), an **Upload** button, a user menu (Settings, Log out; Billing from Step 10), and a language switcher from Step 9. On phones it collapses into an offcanvas menu.
- **Global banners:** onboarding incomplete (MVP). From Step 10 also: free invoices nearly or fully used, payment past due, quota nearly reached.
- **Toasts** for success and error feedback. **Confirmation modals** for destructive actions.

### 2.4 Route guards

| Guard | Rule |
|-------|------|
| `requiresAuth` | If there is no loaded user, call `GET /api/me`. On `401`, redirect to `/login?redirect=…`. |
| `guestOnly` | `/login` redirects a logged-in user to `/dashboard`. |
| `onboarding` | A user with no business name is sent to `/onboarding` once per session. |
| `entitlement` *(Step 10)* | Upload is blocked (with an upgrade prompt) once the 5 free invoices are used and there is no active subscription, or when the subscription is `canceled` or `paused`. |

---

## 3. UI Technical Stack

| Concern | Choice | Notes |
|---------|--------|-------|
| Framework | **Vue 3** (Composition API, `<script setup>`) | |
| Language | **TypeScript** (strict) | DTOs mirror the Go structs in `creep-guard-be` |
| Build tool | **Vite** | Dev server with an `/api` proxy, hashed and code-split production bundles |
| UI kit | **Bootstrap 5.3** + **bootstrap-vue-next** + **Bootstrap Icons** | Tables, forms, modals, offcanvas, toasts; colour modes (light/dark) |
| State | **Pinia** | `auth` (Step 1); `invoices`, `catalog` (vendors, SKUs, ingredients), `recipes`, `ui` added with their pages |
| Routing | **Vue Router 5** | HTML5 history mode, lazy-loaded routes, guards |
| i18n | **vue-i18n** (Composition mode) | `en`, `ro`, `ru`; locale-aware number/date/unit formatting; ro/ru plural rules |
| Charts | **Chart.js** + **vue-chartjs** | Price trends, food-cost history |
| HTTP | Thin typed `fetch` wrapper | `credentials: 'include'`, JSON errors mapped to toasts, global 401 handling |
| Dates | Native `Intl` (+ `date-fns` if needed in Step 4) | Date-range presets, ISO dates for the API |
| Money | Decimal strings from the API, formatted with `Intl.NumberFormat` | No float math on prices in the UI |
| Payments *(Step 10)* | **Paddle**, server-created transactions | No Paddle.js in the app: the backend creates the transaction and the browser is redirected to `gemheap.com/pay?_ptxn=…` (Paddle.js runs there), so the app's CSP stays strict |
| Testing | **Vitest** + **@vue/test-utils** | Unit tests for composables, formatters and stores |
| Quality | **vue-tsc**, **ESLint** (flat config, `eslint-plugin-vue`, `typescript-eslint`), **Prettier** | `npm run lint`, `npm run typecheck` |
| Hosting | **S3 (private) + CloudFront (OAC)** | Provisioned by `creep-guard-be` Terraform; this repo only builds and syncs |
| Runtime | Node.js LTS (build only) | No server-side rendering |

---

## 4. Project Structure

```
creep-guard-ui/
├── index.html
├── package.json
├── vite.config.ts                 # @ alias, /api proxy → API_PROXY_TARGET, mock mode, Vitest config
├── mock/api.ts                    # dev-only API stub (npm run dev:mock), never bundled
├── tsconfig.json                  # references tsconfig.app.json (src, tests) + tsconfig.node.json (vite config, mock)
├── eslint.config.js · .prettierrc.json · .prettierignore
├── env.d.ts                       # typed import.meta.env
├── .env.example                   # template; copy to .env.local / .env.production.local
├── Makefile                       # build / deploy helpers (see §5)
├── public/
│   ├── favicon.svg
│   └── robots.txt
├── tests/
│   └── unit/                      # Vitest specs
└── src/
    ├── main.ts                    # app bootstrap: Pinia, Router, i18n, Bootstrap
    ├── App.vue                    # <BApp> root (toast/modal orchestrators) + <RouterView>
    ├── router/
    │   ├── index.ts               # router instance, page titles, stale-chunk reload
    │   ├── routes.ts              # route table: AppLayout / PublicLayout children, meta (titleKey, plannedStep)
    │   └── guards.ts              # requiresAuth, guestOnly, onboarding (once per session), safe redirects; Step 10: entitlement
    ├── api/
    │   ├── client.ts              # fetch wrapper: base '/api', credentials, error mapping, 401 handler
    │   ├── auth.ts                # requestCode, verifyCode, logout
    │   ├── me.ts                  # getMe, updateMe
    │   ├── errors.ts              # helpers for ApiError details (retry_after_seconds, remaining_attempts, field)
    │   ├── invoices.ts            # [Step 3] requestUpload + uploadFile (XHR to S3, progress), list, get, header/line edits, mapping, reprocess, delete, vendors
    │   ├── account.ts             # [Step 6] export URLs (JSON, items CSV), delete account
    │   ├── items.ts               # item history
    │   ├── catalog.ts             # vendors, csv profiles, skus, ingredients
    │   ├── recipes.ts
    │   ├── alerts.ts · dashboard.ts · settings.ts
    │   └── billing.ts             # (Step 10) GET /billing, POST /billing/checkout → redirect URL, POST /billing/portal
    ├── types/                     # DTOs mirroring creep-guard-be (Invoice, Line, Sku, Ingredient, Recipe, Alert, Tenant…)
    ├── stores/                    # Pinia: auth, tenant, invoices, catalog, recipes, ui
    ├── composables/
    │   ├── useSettingsForm.ts     # [Step 2] settings form state + per-field API validation errors
    │   ├── useInvoicePolling.ts   # [Step 3] poll an invoice every 2 s until it leaves UPLOADED/PROCESSING
    │   ├── useDateRange.ts        # presets + query-string sync
    │   ├── useMoney.ts            # locale-aware currency / unit-price formatting
    │   ├── usePagination.ts       # cursor pagination
    ├── layouts/
    │   ├── PublicLayout.vue       # landing, login, privacy notice; footer links to gemheap.com
    │   └── AppLayout.vue          # navbar, banners, content area
    ├── views/
    │   ├── public/                # LandingView (Step 7), PrivacyView, NotFoundView
    │   ├── auth/                  # LoginView, OnboardingView
    │   ├── DashboardView.vue
    │   ├── invoices/              # InvoicesListView, InvoiceUploadView, InvoiceDetailView
    │   ├── items/                 # [Step 4] ItemHistoryView (filters, server-side CSV export from Step 6), UnmappedItemsView (inline linking)
    │   ├── ingredients/           # [Step 4] IngredientsListView, IngredientDetailView (trend chart, linked items)
    │   ├── recipes/               # [Step 5] RecipesListView, RecipeEditorView (live cost breakdown)
    │   ├── AlertsView.vue
    │   ├── SettingsView.vue
    │   └── BillingView.vue        # (Step 10)
    ├── components/
    │   ├── settings/              # [Step 2] BusinessFields (shared by Onboarding and Settings)
    │   ├── common/                # [Step 4] DeltaBadge, FlagBadges · [Step 6] LoadingRows, LoadingBlock (skeletons) · [Step 9] LocaleSwitcher · later: DateRangePicker, EmptyState
    │   ├── invoices/              # [Step 3] StatusBadge, FileDropzone, LineReviewTable (inline edit), ColumnMappingPanel · [Step 8] InvoiceFilePreview (original photo/PDF next to the table), camera input, Checked button on unsure lines
    │   ├── catalog/               # (item linking is inline in UnmappedItemsView)
    │   ├── recipes/               # [Step 5] FoodCostBadge (Settings colour bands), AlertCard
    │   ├── charts/                # [Step 4] PriceTrendChart (Chart.js, lazy-loaded with the ingredient page) · FoodCostHistoryChart (Step 5)
    │   └── billing/               # PlanCard, QuotaBar (Step 10)
    ├── i18n/
    │   ├── index.ts
    │   └── locales/               # en.json (source) · ro.json, ru.json (Step 9; same keys — `tests/unit/i18n.spec.ts` checks it)
    ├── assets/
    │   └── styles/                # main.css (brand colours via Bootstrap CSS variables + app styles)
    └── utils/                     # format.ts, file.ts, dates.ts (range presets), match.ts (ingredient suggestions)
```

Conventions:

- **One API module per backend resource.** Views never call `fetch` directly.
- **Types first.** Every API response has a TypeScript type in `src/types/`. When a backend DTO changes, update its type in the same PR.
- **Views are thin.** Business formatting lives in composables and utils, and data caching in Pinia stores.
- **No hard-coded strings.** Every user-visible text goes through `t('…')`.

---

## 5. Build & Deploy

### 5.1 Prerequisites

- Node.js **LTS** and npm.
- AWS CLI v2 with the named profile **`roman`** (`[profile roman]` in `~/.aws/config` and its keys in `~/.aws/credentials`) that can write to the web bucket and create CloudFront invalidations. `make deploy` passes `--profile roman` (override with `AWS_PROFILE_NAME=…`), so an exported `AWS_PROFILE` in your shell doesn't matter. There is a single environment, `prod`.
- `creep-guard-be` infrastructure applied up to **Step 2** (the web bucket and the CloudFront distribution are created there), and its `terraform init` done locally. Its Terraform outputs give you the bucket name and distribution ID:

```bash
terraform -chdir=../creep-guard-be/terraform output -raw web_bucket        # e.g. creep-guard-prod-web-914795857048
terraform -chdir=../creep-guard-be/terraform output -raw distribution_id   # e.g. E1ABCDEF2GHIJK
terraform -chdir=../creep-guard-be/terraform output -raw app_url           # e.g. https://dXXXXXXXXXXXXX.cloudfront.net
```

### 5.2 Environment variables

Vite embeds `VITE_*` variables **into the public bundle at build time**. Put only public values here, never secrets.

| Variable | Example | Purpose |
|----------|---------|---------|
| `VITE_API_BASE` | `/api` | API prefix (same origin; leave as is) |
| `API_PROXY_TARGET` *(dev server only)* | `http://localhost:8080` | Where `npm run dev` proxies `/api`. Not exposed to the browser (no `VITE_` prefix). |
| `VITE_APP_URL` *(optional)* | `https://creepguard.gemheap.com` | Canonical URL. Usually unset: the app uses `window.location.origin`. |
| `VITE_DEFAULT_LOCALE` | `en` | Fallback language (the only one in the MVP) |

Files:

- `.env.example`: committed template.
- `.env.local`: local development (git-ignored).
- `.env.development.local` and `.env.production.local`: per-mode overrides (git-ignored).

### 5.3 Local development

```bash
npm ci
cp .env.example .env.local
npm run dev            # http://localhost:5173, /api → API_PROXY_TARGET (default http://localhost:8080)
npm run dev:mock       # http://localhost:5173, /api served by mock/api.ts (no backend needed)
```

**Mock mode** (`--mode mock`) mounts a Vite dev-server middleware at `/api` that simulates the API in memory: request-code / verify-code (**any email, code `123456`**, also printed in the terminal), `GET`/`PUT /me`, logout, and invoices. Any uploaded file becomes the README example invoice after about 1.5 s, missing supplier and date so you can try the review screen; a file named `scan….pdf` fails as a scanned PDF. Confirming, item history and ingredients (Step 4) are not mocked: use `make run-api` in `creep-guard-be` for those. Unknown routes return `501 not_implemented` in the standard error format. Add routes to `mock/api.ts` as backend endpoints are added. The mock exists only in the dev server and is never part of `dist/`.

**Against the real backend code:** run `make run-api` in `creep-guard-be` (in-memory store, no AWS) and `npm run dev` here. Login codes are printed in the API log (`MAILER=log`). Locally the session cookie is `cg_session` (not `Secure`, so it works over `http://localhost`).

`vite.config.ts` proxies `/api` to `API_PROXY_TARGET` (from `.env.local`, default the local backend `go run ./cmd/api` on port 8080). This keeps the same single-origin cookie model as production. `API_PROXY_TARGET` has no `VITE_` prefix, so it is never exposed to the browser.

To point at the deployed backend instead, set `API_PROXY_TARGET` to its CloudFront URL (`terraform output -raw app_url` in `creep-guard-be`, e.g. `https://dXXXXXXXXXXXXX.cloudfront.net`). Note that the `__Host-` cookie needs HTTPS, so for that setup run Vite with `server.https` (e.g. `@vitejs/plugin-basic-ssl`).

### 5.4 Scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | Vite dev server with HMR, `/api` proxied to the backend |
| `npm run dev:mock` | Vite dev server with the mock API |
| `npm run typecheck` | `vue-tsc --noEmit` for the app and node configs |
| `npm run lint` / `lint:fix` | ESLint + Prettier check / fix |
| `npm run test` / `test:watch` | Vitest unit + component tests (jsdom) |
| `npm run build` | `typecheck` + `vite build` → `dist/` |
| `npm run preview` | Serve `dist/` locally to smoke-test the production build |

### 5.5 Build output

`npm run build` produces static files only:

```
dist/
├── index.html                   # entry point (references hashed assets)
├── favicon.svg · robots.txt
└── assets/
    ├── index-<hash>.js          # app + vendor chunks (code-split per route)
    ├── <View>-<hash>.js
    └── index-<hash>.css         # Bootstrap + app styles, minified
```

Hashed file names allow **immutable long-term caching**. Only `index.html` must never be cached.

### 5.6 Deploy to S3 + CloudFront

```bash
BUCKET=$(terraform -chdir=../creep-guard-be/terraform output -raw web_bucket)
DIST_ID=$(terraform -chdir=../creep-guard-be/terraform output -raw distribution_id)

npm ci
npm run build

# 1. Hashed assets: cache for a year
aws s3 sync dist/ "s3://$BUCKET/" --delete \
  --exclude "index.html" \
  --cache-control "public,max-age=31536000,immutable"

# 2. Entry point: always revalidate
aws s3 cp dist/index.html "s3://$BUCKET/index.html" \
  --cache-control "no-cache" --content-type "text/html; charset=utf-8"

# 3. Invalidate only the entry point
aws cloudfront create-invalidation --distribution-id "$DIST_ID" --paths "/index.html"
```

The same steps as a `Makefile` target. It reads the bucket and distribution ID from the `creep-guard-be` Terraform outputs (`BE_TF_DIR`, default `../creep-guard-be/terraform`):

```makefile
BE_TF_DIR ?= ../creep-guard-be/terraform
BUCKET    := $(shell terraform -chdir=$(BE_TF_DIR) output -raw web_bucket)
DIST_ID   := $(shell terraform -chdir=$(BE_TF_DIR) output -raw distribution_id)

deploy: ## Build and deploy to S3 + CloudFront
	npm ci && npm run build
	aws s3 sync dist/ s3://$(BUCKET)/ --delete --exclude index.html --cache-control "public,max-age=31536000,immutable"
	aws s3 cp dist/index.html s3://$(BUCKET)/index.html --cache-control "no-cache" --content-type "text/html; charset=utf-8"
	aws cloudfront create-invalidation --distribution-id $(DIST_ID) --paths "/index.html"
```

Usage: `make deploy` (or `make deploy BUCKET=… DIST_ID=…` to override). The app is reached at `https://creepguard.gemheap.com` (`terraform output -raw app_url`); the `https://<id>.cloudfront.net` URL (`terraform output -raw cloudfront_url`) keeps working. The deploy process is the same either way.

Notes:

- **Order matters:** upload the assets first, then `index.html`, so a user never loads an `index.html` that points at chunks not uploaded yet.
- **SPA deep links** (`/invoices/123` on reload) are handled by a CloudFront Function in `creep-guard-be` that rewrites extension-less paths to `/index.html`. Don't add S3 website hosting or CloudFront custom error pages, because they would also mask real API 404s.
- **Security headers** (CSP, HSTS, X-Frame-Options) come from a CloudFront response-headers policy defined in `creep-guard-be`. If you add a new third-party script, update the CSP there as well (Paddle.js is not needed: checkout runs on gemheap.com).
- **Rollback:** check out the previous tag, then build and deploy again. Users with an open tab can hit missing chunks after a `--delete` sync, so the app reloads itself when a lazy chunk fails to load (`router.onError` → `location.reload()`).

### 5.7 CI/CD (after the MVP)

A GitHub Actions workflow runs `typecheck → lint → test → build` on pull requests. On a push to `main` it also runs **deploy**, using an AWS **OIDC** role restricted to `s3:PutObject/DeleteObject/ListBucket` on the web bucket and `cloudfront:CreateInvalidation` on the distribution. No long-lived AWS keys are stored in GitHub.
