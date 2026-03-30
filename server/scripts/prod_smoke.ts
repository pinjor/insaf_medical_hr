type Json = Record<string, any>;

const API_BASE = (process.env.SMOKE_API_URL || "http://localhost:3001/api").replace(/\/+$/, "");
const EMAIL = process.env.SMOKE_EMAIL || "";
const PASSWORD = process.env.SMOKE_PASSWORD || "";
const RUN_ID_ENV = process.env.SMOKE_RUN_ID || "";
const FORCE_GENERATE = String(process.env.SMOKE_FORCE_GENERATE || "false").toLowerCase() === "true";

if (!EMAIL || !PASSWORD) {
  console.error("Missing required env: SMOKE_EMAIL, SMOKE_PASSWORD");
  process.exit(1);
}

async function request(
  path: string,
  init: RequestInit = {},
  token?: string
): Promise<{ status: number; ok: boolean; json?: Json; text?: string; headers: Headers; buffer?: ArrayBuffer }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    const json = (await res.json()) as Json;
    return { status: res.status, ok: res.ok, json, headers: res.headers };
  }
  if (ct.includes("application/pdf")) {
    const buffer = await res.arrayBuffer();
    return { status: res.status, ok: res.ok, headers: res.headers, buffer };
  }
  const text = await res.text();
  return { status: res.status, ok: res.ok, text, headers: res.headers };
}

function assert(cond: any, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  console.log("== Production smoke check started ==");
  console.log(`API: ${API_BASE}`);

  // 1) Auth login
  const login = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: EMAIL, password: PASSWORD, rememberMe: false }),
  });
  assert(login.ok, `Login failed: ${login.status} ${(login.json && (login.json.error || login.json.message)) || login.text || ""}`);
  const token = String(login.json?.token || "");
  assert(token, "Login succeeded but token missing");
  console.log("✓ auth/login");

  // 2) Auth me
  const me = await request("/auth/me", { method: "GET" }, token);
  assert(me.ok, `auth/me failed: ${me.status}`);
  assert(me.json?.user?.id, "auth/me response missing user");
  console.log("✓ auth/me");

  // 3) Notifications
  const notif = await request("/notifications?limit=5", { method: "GET" }, token);
  assert(notif.ok, `notifications failed: ${notif.status}`);
  const unread = await request("/notifications/unread-count", { method: "GET" }, token);
  assert(unread.ok, `notifications/unread-count failed: ${unread.status}`);
  console.log("✓ notifications + unread-count");

  // 4) Payroll runs list
  const runs = await request("/payroll/runs", { method: "GET" }, token);
  assert(runs.ok, `payroll/runs failed: ${runs.status}`);
  const runList = Array.isArray(runs.json) ? runs.json : [];
  const runId = RUN_ID_ENV || String(runList[0]?.id || "");
  assert(runId, "No payroll run found. Set SMOKE_RUN_ID to test payroll endpoints.");
  console.log(`✓ payroll/runs (runId=${runId})`);

  // 5) Run items
  const items = await request(`/payroll/runs/${runId}/items`, { method: "GET" }, token);
  assert(items.ok, `payroll/runs/:id/items failed: ${items.status}`);
  console.log("✓ payroll run items");

  // 6) Generate payslips (optional force)
  const gen = await request(`/payroll/runs/${runId}/generate-payslips${FORCE_GENERATE ? "?force=true" : ""}`, {
    method: "POST",
    body: JSON.stringify({ force: FORCE_GENERATE }),
  }, token);
  assert(gen.ok, `generate-payslips failed: ${gen.status} ${(gen.json && (gen.json.error || gen.json.message)) || gen.text || ""}`);
  console.log("✓ generate payslips");

  // 7) Run PDF export (attendance off/on)
  const pdfOff = await request(`/payroll/runs/${runId}/pdf?includeAttendance=false`, { method: "GET" }, token);
  assert(pdfOff.ok, `run pdf (attendance off) failed: ${pdfOff.status}`);
  assert((pdfOff.buffer?.byteLength || 0) > 100, "run pdf (attendance off) returned empty content");
  const pdfOn = await request(`/payroll/runs/${runId}/pdf?includeAttendance=true`, { method: "GET" }, token);
  assert(pdfOn.ok, `run pdf (attendance on) failed: ${pdfOn.status}`);
  assert((pdfOn.buffer?.byteLength || 0) > 100, "run pdf (attendance on) returned empty content");
  console.log("✓ payroll run pdf export (off/on)");

  console.log("== Production smoke check passed ==");
}

main().catch((err) => {
  console.error("Smoke check failed:", err?.message || err);
  process.exit(1);
});

