# V50 · First walk

Malmö starts farther back on the pavement. The first guest and post come before Jensen and the Tesla. Each button triggers its own action with one press. The animated ×1 and ×2 cues teach shortcuts on the right half of the play area. Walking and driving have separate two-minute practice windows. Help → Restore teaching cues replays the lessons.

Run `VERIFY_OPENING=1 node tools/verify-game.mjs` to test the route and three 38 m/s Roadster impacts. Run `node tools/verify-stunt.mjs` to check flight clearance and landing behavior. The original playtest below describes the earlier layout.

# Push 3 · the first three minutes

This is a candidate based on Push 2, Sites V38 at `398ed5cdf8e970955a3949c02a9fc689a3cce66d`. V38 is the rollback. No experiment or migration is active on the live game. The isolated guest build has its own origin and no game backend. It runs the same client bundle, hides account entry, excludes the hosted loading artwork and does not send game analytics or upload player content.

## Where the walk starts

We inspected these locations in the game before choosing the openings. The local Stockholm coordinates below omit the 8,000 m scene offset. X and Z are in metres.

| City | Candidate | Decision |
| --- | --- | --- |
| Malmö | Station steps, near −1, 10 | Recognizable entrance, but too tight to read the roofline and fit two people and a car. |
| Malmö | Börshuset frontage, near 4, 32 facing south | A clear second landmark. It turns the camera away from Centralstation. |
| Malmö | Skeppsbron opposite the canopy, −23.20, 36.32 | Chosen. The player and both guests stand on the pavement, all four tyres are on the paved side of the curb and the street separates them from the station. |
| Stockholm | T-Centralen landing, −121.45, 10.05 | Good introduction to the metro. The obelisk is harder to see from the entrance. |
| Stockholm | Plattan, −89, 4 below street grade | Excellent triangular paving, limited sightline to the fountain. |
| Stockholm | Kulturhuset side of Sergels torg, −37.23, 11.25 | Chosen for the crystal, fountain and frontage in one frame. Leave room between the car and the existing post for an approach. |

Normal entries use the authored pose in `src/city-opening.js`. Both cities reuse the existing guest rigs. Malmö adds a charging post between the guests. Stockholm uses a selection mask over the existing lamp. A link to either post keeps the post just to the right of the backpack so its shaft is visible and the alternate action is ready. A first pass put the car in a parking bay. Moving the group west gave the camera clearance from the building behind the player and moved the entire car onto the pavement. The opening reserves a short clear lane for boarding. Patrols still spawn. Each post can swing or, when the named actor is in reach, use the existing two-character slam. If he leaves, the named action cannot switch to a passer-by.

- Both demonstration Roadsters start locked. Try door walks the player up to the nearest clear side and tugs twice. The closed car stays parked. This attempt never opens the boarding rig, gives throttle or credits a drive. A brief message names Jensen.
- A hug or an unarmed punch on Jensen at the opening drops one key ring. The player must target it and use Pick up keys. Only that city's Roadster unlocks. Exiting retains access. Reset locks both cars and clears the drop. There is no separate inventory, remote unlock or Jensen knockout prize. The former scanner, fountain sequence and postcard have been removed.
- The original Punch action on Trump and the alternate action on the nearby post release the same existing local case, once per reset. The loose notes are visual effects. The case does not unlock the car. Other witnesses can still react. No reward comes from opening a link, sharing or inviting someone.
- Each opening adds one white demonstration Tesla. Its parked door can be reached from up to 5.85 m along a checked walking route. An impact with a solid obstacle above 3.15 m/s can start a 1.86 s roll with four jets. It rebounds along a clear path with the original heading. The car brakes when overhead clearance is too low. A short lockout prevents repeated triggering at one obstacle. Pedestrians are excluded as launch surfaces. Existing traffic, buses and ordinary cars retain their own driving and crash rules.
- Original left/right click, tap/double-tap, look, movement, Help, map, building flows and contextual action pairs remain. There are no route arrows, opening timers, new menus or instructions to follow. Leaving the scene is always an option.

## Links and comparison

| Entry | Query |
| --- | --- |
| Malmö | `?area=core` |
| Stockholm | `?area=STO-SERGELS-TORG` |
| Original entry | Append `&opening=classic` to either city. This is a QA override. |
| Jensen, direct punch or post | Append `&moment=malmo-huang`, `&moment=malmo-trump` or `&moment=malmo-pole` |
| Jensen punch, keys or car | Append `&moment=stockholm-punch`, `&moment=stockholm-keys` or `&moment=stockholm-tesla` |

Both city prefixes support all six actions. Keys and punch links start with Jensen in reach. A car link focuses the locked car. All recipients earn their own keys. The former gpu and print links are retired. A valid moment wins over the ordinary spawn and sets its own city. A retired or unknown ID opens a safe city landing and shows a notice. Preserve discontinued names as unavailable. Do not reuse them for unrelated actions. Specific building, draft and sign-in return links keep their own destinations.

The first completed payoff in a tab offers one dismissible cue. A Boolean survives a reset or reload in that tab. If storage is unavailable it lasts for the current page. The cue refers to the first moment even if another happens before dismissal. Help offers Share and Copy Link on demand for the latest moment, or the current place when there is none. The operating system chooses the destinations. A resolved share promise only means the sheet returned. Cancellation does not record completion. A blocked clipboard falls back to manual selection without claiming a copy.

`src/moment-catalog.js` is the allowlist. Invitations carry an area, optional moment, placement, a friend marker and an opaque random tag per tap. Browser IDs, names, balances, coordinates, thumbnails, files and inventories are never put in the invitation. The receiver starts a fresh game. The client removes the attribution query fields after reading them.

## Measurement

For an approved experiment, change `controlPercent` in the catalog before building. It defaults to zero. A stable bucket on the existing random browser key can allocate the original opening for comparison. No split is running. Keep friend arrivals separate from normal entries. A visit belongs to its **entry** city, initial platform, client build and arm even if the player changes city. Last input remains a separate controls metric.

Only a regular game page on the production origin can send the new events. Skip automation, bots, marked QA URLs and all guest previews. Apply `drizzle/0001_share_loop.sql` alongside the existing database schema only on a future approved release. The owner report uses aggregate rows from `worker/share-report.js`. It never exposes a list of who shared with whom.

- One transient run key marks a page load. Ready follows the first frame. Activity requires voluntary displacement or a completed gameplay interaction. Looking around, opening a menu, spawning, pressing a blocked movement key or tapping Share alone do not count.
- For each UTC entry cohort, count distinct active browser keys. Divide newly referred, active browser keys credited to that cohort by its active keys. Credit requires a matching sender tap after activity, a different browser, a previously unseen first arrival, and activity on that arrival. A later-day recipient can still be attributed to an earlier sender. Repeated links and self-opens cannot create extra new visitors. The overall denominator is deduplicated independently from each segment.
- Browser keys approximate visitors. Shared browsers, cleared storage and device changes limit the estimate. A key is never a count of people. Tag validation and the first-seen test reduce noise but cannot prove who sent a link.
- The cue funnel counts visits with a prompt, matching tap, sheet return or copy, friend arrival, ready, activity and a further share tap after activity. Each step reports the count and conversion from the previous step. The link table includes on-demand taps. A separate incoming table counts tagged visits by the recipient's device. Actual arrivals can be attributed even when the OS did not report a return.
- Time to first action is the median from ready among visits with an action. Show the share reaching three distinct gameplay verbs within 180 seconds among ready visits whose full window has elapsed, including early exits. Count each verb once. Retries, repeated attacks on the same target, menus and share gestures cannot manufacture three actions.

## Uncoached playtest

Use fresh browser profiles and adults who have not seen the route. Balance phone and desktop and assign one entry per person. Compare the original and new openings in each city with separate groups. Give only this prompt.

> Open this link and explore for three minutes. Say what you notice. If you feel like sharing something with a friend, go ahead.

Record what they notice first, time to the first successful action, the three distinct actions they actually perform and whether the post or car takes focus by mistake. Count voluntary sharing separately from whether the friend opens the intended interaction, moves or acts, and shares again. Have the recipient try the link signed out on a different device without extra hints. Check installed WhatsApp, Messenger, SMS and Snapchat targets only where the OS offers them. Do not record contact names, messages or the sheet contents. Use observation for this guest preview. A browser fixture is not evidence of adoption or a phone performance result.

## Reproducing the playtest

For current play use [Malmö](https://playbasereality.com/) or [Stockholm](https://playbasereality.com/?area=STO-SERGELS-TORG). The following checks describe the historical opening study.

- Start with a clean tab. Walk away without acting. Look for an unexpected prompt or automatic camera transition. Reset and try the opening again.
- Try the car. Check that the player reaches for the door, stays outside and gets a locked message. Hug Jensen. Confirm the keys are visible and the car is still locked until Pick up keys. Pick them up and enter. Exit and re-enter. Reset and repeat with Punch, using right click or two taps. Check that the keys can be collected even during pursuit.
- In a fresh visit, try the alternate action on Trump, or select the post and use its alternate action. Verify one case per reset, the other bystanders' reaction and a still-locked car. Pointing at another person must never select a named post action.
- After picking up the keys, select the white car and drive forward. Check all four plumes, one roll, upright recovery, no lost health and the ability to get out. Try another vehicle to confirm that its handling is unchanged.
- The first standout payoff should show a single dismissible share cue. Use Copy Link or the system sheet. Open the copied URL in another clean browser context. Confirm no prior balance or damage, the same subject in reach and no share prompt until the recipient acts. Repeat in the other direction between desktop and phone. Try a retired ID and the original opening.
- From the repo root, use `npm run build`, `npm test` and `npm run test:launch`. The latter runs against temporary data. Rebuild whenever the source allowlist or a file in it changes, including this document.
- Run `python3 tools/check-openings.py /tmp/br-paths --keep-going --cases malmo-mobile-lock stockholm-desktop-hit malmo-mobile stockholm-desktop malmo-desktop-huang stockholm-mobile-tesla malmo-desktop-pole stockholm-mobile-getaway`. The browser fixtures use real handlers and WebGL, advance a fixed clock, and skip intermediate paints. Recipient cases in the same folder can open actual clipboard URLs copied by sender cases. Reverse the platforms with `python3 tools/check-openings.py /tmp/br-other --keep-going --tap-gap 75 --cases malmo-desktop stockholm-mobile stockholm-desktop-pole malmo-mobile-pole malmo-mobile-trump stockholm-desktop-tesla malmo-mobile-classic stockholm-desktop-gone malmo-desktop-keys stockholm-mobile-punch malmo-desktop-gpu stockholm-mobile-print`. The extra delay is between driver calls. The test records the actual trusted release timestamps and fails if they exceed 255 ms.
- Stage a fresh isolated copy with `node tools/preview-first-three.mjs /tmp/br-guest`. Run `python3 tools/check-openings.py /tmp/br-static --static /tmp/br-guest --entry-only --keep-going --cases malmo-mobile stockholm-desktop malmo-desktop-pole stockholm-mobile-tesla`. This checks the uninstrumented files in fresh contexts with the recurring animation clock held after the first frame. The tests intercept requests in process. There is no live API.
- For a CPU-only check with the same game fixture, use `python3 tools/profile-opening-focus.py`. It alternates 21 timed batches of 12 queries per case, after five warm-up batches.
- For a local timing comparison use `python3 tools/compare-openings.py PATH_TO_PUSH_2 /tmp/br-times`. The Push 2 tree must have its exact sources and dist files with the same dependencies installed. No session data or hosted game is needed. Compare both directions with `--reverse` and a fresh output directory when diagnosing small differences.

## Key update · push3.4

The same signed-out preview links above serve both cities. The locked car never emits a drive event. Its handle uses the existing two-bone grip. The ring faces the camera, with one selectable mesh and a ground shadow. A punch uses Jensen's pre-contact position to keep the keys clear of the player. The first punch that releases keys skips the generic wallet drop. On this first drop only, the other guest stays out of the pickup lane and witnesses spend an extra three seconds in their alert pose before pursuing. Karma still applies. A second approach angle in Malmö clears the gap between a fallen guest and the post without changing the collision margins.

Targeted checks use `malmo-mobile-lock` for the uninterrupted door attempt, hug, pickup, drive and reset, and `stockholm-desktop-hit` for the punch version. Check the actual key silhouette as well as the HUD. The first implementation exposed a pickup prompt while its scene group was unattached. Verify `malmo-desktop-tesla` for the locked friend arrival. On narrow screens in Stockholm the player may need to pan back to Jensen from the driver door. These are browser or fixture checks. No physical device results for this revision.

## Historical evidence before the key update

The previous checkpoint used client build `push3.3`. The unmodified static bundle and the main project's `dist/game.js` match byte for byte. The playtest omits the backend, published community listings, accounts and hosted cover artwork. Testing of the main project's builder flow and owner-only dashboard uses temporary data. The game bundle grew from 10,940,405 to 10,974,250 bytes, or 33,845 bytes (0.31%) before transport compression. This excludes images, styles and protocol overhead.

### Controls and links

- All 19 gameplay cases passed in fresh Chromium contexts, plus four uninstrumented static-file checks. Nine recipient cases followed a real clipboard URL from a separate sender context. The tests covered both posts on desktop and touch, both H200 links, both car links, the original opening and an unavailable moment in each city. The complete opening paths ran in both cities at 1120 × 630 on desktop and 390 × 844 with emulated touch. Each path exercised walking away, reset, a hug, the gift, the city view, postcard, direct punch, alternate post action, boarding, driving into an obstacle, one upright landing with 100 health, and exit. A second payoff did not prompt after dismissal or reset. These automated checks establish functionality only.
- The mirrored run also exercised the primary Swing on its own with no cash or prompt, followed by the alternate on a reset. After the original pickup delay the alternate released the single $1M local case. The Stockholm touch double taps measured 226.2 ms on the actor and 107.4 ms on the post. An earlier loaded-host run on the first implementation resolved one attempted double tap as a hug. Its timing was not recorded. The follow-up kept Push 2’s recognizer unchanged, reduced focus cost and logged the gaps.
- The exact six-file playtest archive is saved as separate guest Site V3. Its client bundle has SHA-256 `cda2f7df9c6c8ea4d911feeedb23a6cb00e3e39d3e6c2518beafa2430e47ed01`. The uninstrumented files passed both entry and Help/map checks plus the Malmö post and Stockholm car friend entries. The intercepted requests here were only the HTML, CSS and client JavaScript.
- The launch suite and game checks include the original Builder Kit, stock district, doors, walking, camera, interactions, vehicle behavior, profile and owner permissions. The new checks include stable and retired links, invalid inputs, skipped automation, feedback timing, cue persistence, return versus copy, reshare, distinct-action deduplication, cross-day attribution and the new vehicle. The vehicle tests exercise 24 combinations of speed, heading and rotation direction, plus insufficient headroom, a late obstruction, cooldown and ordinary-car isolation.
- The dashboard was checked with synthetic data at 390 and 1290 CSS pixels. It reports existing anonymous browser IDs in aggregate. No rates here are observations of real players. No production migration or experiment has run.
- Chromium on Linux had no native Web Share API or installed WhatsApp, Messenger, SMS or Snapchat destinations. The Clipboard API was exercised in-browser. Native returns, cancellation, denial and fallback used fixtures. Real share sheets, link delivery, recipient app handling and mobile performance still need real-device checks. No external messages were sent.
- Sites confirmed the public preview URL. The test runner's network proxy rejected direct hosted requests with a 403 tunnel error before they reached the site. Browser tests instead used the built files in fresh, signed-out contexts. Check a hosted URL from a separate network before inviting a larger group.

### Frame cost

The first comparison showed higher synchronized medians than Push 2 in Malmö (+19.1%) and Stockholm (+10.0%). It also exposed unnecessary car path checks while aiming at people. The candidate skips that check unless the car can win focus. It filters geometry around the approach once and then rechecks the walking path and door while boarding. No map detail, shadow setting, resolution or crowd reduction was used.

In the isolated CPU fixture, median time per normal focus query fell from 25.75 to 4.03 ms in Malmö and from 28.87 to 10.26 ms in Stockholm. These compare the first and optimized Push 3 implementations. The synthetic DOM and the lack of raster work make them unsuitable as FPS estimates.

The follow-up below reverses execution order within each city. It uses Chromium 156.0.8078.79 on the two-vCPU Linux worker, SwiftShader WebGL, 640 × 360 pixels at DPR 1, antialiasing and PCF soft shadows enabled. Each case warms up for 7 frames and measures 36 fixed 40 ms simulation steps. The scripts match the camera matrix, render settings, total rigs, seed and both cameo positions against the Push 2 control. This is a short turning and walking sample near spawn. The new objects and normal highlighting are part of the treatment. Draws and triangles are medians, which can vary as different objects receive outlines. The timers include a synchronous one-pixel readback to wait for submitted work. This serializes the renderer. These wall times do not predict device FPS.

| City | Build | Crowd rigs | Visible | Draws | Triangles | Median ms | p95 ms | Max ms | Over 50 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Malmö | Push 2 | 26 | 15 | 213.0 | 391075 | 3054.9 | 4798.9 | 5750.6 | 36 / 36 |
| Malmö | Push 3 | 26 | 15 | 220.0 | 341268 | 2748.8 | 4955.1 | 5575.8 | 36 / 36 |
| Stockholm | Push 2 | 56 | 3 | 141.0 | 357425 | 5734.6 | 7656.6 | 7955.2 | 36 / 36 |
| Stockholm | Push 3 | 56 | 3 | 147.0 | 275143 | 5632.1 | 7195.7 | 7826 | 36 / 36 |

The follow-up showed a 10.0% lower median in Malmö, with a 3.3% higher p95. Stockholm showed a 1.8% lower median and a 6.0% lower p95. The number of visible characters matched on all 36 frame pairs in each city. The first run used the earlier, slower selection code and the control also changed timing across runs. Treat the results as noisy diagnostics. The repeated tests do not establish a performance win or a phone pass.

For the next device check, use a physical Galaxy S23 Ultra in Chrome and a desktop with GPU acceleration. Record the OS, browser, viewport, DPR, power settings and initial temperature. Disable screen recording. Use the same starting charge, warm cache, orientation, route and crowd settings for each build. Compare the archived Push 2 client at the same camera pose against this candidate. The classic opening is useful for observing discovery but does not restore the old renderer. Alternate the order after cooling. For the existing phone gate, warm up for ten minutes, measure for another minute, then report the worst rolling ten-second FPS, p95 frame time and individual spikes above 50 ms. Require at least 40 FPS in every rolling window. Separately test a board, impact, landing and exit. Profiler runs and in-app browsers should be recorded separately from clean Chrome runs.

Keep the production game on Push 2. A revision to the experiment split, publishing the new client and applying the measurement migration require explicit release approval.
