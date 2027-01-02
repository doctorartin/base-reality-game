# Building and returning a private area

## Where the place is

Green shows playable public coverage. At broad zoom several small patches can share a marker. Zoom in to see the registered outlines. A dashed, locked preview is local. Yellow marks the next proposed area. The marker with a heading follows the player in Play, Build and Preview.

While choosing land, tap a small **+** inside a neighboring unit to add that whole unit. Drag to see more neighbors. The **+** beside the size still picks the most compact eligible addition. **−** undoes exactly the last addition. **Change area** lets you pick a new starting point. The same shared boundaries, claims and work budget apply in every direction. Once you have a ZIP, its geography is fixed.

An area is entered when its scene and collision layer are available at the player's position. Crossing out of a private draft keeps Review & publish available. The destination can be a public place or an unbuilt part of the continuous world. A boundary alone never supplies a road or bridges water.

## What to do with the ZIP

1. Check the yellow selection and choose **Download builder kit (.zip)**. Check Downloads yourself before answering **Yes, I have the ZIP**. **Download again** uses the saved bytes. **Download not working?** opens recovery in **How building works**. A build link can recreate the same selection in another browser. Each browser has separate saved files.
2. Choose **Copy start prompt** in step 2. Open Codex or Claude with file and code tools. Attach the ZIP, paste the prompt if missing and send both together. An empty message with a file may prompt a clarification. The [Claude Code link](https://support.claude.com/en/articles/14898120-open-the-claude-mobile-app-with-a-link) can prefill the same fixed text on supported clients. Both links leave attachment and Send to you. In a compatible local workspace, you can also open the extracted folder and ask the AI to follow START.md. **ⓘ** offers the OS chooser when ZIP sharing is supported. Check both text and file in your chosen app. Opening a provider, requesting a file transfer and confirming the assistant has the ZIP are separate events.
3. Open the AI’s link in the browser that issued the kit. The game checks, decrypts and saves a verified return. If the AI gives you an import link, open it and choose the matching file. Reopening the game tab resumes the step you left. **Preview world** opens one private draft. Play the area and inspect its boundaries before **Review & publish**. Read the source and rights, check the certification yourself, then choose anonymous publication or sign in for credit.

Open **ⓘ** from any step to find provider requirements, sources, download recovery, private settings and **Give feedback**. The regular feedback form accepts signed-out messages through the existing inbox. The admin view uses **Builder help** plus the selected category. A rejected or offline submission keeps the typed message for retry.

For an exterior, keep exact joins, terrain and real landmarks. For an interior, change only the selected entrance. New street-format starters disable automatic activities. No challenge quota applies. Racing or delivery only make sense where the route actually supports them. Existing worlds retain their original format and behavior. Future design work can evaluate building-specific rooftop and grappling traversal separately.

### What the time means

Workload uses geography, size, feature density and boundary complexity. The geographic work cap is unchanged. For comparison, two kit-only street tasks returned checked files in 12 min 20 s (Allansgatan) and 15 min 37 s (Roskildevägen, 12,989 m²). The owner’s 4,230 m² Mariedalsvägen test took about 48 minutes through validation against a 36-minute target. A separate ZIP-only Codex test on that selection took about 28 minutes through validation with an isolated return and software-rendered checks. These are individual observations. Network permission, transport, model usage and an assistant’s available tools can change the total time substantially.

## Private return controls

Eligible kits include private return by default when the service is enabled. Choose any new geographic selection the map permits, including expanded selections up to ten hours of estimated work. All units share one scope, one return and one preview. The server verifies every unit and the exact combined boundary before issuance. The browser needs a supported origin, IndexedDB and Web Crypto. Revisions, interiors and older multi-file plans keep their manual path. The file limit is 256 KiB. Manual upload is always available. On confirmed delivery the final reply should be the single clickable preview link. For manual recovery the AI should provide the checked file, explain why private return did not complete and link to the matching import screen. Keep the ZIP private.

The isolated owner test site uses its own excluded inbox automatically. Its access check runs before the game can verify a sender. An outside assistant may receive HTTP 401 even with a valid ZIP. Keep the site private, use the matching import link and upload the complete file. Never give the assistant site credentials or change a preview kit’s destination.

A configured ZIP does not prove a provider can send a file. [Claude Code cloud](https://code.claude.com/docs/en/cloud-environments#default-allowed-domains) normally limits the domains it can contact. [Codex cloud environments](https://learn.chatgpt.com/docs/environments/cloud-environments) also have configurable network access. The workspace needs HTTPS POST to the specific game host. A browser launch, visible prefill, successful share, GET response or local status command proves neither a signed progress receipt nor collection. If blocked, keep working locally and attach the checked file with its matching import link.

Under **ⓘ**, the settings before download apply to new kits in that browser. **Stop progress reports** prevents further reports while allowing a checked file. **Revoke pass** invalidates an issued pass and deletes any uncollected file after confirmation. A new pass for the same project replaces only `return.key` in the extracted kit. Older helpers can require the original `delivery.json` format. Keep these files private and use manual upload if the kit or service no longer supports renewal. Never regenerate an already checked file to transfer it.

* The issuing browser creates a temporary P-256 signing key and a separate random 256-bit reader. Only the signing key goes in the kit. The sender signs each stage and file locally with the kit’s Node runtime. The signature covers the HTTPS origin, upload route, exact build, milestone and payload digest. The server checks it against the registered public-key fingerprint. The reader and a non-extractable decryption key stay in this browser. URLs, the cross-browser build link, diagnostics and replays carry neither key.
* The sender reports only a supported stage, integer progress, elapsed seconds, estimated minutes left or unknown, confidence and sample time. Accept at most 60 signed estimates per pass and space them at least 15 seconds apart. Store only the latest estimate. Reject malformed, stale, future, out-of-order or muted reports. Display the reported percentage and time as supplied. After ten minutes of silence, label the last update, hide the time estimate and direct the builder to the AI conversation. A 100% estimate without a file prompts the builder to request that file. It cannot activate Preview.
* Exact estimates stay private. A nearby hammer can indicate recent activity as described below. No download, estimate or private transfer claims land. Existing reservations expire normally. Publication rechecks geography and ownership atomically. If someone else wins while certification is open, keep the current player in their private preview. Further review and the original link offer file recovery, with no second publication attempt.
* The server validates the exact map pin, basis, new-build scope and package contract. It encrypts the file for its original browser. An identical retry can recover a lost receipt. A change to a completed delivery is refused. The browser authenticates, decrypts, revalidates the bytes and checks the live area before committing a draft. It acknowledges collection after the local transaction succeeds. The server then discards the encrypted file and retains only the short-lived receipt and associated metadata until expiry.
* A signed receipt can arrive before another builder publishes the area. If that happens before collection, keep the exact returned file and ZIP as private backups. The original link opens file recovery. Exclude both from Resume build and never offer that package for preview or publication. A temporary reservation leaves the return pending for a later check within its lifetime.
* A version 2 receipt returns a canonical navigation URL. A fragment binds a fresh random reference to a digest of the location, selection, kit basis and revision plus a stamp for the exact accepted file. The link cannot authorize a read, delivery, claim or publication. A second browser cannot retrieve the return. It can accept a matching backup. Manual links supplied with eligible and offline kits also bind the intended selection. Legacy senders still get their original acknowledgement.
* The game checks on focus, visibility, reopen and while a return is pending. A foreground poll checks at most three readers at a time. Hidden pages do no background polling. The deadline is fixed when issued. Existing passes keep their original deadline. New selections through two hours of work get a two-hour window. Longer selections get the verified estimate plus an hour, up to eleven hours total. Reports never extend the deadline. The next cleanup removes expired rows. Recovery backups can outlive live deletion. Limits are 24 simultaneous open receipts, 128 openings per day, 16 per minute overall, 16 per day and four per minute per short-lived abuse bucket. Pulls and sender attempts are bounded. Admission closes if database usage cannot be checked or reaches 320 MB. Disabling new offers leaves collection and revocation available.

## How activity appears

With the builder’s request, enabled progress and network permission, run `node start.mjs --report-start` on an intact new ZIP. The local manifest and boundary checks run before the signed acknowledgment. Plain `node start.mjs` and `python3 deliver.py status` stay offline. The acknowledgment has no percentage. Before giving a numerical build update in chat, send the same estimate to the game using the helper in PROGRESS.md and check its receipt. If the environment cannot send reports, tell the builder and continue locally. A conversation cannot be read by the game.

For an enabled and authorized return, finish with `node start.mjs finish --return`. It runs the verifier, sends the checked bytes and accepts only the expected link for their exact digest. When progress is enabled the sender binds a signed 100% completion to those bytes. The server stores this update with the validated encrypted file if a start was observed and reporting is still allowed. Collection into the issuing browser must succeed before the button appears. Plain `node start.mjs finish` still validates offline. Keep the checked file available for manual recovery.

An active step shows a hammer with the selected size and a rotating ring around the AI icon. The reduced-motion setting keeps the ring still. After ten minutes of silence the last report stays visible without movement or a running ETA. A 100% estimate by itself never unlocks Preview.

On the public service, new eligible ZIPs disclose an approximate hammer to other players before download. Disable the marker under **ⓘ** for future kits or use **Hide public hammer** on a specific return to continue privately. Visible maps refresh within a minute. Older passes, opted-out kits and excluded tests never contribute a public marker. The public map receives up to 24 distinct, anonymous cells, about 110 m across, from the verified area anchors. No player position, outline, percentage, timestamps, draft keys or names are sent with the markers. Markers never participate in claims, selection, publishing or world streaming. Accepted delivery, stopping reports, revocation and expiry all end the signal.

## Measuring the journey

The owner report groups technical checks by release, platform, browser, scope and return status. Linked evidence requires the current voluntary seven-day diagnostics choice. It does not expand an earlier grant or enable replay. Owner QA, disabled measurement, withdrawal and existing privacy signals still apply. The existing per-day cap is 256 attempt rows. A truncated page, a full day, blocked delivery, decline or closing the app can reduce coverage. This is a sample.

`builder_file_counts` is the seven-day count view. Each actual selected file in a covered attempt gets one suffix category (`br_json`, `json`, `zip`, `double` or `other`), a finite format label from local inspection, size band, schema bucket, outcome code and observed playable state. JSON-like bytes are distinct from a successful parse. A canceled chooser is not a selected file. ZIP restoration and renewal cannot become a playable preview. Older room and exterior pickers are separate. A missing frame is unobserved, never assumed to be a load failure. No filename, bytes, upload exceptions, capability, location or user text enter the report.

For a machine-readable report, pass the authorized `builder_attempts` pages as a JSON array on standard input to `node tools/creator/evidence-report.mjs`. Use the output counts in `files`, `returns` and `outcomes`. Keep the input private. The report distinguishes triggered and user-confirmed downloads, provider links, start and check reports, validated delivery, retrieval, ordinary selection, first playable frame, publication and confirmed mounting. Coarse delays are based on observed timestamps. A shared channel class may accompany an intentional link with permission at both ends. It does not identify a browser or deduplicate people. Compare by release and show denominators before drawing conclusions.

## Regression checks

Run `npm run build` followed by `npm run test:creator`, `npm run test:cities`, `npm run test:rooms`, `npm run test:geographic`, `npm run test:insights` and `npm run test:replay`. With Python Playwright, Chromium and Node installed, run each browser exercise against the built local Worker using an isolated test directory.

```sh
python3 tools/creator/saves-test.py
python3 tools/creator/builder-browser.py
# With the private build, including when the public switch is off
python3 tools/creator/builder-browser.py --expanded
# With a normal release build, mocked network and throwaway SQLite
python3 tools/creator/builder-browser.py --expanded --canonical
python3 tools/creator/builder-browser.py --canonical --activity
for scenario in outside filelink lapsed interrupted manualrace reports muted twins slow occupied publishrace; do
  python3 tools/creator/builder-browser.py "--$scenario"
done
python3 tools/creator/delivery-browser.py --release --delayed --reload
```

For an upgrade test use `python3 tools/creator/builder-browser.py --v67 /path/to/clean-v67` with a trusted compiled checkout of the previous release. Run the journey, dialog and geographic crossing checks separately. A scripted recipient, a real assistant, hosted HTTP, device emulation and physical-device observations answer different questions. Record them separately.
