// The app: sign in with a wallet, start sealed runs, reopen past runs, check every receipt.
import { x25519, ed25519 } from "https://cdn.jsdelivr.net/npm/@noble/curves@1.4.0/ed25519/+esm";
import * as A from "../aci.js";

const API = document.documentElement.dataset.api || "";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: (k) => { try { localStorage.removeItem(k); } catch {} } };
const noble = { x25519, ed25519 };

const KINDS = {
  review: { name: "Code review", sys: "You are a careful senior engineer working inside a sealed enclave. Review the code you are given. List real bugs first, each with the line or function, why it is wrong and a fix. Then risks, then small improvements. Be specific and brief." },
  audit: { name: "Contract audit", sys: "You are a smart-contract auditor working inside a sealed enclave. Audit the Solidity you are given. For each finding give severity (critical, high, medium, low), the function, how it can be exploited step by step, and a fix. Do not invent issues; say so if the code looks safe." },
  doc: { name: "Document brief", sys: "You are an analyst working inside a sealed enclave. Read the document you are given and return: a five-line summary, the key numbers, the risks or red flags, and open questions. Quote exact figures." },
  ask: { name: "Anything", sys: "You are a helpful assistant working inside a sealed enclave. Nobody but the user can read this conversation. Answer clearly." },
};

let S = { token: ls.get("cl.token"), wallet: ls.get("cl.wallet"), att: null, kind: "review" };

const keyFor = (w) => {
  let k = ls.get("cl.ck." + w);
  if (!k) { k = A.hex(x25519.utils.randomPrivateKey()); ls.set("cl.ck." + w, k); }
  return A.unhex(k);
};
const api = async (path, init = {}) => {
  const r = await fetch(API + path, { ...init, headers: { ...(init.headers || {}), ...(S.token ? { authorization: "Bearer " + S.token } : {}) } });
  return r;
};
const short = (a) => a ? a.slice(0, 6) + "…" + a.slice(-4) : "";

function show(view) {
  document.querySelectorAll("[data-view]").forEach((v) => (v.hidden = v.dataset.view !== view));
  document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.go === view));
}

async function refreshMe() {
  if (!S.token) return renderSignedOut();
  const r = await api("/v1/me");
  if (r.status === 401) { signOut(); return; }
  const me = await r.json();
  $("who").innerHTML = `<b>${short(me.wallet)}</b> · ${me.runs_left} of ${me.daily_free_runs} free runs left today`;
  $("acctWallet").textContent = me.wallet;
  $("acctRuns").textContent = `${me.runs_today} used, ${me.runs_left} left (resets 00:00 UTC)`;
  document.body.classList.add("signed");
}
function renderSignedOut() { document.body.classList.remove("signed"); $("who").textContent = "not signed in"; }
function signOut() { S.token = null; S.wallet = null; ls.del("cl.token"); ls.del("cl.wallet"); renderSignedOut(); show("new"); }

async function signIn() {
  const btn = $("signBtn"), note = $("signNote");
  if (!API) { note.textContent = "The run gateway connects at launch. Everything else on this site works today."; return; }
  if (!window.ethereum) { note.textContent = "No wallet found in this browser. Open the site with a wallet extension installed."; return; }
  try {
    btn.disabled = true; note.textContent = "Choose a wallet…";
    const [w] = await window.ethereum.request({ method: "eth_requestAccounts" });
    const m = await (await fetch(`${API}/v1/auth/message?wallet=${w}&origin=${encodeURIComponent(location.origin)}`)).json();
    note.textContent = "Sign the message in your wallet. It is free and sends no transaction.";
    const sig = await window.ethereum.request({ method: "personal_sign", params: [A.hex(new TextEncoder().encode(m.message)).replace(/^/, "0x"), w] });
    const r = await fetch(API + "/v1/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: w, issued: m.issued, signature: sig, origin: location.origin }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || "sign in failed");
    S.token = j.token; S.wallet = j.wallet; ls.set("cl.token", j.token); ls.set("cl.wallet", j.wallet);
    note.textContent = ""; await refreshMe();
  } catch (e) { note.textContent = e.message || String(e); } finally { btn.disabled = false; }
}

// ---- new run ----
const STEPS = ["Checking the enclave's proof", "Sealing your task in this tab", "The agent is working inside the enclave", "Opening the sealed answer", "Checking the enclave's receipt"];
function steps(i, bad) {
  $("steps").innerHTML = STEPS.map((s, k) => `<li class="done ${k < i ? "ok" : k === i ? (bad ? "bad" : "info") : ""}" style="opacity:${k <= i ? 1 : 0.35}"><span class="ic">${k < i ? "✓" : k === i ? (bad ? "✗" : "…") : ""}</span><div><b>${s}</b></div></li>`).join("");
}
function renderChecks(el, cs) { el.innerHTML = cs.map((c) => `<li class="done ${c.ok ? "ok" : "bad"}"><span class="ic">${c.ok ? "✓" : "✗"}</span><div><b>${esc(c.label)}</b><small>${esc(c.detail)}</small></div></li>`).join(""); }

async function startRun() {
  if (!S.token) { show("new"); $("signNote").textContent = "Sign in with your wallet to start a run."; $("signBtn").focus(); return; }
  const task = $("task").value.trim();
  if (!task) { $("task").focus(); return; }
  const file = $("fileText").value;
  const content = file ? `${task}\n\n----- attached: ${$("fileName").textContent} -----\n${file}` : task;
  const model = $("model").value, kind = KINDS[S.kind];
  $("runBtn").disabled = true; $("result").hidden = false; $("answer").textContent = ""; $("rcChecks").innerHTML = "";
  let i = 0;
  try {
    steps(i);
    S.att = await A.fetchAttestation();
    const cs = await A.checkAttestation(S.att);
    if (cs.some((c) => c.ok === false)) throw new Error("the enclave's proof did not pass, nothing was sent");
    steps(++i);
    const priv = keyFor(S.wallet), pub = x25519.getPublicKey(priv);
    const run = await A.buildRun(noble, S.att.report, pub, { model, messages: [{ role: "system", content: kind.sys }, { role: "user", content }], max_tokens: 3000 });
    steps(++i);
    const r = await api("/v1/run", { method: "POST", headers: run.headers, body: run.wire });
    const text = await r.text();
    if (!r.ok) { let m = text; try { m = JSON.parse(text).error.message; } catch {} throw new Error(m); }
    steps(++i);
    const ans = await A.openAnswer(noble, priv, text, run.ctx);
    $("answer").textContent = ans.content || "(empty answer)";
    steps(++i);
    const id = r.headers.get("x-run-id");
    const rc = await (await api(`/v1/runs/${id}/receipt`)).json();
    renderChecks($("rcChecks"), await A.checkReceipt(noble, rc, S.att.report, run.plainBody, text));
    $("rcDl").onclick = () => download(`receipt-${id}.json`, JSON.stringify(rc, null, 2));
    steps(STEPS.length);
    refreshMe();
  } catch (e) { steps(i, true); $("answer").textContent = "Stopped: " + (e.message || e); }
  finally { $("runBtn").disabled = false; }
}

function download(name, text) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; a.click(); }

// ---- history ----
async function loadRuns() {
  const el = $("runs");
  if (!S.token) { el.innerHTML = `<div class="empty">Sign in to see your runs.</div>`; return; }
  el.innerHTML = `<div class="empty">Loading…</div>`;
  const j = await (await api("/v1/runs")).json();
  if (!j.runs?.length) { el.innerHTML = `<div class="empty">No runs yet. Your first one is on the New run tab.</div>`; return; }
  el.innerHTML = j.runs.map((r) => `<button class="runrow" data-id="${esc(r.id)}"><span class="mono">${new Date(r.at * 1000).toISOString().replace("T", " ").slice(0, 16)} UTC</span><span>${esc(r.model)}</span><span class="mono">${esc(r.receipt_id || "no receipt")}</span><span class="go">Open →</span></button>`).join("");
  el.querySelectorAll(".runrow").forEach((b) => (b.onclick = () => openRun(b.dataset.id)));
}
async function openRun(id) {
  const box = $("runView"); box.hidden = false; $("rvAnswer").textContent = "Opening in this tab…"; $("rvChecks").innerHTML = "";
  try {
    const rec = await (await api("/v1/runs/" + id)).json();
    const priv = keyFor(S.wallet);
    if (rec.ctx.client_pub !== A.hex(x25519.getPublicKey(priv))) throw new Error("this run was sealed to a key from another browser. Only that browser can open it.");
    const ctx = { algo: "x25519-aes-256-gcm-hkdf-sha256", model: rec.model, nonce: rec.ctx.nonce, ts: rec.ctx.ts };
    const ans = await A.openAnswer(noble, priv, rec.response, ctx);
    $("rvAnswer").textContent = ans.content;
    S.att ||= await A.fetchAttestation();
    const rc = await (await api(`/v1/runs/${id}/receipt`)).json();
    renderChecks($("rvChecks"), await A.checkReceipt(noble, rc, S.att.report, null, rec.response));
  } catch (e) { $("rvAnswer").textContent = "Could not open: " + (e.message || e); }
}

export function initApp() {
document.querySelectorAll(".tabs button").forEach((b) => (b.onclick = () => { show(b.dataset.go); if (b.dataset.go === "runs") loadRuns(); }));
document.querySelectorAll(".kind").forEach((b) => (b.onclick = () => { S.kind = b.dataset.k; document.querySelectorAll(".kind").forEach((x) => x.classList.toggle("on", x === b)); }));
$("signBtn").onclick = signIn; $("outBtn").onclick = signOut; $("runBtn").onclick = startRun;
$("file").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 400000) { $("fileName").textContent = "file too big (max 400 KB of text)"; return; } $("fileText").value = await f.text(); $("fileName").textContent = f.name; };
$("gw").textContent = API ? API.replace(/^https?:\/\//, "") : "connects at launch";
show("new"); refreshMe();
}
if ($("signBtn")) initApp();
