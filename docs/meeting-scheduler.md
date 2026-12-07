# FlowNex meeting scheduler (`/schedule`): handover

Last updated: 2026-12-07. Read this before touching the schedule page, its API routes, or the FlowNex n8n workflows.

## 1. What it does

A visitor books a call with the founders (Koushik and Manoj) in the "instant meeting invite" style:

1. **Check availability.** The visitor picks a date, a time and a timezone (a dropdown that defaults to the browser's own). n8n converts the time to IST and checks **both founders' Nextcloud calendars**. A slot is bookable if **either** founder is free. The page says who is free, or suggests the 6 open times nearest the requested one (same day, shown in the visitor's timezone, with who is free for each).
2. **Book.** The visitor enters a name, email and problem (typed and/or a voice note) and submits. n8n re-checks the calendars, creates a **public Nextcloud Talk room** (guests join in the browser, no account), adds the free founder(s) to it, and writes the event into **each free founder's calendar**.
3. **Invite.** n8n emails a FlowNex-branded HTML invite with an `invite.ics` attachment (METHOD:REQUEST, so Gmail and Outlook show Accept/Decline) from `team@flownex-solutions.com` to the visitor, CC'ing the free founder(s).

Rules: 60-minute calls, starting between 10:00 and 18:00 IST (they must end by 19:00), searched in 30-minute steps. There is no weekday rule.

## 2. Current status

| Piece | State |
| --- | --- |
| Availability workflow | **Live.** Tested against the real calendars, through the website too |
| Meeting-request workflow | **Live.** Full end-to-end test on 2026-12-07: invites delivered to koushiknox@gmail.com and mkson1987@gmail.com, CC founders |
| Error alert workflow | **Live.** It is the error workflow for both of the above: production failures email koushik@ and manoj@ |
| SMTP credential `flownexSmtpTeam01` | Exists. It was imported from Coolify `TEAM_SMTP_PASSWORD`. The user plans to rotate the password: update the env var and restart flownex-n8n |
| Website | Hosted on Coolify as app `flownex-website` (see section 6a), deployed from **`main`** |
| Domain | `https://www.flownex-solutions.com` (primary). `flownex-solutions.com` redirects to www. DNS is on **Cloudflare**, which Coolify is not connected to, so the user edits records in the Cloudflare dashboard |
| Leads and voice-note storage | **Not built.** The user has a plan coming. Voice notes are mentioned in the event description; the file itself is kept on the website's `/app/.data` volume |
| Test bookings | All deleted on 2026-12-07: events in both calendars and their Talk rooms. Approved test client addresses: koushiknox@gmail.com, mkson1987@gmail.com |

## 3. Request flow

```
Browser (components/ScheduleForm.tsx)
  -> POST /api/availability     (app/api/availability/route.ts -> lib/flow/n8n.ts)
       -> n8n  POST https://n8n.flownex-solutions.com/webhook/flownex/availability
            -> CalDAV REPORT on both shared calendars -> JSON {available, hosts, alternatives, alternativeDetails}
  -> POST /api/meeting-request  (multipart; app/api/meeting-request/route.ts -> lib/flow/meeting-service.ts)
       -> n8n  POST https://n8n.flownex-solutions.com/webhook/flownex/meeting-request
            -> recheck -> Talk room -> PUT events -> SMTP invite -> JSON {success, meetingLink, hosts, leadId, ...}
```

The Next.js backend sends the header `x-flownex-webhook-secret`. Both workflows reject any request without it (HTTP 401). The secret's value is in `.env.local` (gitignored) and is hard-coded in the first Code node ("Validate Request") of each workflow. The repo copies replace it with `__FLOWNEX_N8N_WEBHOOK_SECRET__`.

Errors returned to the website: 422 invalid fields, 401 bad secret, 409 `slot_unavailable` (nobody free on recheck; the form then says "That time was just taken").

## 4. Infrastructure (no Google anywhere)

FlowNex has **no Google Workspace**. Everything runs on the user's VPS, managed by **Coolify** (project "FlowNex Workspace"), and on Hostinger for mail.

| Thing | Where / ID |
| --- | --- |
| Nextcloud 35 | `https://workspace.flownex-solutions.com`. Coolify service `flownex-workspace` (uuid `pwmgmdlvpiedxoltfg2xmj1v`) |
| FlowNex n8n | `https://n8n.flownex-solutions.com`. Coolify service `flownex-n8n` (uuid `ujqmbyvluqk9etznwtxgqvcl`). MCP server name `n8n-flownex` |
| Nextcloud users | `Koushik Bhandary` (display "Koushik"), `Manoj Sharma` ("Manoj"), `flownex-automation` ("n8n - FlowNex", the service account, exempt from 2FA), `flownexadmin` |
| Shared calendars (edit rights, as seen by `flownex-automation`) | `/remote.php/dav/calendars/flownex-automation/personal_shared_by_Koushik%20Bhandary/` and `.../personal_shared_by_Manoj%20Sharma/` |
| Nextcloud Talk | `spreed` 25.0.8, installed by the cron container's one-time marker `v5` |
| Mail | Hostinger "Premium Business Email", order `OR4a1f74cd43812ad418a1e9c2bc96`, 3 seats: `koushik@`, `manoj@`, `team@flownex-solutions.com`. SMTP is `smtp.hostinger.com:465`, SSL |
| Nextcloud system mail | **Off.** It isn't needed: n8n sends the email |

n8n credentials:
- `flownexNcCred001`, "FlowNex Nextcloud (flownex-automation)", type `nextCloudApi`. HTTP Request nodes use it via `authentication: predefinedCredentialType`, `nodeCredentialType: nextCloudApi`. It works for both CalDAV and the Talk OCS API.
- `flownexSmtpTeam01`, "FlowNex SMTP (team@)", type `smtp`. **Created automatically** by the `credentials-init` container from Coolify env `TEAM_SMTP_PASSWORD` when the `flownex-n8n` service is redeployed. It re-imports only when the value changes and never prints it.

Both credentials are created by **container start-up scripts** reading Coolify env vars. The n8n MCP has no tool for creating credentials. See `infra/coolify/flownex-n8n.compose.yml`.

## 5. n8n workflows

| Workflow | ID | Source in repo |
| --- | --- | --- |
| FlowNex - Availability Check | `09MYzVfzoCA5ikRZ` (published) | `n8n/flownex/availability-check.wf.js` |
| FlowNex - Meeting Request | `j9iI0NzD2b4ktsrM` (published) | `n8n/flownex/meeting-request.wf.js` |
| FlowNex - Error Alert | `aG5Lq6gDSOgXuhay` (published) | `n8n/flownex/error-alert.wf.js` |

**Invite email:** the design comes from the user's Stitch export (`stitch_flownex_booking_email_redesign`). It is embedded **as base64** in the "Prepare Invite Email" Code node, and its placeholders (`{{first_name}}`, `{{meeting_date}}`, `{{meeting_time}}`, `{{timezone}}`, `{{ist_block}}`, `{{host_names}}`, `{{talk_url}}`, `{{problem}}`) are replaced with HTML-escaped values. `{{ist_block}}` is empty for IST visitors. To change the design, edit the HTML, re-encode it, and replace the base64 string; the scratch generator used before was a small Node script, which is easy to recreate. For small changes, prefer `update_workflow` with `setNodeParameter` on `/jsCode` over re-uploading the whole workflow.

Both are written with the n8n Workflow SDK. To change one, edit the repo file, put the real secret back in place of `__FLOWNEX_N8N_WEBHOOK_SECRET__` (from `.env.local`), and call `validate_workflow`, then `update_workflow`. SDK gotchas found the hard way:
- **No arrow-function helpers** in SDK code (e.g. `const params = (x) => ({...})`). Inline the objects. Arrow functions *inside* `jsCode` strings or `expr()` strings are fine.
- Inside `jsCode` template literals, regex backslashes are doubled (`\\d`, `\\s`).
- Referencing a credential id that doesn't exist makes creation fail. The repo copy of the meeting workflow **already contains** `credentials: { smtp: { id: 'flownexSmtpTeam01', ... } }` on "Send Invite Email". The live draft does not, because the credential didn't exist yet.
- Test locally first: run the Code blocks against sample data with luxon (`DateTime` is the only global they need).

Meeting-request node chain: Validate Request -> Recheck Koushik/Manoj Calendar (CalDAV REPORT with `expand`) -> Pick Hosts -> Anyone Free? -> Create Talk Room (`POST /ocs/v2.php/apps/spreed/api/v4/room`, `roomType: 3` = public) -> One Item Per Host -> Add Host To Talk Room -> Build Calendar Events -> Save Event To Host Calendar (`PUT <calendar>/<leadId>.ics`) -> Prepare Invite Email -> Send Invite Email -> Respond Scheduled.

Calendar details:
- The event UID is `<leadId lowercased>@flownex-solutions.com` and the file is `<leadId>.ics`. A retried submission overwrites the same event, and Pick Hosts ignores an existing event with the same UID.
- The ORGANIZER is `team@`. Every ATTENDEE in the calendar copy carries `SCHEDULE-AGENT=CLIENT`, so Nextcloud never sends its own iMIP emails. The emailed `.ics` has the same event without that parameter, plus `METHOD:REQUEST`.
- Busy parsing skips `TRANSP:TRANSPARENT` and `STATUS:CANCELLED`. All-day events count as busy for the whole IST day.
- Visitor RSVPs (Accept/Decline) go to the `team@` inbox. Nothing processes them yet.

## 6. Website code

- `components/ScheduleForm.tsx` has the timezone `<select>` (`Intl.supportedValuesOf('timeZone')`), the "X & Y are both free" / "X is free" message, alternative chips (`AlternativeSlot`: `time` in HH:mm is what gets set, `label` is what's shown, plus `hosts`), the 409 handling, and a "With" row on the success screen.
- `lib/api.ts` holds the types (`AvailabilityResponse.hosts/alternativeDetails`, `MeetingRequestResponse.error/meetingLink/hosts`).
- `lib/flow/meeting-service.ts` passes `hosts` through from n8n. Leads are also saved locally by `lib/flow/storage.ts` (older code, unchanged).
- `lib/flow/*` validation still accepts the old optional `urgency` / `improvementAreas` fields (harmless legacy).
- Env vars, read by `lib/flow/n8n.ts`: `FLOWNEX_N8N_AVAILABILITY_URL`, `FLOWNEX_N8N_MEETING_REQUEST_URL`, `FLOWNEX_N8N_WEBHOOK_SECRET`, `FLOWNEX_PUBLIC_BASE_URL`. Real values go in `.env.local` (gitignored via `.env*.local`). **`.env` is tracked by git: never put secrets in it.**
- Dev: `npm run dev`. If port 3000 is busy it picks 3001.
- Hardening:
  - Per-IP rate limits (`lib/flow/rate-limit.ts`, in-memory): availability 30 per 10 minutes, booking 5 per hour, otherwise HTTP 429.
  - A hidden honeypot field `website`: bots that fill it get a fake success and nothing is booked.
  - Security headers in `next.config.js`, with the microphone allowed for voice notes.
  - A failed booking retried with the same form data is re-processed under the same Lead ID rather than reported as a success.

## 6a. Hosting (Coolify)

| Thing | Value |
| --- | --- |
| App | `flownex-website`, uuid `fizrzuimni7bmh5ozdappkpr`, project "FlowNex Workspace" / production |
| Source | GitHub `AlchemyKoushik/FlowNex-Website`, branch `main`, via GitHub App `alchemy-koushik-git-hub` (`qxx34ujmn7w1f47eu8lb79uj`) |
| Build | `Dockerfile` (multi-stage, node 22 alpine, runs `next build` / `next start` directly because the npm scripts use `cmd /c`). Port 3000 |
| Domains | `https://www.flownex-solutions.com,https://flownex-solutions.com`, redirect = `www`, force HTTPS. Let's Encrypt certificates are issued once DNS points at `69.62.79.35`. `FLOWNEX_PUBLIC_BASE_URL=https://www.flownex-solutions.com` |
| Env (runtime) | `FLOWNEX_N8N_AVAILABILITY_URL`, `FLOWNEX_N8N_MEETING_REQUEST_URL`, `FLOWNEX_N8N_WEBHOOK_SECRET`, `FLOWNEX_PUBLIC_BASE_URL` |
| Storage | Persistent volume at `/app/.data` (lead JSON and voice notes) |

To redeploy: push to `main` and run Coolify `deploy` on the app uuid. (`scheduler-prod` was merged into `main` on 2026-12-07 and is no longer used.)

DNS (Cloudflare, zone flownex-solutions.com): `@` and `www` must be **A 69.62.79.35, DNS only (grey cloud)**, like `n8n` and `workspace`, with no other A/AAAA/CNAME records for those names.

## 6b. SEO and launch files

- `lib/site.ts` is the single source for site URL, name, title, description and services.
- `app/layout.tsx` holds the root metadata (title template, canonical, Open Graph/Twitter, robots, theme colour) and the Organization + WebSite JSON-LD.
- `app/sitemap.ts` and `app/robots.ts` (which disallows `/api/`). **Add new pages to the sitemap.**
- `app/manifest.ts`, `app/icon.svg` (the brand mark), `app/apple-icon.tsx`, and `app/opengraph-image.tsx` plus `twitter-image.tsx` (generated 1200x630 card).
- A page that sets its own `openGraph`/`twitter` must repeat images, siteName and type: Next replaces these objects rather than merging them (see `app/schedule/page.tsx`).
- `app/not-found.tsx` (branded 404, noindex), `public/.well-known/security.txt` (expires 2027-12-31: renew it), and HSTS in `next.config.js`.
- WhatsApp: the CONNECT / CONNECT WITH US buttons (`components/Header.tsx`, `components/Footer.tsx`) link to `https://wa.me/918617628427` (+91 8617628427, the user's number).

## 6c. Mobile and responsive notes

- Header (`components/Header.tsx`): the logo is left-aligned below `xl` (1280px) and centred from `xl` up. Below that width the centred logo collided with the buttons. On phones (<640px) Connect is icon-only and the wordmark is just "FLOWNEX". Below `md` the header has a solid blurred bar so content never scrolls under it.
- How we work (`components/Method.tsx`): on phones the cards form a tight, fully opaque deck (y offset 14px) with svh-based heights. Desktop keeps the fanned layout.
- What we build (`components/Showcase.tsx`): on phones the cards are centred (85vw, 7.5vw side padding) and snap one per step via a `gsap.matchMedia` branch. At 640px and up the original continuous scrub is unchanged.
- Schedule page: smaller top padding and form spacing on phones, with a full-width submit button.
- How to check: a desktop Chrome window can't be resized below its minimum width, so use a temporary `public/__mobile.html` that loads the page in 390px and 360px iframes, and scroll them with `contentWindow.scrollTo`. **Delete it before committing.** Also check 768, 1024 and 1300px for the header.

## 7. Next steps

1. Once DNS points at the VPS, check that `https://www.flownex-solutions.com` serves the site with a valid certificate and that the apex redirects to www. Then submit `https://www.flownex-solutions.com/sitemap.xml` in Google Search Console (the user verifies the domain there).
2. Optionally delete the remote branch `scheduler-prod`.
3. The privacy policy (`app/privacy/page.tsx`, linked from the schedule form and the footer, and listed in the sitemap) was drafted by Claude from the site's real data handling on 2026-12-07. Have it reviewed (ideally by a lawyer) and update `LAST_UPDATED` whenever it changes, or whenever data handling changes (new processors, analytics, lead storage).
4. The user will rotate the `team@` password: they update `TEAM_SMTP_PASSWORD` in Coolify and restart flownex-n8n, and `credentials-init` re-imports it.
5. Later: lead and voice-note storage (wait for the user's plan), processing RSVP replies sent to team@, a TURN server for Talk if calls fail behind strict firewalls, switching off the old Alchemy workflows (below), and possibly a slot lock against two simultaneous bookings of the same slot (currently only re-checked, not locked).

Claude must never enter passwords itself (Coolify, Hostinger, n8n), even when asked; the user does that.

## 8. Things to leave alone

- **Alchemy n8n** (`n8n.alchemy-research.com`, MCP server `n8n`) still has the old Google-based "FlowNex - Availability Check" / "FlowNex - Meeting Request" workflows (`8M68bqaHfASmyOdb`, `7jGqZ3GjJh2SqOI7`), published. They are legacy: don't edit them, and deactivate them only when the user says so. `n8n/README.md` and `n8n/workflows/*.workflow.ts` describe that legacy setup.
- The Coolify stacks have more in them (nightly backups, 2FA enforcement, automation-password sync). The full compose files are in `infra/coolify/`. When editing one, update the Coolify service with the whole file (base64 `docker_compose_raw`) and keep the repo copy in step.
