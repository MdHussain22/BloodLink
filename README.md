# BloodLink

**Website:** [https://bloodlink-hussain.onrender.com](https://bloodlink-hussain.onrender.com)

Community demo for coordinating potential red-cell donors. React and Vite build the UI. Express serves it and the JSON API from one origin. The database is PostgreSQL on Neon.

## Local development

Use Node 22 or 24. Run `npm ci`, copy .env.example to .env, set DATABASE_URL to a dedicated PostgreSQL database and generate JWT_SECRET with `openssl rand -hex 48`. Never commit credentials. Run `npm run migrate` against an empty database as its owner, then `npm run dev`. Open http://localhost:5173. For a production preview run `npm run build && npm start` and visit http://localhost:5000.

## Render

Use a Node web service on main with build command `npm ci && npm run build` and start command `npm start`. Set JWT_SECRET and a pooled Neon DATABASE_URL with TLS verification in Render. Apply server/schema.sql once as owner before launch. Use a separate login with schema usage and SELECT, INSERT and UPDATE on users, requests and notifications for runtime. No MongoDB records are imported. GET /api/health checks database connectivity. The app uses one reverse proxy hop and in-process rate limits.

## Test the flow

Run `npm test` with TEST_DATABASE_URL set to a separate disposable PostgreSQL database initialized with the schema. Integration tests write synthetic records and skip without this setting. For a browser check, use two tabs with independent sessions. Register a donor and a requester in the same city with the same declared group. Enable availability, post a fictional request and refresh the donor board. Accept it, check contact cards from both accounts, and close the request as requester.

The board refreshes every 30 seconds in visible tabs. Alerts are in-app only. Matching uses city, reported group, availability and a configurable outreach pause when a last donation date is recorded via the donor profile API. A match connects one volunteer even if multiple units were requested. Completion is a requester action and does not record a medical donation.

## Scope and privacy

Use fictional data only. Hospital, city, units, requested group and status appear publicly. Notes and address are participant-only. Contact cards are restricted to active matches. Data persists after closure. Sessions use tab storage and expire after two hours. Before handling real personal data, implement identity verification, recovery, moderation, consent and deletion workflows, monitoring and independent privacy, clinical and security reviews. This demo cannot determine medical eligibility or replace hospital or blood bank coordination.
