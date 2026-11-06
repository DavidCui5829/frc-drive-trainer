# MoSim home revision

- [x] H1: home uses a white vertical menu over a full-screen 3D robot showcase; desktop and compact renders reviewed
  EVIDENCE: Reviewed current home-desktop.png and home-mobile.png at 1440x960 and 390x844: plain white lower-left list over the actual field and robot.
- [x] H2: robot stays in an isometric view for eight seconds, drives off and next drives in; no carousel controls or input hints appear on home; reduced motion disables automatic movement; showcase does not select the gameplay robot
  CHECK: node tests/redesign.mjs dist
  EXPECT: REDESIGN VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=79f3d885a866a8c25d1450685fc1799537f65d6cc1250ed6454beafd64432c3e; exit=0; EXPECT=matched; output-sha256=50a006201abdb4e1d520c06b7152329cbad85b50bfaf9f1948174c4dd06cc667; output-bytes=1084; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] H3: navy/gold menu theme replaced with neutral charcoal/white; Elastic retains distinct blue widget headers
  EVIDENCE: Reviewed menu.css and loading/settings/pause/setup captures: neutral charcoal/white menu accents; blue is retained for Elastic headers and physical alliance geometry only. No navy/gold menu palette.
- [x] H4: local build succeeds and simulation/HUD stay unchanged except the requested UI startup-prompt removal
  CHECK: node tools/local-build.mjs
  EXPECT: LOCAL BUILD VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=3579aefc3a43fac9a5e648c7f8750d86f5f7af4b9dbb617944dc5b6838e89155; exit=0; EXPECT=matched; output-sha256=cbc9fd6d865fb72b3a24622ac7519504cf26fb78137bf17a9343993b112c85ff; output-bytes=132; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] H5: simulation scope check succeeds
  CHECK: node tests/ui-scope.mjs
  EXPECT: UI SCOPE VERIFIED
  EVIDENCE: automatic-evidence=v1; definition-sha256=91c8a1e9791315cb1625596ba51e70bf97d070a1c712b059bf95a2f7707526be; exit=0; EXPECT=matched; output-sha256=9e6f62cf25fa856e183263e44b66def9e67d7dc11b2e84c4c31944ae1bddf109; output-bytes=18; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\flowo\Documents\ChatGPT\frc-sim; path=bd01d9c6c376/31 entries
- [x] H6: first mode entry shows name prompt once; Skip and Continue persist dismissal; no prompt on home
  EVIDENCE: H2 browser oracle checks home remains prompt-free, both first Solo and Multiplayer entries prompt, Skip and Continue close and persist askedName, subsequent mode entries stay prompt-free.
- [x] H7: local preview remains available and no push/deploy performed
  EVIDENCE: Browser suite reaches live http://127.0.0.1:5829. Server remains bound to local interfaces on port5829. Work remains uncommitted on codex/ui-redesign; no push/deploy. Remote-PC firewall reachability remains unverified; no firewall change was made.
- [x] H8: pre-match placement has visible keyboard/mouse/controller guidance; sticks/D-pad/bumpers move and turn through original setters
  EVIDENCE: H2 exercises Position robot with D-pad movement, bumper rotation, B completion and keyboard arrows/Enter. Captures show mouse/keyboard/controller placement guidance. Physical gamepad hardware remains unverified.
- [x] H9: popcorn presets preview two opposite-side trench positions and existing split launch applies non-overlapping free-drive starts without altering simulation source
  EVIDENCE: Reviewed popcorn-desktop.png. H2 verifies primary/secondary pre-match positions lie on opposite sides, then launches original split free drive and checks non-overlapping positions with equal lane Y. Practice match line rules are preserved; no autonomous fuel feeding added.
- [x] H10: pause overlay matches neutral menu styling while original actions work
  EVIDENCE: Reviewed pause-desktop.png and pause-mobile.png: DM Sans, charcoal panel, white selection/focus, original actions. H2 exercises Settings from pause and real pollInput gamepad routing.
- [x] H11: Singleplayer, Multiplayer and Robot choices extend the home scene; Leaderboard, Settings and Replays show readable foreground panels over the same scene
  EVIDENCE: Reviewed current Robot submenu, Solo mobile, Leaderboard, Replays and Settings captures. H2 checks Robot stays in visible home shell, selected category leads the list, and original section navigation works. Detailed pre-match screens remain Elastic.
- [x] H12: plain white menu stays at bottom left with no left-side scrim; category moves to first row and options replace the remaining home rows in place
  EVIDENCE: H2 asserts lower-left list placement and computed scrim display:none. Current home/Robot/Solo captures show plain white items, no filled selection slab, and category/children/Back in the same home shell. Keyboard/controller focus remains visible.
- [x] H13: fixed orthographic isometric camera shows the robot standing within the field scene
  EVIDENCE: Reviewed current home-desktop.png and home-mobile.png: orthographic isometric camera, robot on clear carpet between field structures, stable field backdrop. Presentation clones do not select or alter the gameplay robot.
