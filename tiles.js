// Live tiles and the wall of verified GPU sessions, fed by iris.js (window.CL_DATA).
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const mname = (id) => String(id || "").split("/").pop().replace(/-instruct$|-it$/g, "").slice(0, 24);
const bar = (v, max) => `<span class="tb"><i style="width:${Math.max(3, Math.min(100, (v / (max || 1)) * 100))}%"></i></span>`;
const spark = (arr) => { if (arr.length < 2) return '<span class="tb"><i style="width:4%"></i></span>'; const max = Math.max(...arr), min = Math.min(...arr), w = 140, h = 26; return `<svg class="spk" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${arr.map((v, i) => `${(i / (arr.length - 1)) * w},${h - ((v - min) / (max - min || 1)) * (h - 4) - 2}`).join(" ")}"/></svg>`; };
let prev = {};
var render = function () {
  const D = window.CL_DATA; if (!D) return;
  const a = D.att, ss = D.sessions, ex = (s) => s.claims.extra || {}, n = ss.length;
  const cnt = (f) => ss.filter(f).length;
  const ok = (s, k) => { const c = s.claims[k]; return !!c && c.status !== "unknown" && c.status !== "failed"; };
  const vc = {}; ss.forEach((s) => { const v = String(s.verifier_id || "?").split("/").slice(-2, -1)[0] || "?"; vc[v] = (vc[v] || 0) + 1; });
  const vers = Object.entries(vc).sort((x, y) => y[1] - x[1]).slice(0, 4);
  const byModel = {}; ss.forEach((s) => { const m = mname(ex(s).canonical_model_id || s.upstream_name); byModel[m] = (byModel[m] || 0) + 1; });
  const top = Object.entries(byModel).sort((x, y) => y[1] - x[1]).slice(0, 4);
  const cheap = D.models.filter((m) => m.pricing && +m.pricing.completion > 0 && (m.output_modalities || []).includes("text") && (m.input_modalities || []).includes("text") && !/ocr/i.test(m.id)).sort((x, y) => +x.pricing.completion - +y.pricing.completion).slice(0, 4);
  const T = [
    ["01", "the enclave", "live", a ? [["tee", a.report.attestation.tee_type], ["quote", (a.report.attestation.evidence.quote.length / 2).toLocaleString() + " B"], ["checks passed", D.checks.filter((c) => c.ok).length + "/" + D.checks.filter((c) => c.ok !== null).length]] : [["status", "asking…"]]],
    ["02", "proofs this visit", "15 s", [["made", D.proofs.length], ["last answer", D.proofs.length ? D.proofs[D.proofs.length - 1].ms + " ms" : "…"], ["all fresh", D.proofs.length ? (D.proofs.every((p) => p.ok) ? "yes" : "no") : "…"]], spark(D.proofs.map((p) => p.ms))],
    ["03", "gpu sessions", "verified", [["sessions", n || "…"], ["tee attested", cnt((s) => ok(s, "tee_attested")) + "/" + n], ["gpu attested", cnt((s) => ok(s, "gpu_attested")) + "/" + n]], bar(cnt((s) => ok(s, "gpu_attested")), n)],
    ["04", "hardware", "now", [["blackwell", cnt((s) => ex(s).gpu_arch === "BLACKWELL")], ["hopper", cnt((s) => ex(s).gpu_arch === "HOPPER")], ["tcb up to date", cnt((s) => ok(s, "tcb_up_to_date")) + "/" + n]], bar(cnt((s) => ok(s, "tcb_up_to_date")), n)],
    ["05", "verified by", "now", vers.length ? vers.map(([v, k]) => [v, k]) : [["loading", "…"]]],
    ["06", "busiest models", "now", top.length ? top.map(([m, k]) => [m, k + " sess."]) : [["loading", "…"]]],
    ["07", "model catalog", "tee", [["models", D.models.length || "…"], ["tee only", D.models.filter((m) => m.is_tee).length + "/" + D.models.length], ["longest context", D.models.length ? Math.max(...D.models.map((m) => m.context_length || 0)).toLocaleString() : "…"]]],
    ["08", "cheapest chat", "$/1M", cheap.length ? cheap.map((m) => [mname(m.id), "$" + (+m.pricing.completion * 1e6).toFixed(2)]) : [["loading", "…"]]],
  ];
  const el = $("tiles");
  if (el) el.innerHTML = T.map(([k, t, tag, rows, extra]) => `<div class="tile"><div class="th"><span>${k} · ${esc(t)}</span><em>${esc(tag)}</em></div>${rows.map(([a2, v]) => { const key = k + a2, ch = prev[key] !== undefined && prev[key] !== String(v); prev[key] = String(v); return `<div class="tr"><span>${esc(a2)}</span><b class="${ch ? "flip" : ""}" data-v="${esc(v)}">${esc(v)}</b></div>`; }).join("")}${extra || ""}</div>`).join("");
  const wall = $("wall");
  const key = ss.map((s) => s.session_id).join(",");
  if (wall && n && wall.dataset.key !== key) {
    wall.dataset.key = key;
    const card = (s) => { const e = ex(s); return `<div class="gs"><b>${esc(mname(e.canonical_model_id || s.upstream_name))}</b><span>${esc((e.gpu_arch || "gpu").toLowerCase())} · ${e.num_gpus || 1} gpu</span><span class="ok"><em class="dot"></em>${s.claims.gpu_attested && s.claims.gpu_attested.status !== "unknown" ? "gpu attested" : "tee attested"}</span><i>${esc(String(s.session_id || "").slice(0, 10))}…</i></div>`; };
    const cols = 4, lanes = Array.from({ length: cols }, () => []);
    ss.forEach((s, i) => lanes[i % cols].push(card(s)));
    wall.innerHTML = lanes.map((l, i) => `<div class="lane ${i % 2 ? "up" : "down"}" style="--d:${38 + i * 7}s"><div class="track">${l.join("")}${l.join("")}</div></div>`).join("");
  }
  if ($("wallN")) $("wallN").textContent = n;
}
// motion: numbers count up the first time they appear, one tile at a time is re-read, one gpu card is being checked
const counted = new WeakSet();
function countUp() {
  document.querySelectorAll("#tiles .tr b").forEach((b) => {
    if (counted.has(b)) return; counted.add(b);
    const m = String(b.dataset.v).match(/^(\$?)([\d,]+(?:\.\d+)?)(.*)$/); if (!m) return;
    const target = parseFloat(m[2].replace(/,/g, "")), dec = (m[2].split(".")[1] || "").length, t0 = performance.now(), dur = 900;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3), v = target * e; b.textContent = m[1] + (dec ? v.toFixed(dec) : Math.round(v).toLocaleString()) + m[3]; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
let ti = 0;
setInterval(() => { const ts = document.querySelectorAll("#tiles .tile"); if (!ts.length) return; ts.forEach((t) => t.classList.remove("reading")); ts[ti++ % ts.length].classList.add("reading"); }, 1400);
setInterval(() => { const cs = document.querySelectorAll("#wall .gs"); if (!cs.length) return; document.querySelectorAll("#wall .gs.check").forEach((c) => c.classList.remove("check")); for (let k = 0; k < 3; k++) cs[(Math.random() * cs.length) | 0].classList.add("check"); }, 900);
const _render = render;
render = function () { _render(); countUp(); };
window.CL_TILES = () => { prev = {}; const w = $("wall"); if (w) w.dataset.key = ""; render(); };
addEventListener("cl:data", () => render());
setInterval(() => render(), 5000);
