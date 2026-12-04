// Live parts of each page: enclave status, the seal demo, the proof checklist, the receipt checker.
import { x25519, ed25519 } from "https://cdn.jsdelivr.net/npm/@noble/curves@1.4.0/ed25519/+esm";
import * as A from "./aci.js";
import * as X from "./anchor.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let att = null, attP = null;
const getAtt = () => (attP ||= A.fetchAttestation().then((a) => (att = a)));

export function initLive() {
// status pill
const st = $("status");
if (st) getAtt().then(() => { st.classList.add("on"); st.querySelector("span").textContent = "Enclave online · Intel TDX · keys " + att.report.workload_keyset_digest.slice(7, 15) + "…"; }).catch(() => { st.querySelector("span").textContent = "Enclave not reachable right now"; });

// seal demo
const ta = $("sealIn");
if (ta) {
  const out = $("sealOut"), meta = $("sealMeta"), size = $("sealSize");
  let timer = 0, seq = 0;
  const run = async () => {
    const my = ++seq;
    try {
      await getAtt();
      const text = ta.value || " ";
      const s = await A.sealMessage({ x25519 }, att.report, text);
      if (my !== seq) return;
      const h = s.sealed;
      out.innerHTML = `<b>${h.slice(0, 64)}</b>${h.slice(64, 88)}<b>${h.slice(88, 96)}</b>${h.slice(96)}`;
      if (meta) meta.innerHTML = `sealed to <b>${esc(s.key.key_id)}</b> · ${s.key.public_key.slice(0, 12)}…`;
      if (size) size.innerHTML = `<b>${new TextEncoder().encode(text).length}</b> bytes in → <b>${h.length / 2}</b> bytes sealed`;
      window.__lastSeal = { ...s, text };
    } catch (e) { out.textContent = "Could not reach the enclave key: " + e.message; }
  };
  ta.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 120); });
  run();
  const cp = $("sealCopy"); if (cp) cp.onclick = async () => { if (!window.__lastSeal) return; await navigator.clipboard.writeText(JSON.stringify({ e2ee_version: 2, model_pub_key: window.__lastSeal.key.public_key, nonce: window.__lastSeal.nonce, ts: window.__lastSeal.ts, field: "messages.0.content", sealed: window.__lastSeal.sealed }, null, 2)); cp.textContent = "Copied"; setTimeout(() => (cp.textContent = "Copy sealed message"), 1400); };
}

// compare slider
const cmp = $("cmp");
if (cmp) {
  const set = (x) => cmp.style.setProperty("--x", Math.max(4, Math.min(96, x)) + "%");
  let drag = false;
  const mv = (e) => { const r = cmp.getBoundingClientRect(); set(((e.clientX - r.left) / r.width) * 100); };
  cmp.addEventListener("pointerdown", (e) => { drag = true; cmp.setPointerCapture(e.pointerId); mv(e); });
  cmp.addEventListener("pointermove", (e) => drag && mv(e));
  cmp.addEventListener("pointerup", () => (drag = false));
  const ours = cmp.querySelector(".ours .hx");
  if (ours) getAtt().then(async () => { const s = await A.sealMessage({ x25519 }, att.report, cmp.querySelector(".ytxt").innerText); ours.textContent = s.sealed.repeat(3); }).catch(() => {});
  let k = 0; const auto = setInterval(() => { if (drag || k > 120) return clearInterval(auto); set(50 + Math.sin(k++ / 12) * 22); }, 50);
}

// proof checklist
const list = $("checks");
const renderChecks = async (fresh) => {
  if (!list) return;
  list.innerHTML = '<li class="done info"><span class="ic">…</span><div><b>Asking the enclave for a fresh proof</b><small>sending a random challenge</small></div></li>';
  try {
    const a = fresh ? await A.fetchAttestation() : await getAtt();
    if (fresh) att = a;
    const cs = await A.checkAttestation(a);
    if ($("nonceOut")) $("nonceOut").textContent = a.nonce;
    if ($("quoteLen")) $("quoteLen").textContent = (a.report.attestation.evidence.quote.length / 2).toLocaleString() + " bytes";
    list.innerHTML = cs.map((c) => `<li class="${c.ok === null ? "info" : c.ok ? "ok" : "bad"}"><span class="ic">${c.ok === null ? "·" : c.ok ? "✓" : "✗"}</span><div><b>${esc(c.label)}</b><small>${esc(c.detail)}</small></div></li>`).join("");
    [...list.children].forEach((li, i) => setTimeout(() => li.classList.add("done"), 160 + i * 230));
    const passed = cs.filter((c) => c.ok).length, total = cs.filter((c) => c.ok !== null).length;
    if ($("verdict")) $("verdict").innerHTML = passed === total ? `<b style="color:var(--ok)">${passed} of ${total} checks passed</b> · proof made ${new Date(a.at).toUTCString().slice(17, 25)} UTC` : `<b style="color:var(--bad)">${passed} of ${total} checks passed</b>`;
  } catch (e) { list.innerHTML = `<li class="done bad"><span class="ic">✗</span><div><b>The enclave did not answer</b><small>${esc(e.message)}</small></div></li>`; }
};
if (list) {
  const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); renderChecks(false); } }, { threshold: 0.2 });
  io.observe(list);
  const again = $("again"); if (again) again.onclick = () => renderChecks(true);
  const cq = $("copyQuote"); if (cq) cq.onclick = async () => { await getAtt(); await navigator.clipboard.writeText(att.report.attestation.evidence.quote); cq.textContent = "quote copied"; setTimeout(() => (cq.textContent = "copy the quote"), 1400); };
  const cr = $("copyReport"); if (cr) cr.onclick = async () => { await getAtt(); await navigator.clipboard.writeText(JSON.stringify({ nonce: att.nonce, report: att.report })); cr.textContent = "report copied"; setTimeout(() => (cr.textContent = "copy the full report"), 1400); };
}

// receipt checker
const rb = $("rcCheck");
if (rb) rb.onclick = async () => {
  const outEl = $("rcOut");
  try {
    const rc = JSON.parse($("rcIn").value);
    await getAtt();
    const sent = $("rcSent").value || null, got = $("rcGot").value || null;
    const cs = await A.checkReceipt({ ed25519 }, rc, att.report, sent, got);
    outEl.innerHTML = cs.map((c) => `<li class="done ${c.ok ? "ok" : "bad"}"><span class="ic">${c.ok ? "✓" : "✗"}</span><div><b>${esc(c.label)}</b><small>${esc(c.detail)}</small></div></li>`).join("");
    outEl.insertAdjacentHTML("beforeend", '<li class="done info" id="rcAnc"><span class="ic">…</span><div><b>Looking for an on-chain anchor</b><small>reading Robinhood Chain</small></div></li>');
    X.find(rc).then((f) => { const el = $("rcAnc"); if (!el) return; el.outerHTML = f.tx
      ? `<li class="done ok"><span class="ic">✓</span><div><b>Anchored on Robinhood Chain</b><small>block ${f.block.toLocaleString("en-US")} · ${esc(X.fmtTime(f.time))} · by ${esc(f.from)} · tx ${esc(f.tx)}</small></div></li>`
      : '<li class="done info"><span class="ic">·</span><div><b>Not anchored on chain</b><small>The owner can anchor it from Receipts in the app. Only its hash would go on chain.</small></div></li>'; })
      .catch((e) => { const el = $("rcAnc"); if (el) el.outerHTML = `<li class="done info"><span class="ic">·</span><div><b>Could not read the chain</b><small>${esc(e.message)}</small></div></li>`; });
  } catch (e) { outEl.innerHTML = `<li class="done bad"><span class="ic">✗</span><div><b>That is not a receipt we can read</b><small>${esc(e.message)}</small></div></li>`; }
};

}
initLive();
