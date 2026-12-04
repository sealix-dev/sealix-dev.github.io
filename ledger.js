// The Run Ledger page: every receipt anchor on Robinhood Chain, read straight from the chain.
import * as X from "./anchor.js";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const short = (a, x = 8, y = 6) => String(a).slice(0, x) + "…" + String(a).slice(-y);
(async () => {
  try {
    const { latest, rows } = await X.ledger();
    $("lgRuns").textContent = rows.length.toLocaleString("en-US");
    $("lgWallets").textContent = new Set(rows.map((r) => r.from)).size.toLocaleString("en-US");
    $("lgBlock").textContent = latest.toLocaleString("en-US");
    $("lgState").textContent = "live";
    $("lgCount").textContent = rows.length ? rows.length + " total" : "";
    $("lgList").innerHTML = rows.length
      ? rows.map((r) => `<div class="lgrow"><span class="mono">${esc(X.fmtTime(r.time))}</span><span class="mono">block ${r.block.toLocaleString("en-US")}</span><span class="mono" title="${esc(r.h)}">receipt ${esc(short(r.h, 10, 6))}</span><span class="mono" title="${esc(r.from)}">${esc(short(r.from, 6, 4))}</span><span class="mono" title="${esc(r.tx)}">tx ${esc(short(r.tx, 8, 4))}</span></div>`).join("")
      : '<div class="empty">No runs anchored yet. Finish a run in the app, then press "anchor on chain" next to its receipt.</div>';
  } catch (e) { $("lgState").textContent = "error"; $("lgList").innerHTML = `<div class="empty">Could not read Robinhood Chain: ${esc(e.message)}</div>`; }
})();
