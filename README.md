# Zunera frontend

Vue 3 client for Zunera's personal finance app. It covers accounts, transactions, transfers, budgets, credit cards, goals, reports, and notifications. The API lives in [`zunera-backend`](https://github.com/edersondev/zunera-backend); feature specifications and design guidance live in [`zunera-specs`](https://github.com/edersondev/zunera-specs).

## Local setup

Requires Node.js `^22.18.0` or `>=24.12.0` and npm. Start the backend first, then run:

```bash
cp .env.example .env
npm ci
npm run dev
```

Vite serves the app at `http://localhost:5173`. `VITE_API_BASE_URL` defaults to `http://localhost:8001`; the example `.env` sets it explicitly. The API client uses session cookies and CSRF protection, so the backend's frontend URL, CORS origin, and Sanctum stateful domains must match the origin used in the browser. `VITE_PRIVACY_URL` and `VITE_PRIVACY_RIGHTS_URL` configure legal-page links.

## Checks and build

```bash
npm run test:unit -- --run
npm run lint:check
npm run build
CI=1 npm run test:e2e -- e2e/credit-cards.spec.js
```

The Playwright CI command uses the preview server and needs a fresh build first. Omit the file path to run all end-to-end tests. `npm run lint` also applies automatic fixes; use `npm run lint:check` for a read-only check.

## Code layout

`src/views` holds pages, `src/components` holds UI pieces, `src/services` owns API calls, `src/stores` holds Pinia state, and `src/i18n` holds translations. Unit tests sit alongside source or under `src/__tests__`; browser journeys live in `e2e/`. New frontend work follows the [design documents](https://github.com/edersondev/zunera-specs/tree/main/docs/design) and consumes the backend's established API contract.
