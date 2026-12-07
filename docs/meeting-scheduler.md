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
| Availability workflow | **Live (published)** and tested against the real calendars, through the website too |
| Meeting-request workflow | Built and tested up to the email step. **Not published.** The "Send Invite Email" node has **no SMTP credential yet** |
| SMTP credential `flownexSmtpTeam01` | **Does not exist yet.** It is waiting for the user to paste the `team@` password into Coolify (see section 7) |
| Website changes | Done and type-checked, **not committed** |
| Production website env vars | **Not set.** It is unknown where the site is hosted. Ask the user |
| Leads and voice-note storage | **Not built.** The user has a plan coming. Voice notes are only mentioned in the event description |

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
| FlowNex - Meeting Request | `j9iI0NzD2b4ktsrM` (draft) | `n8n/flownex/meeting-request.wf.js` |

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

## 7. Next steps, in order

1. **User:** in Coolify, open FlowNex Workspace -> flownex-n8n -> Environment Variables, paste the `team@` password into `TEAM_SMTP_PASSWORD` (literal), save, and Redeploy. Claude must not enter passwords itself, even when asked.
2. Check that the credential exists: `list_credentials` on `n8n-flownex` should show `flownexSmtpTeam01`. If it doesn't, read the `credentials-init` container logs with Coolify `get_logs`.
3. Update the meeting workflow from `n8n/flownex/meeting-request.wf.js` (real secret substituted), so "Send Invite Email" gets the credential.
4. Run a real test booking with the visitor email `team@flownex-solutions.com` and a free slot, and check the email arrives with the invite. Then **clean up**: `DELETE` the event `.ics` from both shared calendars and `DELETE /ocs/v2.php/apps/spreed/api/v4/room/<token>` (OCS-APIRequest header). Use a temporary workflow and archive it afterwards.
5. Publish `j9iI0NzD2b4ktsrM`.
6. Set the four env vars on the production website host (ask where it's hosted), with `FLOWNEX_PUBLIC_BASE_URL` set to the real domain.
7. Later: lead and voice-note storage (wait for the user's plan), processing RSVP replies, a TURN server for Talk if calls fail behind strict firewalls, and switching off the old Alchemy workflows (below).

## 8. Things to leave alone

- **Alchemy n8n** (`n8n.alchemy-research.com`, MCP server `n8n`) still has the old Google-based "FlowNex - Availability Check" / "FlowNex - Meeting Request" workflows (`8M68bqaHfASmyOdb`, `7jGqZ3GjJh2SqOI7`), published. They are legacy: don't edit them, and deactivate them only when the user says so. `n8n/README.md` and `n8n/workflows/*.workflow.ts` describe that legacy setup.
- The Coolify stacks have more in them (nightly backups, 2FA enforcement, automation-password sync). The full compose files are in `infra/coolify/`. When editing one, update the Coolify service with the whole file (base64 `docker_compose_raw`) and keep the repo copy in step.
