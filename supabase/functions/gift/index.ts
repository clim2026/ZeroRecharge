// ZERO RECHARGE – public "Surprise Gift" gateway (recipient side).
// Called by people who open a gift link (no account needed). Everything is checked here and again in the database:
//   - slug + secret access token must both match (a custom name alone opens nothing)
//   - rate limited per visitor and per gift
//   - the recharge is sent to the provider at most once per order; unknown results stay "pending", never guessed
//   - photos are private: the page gets short-lived signed links
import { createClient } from "npm:@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(SB_URL, SERVICE, { auth: { persistSession: false } });

const ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "https://clim2026.github.io,http://localhost:8123,http://localhost:8000").split(",");
const corsHeaders = (req: Request) => {
  const o = req.headers.get("Origin") ?? "";
  return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
};
const reply = (req: Request, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), "Content-Type": "application/json", "Cache-Control": "no-store" } });
class Fail extends Error { constructor(public code: string, public status = 400) { super(code); } }

// ---------- helpers (same behaviour as the main "zr" function) ----------
function safeHttps(raw: string): URL {
  let u: URL; try { u = new URL(raw); } catch { throw new Fail("invalid_url"); }
  const h = u.hostname.toLowerCase();
  if (u.protocol !== "https:" || u.username || u.password) throw new Fail("https_required");
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h.includes(":") || /^[0-9.]+$/.test(h)) throw new Fail("host_not_allowed");
  return u;
}
async function pfetch(url: string, init: RequestInit = {}, ms = 20000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...init, redirect: "error", signal: ctl.signal }); } finally { clearTimeout(t); }
}
async function readBody(res: Response) {
  const txt = (await res.text()).slice(0, 20000);
  try { return { json: JSON.parse(txt) as any, txt }; } catch { return { json: null as any, txt }; }
}
const getPath = (o: any, p?: string) => (!p ? undefined : p.split(".").reduce((a: any, k) => (a == null ? undefined : a[k]), o));
function tpl(v: any, vars: Record<string, string>): any {
  if (typeof v === "string") return v.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_, k) => vars[k] ?? "");
  if (Array.isArray(v)) return v.map((x) => tpl(x, vars));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tpl(x, vars)]));
  return v;
}
const secretsOf = async (id: string): Promise<Record<string, string>> => (await db.rpc("_secrets_get", { p_conn: id })).data ?? {};

const ALLOWED_METHODS = ["GET", "POST", "PUT"];
function buildRequest(conn: any, spec: any, vars: Record<string, string>) {
  const base = safeHttps(conn.base_url ?? "");
  const path = String(tpl(spec?.path ?? "", vars));
  if (!path.startsWith("/") || path.includes("..") || path.includes("//") || path.includes(":")) throw new Fail("invalid_path");
  const url = new URL(base.origin + base.pathname.replace(/\/$/, "") + path);
  if (url.host !== base.host) throw new Fail("invalid_path");
  for (const [k, v] of Object.entries((tpl(spec?.query ?? {}, vars) ?? {}) as Record<string, unknown>)) url.searchParams.set(k, String(v));
  const headers = new Headers(); const a = conn.config?.auth ?? { type: "none" };
  try {
    if (a.type === "bearer") headers.set("Authorization", "Bearer " + tpl(a.token ?? "{{api_key}}", vars));
    else if (a.type === "header") headers.set(String(a.name), String(tpl(a.value ?? "", vars)));
    else if (a.type === "basic") headers.set("Authorization", "Basic " + btoa(tpl(a.user ?? "{{api_key}}", vars) + ":" + tpl(a.pass ?? "{{api_secret}}", vars)));
    for (const [k, v] of Object.entries(conn.config?.headers ?? {})) headers.set(k, String(tpl(v, vars)));
  } catch { throw new Fail("invalid_headers"); }
  const method = String(spec?.method ?? "POST").toUpperCase();
  if (!ALLOWED_METHODS.includes(method)) throw new Fail("invalid_method");
  const init: RequestInit = { method, headers };
  if (method !== "GET") {
    const b = tpl(spec?.body ?? {}, vars) as Record<string, unknown>;
    if (spec?.content_type === "form") { headers.set("Content-Type", "application/x-www-form-urlencoded"); init.body = new URLSearchParams(Object.entries(b).map(([k, v]) => [k, String(v)])).toString(); }
    else { headers.set("Content-Type", "application/json"); init.body = JSON.stringify(b); }
  }
  return { url: url.toString(), init };
}
function orderVars(o: any, conn: any, secrets: Record<string, string>): Record<string, string> {
  const c = conn.config ?? {}; const rupees = o.amount_paise / 100;
  return { ...secrets, order_id: o.id, target: o.target, operator: o.operator, operator_code: (c.operators ?? {})[o.operator] ?? o.operator, circle: o.circle ?? "", circle_code: (c.circles ?? {})[o.circle] ?? o.circle ?? "", service: o.service, service_code: (c.service_codes ?? {})[o.service] ?? o.service, amount_paise: String(o.amount_paise), amount_rupees: Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2), provider_ref: o.provider_ref ?? "", timestamp: String(Math.floor(Date.now() / 1000)) };
}
type State = "successful" | "failed" | "pending";
function classify(config: any, httpStatus: number, json: any, allowHttpFail: boolean): { state: State; ref?: string; msg?: string; raw?: string } {
  const r = config?.response ?? {}; const list = (x: unknown) => ((x as unknown[]) ?? []).map((s) => String(s).toLowerCase());
  const raw = getPath(json, r.status_path); const st = raw == null ? "" : String(raw).toLowerCase();
  const ref = getPath(json, r.ref_path); const msg = getPath(json, r.message_path);
  const out = (state: State) => ({ state, ref: ref == null ? undefined : String(ref).slice(0, 80), msg: msg == null ? undefined : String(msg).slice(0, 200), raw: st || `HTTP ${httpStatus}` });
  if (st && list(r.success_values).includes(st)) return out("successful");
  if (st && list(r.failed_values).includes(st)) return out("failed");
  if (st && list(r.pending_values).includes(st)) return out("pending");
  if (!st && allowHttpFail && (r.http_fail_statuses ?? [400, 401, 403, 404, 422]).includes(httpStatus)) return { ...out("failed"), msg: `Provider rejected the request (HTTP ${httpStatus})` };
  return out("pending");   // unknown or ambiguous => never guess
}
async function applyResult(orderId: string, state: State, ref?: string, reason?: string) {
  if (state === "pending") return;
  await db.rpc("_recharge_apply_result", { p_order: orderId, p_status: state, p_provider_ref: ref ?? null, p_reason: reason ?? null });
}
async function dispatchOrder(orderId: string) {
  const { data: o } = await db.from("recharge_orders").select("*").eq("id", orderId).maybeSingle();
  if (!o || o.status !== "pending") return { state: o?.status ?? "missing" };
  const { data: conn } = o.connector_id ? await db.from("provider_connectors").select("*").eq("id", o.connector_id).maybeSingle() : { data: null };
  if (!conn || conn.kind !== "recharge") return { state: "pending", note: "no_connector" };
  const secrets = await secretsOf(conn.id);
  let built; try { built = buildRequest(conn, conn.config?.recharge, orderVars(o, conn, secrets)); }
  catch (e) { await applyResult(o.id, "failed", undefined, "Provider configuration error (nothing was sent)"); return { state: "failed", note: (e as Error).message }; }
  // claim: the request is sent at most once per order
  const { data: claimed } = await db.from("recharge_orders").update({ dispatched_at: new Date().toISOString(), dispatch_attempts: 1 }).eq("id", o.id).eq("status", "pending").is("dispatched_at", null).select("id");
  if (!claimed?.length) return { state: "pending", note: "already_dispatched" };
  try {
    const res = await pfetch(built.url, built.init);
    const { json } = await readBody(res);
    const r = classify(conn.config, res.status, json, true);
    await db.from("recharge_orders").update({ provider_status: r.raw?.slice(0, 100), provider_ref: r.ref ?? null }).eq("id", o.id).eq("status", "pending");
    await applyResult(o.id, r.state, r.ref, r.msg);
    return { state: r.state };
  } catch { return { state: "pending", note: "provider_unreachable_or_timeout" }; }   // outcome unknown: stays pending
}
async function checkOrder(o: any) {
  const { data: conn } = o.connector_id ? await db.from("provider_connectors").select("*").eq("id", o.connector_id).maybeSingle() : { data: null };
  if (!conn || !conn.config?.status) return { state: "pending", note: "no_status_endpoint" };
  try {
    const built = buildRequest(conn, conn.config.status, orderVars(o, conn, await secretsOf(conn.id)));
    const res = await pfetch(built.url, built.init); const { json } = await readBody(res);
    const r = classify(conn.config, res.status, json, false);
    await db.from("recharge_orders").update({ provider_status: r.raw?.slice(0, 100), updated_at: new Date().toISOString() }).eq("id", o.id).eq("status", "pending");
    await applyResult(o.id, r.state, r.ref ?? o.provider_ref, r.msg);
    return { state: r.state };
  } catch { return { state: "pending", note: "status_check_failed" }; }
}

// ---------- gift routes ----------
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const TOKEN = /^[a-f0-9]{12}$/;
const ERR = /^[a-z_]{3,40}$/;

function visitor(req: Request) {
  const ip = (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim().slice(0, 45);
  return ip || "unknown";
}
async function allow(key: string, max: number, windowSql: string) {
  const { data, error } = await db.rpc("_gift_rate", { p_key: key, p_max: max, p_window: windowSql });
  if (error) throw new Fail("server_error", 500);
  if (data !== true) throw new Fail("too_many_requests", 429);
}
function ids(b: any) {
  const slug = String(b.slug ?? "").toLowerCase(), token = String(b.token ?? "");
  if (slug.length < 3 || slug.length > 30 || !SLUG.test(slug) || !TOKEN.test(token)) throw new Fail("gift_not_found", 404);
  return { slug, token };
}
const rpcFail = (e: { message: string }) => new Fail(ERR.test(e.message) ? e.message : "server_error", e.message === "gift_not_found" ? 404 : ERR.test(e.message) ? 409 : 500);

async function viewGift(req: Request, b: any) {
  const { slug, token } = ids(b); const ip = visitor(req);
  await allow("gv:" + ip, 60, "10 minutes"); await allow("gs:" + slug, 120, "10 minutes");
  let { data, error } = await db.rpc("gift_public_view", { p_slug: slug, p_token: token });
  if (error) throw rpcFail(error);
  // a gift whose recharge is still pending: push it forward (send once / ask the provider), then re-read
  if (data.status === "processing") {
    const { data: g } = await db.from("gifts").select("recharge_order_id").eq("slug", slug).maybeSingle();
    if (g?.recharge_order_id) {
      const { data: o } = await db.from("recharge_orders").select("*").eq("id", g.recharge_order_id).maybeSingle();
      if (o && o.status === "pending") {
        if (!o.dispatched_at) await dispatchOrder(o.id);
        else if (Date.now() - new Date(o.updated_at).getTime() > 15_000) await checkOrder(o);
        const again = await db.rpc("gift_public_view", { p_slug: slug, p_token: token }); if (!again.error) data = again.data;
      }
    }
  }
  const paths: string[] = Array.isArray(data.photos) ? data.photos : [];
  let photos: string[] = [];
  if (paths.length) {
    const { data: signed } = await db.storage.from("gift-photos").createSignedUrls(paths, 3600);
    photos = (signed ?? []).map((s: any) => s.signedUrl).filter(Boolean);
  }
  return { ...data, photos };
}

async function answerGift(req: Request, b: any) {
  const { slug, token } = ids(b); const ip = visitor(req);
  await allow("ga:" + ip, 20, "1 hour"); await allow("ga:" + slug, 10, "1 hour");
  const { data, error } = await db.rpc("gift_public_answer", { p_slug: slug, p_token: token, p_answer: String(b.answer ?? "") });
  if (error) throw rpcFail(error);
  return data;
}

async function claimGift(req: Request, b: any) {
  const { slug, token } = ids(b); const ip = visitor(req);
  await allow("gc:" + ip, 10, "1 hour"); await allow("gc:" + slug, 10, "1 hour");
  const { data, error } = await db.rpc("gift_claim_prepare", { p_slug: slug, p_token: token });
  if (error) throw rpcFail(error);
  const orderId = data?.order_id as string;
  const { data: o } = await db.from("recharge_orders").select("*").eq("id", orderId).maybeSingle();
  if (o && o.status === "pending" && !o.dispatched_at) await dispatchOrder(o.id);   // sent at most once (claimed inside dispatchOrder)
  const { data: fresh } = await db.from("recharge_orders").select("status,failure_reason").eq("id", orderId).maybeSingle();
  return { recharge_status: fresh?.status ?? "pending", note: fresh?.status === "failed" ? fresh?.failure_reason ?? null : null };
}

// ---------- router ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  try {
    if (req.method !== "POST") throw new Fail("method_not_allowed", 405);
    const raw = await req.text(); if (raw.length > 20_000) throw new Fail("too_large", 413);
    let b: any = {}; try { b = raw ? JSON.parse(raw) : {}; } catch { throw new Fail("invalid_json"); }
    if (b.action === "view") return reply(req, await viewGift(req, b));
    if (b.action === "answer") return reply(req, await answerGift(req, b));
    if (b.action === "claim") return reply(req, await claimGift(req, b));
    throw new Fail("not_found", 404);
  } catch (e) {
    if (e instanceof Fail) return reply(req, { error: e.code }, e.status);
    console.error(e); return reply(req, { error: "server_error" }, 500);
  }
});
