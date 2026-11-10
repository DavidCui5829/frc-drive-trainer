# Accounts and social sign-in

Add optional accounts with Google, GitHub and Discord, preserving guest play and existing driver names. This follow-up is local; no push or deployment is authorized by the feature request.

Acceptance:

- Follow-up: signed-out header is plain “Sign in” text; signed-in header is a username-initial icon. New and existing accounts without a chosen username receive setup after session restoration. Usernames are persisted, unique without case sensitivity and editable later; provider profile names never silently replace them. Guest driver names remain separate.

- Real server-side authorization-code flows use provider identity endpoints, PKCE and single-use, browser-bound state. Provider secrets and access tokens never enter the client bundle or logs.
- Persistent accounts are keyed by provider subject, never silently merged using matching email addresses. Sessions use random tokens, hashed server storage and HttpOnly cookies with appropriate SameSite/Secure behavior.
- Validate canonical origin, callback, provider, state, expiry, token exchange and profile errors. Logout is same-origin POST and invalidates the server session. Missing provider configuration is explicit and does not simulate authentication.
- Account UI offers all three providers, session restoration and sign-out, with accessible names, guest continuation, existing Poppins/shade styling, 8px spacing and reduced motion. No simulation or score ownership migration is implied.
- Local preview exposes the actual auth handler through a testable adapter. Provider credentials remain server environment bindings; examples contain placeholders only. Production callback URLs and provider registrations must be supplied before live sign-in can be verified.
- Verify mocked provider success/failure/state replay/session/logout cases plus actual built account UI at desktop/mobile sizes. Report live-provider limitations explicitly.

Delegation: backend OAuth/storage/adapters/tests; account interface/build wiring/fixtures. Parent integrates local preview, reviews security boundaries and documents setup/results. Existing unrelated working changes are preserved.
