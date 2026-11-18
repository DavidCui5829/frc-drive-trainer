# Rollback startup with a saved practice auto

The warning “Robot collision assets or physical configuration differ” comes from the driver's startup check before it loads the first rollback checkpoint. Claude's `53edddb` handles delayed neutral corrections after rollback has started. This review used `53edddb` as its baseline.

In a local dedicated server room with red 9995 as its only driver, the host and driver matched on collision fields, hood geometry, profiles, and the 5829 ghost host model. Giving the driver's browser a saved PathPlanner selection (`ppAuto`) changed the configuration fingerprints on both room slots and reproduced the screenshot's exact warning. Each page made its own copy of the settings. The host's checkpoint omitted the optional `ppAuto` field, which left the driver's saved value in the configuration after the roster was applied.

Online AUTO is manual. `simConfigOf` now omits `ppAuto` from network configuration for both the roster and the startup digest. The setting still participates in a single-player simulation layout and remains saved on the driver's browser. The collision and physics checks still apply to the shared configuration.

The [dedicated room regression](../tests/netrollbackserver.mjs) starts a local WebSocket server, joins with a saved auto, and checks that rollback runs with manual AUTO and leaves that selection in browser storage. It also checks recovery from a deliberately changed checkpoint. With `9995` as the optional robot argument, the old build fails at boot with the same warning. This is a confirmed cause of that warning. The live room in the screenshot was outside this test.

On `53edddb` with the patch, the regression passed in Chromium with both 9995 and 5829. The combined fuel branch build `ba1f5b59e311` also passed the 9995 WebSocket regression. Both builds ran the full fuel field without natural mismatches in the fixture and recovered from the deliberate state change. Claude's room-deadline checks passed on the combined branch. The fix is ready for review in `3717e97`.
