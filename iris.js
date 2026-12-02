// The home page's living hero: a brass iris at the centre of a vortex of words.
// Words spiral in, turn to hex as they cross the ring, and vanish through the aperture.
// Each time the enclave answers a fresh challenge the iris opens and lets one proof out.
// Floating tags are the confidential GPU sessions Phala has verified right now.
import * as A from "./aci.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const short = (h, a = 8, b = 6) => (h ? String(h).slice(0, a) + "…" + String(h).slice(-b) : "…");
const mname = (id) => String(id || "").split("/").pop().replace(/-instruct$|-it$/g, "").slice(0, 24);
let cv = null, ctx = null, gen = 0;
export const D = { att: null, checks: [], sessions: [], models: [], proofs: [], lastAt: 0 };
window.CL_DATA = D;

// ---------------- data ----------------
async function proof() {
  const t0 = performance.now();
  try {
    const a = await A.fetchAttestation(); const ms = Math.round(performance.now() - t0);
    D.att = a; D.checks = await A.checkAttestation(a); D.lastAt = Date.now();
    D.proofs.push({ ms, ok: D.checks.every((c) => c.ok !== false), nonce: a.nonce, rd: a.report.attestation.report_data });
    if (D.proofs.length > 30) D.proofs.shift();
    open(); hud(); dispatchEvent(new Event("cl:data"));
  } catch {}
}
async function sessions() { try { const j = await (await fetch(A.ENCLAVE + "/aci/sessions")).json(); D.sessions = (j.sessions || []).filter((s) => s.claims); makeTags(); hud(); dispatchEvent(new Event("cl:data")); } catch {} }
async function models() { try { const j = await (await fetch(A.ENCLAVE + "/models")).json(); D.models = j.data || []; hud(); dispatchEvent(new Event("cl:data")); } catch {} }
proof(); sessions(); models();
setInterval(proof, 15000); setInterval(sessions, 60000);

function hud() {
  const ss = D.sessions, arch = (x) => ss.filter((s) => s.claims.extra?.gpu_arch === x).length;
  set("hSess", ss.length || "…"); set("hArch", ss.length ? `${arch("HOPPER")} hopper · ${arch("BLACKWELL")} blackwell` : "…");
  set("hModels", D.models.length || "…"); set("hProofs", D.proofs.length);
  if (D.att) { set("hNonce", short(D.att.nonce, 6, 4)); set("hKeys", short(D.att.report.workload_keyset_digest.slice(7), 6, 4)); }
}
const set = (id, v) => { const e = $(id); if (e) e.textContent = v; };
setInterval(() => set("hAge", D.lastAt ? Math.round((Date.now() - D.lastAt) / 1000) + "s ago" : "asking…"), 500);

// ---------------- canvas ----------------
let W, H, DPR, cx, cy, R, parts = [], tags = [], beams = [], aperture = 0.32, apT = 0.32, flash = 0, mx = -9999, my = -9999;
const LET = "abcdefghijklmnopqrstuvwxyz", HEX = "0123456789abcdef";
const WORDS = ["source", "salary", "term sheet", "vault.sol", "diagnosis", "roadmap", "patent", "payroll", "draft", "customer list", "board memo", "fix", "keys", "pitch", "audit", "contract"];
function fit() {
  DPR = Math.min(2, devicePixelRatio || 1); const r = cv.getBoundingClientRect(); W = r.width; H = r.height;
  cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wide = W > 1000; cx = wide ? W * 0.68 : W * 0.5; cy = wide ? H * 0.5 : H * 0.36; R = Math.min(wide ? W * 0.17 : W * 0.3, H * 0.27);
  const n = Math.round(Math.min(1600, (W * H) / 900)); parts = Array.from({ length: n }, () => spawn(true));
  ctx.fillStyle = "#0b0907"; ctx.fillRect(0, 0, W, H); makeTags();
}
function spawn(any) {
  const a = Math.random() * Math.PI * 2, far = Math.hypot(W, H) * 0.62;
  const r = any ? R * 0.5 + Math.random() * far : far * (0.85 + Math.random() * 0.25);
  const word = Math.random() < 0.035;
  return { a, r, v: 0.25 + Math.random() * 0.75, w: 0.0016 + Math.random() * 0.0024, g: word ? WORDS[(Math.random() * WORDS.length) | 0] : Math.random() < 0.22 ? LET[(Math.random() * 26) | 0] : null, word, s: Math.random() };
}
function makeTags() {
  if (!W || !cv) return;
  const ss = D.sessions.length ? D.sessions : [];
  const pick = ss.slice().sort(() => Math.random() - 0.5).slice(0, W > 1000 ? 12 : 6);
  tags = pick.map((s, i) => ({ s, a: (i / pick.length) * Math.PI * 2 + Math.random() * 0.3, rr: 1.55 + (i % 3) * 0.32, sp: (Math.random() < 0.5 ? -1 : 1) * (0.0006 + Math.random() * 0.0006), born: performance.now() + i * 180,
    t: `${mname(s.claims.extra?.canonical_model_id || s.upstream_name)}`, sub: `${(s.claims.extra?.gpu_arch || "gpu").toLowerCase()} · ${s.claims.gpu_attested && s.claims.gpu_attested.status !== "unknown" ? "gpu attested" : "tee attested"}` }));
}
function open() {
  apT = 0.95; flash = 1; setTimeout(() => (apT = 0.32), 1400);
  const p = D.proofs[D.proofs.length - 1];
  beams.push({ born: performance.now(), a: -Math.PI / 2 + (Math.random() - 0.5) * 1.2, label: `proof #${D.proofs.length} · ${p.ms} ms · ${p.ok ? "fresh" : "check failed"}`, sub: "nonce " + short(p.nonce, 6, 4) });
}
addEventListener("resize", () => cv && cv.isConnected && fit());
export function initIris() {
  cv = $("iris"); if (!cv) return; ctx = cv.getContext("2d"); const my_ = ++gen;
  cv.addEventListener("pointermove", (e) => { const b = cv.getBoundingClientRect(); mx = e.clientX - b.left; my = e.clientY - b.top; });
  cv.addEventListener("pointerleave", () => { mx = my = -9999; });
  cv.addEventListener("click", () => proof());
  fit(); last = performance.now(); const loop = (now) => { if (my_ !== gen || !cv.isConnected) return; frame(now); requestAnimationFrame(loop); }; requestAnimationFrame(loop); hud();
}

function blades(t) {
  const n = 9, rOut = R, rIn = R * aperture;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 + t * 0.08, a1 = a0 + (Math.PI * 2) / n;
    const tw = (1 - aperture) * 0.9 + 0.25;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a0) * rOut, cy + Math.sin(a0) * rOut);
    ctx.lineTo(cx + Math.cos(a1) * rOut, cy + Math.sin(a1) * rOut);
    ctx.lineTo(cx + Math.cos(a1 + tw) * rIn, cy + Math.sin(a1 + tw) * rIn);
    ctx.lineTo(cx + Math.cos(a0 + tw) * rIn, cy + Math.sin(a0 + tw) * rIn);
    ctx.closePath();
    const g = ctx.createLinearGradient(cx + Math.cos(a0) * rOut, cy + Math.sin(a0) * rOut, cx, cy);
    g.addColorStop(0, "rgba(58,42,20,.96)"); g.addColorStop(1, "rgba(24,18,10,.98)");
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = "rgba(217,164,65,.55)"; ctx.lineWidth = 1; ctx.stroke();
  }
  // rim
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.strokeStyle = "rgba(240,199,106,.85)"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, R * 1.08, 0, 7); ctx.strokeStyle = "rgba(217,164,65,.25)"; ctx.lineWidth = 1; ctx.setLineDash([2, 5]); ctx.stroke(); ctx.setLineDash([]);
  // ticks
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2 - t * 0.02, l = i % 6 ? 4 : 9; ctx.strokeStyle = `rgba(217,164,65,${i % 6 ? 0.25 : 0.6})`; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 1.13, cy + Math.sin(a) * R * 1.13); ctx.lineTo(cx + Math.cos(a) * (R * 1.13 + l), cy + Math.sin(a) * (R * 1.13 + l)); ctx.stroke(); }
  // aperture light
  const g2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * aperture * 1.4); g2.addColorStop(0, `rgba(255,224,150,${0.55 + flash * 0.4})`); g2.addColorStop(1, "rgba(255,224,150,0)");
  ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(cx, cy, R * aperture * 1.4, 0, 7); ctx.fill();
}

var last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last) / 16.7; last = now; const t = now / 1000;
  aperture += (apT - aperture) * 0.06; flash *= 0.95;
  // trails
  ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = "rgba(11,9,7,.22)"; ctx.fillRect(0, 0, W, H);
  // halo
  const hg = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 3.2); hg.addColorStop(0, `rgba(217,164,65,${0.07 + flash * 0.08})`); hg.addColorStop(1, "rgba(217,164,65,0)"); ctx.fillStyle = hg; ctx.fillRect(0, 0, W, H);
  // particles
  ctx.font = '10px "Geist Mono", monospace';
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    p.a += (p.w * (R * 3) / Math.max(p.r, R * 0.4)) * dt; p.r -= p.v * (1 + (R * 2.2) / Math.max(p.r, 30) * 0.35) * dt;
    let x = cx + Math.cos(p.a) * p.r, y = cy + Math.sin(p.a) * p.r * 0.86;
    const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
    if (d2 < 9000) { const f = (1 - d2 / 9000) * 18; x += (dx / Math.sqrt(d2 + 1)) * f; y += (dy / Math.sqrt(d2 + 1)) * f; }
    if (p.r < R * aperture * 0.9) { parts[i] = spawn(false); continue; }
    const inside = p.r < R * 1.08;
    if (inside) continue; // hidden behind the blades
    const near = Math.max(0, Math.min(1, 1 - (p.r - R) / (R * 2.4)));
    if (p.word && p.r > R * 1.5 && (W < 1000 || x > W * 0.5)) { ctx.fillStyle = `rgba(243,234,217,${0.25 + near * 0.6})`; ctx.font = '500 12px "Inter Tight", sans-serif'; ctx.fillText(p.g, x, y); ctx.font = '10px "Geist Mono", monospace'; }
    else if (p.g) { const hexing = p.r < R * 1.7; ctx.fillStyle = hexing ? `rgba(240,199,106,${0.3 + near * 0.6})` : `rgba(243,234,217,${0.12 + near * 0.35})`; ctx.fillText(hexing ? HEX[(i + (t * 8 | 0)) % 16] : p.g, x, y); }
    else { ctx.fillStyle = `rgba(217,164,65,${0.18 + near * 0.55})`; ctx.fillRect(x, y, 1.3, 1.3); }
  }
  blades(t);
  // beams: one proof leaves the iris
  beams = beams.filter((b) => {
    const k = (now - b.born) / 5200; if (k > 1) return false;
    const len = Math.min(1, k * 3) * R * 2.1, x0 = cx + Math.cos(b.a) * R * 0.2, y0 = cy + Math.sin(b.a) * R * 0.2, x1 = cx + Math.cos(b.a) * (R * 0.2 + len), y1 = cy + Math.sin(b.a) * (R * 0.2 + len);
    const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "rgba(255,230,160,0)"); g.addColorStop(1, `rgba(255,230,160,${0.9 * (1 - k)})`);
    ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    if (k > 0.25) { const a = Math.min(1, (k - 0.25) * 5) * (1 - k); box(x1 + 10, y1 - 14, b.label, b.sub, a, true); }
    return true;
  });
  // tags: live gpu sessions
  for (const g of tags) {
    g.a += g.sp * dt; const age = Math.min(1, Math.max(0, (now - g.born) / 900));
    const x = cx + Math.cos(g.a) * R * g.rr * 1.25, y = cy + Math.sin(g.a) * R * g.rr * 0.82;
    if (x < (W > 1000 ? W * 0.5 : 8) || x > W - 170 || y < 70 || y > H - 60) continue;
    ctx.strokeStyle = `rgba(217,164,65,${0.12 * age})`; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(cx + Math.cos(g.a) * R * 1.13, cy + Math.sin(g.a) * R * 1.13); ctx.stroke();
    ctx.fillStyle = `rgba(240,199,106,${age})`; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill();
    box(x + 8, y - 13, g.t, g.sub, age * 0.9, false);
  }
}
function box(x, y, t, s, a, hot) {
  if (a <= 0.02) return;
  ctx.font = '500 11px "Geist Mono", monospace'; const w = Math.max(ctx.measureText(t).width, ctx.measureText(s).width * 0.92) + 16;
  ctx.fillStyle = hot ? `rgba(40,30,12,${0.9 * a})` : `rgba(18,14,9,${0.82 * a})`; ctx.fillRect(x, y, w, 32);
  ctx.strokeStyle = hot ? `rgba(255,230,160,${a})` : `rgba(217,164,65,${0.45 * a})`; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 31);
  ctx.fillStyle = hot ? `rgba(255,236,190,${a})` : `rgba(243,234,217,${a})`; ctx.fillText(t, x + 8, y + 13);
  ctx.font = '10px "Geist Mono", monospace'; ctx.fillStyle = `rgba(169,156,134,${a})`; ctx.fillText(s, x + 8, y + 26);
}
setInterval(makeTags, 16000);
initIris();
