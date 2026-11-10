# Optional accounts

Guest play remains available. Accounts do not rename guest drivers, link historical scores, change gameplay or certify score ownership. Google, GitHub and Discord identities are separate: matching emails never link accounts. Each provider is disabled until its own server credentials exist. Nothing in this document deploys services or creates provider applications.

After the first successful sign-in, choose a username of **3–20 ASCII letters, digits or underscores**. Provider profile names are not automatically claimed as usernames. Usernames are unique without regard to ASCII case, can be changed later, and remain chosen across provider relogins. Existing accounts without a username also need to choose one. The separate `auth_usernames` table preserves old accounts and sessions; absence of a row means onboarding is still needed. It does not claim guest leaderboard names or transfer old scores.

## Production origin and callback URLs

The canonical production origin is **`https://drive-trainer-5829.vercel.app`**. Set `AUTH_ORIGIN` to this exact origin on the Cloudflare Worker; no path, query or fragment. Redirects always return to its root. Request Host, forwarded headers and `returnTo` parameters cannot select a redirect destination.

Register a web OAuth application with each provider you want to enable. Configure its exact callback URL:

| Provider | Callback |
| --- | --- |
| Google | `https://drive-trainer-5829.vercel.app/api/auth?route=callback&provider=google` |
| GitHub | `https://drive-trainer-5829.vercel.app/api/auth?route=callback&provider=github` |
| Discord | `https://drive-trainer-5829.vercel.app/api/auth?route=callback&provider=discord` |

Google requests `openid profile`, GitHub `read:user` and Discord `identify`. Email, repository access, guild membership and offline access are not requested. Provider application consent/verification policies still apply. Callback paths and query parameters must match the application's registration.

## Worker configuration

1. Use the existing D1 binding named `DB`. Before a production rollout, apply pending migrations with `npx wrangler d1 migrations apply <database-name> --remote` from `cf/`. `cf/migrations/0001_accounts.sql` creates account tables; `0002_usernames.sql` adds the separate username registry with a database-enforced `COLLATE NOCASE UNIQUE` constraint. Both use idempotent table creation and never drop existing accounts or sessions. Runtime initialization also creates them for local development; applying migrations is the explicit production preparation step.
2. Set `AUTH_ORIGIN=https://drive-trainer-5829.vercel.app` in the Worker server environment.
3. Set only the providers you want, using the Cloudflare dashboard or `npx wrangler secret put NAME` from `cf/`:
   - `AUTH_GOOGLE_CLIENT_ID` and `AUTH_GOOGLE_CLIENT_SECRET`
   - `AUTH_GITHUB_CLIENT_ID` and `AUTH_GITHUB_CLIENT_SECRET`
   - `AUTH_DISCORD_CLIENT_ID` and `AUTH_DISCORD_CLIENT_SECRET`
4. Leave `AUTH_ALLOW_HTTP_LOCALHOST` unset/false in production. Never put actual values in tracked `.env.example`, page JavaScript, assets, screenshots, logs or chat. Local environment files are ignored and the preview does not automatically load `.env`.

The generated `vercel-cf` deployment already forwards `/api/*` to the fixed Worker configured in `deploy/vercel-cf.json`. Confirm that upstream is the Worker containing this account code and matching `AUTH_ORIGIN`. The standalone `vercel` deployment instead contains `deploy/api/auth.js`: set its **server-side** `AUTH_UPSTREAM_ORIGIN` to the same Worker's HTTPS origin, without a path. It forwards only authentication requests and their cookies. It never accepts an upstream URL from the browser. No provider secret belongs in Vercel when using this proxy; the Worker owns the exchange and database.

Both proxy modes keep browser requests on the canonical Vercel origin. Authentication responses use `Cache-Control: no-store`; do not add CDN caching for `/api/auth` or its aliases. OAuth callbacks must preserve separate `Set-Cookie` headers. No credentialed wildcard CORS is used.

## Local preview

Local preview can expose the same handler against its ephemeral in-memory SQLite database. Accounts and sessions reset when that preview process restarts. Production D1 accounts persist. With no credentials, `/api/auth?route=session` truthfully reports all three providers disabled.

For an intentional local provider test, create separate development OAuth applications and matching localhost callback registrations. Explicitly set `AUTH_ORIGIN=http://localhost:5829` (or `http://127.0.0.1:5829`) and `AUTH_ALLOW_HTTP_LOCALHOST=true` in the server process. The callback has the same `/api/auth?route=callback&provider=...` query as above. HTTP cookies are permitted only for literal localhost/127.0.0.1/::1; LAN IP HTTP origins are rejected. Visit the same host you registered, since cookies belong to that host. Browsing via a second PC does not turn LAN HTTP into secure OAuth hosting.

## API and security boundaries

- `GET /api/auth?route=session`: `{user:null|{id,name,username:null|string,needsUsername:boolean,provider,avatar:null},providers:[{id,enabled}]}`. `name` is the selected provider's profile name, obtained only from its fixed official user endpoint; it is separate from the user's chosen `username`.
- `POST /api/auth?route=username`: exact canonical `Origin`, valid session cookie and `Content-Type: application/json` required. Body: `{username:"Chosen_Name"}`, bounded to 512 bytes including streamed bodies. A successful atomic claim/rename returns `{user:...}`; `needsUsername` becomes false only after the server saves it. Responses: 400 `invalid_username`, 401 `signin_required`, 403 `origin_required`, 409 `username_taken`, 413 `body_too_large`, 415 `json_required`, or 503 `auth_unavailable`. Invalid, unauthenticated and colliding requests never rename an account. Immediate typo corrections are allowed. The database constraint resolves simultaneous case-variant claims safely.
- `GET /api/auth?route=start&provider=google|github|discord`: redirect to the provider, or 503 if unavailable. All three use authorization code + S256 PKCE. Callback redirects return `/?auth=success` or `/?auth=error&reason=...`; errors contain safe fixed codes, never provider token bodies.
- `POST /api/auth?route=logout`: requires an exact canonical `Origin` header; revokes the current session and clears its cookie. Slash aliases `/api/auth/session`, `/start`, `/callback`, `/logout` work on the Worker, but the flat route is portable across both Vercel builds.
- Browser-bound state is single-use and expires after ten minutes. It is atomically consumed before a token exchange. Provider mismatch, issuer mismatch (when `iss` is supplied), duplicate security parameters, expired state and replay fail closed.
- Seven-day opaque session cookies are HttpOnly, Secure and SameSite=Lax on HTTPS, with `__Host-` names and no Domain. Only SHA-256 session/state/binding digests are stored; the short-lived PKCE verifier exists server-side until consumption/expiry. Provider access/refresh tokens are never persisted, returned to the browser or logged. Sessions do not slide indefinitely.
- Start requests are limited to twelve per ten-minute window per Worker-observed source address. A reverse proxy can share that source address across visitors; high-volume deployment needs a trusted edge client-address/rate-limit design before increasing traffic. An untrusted forwarded IP is deliberately not accepted.

## Verification

Run `node tests/auth-server.mjs` for actual SQLite + handler fixtures covering all providers, PKCE, state binding/replay/expiry/mix-up, stable identity separation, session hashing/expiry, logout CSRF, provider failures, missing configuration, origin validation, migrations and Worker routing. Username coverage includes first-time onboarding, old-schema preservation, chosen-name persistence after relogin, immediate rename, case-insensitive collision, simultaneous claims, session/Origin enforcement, streamed body limits and proxy JSON forwarding. External provider HTTP is fixture-only; this does not certify real consent screens, provider credentials, production D1 migrations, deployed reverse-proxy cookies or cross-browser live login.

Implementation references: [Google web-server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server), [Google OpenID Connect/userinfo](https://developers.google.com/identity/openid-connect/openid-connect), [GitHub authorization-code and PKCE flow](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps), [Discord official OAuth2 specification](https://github.com/discord/discord-api-docs/blob/main/developers/topics/oauth2.mdx).
