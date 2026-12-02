# rahuldevstack.pro

The personal portfolio of **Rahuldev Muthamsetty** — a four-screen, motion-led
site: a giant hero wordmark, a scrollable section list, a 3D ring of project
cards, and a contact page.

Live: <https://rahuldevstack.pro> · mirror: <https://rahuldevv777.github.io/rahuldevstack.pro/>

## Stack

- Vite + React 19 + TypeScript
- One stylesheet (`src/index.css`), Archivo Variable (via `@fontsource-variable`)
- `lucide-react` icons, hand-drawn SVG glyphs
- No router, no state library — a single rAF ticker drives every animation

## Structure

```
src/
  App.tsx                 four-page vertical track, wheel/touch/key gesture engine,
                          page lock, hash routing, detail state
  components/
    Menu.tsx              section headings, caption + teaser, exit only at the ends
    RingPage.tsx          51-card 3D ring: drag, sideways wheel, arrow keys, dialog
    Detail.tsx            About / Projects / Education / Skills overlay with a
                          shared-element heading and virtual scrolling
    DetailContent.tsx     the copy for those four pages
    Contact.tsx           contact page + floating nav
    AssetIcon.tsx         icon set used on the ring cards
    FitHeading.tsx        heading that always fits the column
  data/
    cv.json               single source of truth for all content
    cv.ts                 typed accessors over cv.json
    content.ts            menu + page content views
    assets.ts             ring card data and colours
  hooks/
    useVirtualScroll.ts   inertial content column, overscroll closes the page
    useReducedMotion.ts   respects prefers-reduced-motion
  lib/
    ticker.ts             one requestAnimationFrame loop for the whole site
    motion.ts             easings, clamp, damp
    otp.ts                client for the phone-reveal endpoints
  index.css               every style on the site
api/
  otp/send.ts             emails a hashed one-time code, logs the visitor
  otp/verify.ts           checks the code, returns the protected number
public/                   resume PDF, favicon, hero mark, robots.txt
```

## Local development

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
npm run preview  # serve the built site
npm run lint
```

## Routes
Hash-based, so they work on any static host:

| URL          | Screen                        |
| ------------ | ----------------------------- |
| `/`          | hero (PORTFOLIO)              |
| `/#menu`     | sections                      |
| `/#assets`   | project ring                  |
| `/#contact`  | contact                       |
| `/#about` `/#projects` `/#education` `/#skills` | detail pages |

## Deploying

The build is fully static and uses relative asset paths, so it runs unchanged
on Vercel, Netlify, Cloudflare Pages, GitHub Pages or plain shared hosting.

### Vercel (primary)

Live at <https://rahuldevstack.pro> — every push to `main` builds and publishes.

- Framework preset: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm ci`
- Environment variables: see **Phone reveal (OTP)** below
- Functions: everything in `api/` runs on Vercel's free Edge runtime

The apex domain is canonical; `www.rahuldevstack.pro` permanently redirects
(308) to it. DNS is hosted at the registrar (Hostinger): `A @` → `216.198.79.1`
and `64.29.17.1`, `CNAME www` → `319382d54ff7a7be.vercel-dns-017.com`. Certificates
are issued automatically by Vercel.

To roll back, open **Deployments** in Vercel and promote an earlier build.

### Automatic deploys from your Mac

```bash
npm run watch
```

Watches `src/`, `public/`, `scripts/`, `index.html` and the configs. After a
save settles (8 s) it type-checks and builds; if the build passes it commits
everything and pushes to `main`, and Vercel publishes about a minute later. If
the build fails it commits nothing, so a half-finished edit never reaches the
live site. Progress goes to `.auto-deploy.log`.

```bash
touch .no-autodeploy   # pause
rm .no-autodeploy      # resume
```

It is installed as a macOS login service (`~/Library/LaunchAgents/pro.rahuldevstack.autodeploy.plist`),
so it starts with the Mac and restarts itself if it ever stops. To remove it:

```bash
launchctl bootout gui/$(id -u)/pro.rahuldevstack.autodeploy
rm ~/Library/LaunchAgents/pro.rahuldevstack.autodeploy.plist
```

### GitHub Pages (mirror)

`npm run deploy` builds and publishes `dist/` to the `gh-pages` branch, served at
<https://rahuldevv777.github.io/rahuldevstack.pro/>. Useful as a spare copy; the
canonical site is the domain on Vercel.

## Phone reveal (OTP)

The contact page shows a masked number. A visitor enters **their phone + email**,
gets a 6-digit code by email, and only after verifying does the server return the
real number. The number lives in a server env var, never in the bundle.

`api/otp/send.ts` → rate-limits, hashes the code (SHA-256 + `OTP_SECRET`), stores
it in Redis for 10 minutes, emails it, and logs the attempt.
`api/otp/verify.ts` → 5 tries max, deletes the code on success, logs the verify,
returns `CONTACT_PHONE`.

Both run on Vercel's free Edge runtime with no npm dependencies.

### Free setup (one-time, ~5 minutes)

1. **Storage — Upstash Redis** (free 10k commands/day)
   - <https://console.upstash.com> → create a database → **REST API** tab
   - copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`
2. **Email — Google Apps Script** (your own Gmail, 100/day free, no signup)
   - Follow the header of `scripts/otp-mail-apps-script.js`:
     script.google.com → new project → paste the file → set the secret →
     **Deploy → New deployment → Web app**, *Execute as: Me*, *Who has access:
     Anyone* → copy the `/exec` URL
   - env vars: `OTP_MAIL_WEBHOOK_URL` (that URL) and `OTP_MAIL_SECRET` (same
     secret)
   - Alternatives: `RESEND_API_KEY` (needs a verified domain) or
     `BREVO_API_KEY` — only one provider is used, in that priority order.
3. **Vercel env vars** → Project → Settings → Environment Variables:
   `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`,
   `OTP_MAIL_WEBHOOK_URL`, `OTP_MAIL_SECRET`, `OTP_SECRET`
   (`openssl rand -hex 32`), `CONTACT_PHONE`
4. Redeploy. Full list and formatting: `.env.example`.

Visitor attempts land in the Redis list `leads` (most recent first, capped at
1000) as JSON: `{ at, event, phone, email, ip, userAgent }` — read them in the
Upstash **Data Browser**, or `GET /lrange/leads/0/999` with the REST token.

Limits: 10 sends/hour per IP, 3 per phone, 5 wrong codes per code.

Local testing: `npx vercel dev` (Vite alone does not serve `api/`). The GitHub
Pages mirror is static only — the OTP endpoints exist on Vercel.

## Content

Everything the site says lives in `src/data/cv.json` — profile, projects,
education, skills and the ring cards. Edit that file, rebuild, and every screen
follows.
