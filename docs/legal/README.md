# Privacy and terms: draft of 2026-12-21

`privacy-and-terms.DRAFT.html` is not linked, built or deployed. It was written from the code (`cf/worker.js`, `cf/auth.mjs`,
`src/`), is not legal advice, and has highlighted gaps only the owner can fill: who runs the site, a contact address, the
minimum age, which state's law, and the date.

Three things the code does that the page has to admit unless they are changed first:

1. `views` (who watched which recording) is never deleted.
2. `logs` older than 90 days are deleted only when the owner opens the activity log, not on a schedule.
3. `fails` keeps the raw IP address of anyone who enters a wrong owner key, and is never cleared. The November audit
   (`docs/MONETIZATION_READINESS.md`, section 3) says no raw IP is stored: that is wrong for this table.
