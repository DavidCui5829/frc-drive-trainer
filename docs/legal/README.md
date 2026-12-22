# Privacy and terms: draft of 2026-12-21

`privacy-and-terms.DRAFT.html` is not linked, built or deployed. It was written from the code (`cf/worker.js`, `cf/auth.mjs`,
`src/`), is not legal advice, and has highlighted gaps only the owner can fill: who runs the site, a contact address, the
minimum age, which state's law, and the date.

Three storage problems the first draft had to admit were fixed on 2026-12-22 (`sweep` in `cf/worker.js`, checked by
`tests/cfretention.test.mjs`), and the page now says what the code does:

1. `views` (who watched which recording) and `logs` are kept 90 days; both are cleared once a day by whichever request comes
   first, not only when the owner opens the log.
2. `fails` (wrong owner keys) is cleared the same way once a row is an hour old.
3. `fails` counts under a keyed code of the address (as robot submissions do); no raw IP address is stored any more.
