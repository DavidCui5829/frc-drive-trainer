# Private configuration and credential handling

Real credentials must stay outside tracked source, client HTML/JavaScript, model assets, screenshots, logs, examples, and generated `dist` pages. Minification, base64 encoding, obfuscation, and hiding a UI control do not protect a value shipped to the browser.

## Configuration boundaries

- The local static preview needs no credentials and does not load `.env`; its online API endpoints return the documented local-service response.
- Configure Cloudflare private values as Worker secrets, and Vercel private values in server environment settings. A local server-development file such as `.env.local` must remain untracked. `.env.example` lists names with empty values only.
- The worker uses `ADMIN_KEY` for private administration. The Vercel storage API uses `BLOB_READ_WRITE_TOKEN`. TURN providers use the documented provider-specific API tokens and credentials in `.env.example`.
- Cloudflare D1/KV identifiers, service bindings, public site URLs, STUN endpoints, and the public PeerJS signaling configuration are identifiers or public connection settings, not private credentials. Do not move them behind a fake secret layer or break client connectivity.
- TURN provider API tokens stay server-side. `/api/turn` intentionally returns usable relay credentials to browsers; prefer provider-generated short-lived credentials. The existing static-provider mode sends its configured relay login to clients by design. Anyone who receives such a login can use it during its validity; choose the provider and expiry accordingly.
- Room codes, per-submission upload keys, and browser-generated room identities are runtime application data. Do not hardcode real values in source, fixtures, or documentation.

## Checks

Run `node tests/secrets.mjs` after source changes and again after `node tools/local-build.mjs`. The scanner examines working-tree text and generated textual delivery targets, reports redacted file/line/category candidates only, and includes positive controls for private-key, token, and private-configuration detection. Private local environment files are scanned if present, so a failing scan can identify an intentionally untracked development value; review that location without printing its contents.

The scanner skips Git internals, dependencies, tool/browser vendor copies, transient work-state directories, review screenshots, and binary assets. It detects common credential formats, private-key headers, authenticated URLs, literal authorization values, and selected private configuration assignments. It is heuristic: a passing result is not proof that arbitrary unknown-format credentials, secret material inside binary assets, Git history, remote CI/deployment settings, or screenshots are clean.

## If a private credential is found

Report only its file, line, category, and affected service. Remove it from client/tracked code and generated outputs, replace the server use with environment configuration, and verify the server path. Rotation/revocation is necessary for exposed real credentials; deleting source alone does not invalidate a value already copied into Git history or deployed pages. Do not rewrite history, revoke accounts, or deploy changes without the owner's authorization.

## Audit record

The current audit inspected the source/client bundle boundaries, `build.py`, Cloudflare configuration and worker APIs, Vercel API files, examples/documentation, test fixtures, and generated text with the scanner above. Server-private configuration is referenced through `env` or `process.env`. No confirmed hardcoded production private credential was found in the working tree or generated pages during this audit. Public service/storage identifiers were retained. No credential was rotated, no history was rewritten, and no deployment was changed.
