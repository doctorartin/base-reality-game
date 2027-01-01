# Building and returning a private area

## Where the place is

Green shows playable public coverage. At broad zoom several small patches can share a marker. Zoom in to see the registered outlines. A dashed, locked preview is local. Yellow marks the next proposed area. The marker with a heading follows the player in Play, Build and Preview.

An area is entered when its scene and collision layer are available at the player's position. Crossing out of a private draft keeps Review & publish available. The destination can be a public place or an unbuilt part of the continuous world. A boundary alone never supplies a road or bridges water.

## What to do with the ZIP

1. Download the kit and check Downloads. Use the same build link to prepare the same selection in another browser if necessary. Each browser has separate saved files. Opening a provider never attaches the file for you.
2. Attach the ZIP to a file-capable assistant. Ask it to follow `START.md`. It checks the manifest against the supplied sites, reports the actual scope and any uncertainty, builds, then verifies one downloadable `.br.json`. The kit includes a reference game, survey, examples and offline tools. No paid API or account credential belongs in the kit.
3. Upload the finished file or retrieve an optional private return. Check the area, enter Preview and explore it. Publication is a separate choice. Review the source and rights, check the certification yourself, then choose anonymous publication or sign in for credit.

For an exterior, keep exact joins, terrain and real landmarks. For an interior, change only the selected entrance. New street-format starters disable automatic activities. No challenge quota applies. Racing or delivery only make sense where the route actually supports them. Existing worlds retain their original format and behavior. Future design work can evaluate building-specific rooftop and grappling traversal separately.

### What the time means

The workload limit uses the same geographic units, terrain weights, feature counts and boundary complexity as the issued area. The first Allansgatan handoff informed the initial allowance. For comparison, two kit-only street tasks returned checked files in 12 min 20 s (Allansgatan) and 15 min 37 s (Roskildevägen, 12,989 m²). The time details for a small street show these observations separately from the workload estimate. Two examples cannot predict when a particular assistant will finish, especially for cities, open water or other terrain. The return window controls file access only.

## Optional private return

A deployment may enable a small-area pilot. The unchecked option requires one new geographic unit of at most 25,000 m² and an estimate of at most two hours, a bounded outline, a supported origin, IndexedDB and Web Crypto. The file limit is 256 KiB. Manual upload is available regardless. Do not send the ZIP publicly. The assistant still returns a downloadable file.

* The issuing browser creates a temporary P-256 signing key and a separate random 256-bit reader. Only the signing key goes in the kit. The sender signs each stage and file locally with the kit’s Node runtime. The signature covers the HTTPS origin, upload route, exact build, milestone and payload digest. The server checks it against the registered public-key fingerprint. The reader and a non-extractable decryption key stay in this browser. URLs, the cross-browser build link, diagnostics and replays carry neither key.
* The assistant can report starting and checking, then send one verified result over HTTPS. A report establishes a milestone for that pass. It cannot prove who used a model, that work continues in the background or that a download succeeded. No invented percentages or ETA.
* Downloading does not claim land. A current, validated progress event may show Building for ten minutes. Repeated events do not prolong the claim. A checked receipt, revocation or expiry releases it. Separate explicit reservations still apply. The server checks overlaps again against the current map and serializes changes against its revision. Existing ownership, moderation and rights checks apply.
* The server validates the exact selection, pin, version basis, new-build scope and package contract. It encrypts the file for its original browser. It accepts a byte-identical retry while the receipt exists. A change to a completed delivery is refused. The browser authenticates, decrypts and revalidates the bytes and checks the live area before saving a private draft. Review remains explicit.
* Reopen Resume build in the original browser. The open kit checks while visible. Use Check now to refresh. Revoke pass deletes the uncollected return. Get new pass gives a replacement `delivery.json` to attach to the same conversation. Keep the original ZIP and finished JSON. An offline assistant, blocked network, lost browser store, missed update, expiry, full inbox or larger file always has the ordinary upload route. A different browser cannot retrieve the original return.
* The server rejects expired access after two hours. Live rows are removed on collection, revocation or the next cleanup after expiry. Provider recovery history can outlive live deletion. The deployment limit is 24 simultaneous receipts, 128 openings per day, 16 per minute overall, 16 per day and four per minute per short-lived abuse bucket. Pulls and sender attempts are bounded. Admission closes if database usage cannot be checked or reaches 320 MB. No paid storage or relay is required. Disabling new offers leaves collection and revocation available.

## Measuring the journey

The owner report groups technical checks by release, platform, browser, scope and return status. Linked evidence requires the current voluntary seven-day diagnostics choice. It does not expand an earlier grant or enable replay. Owner QA, disabled measurement, withdrawal and existing privacy signals still apply. The existing per-day cap is 256 attempt rows. A truncated page, a full day, blocked delivery, decline or closing the app can reduce coverage. This is a sample.

`builder_file_counts` is the seven-day count view. Each actual selected file in a covered attempt gets one suffix category (`br_json`, `json`, `zip`, `double` or `other`), a finite format label from local inspection, size band, schema bucket, outcome code and observed playable state. JSON-like bytes are distinct from a successful parse. A canceled chooser is not a selected file. ZIP restoration and renewal cannot become a playable preview. Older room and exterior pickers are separate. A missing frame is unobserved, never assumed to be a load failure. No filename, bytes, upload exceptions, capability, location or user text enter the report.

For a machine-readable report, pass the authorized `builder_attempts` pages as a JSON array on standard input to `node tools/creator/evidence-report.mjs`. Use the output counts in `files`, `returns` and `outcomes`. Keep the input private. The report distinguishes triggered and user-confirmed downloads, provider links, start and check reports, validated delivery, retrieval, ordinary selection, first playable frame, publication and confirmed mounting. Coarse delays are based on observed timestamps. A shared channel class may accompany an intentional link with permission at both ends. It does not identify a browser or deduplicate people. Compare by release and show denominators before drawing conclusions.

## Regression checks

Run `npm run build` followed by `npm run test:creator`, `npm run test:cities` and `npm run test:geographic`. The isolated browser exercises are in `tools/creator/contribution-layout.py`, `delivery-browser.py`, `geographic-browser.py` and `interim-browser.py`. They do not establish physical-device frame rates or external assistant availability.
