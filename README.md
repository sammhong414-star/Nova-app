# Northstar — AI Agency OS

A human-supervised command centre for a website agency: prospect research, evidence-based audits, website concepts, client projects, payment readiness and delivery coordination.

## Run locally

```bash
npm install
npm run dev
```

Build with `npm run build`.

## Current status

This is the **MVP dashboard foundation**. It includes a responsive interface, sample prospect pipeline, prospect intake, editable stage and permission fields, website concept preview, project and payment readiness screens, and an integration checklist.

It is currently a front-end demo:
- No real AI agents are connected.
- No business search or automated outreach is active.
- No WhatsApp messages or calls are sent.
- No payment is collected.
- No website is generated or published from this dashboard.
- Prospect sample data is illustrative and stored only in the current browser.

## Next integration

Connect the existing **Premium Website OS** in Replit as the production website engine. Do not duplicate that project. Inspect its actual framework, API surface and deployment flow first, then build a secure server-side adapter.

See `docs/architecture.md` and `docs/consent-and-payments.md` before enabling integrations.

Use permission-based communications, verified payment webhooks, server-side secrets, human approval for contracts and production publishing, and a complete audit trail. A public phone number is not automatic consent for automated marketing.
