# FlowNex website

Next.js marketing site for FlowNex Solutions. The `/schedule` page books calls with the founders via FlowNex's own n8n, Nextcloud and Hostinger mail. There is no Google.

**Before working on the schedule page, its API routes (`app/api/*`, `lib/flow/*`), the FlowNex n8n workflows, or the Coolify stacks, read [docs/meeting-scheduler.md](docs/meeting-scheduler.md).** It has the architecture, IDs, current status and next steps.

Ground rules for this repo:
- `.env` is tracked by git. Put real values only in `.env.local` (gitignored).
- Use the `n8n-flownex` MCP server for FlowNex workflows. The `n8n` server is Alchemy's instance; don't change FlowNex things there.
- Never enter passwords into Coolify, Hostinger or n8n. The user does that, and container start-up scripts turn Coolify env vars into n8n credentials.
- Workflow sources live in `n8n/flownex/` and compose sources in `infra/coolify/`. Keep them in step with what's deployed.
