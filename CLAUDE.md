# FlowNex website

Next.js brand website for FlowNex Solutions, live at https://www.flownex-solutions.com. The `/schedule` page books calls with the founders via FlowNex's own n8n, Nextcloud and Hostinger mail. There is no Google.

**Before changing anything (pages, the schedule flow and its API routes in `app/api/*` and `lib/flow/*`, the FlowNex n8n workflows, the Coolify stacks, the domain or the SEO files), read [docs/meeting-scheduler.md](docs/meeting-scheduler.md).** It has the architecture, IDs, live status, how to deploy, and a log of past work.

Ground rules for this repo:
- `main` is the only branch, and it's what Coolify deploys. To ship: push to `main`, then trigger the Coolify deploy for app `fizrzuimni7bmh5ozdappkpr`.
- `.env` is tracked by git. Put real values only in `.env.local` (gitignored).
- Use the `n8n-flownex` MCP server for FlowNex workflows. The `n8n` server is Alchemy's instance; don't change FlowNex things there.
- Never enter passwords or tokens into Coolify, Hostinger, n8n or Cloudflare. The user does that, and container start-up scripts turn Coolify env vars into n8n credentials.
- Keep it mobile-friendly: check phone widths (390/360px) and the header at 768, 1024 and 1300px.
- New pages go in `app/sitemap.ts`. If data handling changes, update the privacy policy.
- Workflow sources live in `n8n/flownex/` and compose sources in `infra/coolify/`. Keep them in step with what's deployed.
