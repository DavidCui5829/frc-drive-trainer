# Browser simulation optimization and realistic collision research

Research date: November 13, 2026. Repository baseline: `abe31d7` from `origin/main`, fetched during this review.
Branch: `codex/browser-sim-research`. **Research only; no runtime change or website deployment.**

The owner requested current, comprehensive research on polished browser simulations, implementation techniques,
multiplayer performance, and physically credible collision. Existing features, graphics options, school-browser
access, and the no-extra-hosting/service-cost requirement must be preserved. The owner's latest instruction is
to commit/push work for GitHub review without deploying it.

## Status

Research in progress. Current main was audited after fetching: it already includes nearby-fuel prediction,
bounded rollback, sleeping fuel, contact grids, per-view instancing and several imported-CAD improvements.
Earlier November 7 drivetrain experiments remain separate and unvalidated for release. They must not be
applied over November 13 main without an independent integration review.

Exact source revisions checked so far:

| Project | Pinned revision | Commit date | Role |
| --- | --- | --- | --- |
| Our simulator | `abe31d7` | November 13, 2026 | Actual baseline; newer than local main checkout |
| Bruno Simon folio-2025 | `70764a94756cc4de564e493c8ba46c4b5fe03ed1` | November 4, 2026 | Polished driving presentation and Rapier integration |
| Marble Blast Web | `6deead07ce80cde47541edae70c9256dc0e40314` | October 24, 2026 | Ball contact, CCD and replay implementation |
| JoltPhysics.js | `784c98c0c09e51c6d47700bc16fbbe8c211eb434` | October 29, 2026 | WASM contact, surface velocity, snapshot examples |
| Rapier source | `475caa3ff4646fd9a796b67d14116256f4962bc7` | October 10, 2026 | Solver/collision candidate; check JS package separately |
| Babylon Havok distribution | `21a30bdbc338ef7c808862152431ccb00b88ef8c` | July 27, 2026 | Alternative physics integration, package license |
| Maple-Sim | `1b1e8ea7278de01d40a5ea14dffbaaf13381512a` | July 8, 2026 | FRC mechanism/tire reference, not measured hardware calibration |
| Mk48.io public source | `277fa87fe6707bd256029337ca4dab83efd2323d` | August 11, 2025 | Additional networking reference; not current live-server source |

Full analysis, source links, verification results and prioritized plan will be recorded below before completion.
