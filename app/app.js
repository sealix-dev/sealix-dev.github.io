// The Sealix app: sign in with a wallet, start sealed runs, reopen runs, check receipts, use agent templates,
// make API keys for your own agents, and watch the enclave, the GPU network and the model catalog live.
import { x25519, ed25519 } from "https://cdn.jsdelivr.net/npm/@noble/curves@1.4.0/ed25519/+esm";
import * as A from "../aci.js";
import * as X from "../anchor.js";

const API = document.documentElement.dataset.api || "";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: (k) => { try { localStorage.removeItem(k); } catch {} } };
const noble = { x25519, ed25519 };
const short = (a, x = 6, y = 4) => (a ? String(a).slice(0, x) + "…" + String(a).slice(-y) : "");
const mname = (id) => String(id || "").split("/").pop();
const when = (s) => new Date(s * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC";

const MODELS = [["deepseek/deepseek-v4.1-flash-1017", "DeepSeek V4.1 Flash · fast"], ["qwen/qwen3.8-27b", "Qwen 3.8 27B · balanced"], ["z-ai/glm-5.3", "GLM 5.3 · deep thinking, slower"]];
const TEMPLATES = {
  review: { name: "Code review", tag: "code", model: "deepseek/deepseek-v4.1-flash-1017", desc: "Bugs first, then risks, then small fixes.", sys: "You are a careful senior engineer working inside a sealed enclave. Review the code you are given. List real bugs first, each with the line or function, why it is wrong and a fix. Then risks, then small improvements. Be specific and brief." },
  audit: { name: "Contract audit", tag: "solidity", model: "deepseek/deepseek-v4.1-flash-1017", desc: "Findings by severity, each with an exploit path and a fix.", sys: "You are a smart-contract auditor working inside a sealed enclave. Audit the Solidity you are given. For each finding give severity (critical, high, medium, low), the function, how it can be exploited step by step, and a fix. Do not invent issues; say so if the code looks safe." },
  doc: { name: "Document brief", tag: "docs", model: "deepseek/deepseek-v4.1-flash-1017", desc: "Summary, key numbers, red flags, open questions.", sys: "You are an analyst working inside a sealed enclave. Read the document you are given and return: a five-line summary, the key numbers, the risks or red flags, and open questions. Quote exact figures." },
  pitch: { name: "Pitch review", tag: "founders", model: "deepseek/deepseek-v4.1-flash-1017", desc: "How an investor would read your deck, and what to fix.", sys: "You are an experienced investor working inside a sealed enclave. Read the pitch or deck text you are given. Say what is strong, what an investor will doubt, which numbers are missing, and the five changes that matter most." },
  tokenomics: { name: "Tokenomics check", tag: "crypto", model: "deepseek/deepseek-v4.1-flash-1017", desc: "Supply, unlocks and fees, checked for traps.", sys: "You are a token-design reviewer working inside a sealed enclave. Review the tokenomics you are given: supply, allocations, vesting and unlocks, fees and taxes, and who can change what. Point out sell pressure, hidden control and anything that would worry a buyer." },
  hr: { name: "People data", tag: "hr", model: "qwen/qwen3.8-27b", desc: "Salary bands, reviews or survey answers, summarised privately.", sys: "You are a people-analytics assistant working inside a sealed enclave. Summarise the HR data you are given: patterns, outliers and fairness concerns. Never repeat personal identifiers in your answer." },
  incident: { name: "Incident notes", tag: "security", model: "qwen/qwen3.8-27b", desc: "Logs or notes turned into a timeline and next steps.", sys: "You are an incident responder working inside a sealed enclave. From the logs or notes you are given, build a timeline, the likely root cause, what was exposed, and the next steps in order." },
  ask: { name: "Anything", tag: "general", model: "qwen/qwen3.8-27b", desc: "A private question nobody else will see.", sys: "You are a helpful assistant working inside a sealed enclave. Nobody but the user can read this conversation. Answer clearly." },
};
const VIEWS = [
  ["Work", [["dash", "Dashboard"], ["new", "New run"], ["runs", "My runs"], ["receipts", "Receipts"]]],
  ["Agents", [["templates", "Templates"], ["keys", "API keys"]]],
  ["Trust", [["enclave", "Enclave"], ["gpus", "GPU network"], ["models", "Models"]]],
  ["Token", [["holder", "Holder pass"]]],
];

let S = { token: ls.get("cl.token"), wallet: ls.get("cl.wallet"), att: null, checks: [], kind: "review", me: null, proofs: [], sessions: null, models: null };

const keyFor = (w) => { let k = ls.get("cl.ck." + w); if (!k) { k = A.hex(x25519.utils.randomPrivateKey()); ls.set("cl.ck." + w, k); } return A.unhex(k); };
const api = (path, init = {}) => fetch(API + path, { ...init, headers: { ...(init.headers || {}), ...(S.token ? { authorization: "Bearer " + S.token } : {}) } });
const snap = () => globalThis.CL_SNAPSHOT || {};
async function sessions() { if (S.sessions) return S.sessions; try { S.sessions = ((await (await fetch(A.ENCLAVE + "/aci/sessions")).json()).sessions || []).filter((s) => s.claims); } catch { S.sessions = snap().sessions || []; } return S.sessions; }
async function models() { if (S.models) return S.models; try { S.models = (await (await fetch(A.ENCLAVE + "/models")).json()).data || []; } catch { S.models = snap().models || []; } return S.models; }
async function proof(fresh) {
  if (S.att && !fresh) return S.att;
  const t0 = performance.now(); S.att = await A.fetchAttestation(); S.checks = await A.checkAttestation(S.att);
  S.proofs.unshift({ at: Date.now(), ms: Math.round(performance.now() - t0), nonce: S.att.nonce, ok: S.checks.every((c) => c.ok !== false) });
  return S.att;
}
const needSign = (what) => `<div class="empty">Sign in with your wallet to see ${what}. Signing is free and moves no funds.</div>`;
const checksHtml = (cs) => cs.map((c) => `<li class="done ${c.ok === null ? "info" : c.ok ? "ok" : "bad"}"><span class="ic">${c.ok === null ? "·" : c.ok ? "✓" : "✗"}</span><div><b>${esc(c.label)}</b><small>${esc(c.detail)}</small></div></li>`).join("");
function download(name, text) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; a.click(); }
async function copy(text, el) { try { await navigator.clipboard.writeText(text); el.textContent = "Copied"; } catch { el.textContent = "Select and copy"; } setTimeout(() => (el.textContent = el.dataset.l || "Copy"), 1400); }

// ---------- shell ----------
function show(v) {
  if (!$("v-" + v)) v = "dash";
  document.querySelectorAll(".appview").forEach((el) => (el.hidden = el.id !== "v-" + v));
  document.querySelectorAll(".side button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
  ls.set("cl.view", v);
  ({ dash, runs: loadRuns, receipts, templates, keys, enclave, gpus, models: modelsView, holder })[v]?.();
}
async function refreshMe() {
  if (!S.token) return renderSignedOut();
  const r = await api("/v1/me").catch(() => null);
  if (!r || r.status === 401) { signOut(); return; }
  S.me = await r.json();
  $("who").innerHTML = `<b>${short(S.me.wallet)}</b><span>${S.me.runs_left} of ${S.me.daily_free_runs} runs left today${S.me.holder?.tier ? " · holder tier " + S.me.holder.tier : ""}</span>`;
  document.body.classList.add("signed");
}
function renderSignedOut() { document.body.classList.remove("signed"); S.me = null; $("who").innerHTML = "<span>not signed in</span>"; }
function signOut() { S.token = null; S.wallet = null; ls.del("cl.token"); ls.del("cl.wallet"); renderSignedOut(); show("dash"); }
async function signIn() {
  const note = $("signNote");
  if (!API) { note.textContent = "Runs connect at launch. Templates, Enclave, GPU network and Models work now."; return; }
  if (!window.ethereum) { note.textContent = "No wallet found in this browser. Install a wallet extension and reload."; return; }
  try {
    note.textContent = "Choose a wallet…";
    const [w] = await window.ethereum.request({ method: "eth_requestAccounts" });
    const m = await (await fetch(`${API}/v1/auth/message?wallet=${w}&origin=${encodeURIComponent(location.origin)}`)).json();
    note.textContent = "Sign the message in your wallet. It is free and sends no transaction.";
    const sig = await window.ethereum.request({ method: "personal_sign", params: ["0x" + A.hex(new TextEncoder().encode(m.message)), w] });
    const r = await fetch(API + "/v1/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: w, issued: m.issued, signature: sig, origin: location.origin }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || "sign in failed");
    S.token = j.token; S.wallet = j.wallet; ls.set("cl.token", j.token); ls.set("cl.wallet", j.wallet);
    note.textContent = ""; await refreshMe(); show(ls.get("cl.view") || "dash");
  } catch (e) { note.textContent = e.message || String(e); }
}

// ---------- dashboard ----------
async function dash() {
  const el = $("dashBody");
  const tiles = [
    ["Runs left today", S.me ? `${S.me.runs_left} / ${S.me.daily_free_runs}` : "sign in"],
    ["Runs today", S.me ? S.me.runs_today : "–"],
    ["Enclave", "checking…"],
    ["Verified GPUs", "…"],
  ];
  const draw = () => (el.querySelector(".dtiles").innerHTML = tiles.map(([k, v]) => `<div class="dt"><em>${esc(k)}</em><b>${esc(v)}</b></div>`).join(""));
  el.innerHTML = `<div class="dtiles"></div><div class="two" style="margin-top:20px"><div class="panel"><div class="ph"><span>Latest runs</span><span class="copy" data-go="runs">all runs →</span></div><div id="dRuns">${S.token ? '<div class="empty">Loading…</div>' : needSign("your runs")}</div></div><div class="panel"><div class="ph"><span>Start from a template</span><span class="copy" data-go="templates">all templates →</span></div><div class="tmini">${Object.entries(TEMPLATES).slice(0, 4).map(([k, t]) => `<button data-use="${k}"><b>${esc(t.name)}</b><span>${esc(t.desc)}</span></button>`).join("")}</div></div></div>`;
  draw(); wire(el);
  proof().then(() => { const p = S.checks.filter((c) => c.ok).length, t = S.checks.filter((c) => c.ok !== null).length; tiles[2][1] = `${p}/${t} checks passed`; draw(); }).catch(() => { tiles[2][1] = "not reachable"; draw(); });
  sessions().then((ss) => { tiles[3][1] = ss.length + " sessions"; draw(); });
  if (S.token) { try { const j = await (await api("/v1/runs")).json(); $("dRuns").innerHTML = j.runs?.length ? j.runs.slice(0, 5).map(runRow).join("") : '<div class="empty">No runs yet.</div>'; wire($("dRuns")); } catch { $("dRuns").innerHTML = '<div class="empty">Could not load runs.</div>'; } }
}
const runRow = (r) => `<button class="runrow" data-open="${esc(r.id)}"><span class="mono">${when(r.at)}</span><span>${esc(mname(r.model))}</span><span class="mono">${esc(r.receipt_id || "no receipt")}</span><span class="go">Open →</span></button>`;

// A small, safe Markdown renderer for answers: text is escaped first, then a few marks become tags.
function md(src) {
  const e = esc(String(src || ""));
  const inline = (t) => t
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  const out = []; let list = null, para = [];
  const flushP = () => { if (para.length) { out.push("<p>" + inline(para.join(" ")) + "</p>"); para = []; } };
  const flushL = () => { if (list) { out.push(`<${list.t}>` + list.items.map((x) => "<li>" + inline(x) + "</li>").join("") + `</${list.t}>`); list = null; } };
  const lines = e.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*```/.test(l)) { flushP(); flushL(); const code = []; i++; while (i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i++]); out.push("<pre><code>" + code.join("\n") + "</code></pre>"); continue; }
    let m;
    if ((m = l.match(/^\s*(#{1,4})\s+(.*)$/))) { flushP(); flushL(); const n = Math.min(4, m[1].length + 1); out.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
    if ((m = l.match(/^\s*[-*•]\s+(.*)$/))) { flushP(); if (!list || list.t !== "ul") { flushL(); list = { t: "ul", items: [] }; } list.items.push(m[1]); continue; }
    if ((m = l.match(/^\s*\d+[.)]\s+(.*)$/))) { flushP(); if (!list || list.t !== "ol") { flushL(); list = { t: "ol", items: [] }; } list.items.push(m[1]); continue; }
    if (/^\s*(---|\*\*\*)\s*$/.test(l)) { flushP(); flushL(); out.push("<hr>"); continue; }
    if (!l.trim()) { flushP(); flushL(); continue; }
    if (list) flushL();
    para.push(l.trim());
  }
  flushP(); flushL();
  return out.join("");
}
function setAnswer(el, text, raw) { el.dataset.raw = raw ?? text; el.innerHTML = md(text); }
function answerText(a) {
  if (a.content && a.content.trim()) return a.content;
  if (a.reasoning && a.reasoning.trim()) return "The model only returned its reasoning" + (a.finish === "length" ? " before it ran out of room" : "") + ":\n\n" + a.reasoning;
  return a.finish === "length" ? "The model used all its room thinking and wrote no answer. Try again with DeepSeek V4 Flash, or a shorter task." : "(empty answer)";
}
// ---------- new run ----------
const STEPS = ["Checking the enclave's proof", "Sealing your task in this tab", "The agent is working inside the enclave", "Opening the sealed answer", "Checking the enclave's receipt"];
function steps(i, bad) { $("steps").innerHTML = STEPS.map((s, k) => `<li class="done ${k < i ? "ok" : k === i ? (bad ? "bad" : "info") : ""}" style="opacity:${k <= i ? 1 : 0.35}"><span class="ic">${k < i ? "✓" : k === i ? (bad ? "✗" : "…") : ""}</span><div><b>${s}</b></div></li>`).join(""); }
function pickKind(k) {
  S.kind = k; const t = TEMPLATES[k];
  document.querySelectorAll(".kind").forEach((x) => x.classList.toggle("on", x.dataset.k === k));
  $("model").value = t.model; $("tplName").textContent = t.name;
}
async function startRun() {
  if (!S.token) { $("signNote").textContent = API ? "Sign in with your wallet to start a run." : "Runs connect at launch. Templates, Enclave, GPU network and Models work now."; return; }
  const task = $("task").value.trim(); if (!task) { $("task").focus(); return; }
  const file = $("fileText").value, content = file ? `${task}\n\n----- attached: ${$("fileName").textContent} -----\n${file}` : task;
  const model = $("model").value, kind = TEMPLATES[S.kind];
  $("runBtn").disabled = true; $("result").hidden = false; $("answer").textContent = ""; $("rcChecks").innerHTML = "";
  let i = 0;
  try {
    steps(i); await proof(true);
    if (S.checks.some((c) => c.ok === false)) throw new Error("the enclave's proof did not pass, nothing was sent");
    steps(++i);
    const priv = keyFor(S.wallet), pub = x25519.getPublicKey(priv);
    const run = await A.buildRun(noble, S.att.report, pub, { model, messages: [{ role: "system", content: kind.sys }, { role: "user", content }], max_tokens: 4000, stream: true });
    steps(++i);
    const r = await api("/v1/run", { method: "POST", headers: run.headers, body: run.wire });
    if (!r.ok) { const t = await r.text(); let m = t; try { m = JSON.parse(t).error.message; } catch {} throw new Error(m); }
    const id = r.headers.get("x-run-id");
    // read the sealed stream, open each piece in this tab as it arrives
    const reader = r.body.getReader(), dec = new TextDecoder();
    let full = "", buf = "", ans = { content: "", reasoning: "", finish: "" }, opened = false;
    const show = () => { const el = $("answer"); if (ans.content) setAnswer(el, ans.content); else { el.classList.add("thinking"); el.textContent = ans.reasoning ? "Thinking…\n\n" + ans.reasoning.slice(-1500) : "Waiting for the first words…"; } if (ans.content) el.classList.remove("thinking"); };
    show();
    let last = Date.now(), quiet = null;
    const watch = setInterval(() => { if (Date.now() - last > 150000) { quiet = true; reader.cancel().catch(() => {}); } }, 3000);
    try {
    for (;;) {
      const { value, done } = await reader.read();
      last = Date.now();
      if (done) break;
      const piece = dec.decode(value, { stream: true }); full += piece; buf += piece;
      const lines = buf.split(/\r?\n/); buf = lines.pop();
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const d = line.slice(5).trim(); if (!d || d === "[DONE]") continue;
        let ch; try { ch = JSON.parse(d); } catch { continue; }
        if (ch.error) throw new Error(ch.error.message || "the enclave reported an error");
        const o = await A.openChunk(noble, priv, ch, run.ctx);
        ans.content += o.content; ans.reasoning += o.reasoning; if (o.finish) ans.finish = o.finish;
        if (!opened && (o.content || o.reasoning)) { opened = true; steps(++i); }
        show();
      }
    }
    } finally { clearInterval(watch); }
    if (quiet && !ans.content && !ans.reasoning) throw new Error("this model is slow inside the enclave right now and sent nothing for 2.5 minutes. Pick another model and run again.");
    full += dec.decode();
    if (!opened) steps(++i);
    $("answer").classList.remove("thinking"); setAnswer($("answer"), answerText(ans), ans.content || answerText(ans));
    steps(++i);
    let rc = null;
    for (let k = 0; k < 6 && !rc; k++) { await new Promise((ok) => setTimeout(ok, k ? 2000 : 800)); const rr = await api(`/v1/runs/${id}/receipt`); if (rr.ok) rc = await rr.json(); }
    if (!rc) throw new Error("the answer is here, but the receipt is not ready yet. Open it later from Receipts.");
    $("rcChecks").innerHTML = checksHtml(await A.checkReceipt(noble, rc, S.att.report, run.plainBody, full));
    $("rcDl").onclick = () => download(`receipt-${id}.json`, JSON.stringify(rc, null, 2));
    $("rcAnchor").onclick = () => anchorRun(rc, $("rcChecks"), $("rcAnchor"));
    steps(STEPS.length); refreshMe();
  } catch (e) { steps(i, true); $("answer").textContent = "Stopped: " + (e.message || e); }
  finally { $("runBtn").disabled = false; }
}

// ---------- run ledger: anchor a receipt on Robinhood Chain ----------
const ancLi = (ok, label, detail) => `<li class="done anc ${ok === null ? "info" : ok ? "ok" : "bad"}"><span class="ic">${ok === null ? "·" : ok ? "✓" : "✗"}</span><div><b>${esc(label)}</b><small>${esc(detail)}</small></div></li>`;
function ancPut(out, html) { const old = out.querySelector(".anc"); if (old) old.outerHTML = html; else out.insertAdjacentHTML("beforeend", html); }
async function anchorRun(rc, out, btn) {
  if (btn.dataset.busy) return; btn.dataset.busy = "1";
  try {
    ancPut(out, ancLi(null, "Looking for an existing anchor", "reading Robinhood Chain"));
    const f = await X.find(rc);
    if (f.tx) { ancPut(out, ancLi(true, "Already anchored on Robinhood Chain", `block ${f.block.toLocaleString("en-US")} · ${X.fmtTime(f.time)} · tx ${short(f.tx, 10, 6)}`)); return; }
    ancPut(out, ancLi(null, "Simulating the anchor", "a 0 SEALIX transfer that carries only the receipt's hash"));
    const p = await X.prepare(rc);
    ancPut(out, ancLi(null, "Simulation passed. Confirm in your wallet", "0 SEALIX moves, nothing to approve, network fee only"));
    const tx = await X.send(p);
    ancPut(out, ancLi(null, "Sent. Waiting for a block", short(tx, 10, 6)));
    const r = await X.waitReceipt(tx);
    if (r.status !== "0x1") throw new Error("The transaction failed on chain.");
    ancPut(out, ancLi(true, "Anchored on Robinhood Chain", `block ${parseInt(r.blockNumber, 16).toLocaleString("en-US")} · tx ${short(tx, 10, 6)} · listed on the Ledger page`));
  } catch (e) { ancPut(out, ancLi(false, "Not anchored", e.message || "Cancelled.")); }
  finally { delete btn.dataset.busy; }
}

// ---------- runs + receipts ----------
async function loadRuns() {
  const el = $("runs"); if (!S.token) { el.innerHTML = needSign("your runs"); return; }
  el.innerHTML = '<div class="empty">Loading…</div>';
  try { const j = await (await api("/v1/runs")).json(); el.innerHTML = j.runs?.length ? j.runs.map(runRow).join("") : '<div class="empty">No runs yet. Start one from New run or a template.</div>'; wire(el); } catch { el.innerHTML = '<div class="empty">Could not load runs.</div>'; }
}
async function openRun(id) {
  show("runs"); const box = $("runView"); box.hidden = false; $("rvAnswer").textContent = "Opening in this tab…"; $("rvChecks").innerHTML = "";
  try {
    const rec = await (await api("/v1/runs/" + id)).json(), priv = keyFor(S.wallet);
    if (rec.ctx.client_pub !== A.hex(x25519.getPublicKey(priv))) throw new Error("this run was sealed to a key from another browser. Only that browser can open it.");
    { const a = await A.openAny(noble, priv, rec.response, { algo: "x25519-aes-256-gcm-hkdf-sha256", model: rec.model, nonce: rec.ctx.nonce, ts: rec.ctx.ts }); setAnswer($("rvAnswer"), answerText(a), a.content || answerText(a)); }
    await proof(); const rc = await (await api(`/v1/runs/${id}/receipt`)).json();
    $("rvChecks").innerHTML = checksHtml(await A.checkReceipt(noble, rc, S.att.report, null, rec.response));
  } catch (e) { $("rvAnswer").textContent = "Could not open: " + (e.message || e); }
}
async function receipts() {
  const el = $("rcList"); if (!S.token) { el.innerHTML = needSign("your receipts"); return; }
  el.innerHTML = '<div class="empty">Loading…</div>';
  try {
    const j = await (await api("/v1/runs")).json(), rs = (j.runs || []).filter((r) => r.receipt_id);
    if (!rs.length) { el.innerHTML = '<div class="empty">No receipts yet. Every finished run adds one here.</div>'; return; }
    el.innerHTML = rs.map((r) => `<div class="rcrow"><span class="mono">${esc(r.receipt_id)}</span><span>${esc(mname(r.model))}</span><span class="mono">${when(r.at)}</span><span><button class="btn sm" data-check="${esc(r.id)}">Check</button> <button class="btn sm" data-dl="${esc(r.id)}">Download</button> <button class="btn sm" data-anc="${esc(r.id)}">Anchor</button></span><ul class="checks" id="rc-${esc(r.id)}"></ul></div>`).join("");
    el.querySelectorAll("[data-check]").forEach((b) => (b.onclick = async () => { const id = b.dataset.check, out = $("rc-" + id); out.innerHTML = '<li class="done info"><span class="ic">…</span><div><b>Checking</b></div></li>'; const [rc, rec] = await Promise.all([api(`/v1/runs/${id}/receipt`).then((r) => r.json()), api("/v1/runs/" + id).then((r) => r.json())]); await proof(); out.innerHTML = checksHtml(await A.checkReceipt(noble, rc, S.att.report, null, rec.response)); }));
    el.querySelectorAll("[data-anc]").forEach((b) => (b.onclick = async () => { const id = b.dataset.anc; const rc = await (await api(`/v1/runs/${id}/receipt`)).json(); anchorRun(rc, $("rc-" + id), b); }));
    el.querySelectorAll("[data-dl]").forEach((b) => (b.onclick = async () => { const rc = await (await api(`/v1/runs/${b.dataset.dl}/receipt`)).json(); download(`receipt-${b.dataset.dl}.json`, JSON.stringify(rc, null, 2)); }));
  } catch { el.innerHTML = '<div class="empty">Could not load receipts.</div>'; }
}

// ---------- templates ----------
function templates() {
  $("tplGrid").innerHTML = Object.entries(TEMPLATES).map(([k, t]) => `<div class="tpl"><div class="th"><span>${esc(t.tag)}</span><em>${esc(mname(t.model))}</em></div><h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p><details><summary>Instructions the agent gets</summary><p class="note">${esc(t.sys)}</p></details><button class="btn p sm" data-use="${k}">Use this agent</button></div>`).join("");
  wire($("tplGrid"));
}

// ---------- api keys ----------
async function keys() {
  const el = $("keyList"), mk = $("keyMake");
  if (!S.token) { el.innerHTML = needSign("your keys"); mk.hidden = true; return; }
  mk.hidden = false; el.innerHTML = '<div class="empty">Loading…</div>';
  try {
    const j = await (await api("/v1/keys")).json();
    el.innerHTML = j.keys?.length ? j.keys.map((k) => `<div class="krow"><b>${esc(k.name)}</b><span class="mono">${esc(k.hint)}</span><span class="mono">${when(k.at)}</span><button class="btn sm" data-del="${esc(k.id)}">Delete</button></div>`).join("") : '<div class="empty">No keys yet.</div>';
    el.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => { if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Click again to delete"; return; } await api("/v1/keys/" + b.dataset.del, { method: "DELETE" }); keys(); }));
  } catch { el.innerHTML = '<div class="empty">Could not load keys.</div>'; }
}
async function makeKey() {
  const name = $("keyName").value.trim() || "agent";
  const r = await api("/v1/keys", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) }), j = await r.json();
  if (!r.ok) { $("keyNew").innerHTML = `<p class="note" style="color:var(--bad)">${esc(j.error?.message || "could not create the key")}</p>`; return; }
  $("keyNew").innerHTML = `<div class="keyshow"><span class="mono" id="newKey">${esc(j.key)}</span><button class="btn sm" id="cpKey" data-l="Copy">Copy</button></div><p class="note">Copy it now. Sealix keeps only a hash, so this key is never shown again.</p>`;
  $("cpKey").onclick = () => copy(j.key, $("cpKey")); $("keyName").value = ""; keys();
}

// ---------- trust views ----------
async function enclave(fresh) {
  const el = $("encChecks"); el.innerHTML = '<li class="done info"><span class="ic">…</span><div><b>Asking the enclave for a fresh proof</b></div></li>';
  try {
    await proof(fresh); el.innerHTML = checksHtml(S.checks);
    $("encProofs").innerHTML = S.proofs.map((p) => `<div class="krow"><span class="mono">${new Date(p.at).toISOString().slice(11, 19)} UTC</span><span class="mono">${short(p.nonce, 10, 6)}</span><span class="mono">${p.ms} ms</span><b style="color:${p.ok ? "var(--ok)" : "var(--bad)"}">${p.ok ? "fresh" : "failed"}</b></div>`).join("");
    const ks = S.att.report.attestation.workload_keyset;
    $("encKeys").innerHTML = [...ks.e2ee_public_keys.map((k) => ["seal key", k.algo, k.public_key]), ...ks.receipt_signing_keys.map((k) => ["receipt key", k.algo, k.public_key])].map(([r, a, k]) => `<div class="krow"><b>${r}</b><span class="mono">${esc(a)}</span><span class="mono">${short(k, 14, 6)}</span></div>`).join("");
  } catch (e) { el.innerHTML = `<li class="done bad"><span class="ic">✗</span><div><b>The enclave did not answer</b><small>${esc(e.message)}</small></div></li>`; }
}
async function gpus() {
  const ss = await sessions(), f = $("gpuArch").value, q = $("gpuQ").value.toLowerCase();
  const ex = (s) => s.claims.extra || {}, att = (s) => s.claims.gpu_attested && s.claims.gpu_attested.status !== "unknown";
  const list = ss.filter((s) => (!f || ex(s).gpu_arch === f) && (!q || String(ex(s).canonical_model_id || s.upstream_name).toLowerCase().includes(q)));
  $("gpuSum").innerHTML = [["sessions", ss.length], ["blackwell", ss.filter((s) => ex(s).gpu_arch === "BLACKWELL").length], ["hopper", ss.filter((s) => ex(s).gpu_arch === "HOPPER").length], ["gpu attested", ss.filter(att).length + "/" + ss.length]].map(([k, v]) => `<div class="dt"><em>${k}</em><b>${v}</b></div>`).join("");
  $("gpuGrid").innerHTML = list.map((s) => `<div class="gs"><b>${esc(mname(ex(s).canonical_model_id || s.upstream_name))}</b><span>${esc((ex(s).gpu_arch || "gpu").toLowerCase())} · ${ex(s).num_gpus || 1} gpu</span><span class="ok"><em class="dot"></em>${att(s) ? "gpu attested" : "tee attested"}</span><i>${esc(String(s.verifier_id || "").split("/").slice(-2, -1)[0] || "")} · ${esc(String(s.session_id || "").slice(0, 8))}…</i></div>`).join("") || '<div class="empty">No session matches.</div>';
}
async function modelsView() {
  const ms = await models(), q = $("mQ").value.toLowerCase(), price = (v) => (+v > 0 ? "$" + (+v * 1e6).toFixed(2) : "–");
  const list = ms.filter((m) => !q || m.id.toLowerCase().includes(q)).sort((a, b) => (+a.pricing?.completion || 9) - (+b.pricing?.completion || 9));
  $("mTable").innerHTML = `<table class="mt"><thead><tr><th>Model</th><th>In</th><th>Out</th><th>$ in / 1M</th><th>$ out / 1M</th><th>Context</th><th>TEE</th></tr></thead><tbody>${list.map((m) => `<tr><td>${esc(m.id)}</td><td>${esc((m.input_modalities || []).join(", "))}</td><td>${esc((m.output_modalities || []).join(", "))}</td><td>${price(m.pricing?.prompt)}</td><td>${price(m.pricing?.completion)}</td><td>${(m.context_length || 0).toLocaleString()}</td><td>${m.is_tee ? "yes" : "no"}</td></tr>`).join("")}</tbody></table>`;
  $("mCount").textContent = `${list.length} of ${ms.length} models`;
}
async function holder() {
  const el = $("tierBox"); if (!el) return;
  let tiers = null, me = S.me;
  try { if (API) { const g = await (await fetch(API + "/v1")).json(); tiers = g.holder_tiers; } } catch {}
  tiers ||= [{ hold: 1000000, runs: 30 }, { hold: 10000000, runs: 100 }];
  const base = me?.holder?.base ?? 10, fmt = (n) => Number(n).toLocaleString("en-US");
  const rows = [{ name: "Everyone", hold: 0, runs: base }, ...tiers.map((t, i) => ({ name: "Tier " + (i + 1), hold: t.hold, runs: t.runs }))];
  const mine = me?.holder?.tier ?? -1;
  el.innerHTML = `<div class="tiers">${rows.map((r, i) => `<div class="tier ${i === mine ? "mine" : ""}"><em>${r.name}${i === mine ? " · you" : ""}</em><b>${fmt(r.runs)}</b><span>runs a day</span><i>${r.hold ? "hold " + fmt(r.hold) + "+ SEALIX" : "no token needed"}</i></div>`).join("")}</div>` +
    (me ? `<div class="hstat"><span>Your wallet holds <b>${me.holder?.balance === null || me.holder?.balance === undefined ? "unknown (chain not reachable)" : fmt(me.holder.balance) + " SEALIX"}</b></span><span>Today: <b>${me.runs_left} of ${me.daily_free_runs}</b> runs left</span>${me.holder?.next_tier ? `<span>Next: hold ${fmt(me.holder.next_tier.hold)} for ${fmt(me.holder.next_tier.runs)} a day</span>` : `<span>You're on the top tier.</span>`}</div>` : `<p class="note" style="margin-top:14px">Sign in to see your balance and tier.</p>`);
}

// ---------- wiring ----------
function wire(root) {
  root.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => show(b.dataset.go)));
  root.querySelectorAll("[data-use]").forEach((b) => (b.onclick = () => { show("new"); pickKind(b.dataset.use); $("task").focus(); }));
  root.querySelectorAll("[data-open]").forEach((b) => (b.onclick = () => openRun(b.dataset.open)));
}
export function initApp() {
  $("side").innerHTML = VIEWS.map(([g, vs]) => `<div class="sg"><em>${g}</em>${vs.map(([v, n]) => `<button data-v="${v}">${n}${v === "holder" ? '<i class="soon">perks live</i>' : ""}</button>`).join("")}</div>`).join("");
  $("side").querySelectorAll("button").forEach((b) => (b.onclick = () => show(b.dataset.v)));
  $("kinds").innerHTML = Object.entries(TEMPLATES).map(([k, t]) => `<button class="kind" data-k="${k}"><b>${esc(t.name)}</b><span>${esc(t.tag)}</span></button>`).join("");
  document.querySelectorAll(".kind").forEach((b) => (b.onclick = () => pickKind(b.dataset.k)));
  $("model").innerHTML = MODELS.map(([v, n]) => `<option value="${v}">${n}</option>`).join("");
  $("signBtn").onclick = signIn; $("outBtn").onclick = signOut; $("runBtn").onclick = startRun; $("keyBtn").onclick = makeKey;
  for (const id of ["answer", "rvAnswer"]) { const b = $("cp-" + id); if (b) b.onclick = () => copy($(id).dataset.raw || $(id).innerText, b); }
  $("encAgain").onclick = () => enclave(true); $("gpuArch").onchange = gpus; $("gpuQ").oninput = gpus; $("mQ").oninput = modelsView;
  $("file").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 400000) { $("fileName").textContent = "file too big (max 400 KB of text)"; return; } $("fileText").value = await f.text(); $("fileName").textContent = f.name; };
  $("gw").textContent = API ? API.replace(/^https?:\/\//, "") : "connects at launch";
  $("apiBase").textContent = API || "https://<gateway, at launch>";
  pickKind("review"); refreshMe().then(() => show(ls.get("cl.view") || "dash"));
}
if ($("signBtn")) initApp();
