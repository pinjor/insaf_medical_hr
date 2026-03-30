-- Backfill attendance day fields for existing payroll run items.
-- This updates historical runs where working_days/present_days were left NULL.

UPDATE payroll_run_items pri
SET
  working_days = COALESCE(
    pri.working_days,
    (
      SELECT COUNT(*)::int
      FROM generate_series(pr.pay_period_start::date, pr.pay_period_end::date, interval '1 day') AS d(day)
      WHERE EXTRACT(DOW FROM d.day) NOT IN (0, 6) -- exclude Sunday(0) and Saturday(6)
    )
  ),
  present_days = COALESCE(
    pri.present_days,
    (
      SELECT COUNT(*)::int
      FROM attendance a
      WHERE a.employee_id = pri.employee_id
        AND a.date BETWEEN pr.pay_period_start::date AND pr.pay_period_end::date
        AND a.status IN ('present', 'late', 'half-day')
    )
  )
FROM payroll_runs pr
WHERE pr.id = pri.payroll_run_id
  AND (pri.working_days IS NULL OR pri.present_days IS NULL);
