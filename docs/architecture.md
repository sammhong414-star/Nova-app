# Northstar AI Agency OS — architecture

## Product goal
A human-supervised website agency operating system. It researches business opportunities, prepares evidence-based website concepts, manages permission-based conversations, converts approved briefs into projects, verifies payment and coordinates delivery.

## Current implementation
- React + TypeScript + Vite dashboard.
- Local browser storage for demo prospect records only.
- Sample records are illustrative and must be replaced with verified data.
- No external messaging, calling, payment, database, AI, video, Replit or deployment integrations are active.

## Target service boundaries
1. Scout — collects public business facts and records source URLs and retrieval dates.
2. Auditor — checks a business website against a transparent checklist; every claim links to evidence.
3. Conversation service — contacts only where channel consent and policy requirements are satisfied; records opt-in, scope, timestamp, source and opt-out.
4. Voice service — handles inbound calls and explicitly requested callbacks; identifies itself as an AI assistant.
5. Concept builder — creates a private, clearly labelled concept from approved content and licensed assets.
6. Proposal service — generates an accessible proposal and demo walkthrough.
7. Billing service — creates checkout sessions server-side and accepts payment state only from verified, signed provider webhooks.
8. Production service — creates a client project from an approved brief, runs checks and deploys only after required approval.
9. Operations dashboard — records events, audit trails, failures and human approval decisions.

## Recommended build sequence
- Connect and inspect the existing Premium Website OS project in Replit; reuse it as the production website engine instead of duplicating it.
- Add a real database and authentication before multi-user or persistent production use.
- Implement lead provenance and consent records before outreach integration.
- Add payment checkout and signed webhooks before accepting real payments.
- Add a job queue and idempotency for website generation and deployment.
- Add monitoring, backups, access controls, retention rules and manual override.

## Security rules
- Keep API secrets server-side. Never expose private keys through VITE_ browser variables.
- Enforce role-based access and tenant isolation on the server.
- Require human review for proposals, contracts, refunds, domain changes and production publication during MVP.
- Treat external websites and messages as untrusted input.
- Do not automatically contact scraped numbers or send unsolicited bulk messages.
