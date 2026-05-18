/**
 * HTTP API smoke test for monthly bonuses.
 * Usage:
 *   DB_PORT=55432 DB_PASSWORD=postgres123 npx tsx server/scripts/qa_monthly_bonus_api.ts
 * Requires backend on PORT (default 3001).
 */
const API = (process.env.SMOKE_API_URL || "http://localhost:3001/api").replace(/\/+$/, "");
const EMAIL = process.env.SMOKE_EMAIL || "admin@workforce.com";
const PASSWORD = process.env.SMOKE_PASSWORD || "password123";

async function req(path: string, init: RequestInit = {}, token?: string) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { ...init, headers });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, json };
}

async function main() {
  console.log("== Monthly bonus API QA ==\n");
  let failed = 0;
  const fail = (m: string) => {
    failed++;
    console.log(`✗ ${m}`);
  };
  const pass = (m: string) => console.log(`✓ ${m}`);

  const login = await req("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: EMAIL, password: PASSWORD, rememberMe: false }),
  });
  if (!login.ok) {
    fail(`login ${login.status}: ${JSON.stringify(login.json)}`);
    process.exit(1);
  }
  const token = String(login.json?.token || "");
  pass("login");

  const comp = await req(
    "/payroll/components",
    {
      method: "POST",
      body: JSON.stringify({
        name: `API QA Eid ${Date.now()}`,
        type: "earning",
        calculation_type: "percentage",
        value: 10,
        scope: "monthly",
        percentage_base: "basic",
      }),
    },
    token
  );
  if (!comp.ok) {
    fail(`create component: ${comp.status} ${JSON.stringify(comp.json)}`);
    process.exit(1);
  }
  const componentId = comp.json.id;
  pass(`create monthly component ${componentId}`);

  const preview = await req(
    "/payroll/monthly-assignments/preview",
    {
      method: "POST",
      body: JSON.stringify({
        batch_name: "API QA Preview",
        year: 2098,
        month: 6,
        component_id: componentId,
        calculation_type: "percentage",
        value: 10,
        percentage_base: "basic",
        select_all_active: true,
      }),
    },
    token
  );
  if (!preview.ok || !Array.isArray(preview.json?.rows) || preview.json.rows.length === 0) {
    fail(`preview: ${preview.status} ${JSON.stringify(preview.json)}`);
  } else {
    pass(`preview ${preview.json.rows.length} employees`);
  }

  const bulk = await req(
    "/payroll/monthly-assignments/bulk",
    {
      method: "POST",
      body: JSON.stringify({
        batch_name: "API QA Bulk",
        year: 2098,
        month: 6,
        component_id: componentId,
        calculation_type: "percentage",
        value: 10,
        percentage_base: "basic",
        select_all_active: true,
      }),
    },
    token
  );
  if (!bulk.ok || !bulk.json?.batch?.id) {
    fail(`bulk apply: ${bulk.status} ${JSON.stringify(bulk.json)}`);
  } else {
    pass(`bulk applied to ${bulk.json.applied} employees`);
  }

  const batches = await req("/payroll/monthly-batches?year=2098&month=6", { method: "GET" }, token);
  if (!batches.ok || !Array.isArray(batches.json) || batches.json.length === 0) {
    fail(`list batches: ${batches.status}`);
  } else {
    pass(`list batches (${batches.json.length})`);
  }

  const batchId = bulk.json?.batch?.id;

  const run = await req(
    "/payroll/runs",
    {
      method: "POST",
      body: JSON.stringify({
        title: "API QA Monthly Run",
        frequency: "monthly",
        pay_period_start: "2098-06-01",
        pay_period_end: "2098-06-30",
        pay_date: "2098-06-30",
      }),
    },
    token
  );
  if (!run.ok) {
    fail(`create payroll run: ${run.status} ${JSON.stringify(run.json)}`);
  } else {
    const runId = run.json.id;
    const items = await req(`/payroll/runs/${runId}/items`, { method: "GET" }, token);
    if (!items.ok) {
      fail(`run items: ${items.status} ${JSON.stringify(items.json)}`);
    } else {
      const list = Array.isArray(items.json) ? items.json : [];
      const withMonthly = list.filter((it: any) =>
        (it.components || []).some((c: any) => c.source === "monthly")
      );
      if (withMonthly.length === 0) {
        fail(`expected monthly components in run items (got ${list.length} items, 0 with monthly)`);
      } else {
        pass(`payroll run includes monthly component on ${withMonthly.length} item(s)`);
      }
    }
    await req(`/payroll/runs/${runId}/delete`, { method: "POST" }, token).catch(() => undefined);
  }

  if (batchId) {
    const del = await req(`/payroll/monthly-batches/${batchId}`, { method: "DELETE" }, token);
    if (!del.ok) fail(`delete batch: ${del.status}`);
    else pass("delete batch cleanup");
  }

  console.log(`\n== Done: ${failed === 0 ? "ALL PASSED" : `${failed} FAILED`} ==`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
