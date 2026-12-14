# Zunera frontend

Vue 3 client for Zunera's personal finance app. It covers accounts, transactions, transfers, budgets, credit cards, goals, reports, and notifications. The API lives in [`zunera-backend`](https://github.com/edersondev/zunera-backend); feature specifications and design guidance live in [`zunera-specs`](https://github.com/edersondev/zunera-specs).

## Local setup

Requires Node.js `^22.18.0` or `>=24.12.0` and npm. Start the backend first, then run:

```bash
cp .env.example .env
npm ci
npm run dev
```

Vite serves the app at `http://localhost:5173`. The API client uses relative `/api/*` and `/sanctum/csrf-cookie` paths, so sessions and CSRF stay on the current browser origin. Vite development and preview proxy those paths to the backend gateway. A production build is served by that gateway at `http://localhost:8001`; the same build can be served through its temporary public HTTPS tunnel. `VITE_PRIVACY_URL` and `VITE_PRIVACY_RIGHTS_URL` configure legal-page links.

## Checks and build

```bash
npm run test:unit -- --run
npm run lint:check
npm run build
CI=1 npm run test:e2e -- e2e/credit-cards.spec.js
```

The Playwright CI command uses the preview server and needs a fresh build first. Omit the file path to run all end-to-end tests. `npm run lint` also applies automatic fixes; use `npm run lint:check` for a read-only check.

With the backend stack and local Mailpit auth worker running, verify the built gateway app with `npm run test:e2e -- --config=playwright.gateway.config.js e2e/authentication-local-access.spec.js e2e/authentication-external-access.spec.js e2e/authentication-security-accessibility.spec.js`. The external suite defaults to a simulated public browser origin against the live tunnel listener. For an authorized real ngrok run, set `GATEWAY_PUBLIC_ORIGIN` to the confirmed HTTPS origin before running that suite. Follow the [feature quickstart](../zunera-specs/specs/025-support-local-external-access/quickstart.md) for second-device checks. Browser mail tests require the backend auth worker to deliver to local Mailpit, so verify the effective mail settings before running them.

## Code layout

`src/views` holds pages, `src/components` holds UI pieces, `src/services` owns API calls, `src/stores` holds Pinia state, and `src/i18n` holds translations. Unit tests sit alongside source or under `src/__tests__`; browser journeys live in `e2e/`. New frontend work follows the [design documents](https://github.com/edersondev/zunera-specs/tree/main/docs/design) and consumes the backend's established API contract.
