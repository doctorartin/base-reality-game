-- Only for newly consented, linked picker attempts. The original columns,
-- row limit and 7-day lifetime are unchanged. No historical backfill.
ALTER TABLE builder_attempts ADD COLUMN suffix TEXT CHECK (suffix IN ('br_json','json','zip','double','other'));
--> statement-breakpoint
ALTER TABLE builder_attempts ADD COLUMN detected TEXT CHECK (detected IN ('empty','zip','json','json_like','binary','text','image','pdf','html','unknown'));
--> statement-breakpoint
-- Reports are anonymous counts. A successful parse does not establish a
-- valid import or a playable scene. Renewal attempts cannot become previews.
CREATE VIEW builder_file_counts AS
WITH measured AS (
  SELECT day,release,platform,browser,scope,
    coalesce((SELECT s.key FROM json_each(a.steps) s WHERE s.key IN ('archive.original','archive.room','archive.exterior') LIMIT 1),flow) AS flow,
    resumed,suffix,detected,size,version,
    (SELECT s.key FROM json_each(a.steps) s
      WHERE s.key IN ('archive.accepted','archive.restored','archive.extension','archive.empty','archive.limit','archive.read',
        'archive.container','archive.schema','archive.stale','archive.life','archive.clearance','archive.placement','archive.render',
        'archive.mismatch','archive.model','archive.occupied','archive.interrupted','archive.storage','archive.registry','site.overlap','site.stale','file.zip','file.extension','file.empty','file.too_large','file.place_limit','file.legacy_limit','file.read',
        'json.invalid','package.contract','package.version','package.missing','package.selection','package.pin','package.schema','package.plan',
        'package.missing_chunk','package.chunk_site','package.chunk','package.seam','registry.unavailable',
        'renew.valid','package.valid','package.combined','package.interrupted','upload.interrupted')
      ORDER BY CASE WHEN s.key IN ('site.overlap','site.stale') THEN 1 WHEN s.key IN ('package.interrupted','upload.interrupted') THEN 3 ELSE 2 END,s.key LIMIT 1
    ) AS validation,
    CASE WHEN flow='renew' OR json_extract(steps,'$."archive.original"') IS NOT NULL THEN 'not_applicable'
      WHEN coalesce(json_extract(steps,'$."archive.playable"'),json_extract(steps,'$."preview.playable"'),json_extract(steps,'$."preview.first_chunk"'),
                    json_extract(steps,'$."input.playable"')) IS NOT NULL THEN 'observed'
      ELSE 'unobserved' END AS playable
  FROM builder_attempts a
  WHERE day BETWEEN date('now','-6 day') AND date('now') AND suffix IS NOT NULL
    AND coalesce(json_extract(steps,'$."chooser.selected"'),json_extract(steps,'$."archive.original"'),
                 json_extract(steps,'$."archive.room"'),json_extract(steps,'$."archive.exterior"')) IS NOT NULL
)
SELECT day,release,platform,browser,scope,flow,resumed,suffix,detected,size,version,
       coalesce(validation,'unknown') AS validation,playable,count(*) AS attempts
FROM measured
GROUP BY day,release,platform,browser,scope,flow,resumed,suffix,detected,size,version,validation,playable;
