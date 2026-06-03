-- Re-derive shift start/end from template wall-clock times in Asia/Dhaka.
-- Fixes rows stored as UTC-local (e.g. 09:00 UTC instead of 09:00 Bangladesh).

UPDATE shifts s
SET
  start_time = ((s.shift_date::text || ' ' || st.start_time::text)::timestamp AT TIME ZONE 'Asia/Dhaka'),
  end_time = (
    (s.shift_date::text || ' ' || st.end_time::text)::timestamp AT TIME ZONE 'Asia/Dhaka'
    + CASE
        WHEN st.end_time <= st.start_time THEN INTERVAL '1 day'
        ELSE INTERVAL '0'
      END
  ),
  updated_at = NOW()
FROM shift_templates st
WHERE st.id = s.shift_template_id
  AND s.status <> 'cancelled';
