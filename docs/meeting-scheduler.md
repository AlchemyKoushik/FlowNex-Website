# FlowNex website and meeting scheduler: handover

Last updated: 2026-12-11. Read this before changing the website, the `/schedule` booking flow, its API routes, the FlowNex n8n workflows, the Coolify stacks or the domain.

Ground rules:
- Claude never enters passwords or tokens anywhere (Coolify, Hostinger, n8n, Cloudflare), even when asked; the user does that.
- `.env` is tracked by git, so real values go only in `.env.local`, which is gitignored.
- The `n8n-flownex` MCP server is FlowNex's n8n. The `n8n` server is Alchemy's: don't change FlowNex things there.

## 1. What is live

| Piece | State |
| --- | --- |
| Website | **Live** at `https://www.flownex-solutions.com`. The bare domain `flownex-solutions.com` redirects to www |
| HTTPS | Let's Encrypt certificates on both names (issued 2026-12-07, valid to March 2027, renewed automatically by Coolify/Traefik) |
| Booking flow (`/schedule`) | **Live.** Tested end to end, including through the hosted site |
| n8n workflows | Availability Check, Meeting Request and Error Alert are all published |
| Invite email | Sent from `team@flownex-solutions.com` using the user's Stitch design |
| Mobile layout | Done (section 8) |
| SEO and launch files | Done (section 9) |
| Privacy policy | Live at `/privacy` (Claude's draft; the user should review it). Discloses Google Analytics |
| Analytics | **Live.** GA4 measurement ID `G-R6F4PV5MST` via Google tag `GTM-N36QSH8Z` on every page, production builds only (section 9). Data verified in GA4 Realtime on 2026-12-07 |
| Git | A single branch, `main`, which is what Coolify deploys |
| Leads and voice-note storage | Each booking becomes a row in the user's Google Sheet "FlowNex Meeting Scheduling (Source: Website)" via the **FlowNex - Lead Log** workflow (section 5). Voice notes are transcribed by Whisper and stored in Nextcloud (`flownex-automation`: `/Voice Notes/<leadId>.webm`) with a public share link in the sheet; a copy also stays on the website's `/app/.data` volume |

## 2. What the booking flow does

A visitor books a call with the founders (Koushik and Manoj) in the "instant meeting invite" style:

1. **Check availability.** The visitor picks a date, a time and a timezone (a dropdown that defaults to the browser's own). n8n converts the time to IST and checks **both founders' Nextcloud calendars**. A slot is bookable if **either** founder is free. The page says "Our team is free at that time", or suggests the 6 open times nearest the requested one (same day, in the visitor's timezone). **No founder names reach the visitor** (page, API responses, email, emailed .ics): the founders don't want their names on the site.
2. **Book.** The visitor enters a name, email and problem (typed and/or a voice note) and submits. n8n re-checks the calendars, creates a **public Nextcloud Talk room** (guests join in the browser with no account), adds the free founder(s) to it, and writes the event into **each free founder's calendar**.
3. **Invite.** n8n emails the branded invite with `invite.ics` (METHOD:REQUEST, so Gmail and Outlook show Accept/Decline) from `team@` to the visitor, **BCC**'ing the free founder(s). The email says "With: The FlowNex team"; the emailed `.ics` lists only the visitor and the `team@` organizer, while the founders' calendar copies keep the host attendees and a "FlowNex host(s)" line.

Rules: 60-minute calls, starting between 10:00 and 18:00 IST (they must end by 19:00), searched in 30-minute steps. There is no weekday rule. Approved test client addresses: `koushiknox@gmail.com`, `mkson1987@gmail.com`.

## 3. Request flow

```
Browser (components/ScheduleForm.tsx)
  -> POST /api/availability     (app/api/availability/route.ts -> lib/flow/n8n.ts)
       -> n8n  POST https://n8n.flownex-solutions.com/webhook/flownex/availability
            -> CalDAV REPORT on both shared calendars -> {available, alternatives, alternativeDetails}  (no host names)
  -> POST /api/meeting-request  (multipart; app/api/meeting-request/route.ts -> lib/flow/meeting-service.ts)
       -> n8n  POST https://n8n.flownex-solutions.com/webhook/flownex/meeting-request
            -> recheck -> Talk room -> PUT events -> SMTP invite -> {success, meetingLink, leadId, ...}  (no host names)
```

- The Next.js backend sends the header `x-flownex-webhook-secret`. Both workflows reject a request without it (HTTP 401). The value is in Coolify app env and `.env.local`, and is hard-coded in each workflow's first Code node ("Validate Request"). The repo copies replace it with `__FLOWNEX_N8N_WEBHOOK_SECRET__`.
- Errors returned to the website: 422 invalid fields, 401 bad secret, 409 `slot_unavailable` (nobody free on recheck; the form says "That time was just taken"), 429 rate-limited (from Next.js).

## 4. Infrastructure (no Google anywhere)

FlowNex has **no Google Workspace**. Everything runs on the user's Hostinger VPS (`69.62.79.35`, IPv6 `2a02:4780:12:985d::1`), managed by **Coolify** (project "FlowNex Workspace", uuid `qizhctkv28nwva3gmki28y9g`), with Hostinger for mail.

| Thing | Where / ID |
| --- | --- |
| Website | Coolify app `flownex-website`, uuid `fizrzuimni7bmh5ozdappkpr` (section 7) |
| Nextcloud 35 | `https://workspace.flownex-solutions.com`. Coolify service `flownex-workspace` (uuid `pwmgmdlvpiedxoltfg2xmj1v`) |
| FlowNex n8n | `https://n8n.flownex-solutions.com`. Coolify service `flownex-n8n` (uuid `ujqmbyvluqk9etznwtxgqvcl`). MCP server name `n8n-flownex` |
| Whisper (speech to text) | **No domain, internal only.** Coolify service `flownex-whisper` (uuid `efuuzb4smvmushcel1vtpnhh`), container `whisper-efuuzb4smvmushcel1vtpnhh:9000`, image `onerahmet/openai-whisper-asr-webservice:v2.0.1`, faster-whisper `small` int8 on CPU (2 GB / 2 CPU cap). Compose: `infra/coolify/flownex-whisper.compose.yml` |
| Nextcloud users | `Koushik Bhandary` (display "Koushik"), `Manoj Sharma` ("Manoj"), `flownex-automation` ("n8n - FlowNex", the service account, exempt from 2FA), `flownexadmin` |
| Shared calendars (edit rights, as seen by `flownex-automation`) | `/remote.php/dav/calendars/flownex-automation/personal_shared_by_Koushik%20Bhandary/` and `.../personal_shared_by_Manoj%20Sharma/` |
| Nextcloud Talk | `spreed` 25.0.8, installed by the cron container's one-time marker `v5` |
| Mail | Hostinger "Premium Business Email", order `OR4a1f74cd43812ad418a1e9c2bc96`, 3 seats: `koushik@`, `manoj@`, `team@flownex-solutions.com`. SMTP `smtp.hostinger.com:465`, SSL. SPF, DKIM and DMARC (`p=none`) are set |
| Nextcloud system mail | **Off.** It isn't needed: n8n sends the email |
| DNS | **Cloudflare** (zone `flownex-solutions.com`), managed by the user in the dashboard; Coolify has no Cloudflare token. All records are **DNS only (grey cloud)**: `@` A `69.62.79.35`, `www` CNAME `flownex-solutions.com`, `n8n` and `workspace` A `69.62.79.35`. With the proxy on (orange), Let's Encrypt can't issue certificates. Never leave a second A/AAAA record on `@`: an old Hostinger parking IP (`2.57.91.91`) once caused half the visits to show a parked page |

n8n credentials (both created by **container start-up scripts** from Coolify env vars, because the n8n MCP can't create credentials; see `infra/coolify/flownex-n8n.compose.yml`):
- `flownexNcCred001`, "FlowNex Nextcloud (flownex-automation)", type `nextCloudApi`, from `FLOWNEX_AUTOMATION_PASSWORD`. HTTP Request nodes use it via `authentication: predefinedCredentialType`, `nodeCredentialType: nextCloudApi`, for both CalDAV and the Talk OCS API.
- `flownexSmtpTeam01`, "FlowNex SMTP (team@)", type `smtp`, from `TEAM_SMTP_PASSWORD` (literal), imported by the `credentials-init` container when flownex-n8n restarts. **To rotate the team@ password:** the user updates `TEAM_SMTP_PASSWORD` in Coolify (flownex-n8n), then restarts the service.

## 5. n8n workflows

| Workflow | ID | Source in repo |
| --- | --- | --- |
| FlowNex - Availability Check | `09MYzVfzoCA5ikRZ` | `n8n/flownex/availability-check.wf.js` |
| FlowNex - Meeting Request | `j9iI0NzD2b4ktsrM` | `n8n/flownex/meeting-request.wf.js` |
| FlowNex - Error Alert | `aG5Lq6gDSOgXuhay` | `n8n/flownex/error-alert.wf.js` |
| FlowNex - Lead Log | `HNSUxhduP2R4GWm9` | `n8n/flownex/lead-log.wf.js` |

**Lead Log** (webhook `POST /webhook/flownex/lead-log`, Header Auth credential "FlowNex website webhook secret" = the `x-flownex-webhook-secret` value; the user creates it): Read Lead -> Has Voice Note? -> [Ensure Voice Notes Folder (errors ignored when it exists) -> Back To Lead -> Upload Voice Note -> Share Voice Note (public link, read-only)] -> Build Sheet Row -> Add Lead To Sheet (Google Sheets, service-account credential "FlowNex Google Sheets (service account)", `appendOrUpdate` on `Lead ID`, `USER_ENTERED`; Voice Recs is `=HYPERLINK("https://www.flownex-solutions.com/listen/<share token>", "Listen")` and Voice File Link the raw Nextcloud share URL, and Problem text starting with `= + - @` is prefixed with `'` so it can't run as a formula). It answers the website immediately (`onReceived`); failures email the founders through Error Alert.

The Availability, Meeting Request and Error Alert workflows are published. The Availability and Meeting Request workflows have `errorWorkflow = aG5Lq6gDSOgXuhay` and `saveDataErrorExecution = all`, so any **production** failure emails koushik@ and manoj@ from team@ with the failed step, the error and a link to the run. Manual and test runs don't trigger it.

**Invite email:** the design is the user's Stitch export (`stitch_flownex_booking_email_redesign`), embedded **as base64** in the "Prepare Invite Email" Code node. Its placeholders (`{{first_name}}`, `{{meeting_date}}`, `{{meeting_time}}`, `{{timezone}}`, `{{ist_block}}`, `{{host_names}}`, `{{talk_url}}`, `{{problem}}`) are replaced with HTML-escaped values; `{{ist_block}}` is empty for IST visitors; `{{host_names}}` is always "The FlowNex team". To change the design, edit the HTML, re-encode it, and replace the base64 string. "Send Invite Email" uses credential `flownexSmtpTeam01`, from `FlowNex <team@flownex-solutions.com>`, replyTo team@, BCC the hosts.

Editing workflows:
- The repo files are the source of truth. For small changes, use `update_workflow` operations (`setNodeParameter` on `/jsCode`, `setNodeCredential`, `setWorkflowSettings`) rather than re-uploading. For a full rebuild, put the real secret back in place of `__FLOWNEX_N8N_WEBHOOK_SECRET__`, run `validate_workflow`, then `update_workflow`. A change to a published workflow needs `publish_workflow` again.
- SDK gotchas:
  - No arrow-function helpers in SDK code; inline the objects. Arrow functions inside `jsCode` or `expr()` strings are fine.
  - Inside `jsCode` template literals, regex backslashes are doubled (`\\d`).
  - Referencing a credential id that doesn't exist makes creation fail.
- Test Code blocks locally against sample data with luxon (`DateTime` is the only global they need).
- Clean up test data with a temporary manual workflow (Nextcloud credential, HTTP `DELETE` on the `.ics` files and `/ocs/v2.php/apps/spreed/api/v4/room/<token>`), then archive it.

Meeting-request node chain: Validate Request -> Recheck Koushik/Manoj Calendar (CalDAV REPORT with `expand`) -> Pick Hosts -> Anyone Free? -> Create Talk Room (`roomType: 3` = public) -> One Item Per Host -> Add Host To Talk Room -> Build Calendar Events -> Save Event To Host Calendar (`PUT <calendar>/<leadId>.ics`) -> Prepare Invite Email -> Send Invite Email -> Respond Scheduled.

Calendar details:
- The event UID is `<leadId lowercased>@flownex-solutions.com` and the file is `<leadId>.ics`. A retried submission overwrites the same event, and Pick Hosts ignores an existing event with the same UID.
- The ORGANIZER is `team@`. Calendar-copy attendees carry `SCHEDULE-AGENT=CLIENT`, so Nextcloud sends no iMIP emails of its own. The emailed `.ics` drops that parameter and adds `METHOD:REQUEST`.
- Busy parsing skips `TRANSP:TRANSPARENT` and `STATUS:CANCELLED`. All-day events block the whole IST day.
- Visitor RSVPs go to the team@ inbox. Nothing processes them yet.

## 6. Website code

- `components/ScheduleForm.tsx` has:
  - brand pickers instead of native inputs: `components/schedule/DatePicker.tsx` (calendar, past days disabled, arrow keys/PageUp/PageDown), `TimePicker.tsx` (half-hour slots in 12-hour format; an off-grid suggested slot is kept in the list) and `TimezonePicker.tsx` (searchable by city, region or `GMT+5:30`; shows current names for zones browsers still list under old ones, e.g. Chrome's `Asia/Calcutta` shows as Kolkata). Shared open/close and styles: `components/schedule/usePopover.ts`. Lists scroll internally and focus moves use `preventScroll`, so opening a picker never moves the page
  - sections 02 (details), 03 (problem) and Submit render **only after the time is confirmed**, fade in (`animate-reveal`) and scroll into view; changing the date, time or timezone hides them again (typed values are kept)
  - the voice recorder: a live level meter from the real microphone signal (Web Audio `AnalyserNode`, drawn on the bars without re-rendering), real playback progress and elapsed/total time, Re-record, and an inline message if the microphone is blocked
  - the "Our team is free" message and alternative chips (`AlternativeSlot`: `time` in HH:mm is what gets set, `label` is what's shown)
  - availability error messages
  - the 409 handling
  - the "With: The FlowNex team" row on the success screen
  - the hidden honeypot field `website`
  - the privacy-policy link
- `lib/api.ts` holds the request and response types.
- `lib/flow/meeting-service.ts`: a failed attempt retried with the same form data is re-processed under the same Lead ID (only a COMPLETED lead short-circuits as a duplicate). It doesn't pass host names to the browser.
- `lib/flow/storage.ts` and `lib/flow/audio.ts` save lead JSON and voice notes under `.data/` (a persistent volume in production).
- `lib/flow/rate-limit.ts` is an in-memory per-IP limiter: availability 30 per 10 minutes, booking 5 per hour, transcription 10 per 10 minutes, otherwise 429.
- **Voice or Text:** section 03 of `ScheduleForm` has a Voice | Text switch (default Voice). Only the chosen one is submitted: a voice note with an empty problem, or typed text with no audio. Nothing is transcribed on the visitor's screen.
- **Lead logging** (`lib/flow/lead-log.ts`, called at the end of a successful `processMeetingRequest`, never for duplicates): runs in the background after the visitor already has their answer. For a voice note it first gets a transcript from Whisper (`lib/flow/transcribe.ts`, `FLOWNEX_WHISPER_URL`), then posts the lead (multipart, with the audio) to the Lead Log webhook. Failures are only logged (`[FlowNex lead-log]` / `[FlowNex transcribe]` in the website container logs); the booking itself is unaffected. A transcription failure still logs the row, with "(couldn't transcribe: listen to the voice note)" as the problem.
- Env vars (read by `lib/flow/n8n.ts`): `FLOWNEX_N8N_AVAILABILITY_URL`, `FLOWNEX_N8N_MEETING_REQUEST_URL`, `FLOWNEX_N8N_WEBHOOK_SECRET`, `FLOWNEX_PUBLIC_BASE_URL`. Also `FLOWNEX_WHISPER_URL` (`http://whisper-efuuzb4smvmushcel1vtpnhh:9000`) and `FLOWNEX_N8N_LEAD_LOG_URL` (`https://n8n.flownex-solutions.com/webhook/flownex/lead-log`). Without the lead-log URL nothing is logged; without the Whisper URL voice leads are logged without a transcript.
- `next.config.js` sets security headers: HSTS, nosniff, X-Frame-Options, Referrer-Policy, and a Permissions-Policy that allows the microphone for voice notes.
- **Performance rules** (from the 2026-12-11 Lighthouse pass, section 14):
  - Below-the-fold sections (Solutions, Method, Showcase, Footer) build their GSAP/ScrollTrigger setup through `deferSetup()` (`lib/deferSetup.ts`), each in its own task after hydration. Creating a ScrollTrigger forces layout; doing them all in the hydration task made one long task. Keep new below-the-fold scroll animations on the same pattern. The Hero is not deferred (the intro runs on load).
  - The showcase animations (`components/showcase/*Animation.tsx`) create their timelines **paused**; `pauseWhenHidden` starts them once a card is within half a screen of the viewport (`rootMargin: "50%"`), so their first frame, including the `tl.set()` initial states, renders before the card is visible.
  - Don't render browser-only values (timezone, `Date.now()`, `window` sizes) during render in client components: the page is prerendered on the server, and a mismatch makes React discard the server HTML (this was the `/schedule` hydration error, React #418).
- Contact links: the CONNECT / CONNECT WITH US buttons (`components/Header.tsx`, `components/Footer.tsx`) open `https://wa.me/918617628427` (+91 8617628427).

## 7. Hosting, deploys and git

| Thing | Value |
| --- | --- |
| App | Coolify `flownex-website`, uuid `fizrzuimni7bmh5ozdappkpr`, project "FlowNex Workspace" / production |
| Source | GitHub `AlchemyKoushik/FlowNex-Website`, branch **`main`** (the only branch), via GitHub App `alchemy-koushik-git-hub` (`qxx34ujmn7w1f47eu8lb79uj`) |
| Build | `Dockerfile` (multi-stage, node 22 alpine; runs `next build` / `next start` directly, because the npm scripts use Windows-only `cmd /c`). Port 3000 |
| Domains | `https://www.flownex-solutions.com,https://flownex-solutions.com`, redirect = `www`, force HTTPS. The apex redirect is a 302 (Coolify's default) |
| Env (runtime) | The four `FLOWNEX_*` vars above; `FLOWNEX_PUBLIC_BASE_URL=https://www.flownex-solutions.com` |
| Storage | Persistent volume `flownex-website-data` at `/app/.data` |

- **To ship a change:**
  1. Commit it on `main` and push.
  2. Run Coolify `deploy` on the app uuid. There's no auto-deploy webhook, so trigger it explicitly. Add `cancel_previous: building` if an older build is still running.
  3. A build takes about 2 to 10 minutes. Check it by fetching a page and looking for the change.
- **Local checks:** run `npx tsc --noEmit` and `node node_modules/next/dist/bin/next build`. If the build says "Cannot find module for page", stale output from the dev server is the cause: run `node scripts/clean-build.mjs` and rebuild.
- **Git notes:**
  - `core.autocrlf=true` gives harmless "LF will be replaced by CRLF" warnings.
  - `*.tsbuildinfo` is gitignored (the TypeScript build cache).
  - If a commit is interrupted, a stale `.git/*.lock` can be left behind. Check that no git process is running before removing it.
  - The editor's source-control panel can show stale "modified" markers. `git status` is the truth.

## 8. Mobile and responsive notes

- **Header** (`components/Header.tsx`):
  - The logo is left-aligned below `xl` (1280px) and centred from `xl` up. Below that width the centred logo collided with the buttons.
  - On phones (<640px) Connect is icon-only and the wordmark is just "FLOWNEX".
  - Below `md` the header has a solid blurred bar.
- **How we work** (`components/Method.tsx`): on phones the cards form a tight, opaque deck (y offset 14px) with svh-based heights. Desktop keeps the fanned layout.
- **What we build** (`components/Showcase.tsx`): on phones the cards are centred (85vw, 7.5vw side padding) and snap one per step via a `gsap.matchMedia` branch. At 640px and up the original continuous scrub is unchanged.
- **Schedule page:** smaller top padding and form spacing on phones, with a full-width submit button.
- **How to check:** a desktop Chrome window can't be resized small enough. Instead, put a temporary `public/__mobile.html` (iframes at 390px and 360px, scrolled with `contentWindow.scrollTo`) behind the **dev** server; `next start` only serves public files present at build time. **Delete it before committing.** Also check the header at 768, 1024 and 1300px.

## 9. SEO, launch and legal files

- `lib/site.ts` is the single source for site URL, name, title, description, location (Durgapur, West Bengal, India), contact email, brand colours and services.
- `app/layout.tsx` holds the root metadata (title template `%s | FlowNex Solutions`, canonical, Open Graph/Twitter cards, robots, theme colour) and the Organization + WebSite JSON-LD.
- `app/sitemap.ts` lists `/`, `/about`, `/schedule` and `/privacy`. **Add new pages here.** `app/robots.ts` allows everything except `/api/` and points to the sitemap.
- `app/manifest.ts`, `app/icon.svg` (the brand mark from `Logo (FlatIcon)/SVG Files/Pink Logo.txt`), `app/apple-icon.tsx`, and `app/opengraph-image.tsx` plus `twitter-image.tsx` (generated 1200x630 card, "Business systems that actually flow.").
- A page that sets its own `openGraph`/`twitter` must repeat images, siteName and type: Next replaces these objects rather than merging them (see `app/schedule/page.tsx`, `app/privacy/page.tsx`).
- **Analytics:** the Google tag `GTM-N36QSH8Z` (`GOOGLE_TAG_ID` in `lib/site.ts`) is loaded in `app/layout.tsx` with `next/script` (`afterInteractive`), in production builds only, so `npm run dev` traffic isn't counted. `GTM-N36QSH8Z` is the stream's own Google tag, which Google upgraded to a Tag Manager container. It is already linked to the GA4 destination, so **no tags need adding in Tag Manager**; open it from GA4 → Admin → Data streams → stream → Configure tag settings (it doesn't appear on tagmanager.google.com's account list). GA4 lives in Analytics account `418922960`, property `567717456`, web stream `16498028486`, measurement ID `G-R6F4PV5MST`, with Enhanced measurement on (it counts client-side page changes). A duplicate, unused GA account (`418915887`, `G-BF06W4Q3LY`) was moved to the GA Trash Can on 2026-12-07, at the user's request. It is restorable for 35 days, then deleted permanently. There is no cookie-consent banner yet; consider one (or Google Consent Mode) if EU/UK traffic matters.
- **Brand disambiguation** (Google mixes FlowNex up with other "Flownex" companies):
  - The Organization JSON-LD has `alternateName` "FlowNex", a PostalAddress (Durgapur, West Bengal, IN) and a PNG `logo` (`public/logo.png`, 512x512, rendered from `app/icon.svg` with sharp).
  - **Not set yet:** `sameAs` (no public profiles exist yet) and `legalName` (the company isn't registered yet). Add them to the Organization in `app/layout.tsx` when they exist.
  - The hero `h1` and the footer wordmark `h2` carry an `sr-only` " Solutions" so the heading text is the full name. Nothing visible changed.
  - `/about` (`app/about/page.tsx`) is a plain-text About page with AboutPage JSON-LD, linked from the footer bar. **The founders don't want their names on the site**: don't add them.
- `app/not-found.tsx` is the branded 404 ("Lost the flow", noindex).
- `public/.well-known/security.txt` expires 2027-12-31: renew it.
- **Privacy policy** (`app/privacy/page.tsx`, `/privacy`):
  - Claude drafted it on 2026-12-07 from the site's real data handling: form data, IP for spam protection, storage on own servers and Nextcloud, Hostinger for hosting and email, Google Analytics cookies ("Cookies and analytics" section, with opt-out links), retention, rights, DPDP Act 2023 and GDPR.
  - It is linked from the schedule form text and the footer bar, and listed in the sitemap.
  - **The user should review it** (ideally with a lawyer).
  - Update `LAST_UPDATED` and the text whenever data handling changes (analytics, lead storage, new providers).

## 10. Next steps

1. **User:** add the domain in Google Search Console and submit `https://www.flownex-solutions.com/sitemap.xml`.
2. **User:** review the privacy policy text.
3. **User:** rotate the team@ password (section 4).
4. Lead logging to Google Sheets: see the 2026-12-15 log for what's left.
5. Later:
   - process RSVP replies sent to team@
   - a TURN server for Talk if calls fail behind strict firewalls
   - switch off the old Alchemy workflows (section 11)
   - possibly lock slots against two simultaneous bookings (currently re-checked, not locked)
   - a 301 rather than 302 apex redirect if wanted

## 11. Things to leave alone

- **Alchemy n8n** (`n8n.alchemy-research.com`, MCP server `n8n`) still has the old Google-based "FlowNex - Availability Check" / "FlowNex - Meeting Request" workflows (`8M68bqaHfASmyOdb`, `7jGqZ3GjJh2SqOI7`), published. They are legacy: don't edit them; deactivate them only when the user says so. `n8n/README.md` and `n8n/workflows/*.workflow.ts` describe that legacy setup.
- The Coolify stacks also handle nightly backups, 2FA enforcement and automation-password sync. The full compose files are in `infra/coolify/`. When editing one, update the Coolify service with the whole file (base64 `docker_compose_raw`) and keep the repo copy in step.

## 12. Log of 2026-12-07

1. **Investigated.** The old scheduler ran on Alchemy's n8n with Google Calendar, Sheets and Drive. FlowNex has no Google, so the flow was rebuilt on FlowNex's own stack: Nextcloud calendars and Talk, FlowNex n8n, and Hostinger mail.
2. **Nextcloud:**
   - The founders shared their calendars with `flownex-automation` (edit rights).
   - Nextcloud Talk was installed via the cron marker `v5` in the workspace compose.
3. **n8n:**
   - Built the Availability Check and Meeting Request workflows.
   - Added the SMTP credential import to `credentials-init` (Coolify `TEAM_SMTP_PASSWORD`).
   - The user created the `team@` mailbox and set its password.
4. **Website integration:**
   - Timezone picker and "who is free" UI, using the n8n webhook URLs and shared secret.
   - `.env.local` gitignored.
   - Handover docs, `CLAUDE.md`, and repo copies of the workflows and compose files.
5. **New invite email:** the user's Stitch design, embedded in the workflow.
6. **Production hardening:**
   - Error Alert workflow.
   - Rate limits and honeypot.
   - Security headers.
   - Fixed a retry bug: a failed booking resubmitted with the same data was reported as booked.
   - Clearer availability errors.
7. **End-to-end tests:** invites delivered to koushiknox@gmail.com and mkson1987@gmail.com (founders CC'd), plus a booking through the hosted site. All test bookings and Talk rooms were deleted afterwards.
8. **Hosting:**
   - Dockerfile and Coolify app `flownex-website`, first on an sslip URL, then `www.flownex-solutions.com` with the apex redirecting.
   - The user fixed Cloudflare DNS (grey cloud, removed the old parking A record), and Let's Encrypt certificates were issued for both names.
9. **Launch essentials:**
   - sitemap, robots, metadata and Open Graph/Twitter cards, JSON-LD, manifest, icons, social image, 404, security.txt, HSTS
   - the header logo now links home
   - the user's pending Solutions copy and logo sources were committed
10. **Contact:** real WhatsApp number (`wa.me/918617628427`).
11. **Mobile-friendly pass:** header, How we work, What we build, schedule page.
12. **Privacy policy page**, linked from the form and the footer.
13. **Git cleanup:**
    - Merged everything into `main` and deleted `scheduler-prod` (local and GitHub), so `main` is the only branch.
    - Untracked `tsconfig.tsbuildinfo` and gitignored `*.tsbuildinfo`.
14. **Google tag** `GTM-N36QSH8Z` added for GA4 (production only), and the privacy policy updated to disclose Google Analytics cookies. Verified in the user's browser: the container is linked to GA4 `G-R6F4PV5MST` (account 418922960), and Realtime showed page_view and session_start.
15. **Duplicate GA4 account** `418915887` moved to the Trash Can (user request); `418922960` / `G-R6F4PV5MST` is the only active account.

## 13. Log of 2026-12-08

1. **Search favicon:** the site serves its favicon correctly; Google's favicon service already has the logo. The globe in search results will update after Google recrawls the homepage (request indexing in Search Console).
2. **Brand disambiguation for Google** (section 9): description now says "FlowNex Solutions", Organization JSON-LD with alternateName, address and PNG logo, full name in the hero/footer headings, new `/about` page in the sitemap and footer.

## 14. Log of 2026-12-11 (Lighthouse pass)

Measured with Lighthouse 13 on local production builds, baseline (previous `main`) vs new, interleaved, Google Tag Manager blocked on both. Medians.

| Page | Before (mobile) | After (mobile) | Desktop |
| --- | --- | --- | --- |
| Home | Perf 80-86, TBT 331 ms (7 runs) | Perf 87-90, TBT 145 ms (7 runs) | 100 both, TBT 57 -> 0 ms |
| /schedule | Accessibility 78 | Accessibility 96 | Accessibility 78 -> 96 |
| /about | TBT 107 ms | TBT 55 ms | unchanged (100) |

Live baseline before the change (www, mobile / desktop): home Perf 88-90 / 100, A11y 95; /schedule Perf 90-92 / 99-100, A11y 78, Best Practices 96 (console error); /about Perf 96-98 / 99-100.

1. **`/schedule` hydration error (React #418), fixed.** `ScheduleForm` read the timezone and timezone list from `Intl` during render, so the server (UTC in the container) and the visitor's browser rendered different `<option>` text. React then threw away the server HTML and re-rendered the page on the client (console error, Best Practices 96, slower LCP). The timezone list and default are now filled in after mount.
2. **Accessibility:** schedule form labels are tied to their fields (`htmlFor`/`id`), and the icon-only voice-note buttons (record, play/pause, delete) have names. The showcase card captions went from `text-white/40` (3.7:1) to `text-white/50` (5.3:1), the smallest step that passes.
3. **Main-thread work:** below-the-fold GSAP setup deferred out of the hydration task (`deferSetup`), and showcase timelines no longer render while far off screen. Scroll geometry checked identical (document height, pin positions and lengths).
4. **Looked at and deliberately left alone:**
   - Render-blocking CSS: tried `experimental.inlineCss`. The CSS is 48 KB raw (10 KB gzipped), and Next also copies it into the RSC payload, so every HTML response grew by ~100 KB raw / ~20 KB gzipped and the CSS stopped being cacheable. Reverted: one cached stylesheet is the better trade.
   - Legacy JavaScript (Array.prototype.at etc.): Next 15's own 1.4 KB polyfill module, imported unconditionally by the framework. Lighthouse's "12 KiB" is an estimate. Removing it means patching Next internals and dropping older Safari; not worth it.
   - Unused JavaScript: mostly the Google Tag Manager script (third party) and the Next/React runtime.
   - Fonts: all self-hosted via `next/font`, preloaded, Lighthouse's font-display check passes. `display: "block"` is kept on purpose so the brand fonts never flash a fallback.
   - Images: the site has no `<img>` content images (logos are inline SVG); nothing to optimise.
   - DOM: ~930 elements, under Lighthouse's thresholds.
5. **Open:** the pink buttons (`SCHEDULE` / `SCHEDULE A MEETING`, white on `#ff2a6d`) are 3.6:1, below the 4.5:1 needed for small text. Passing needs a darker button pink (about `#e01e5a`) or dark text, which changes the brand look; waiting on the user's decision. This is the only remaining accessibility failure (home/about stay at 95).

## 15. Log of 2026-12-14

1. **Founder names removed from everything a visitor sees** (user request): the `/schedule` messages, alternative chips and success screen say "Our team" / "The FlowNex team"; both n8n workflows and `lib/flow/meeting-service.ts` no longer return `hosts`; the invite email says "With: The FlowNex team", the founders are BCC'd instead of CC'd, and the emailed `.ics` drops the host attendees and host line. Nextcloud calendars, Talk room membership and the error-alert emails are unchanged (internal).

## 16. Log of 2026-12-15

1. **Voice notes now become editable text** (user request). New Coolify service `flownex-whisper` (section 4), self-hosted so no audio leaves FlowNex; first start downloaded the `small` model in 32 s. New route `app/api/transcribe`, form changes in `ScheduleForm` (section 6), and a privacy-policy paragraph saying voice notes are transcribed on our own servers. The voice note is still attached to the booking, as the user wanted both.
2. Tested locally against a stand-in Whisper server: route accepts audio and rejects wrong types or a missing file; at 390px the transcript is appended under any typed text, the voice-note player stays, and a failed transcription shows a fallback message.
3. **Live and verified** (deploy `mkc2jc15sno4epsbyz2piw4e`, commit `3251e00`). `FLOWNEX_WHISPER_URL` added to the website app in Coolify; the website reaches the Whisper container over Coolify's network. A 13-second spoken test clip came back word-perfect through `https://www.flownex-solutions.com/api/transcribe` in 9 to 11 seconds, so expect roughly 0.7 s of waiting per second of speech. If that's too slow, set `ASR_MODEL=base` in the compose (faster, less accurate) and redeploy the service.
4. **Changed the same day (user decision):** on-screen transcription was dropped. The visitor now picks **Voice or Text**; after a booking the website transcribes voice notes in the background and sends every lead to the new **FlowNex - Lead Log** workflow, which puts the recording in Nextcloud with a share link and adds a row to the user's Google Sheet "FlowNex Meeting Scheduling (Source: Website)". `app/api/transcribe` was removed. Privacy policy updated (transcription after submit, Google Sheets as a processor).
5. **Credentials the user creates in FlowNex n8n** (Claude doesn't enter secrets): "FlowNex Google Sheets (service account)" (Google Service Account API, the same service account as Alchemy's "Koushik's Google Service Account Creds.") and "FlowNex website webhook secret" (Header Auth: name `x-flownex-webhook-secret`, value = the website's `FLOWNEX_N8N_WEBHOOK_SECRET`). The sheet must be shared with the service account's email as Editor.
6. **Sheet wired up:** the user created "Koushik's GSA for GSheet Actions" (service account) and "Header Auth account" (webhook secret) in FlowNex n8n and pointed at the existing **FlowNex Lead Sheet** (`1r3dBdS3yrOraTzPaid2vYA6haiBb5eNzGvifL41t7WE`, Sheet1). The workflow fills the sheet's existing legacy headers (Lead ID, Name, Email, Preferred Date/Time, Client Timezone, Timezone, Requested Time IST, Problem, Voice Recs = "Listen" link, Voice File Link, Meeting Status, Meeting Link, Meeting Start/End in IST, Invitation Status, Overall Lead Status, Created/Updated At) and ignores unknown columns. A manual text-path run wrote test row `FN-2026-999999`.
7. **Schedule page design pass** (user request): details/problem/submit hidden until the time is confirmed; brand date, time and searchable timezone pickers; recorder and player rebuilt without fake visuals (random bars, fixed 10-second progress bar, hover gradient line, glow shadows, nested pill, `alert()`). Checked at 390, 360 and 1920px, with keyboard, and against the live availability check.
8. **Live test bookings** `FN-2026-000009` (text path of the lead log ran because n8n names an upload `voiceRecording0`, so the voice branch was skipped: fixed by taking whichever file arrives) and `FN-2026-000010` (full voice path: Nextcloud upload, share link, transcript and row all correct). Invitation Status is now always SENT (the website only logs bookings whose invite was sent).
9. **`/listen/<token>` page** (`app/listen/[token]/page.tsx`, `components/VoiceNotePlayer.tsx`): Nextcloud's public share page draws audio-only `.webm` as a 0x0 video, so the sheet's "Listen" opens this private brand player instead. It plays `https://workspace.flownex-solutions.com/public.php/dav/files/<token>/` and offers Download. Noindex, disallowed in `robots.txt`, deliberately **not** in the sitemap. Anyone with the link can listen (same as the Nextcloud share link it wraps).
10. **Cleanup** (temporary workflow `hOhJvF1fu22qlPLC`, now archived): deleted test rows FN-2026-999999/000009/000010 from the sheet, both test events from both founders' calendars, both Talk rooms, and `/Voice Notes/FN-2026-000010.webm`. **Left behind:** the two test leads' JSON and voice files on the website volume (`/app/.data/flownex/`, no exec access from here) and the two invite emails in koushiknox@gmail.com. The empty "Voice Notes" folder in `flownex-automation`'s Nextcloud stays for real leads.
11. **Schedule landing layout** (user request): removed the white line under the header (the main section's `border-t`). From `xl` (1280px) up, the heading and the "When should we talk?" step are vertically centred on the first screen: the heading column is sticky at `top-0` with `h-svh` and centres its content; section 01 of the form is `min-h-svh` and centred (`xl:!mt-0` cancels the form's `space-y` gap after the hidden honeypot). The heading scales `clamp(4.5rem, 6vw, 6rem)` from xl so it never overruns its column (it did at 1280-1440). Below 1280 the page stacks as before; side by side at 1024 overlapped.
