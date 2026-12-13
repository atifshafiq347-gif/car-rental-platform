# Dependency Security Report

Date: 2026-12-13
Scope: `backend/package-lock.json`, `frontend/package-lock.json`

## Result

`npm audit --omit=dev --registry=https://registry.npmjs.org` reports
**0 vulnerabilities** for both the backend and the frontend.

The local `.npmrc` points at a mirror (`registry.npmmirror.com`) whose audit
endpoint is not implemented, so audits must be run against the public npm
registry (or in GitHub Actions, which uses npmjs by default).

## Vulnerabilities found and fixed during this audit

| Package | Severity | Advisory | Fix |
|---|---|---|---|
| `mongodb` (via `mongoose`) | Critical | SRV validation redirect, cross-user reply exposure, OIDC host confusion | `npm update mongoose` 9.11.4 → 9.13.4 (pulls `mongodb` 7.9.1) |
| `react-router` / `react-router-dom` | High | Route-manifest DoS, prototype pollution in turbo-stream | 7.18.4 → 7.18.7 |
| `follow-redirects` (via `axios`) | High | Cross-realm `sensitiveHeaders` leak | `npm update axios` (1.22.0, follow-redirects 1.16.3) |

After the updates: `npm audit` is clean, backend tests (34/34) and the frontend
production build pass.

## Outdated packages intentionally not upgraded

`npm outdated` shows only minor/patch updates on the backend (dotenv,
nodemailer, stripe) and a mix on the frontend. Major upgrades are deliberately
**not** applied because they are breaking changes, not security fixes:

- React 18 → 19, Tailwind 3 → 4, `@stripe/stripe-js` 7 → 10,
  `@stripe/react-stripe-js` 3 → 8, `react-chartjs-2` 5 → 6, Vite 8.x minor.

There is no open advisory for any of them. Dependabot (`.github/dependabot.yml`)
tracks updates weekly; major versions should be upgraded in a separate,
fully-tested change.

## Supply-chain controls

- Both `package-lock.json` files are committed; CI uses `npm ci`.
- `helmet` and `express-rate-limit` are the only new security packages added;
  both are actively maintained and widely used.
- No package was added from an untrusted registry.
- `.github/workflows/security.yml` runs `npm audit --audit-level=high` for both
  projects, gitleaks secret scanning, and CodeQL (where supported).
- Dependabot version updates are grouped by minor/patch to keep PR noise low.

## Reproduce

```bash
cd backend && npm audit --omit=dev --registry=https://registry.npmjs.org
cd ../frontend && npm audit --omit=dev --registry=https://registry.npmjs.org
npm outdated
```
