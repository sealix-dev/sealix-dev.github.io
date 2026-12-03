// Shared by every page: nav, footer, reveal-on-scroll, word reveal, cursor glow, scroll bar.
(() => {
  const BRAND = "SEALIX";
  const ROOT = document.documentElement.dataset.root || "./";
  const PAGES = [["how", "How it works"], ["seal", "Seal"], ["verify", "Verify"], ["docs", "Docs"]];
  const SPA = !!window.CL_SPA, href = (s) => (SPA ? "#" + (s || "home") : ROOT + (s ? s + "/" : ""));
  const here = document.body.dataset.page || "";
  const nav = document.createElement("nav");
  nav.innerHTML = `<div class="wrap"><a class="brand" href="${href("")}"><span class="mk"></span>${BRAND}</a><div class="links">${PAGES.map(([s, n]) => `<a data-s="${s}" href="${href(s)}"${s === here ? ' class="here"' : ""}>${n}</a>`).join("")}</div><span class="soc"><a href="https://x.com/sealix_dev" target="_blank" rel="noopener" aria-label="Sealix on X" title="@sealix_dev"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.9 2H22l-7.6 8.7L23 22h-6.8l-5.3-6.9L4.8 22H1.7l8.1-9.3L1 2h7l4.8 6.3L18.9 2Zm-1.2 18h1.9L7.4 3.9H5.4L17.7 20Z"/></svg></a><a href="https://github.com/sealix-dev/sealix" target="_blank" rel="noopener" aria-label="Sealix on GitHub" title="github.com/sealix-dev"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5Z"/></svg></a></span><a class="btn p" href="${href("app")}">Open the app</a><button class="mnav" aria-label="Menu">≡</button></div><div class="sheet"><a href="${href("app")}">Open the app</a><a href="https://x.com/sealix_dev" target="_blank" rel="noopener">X · @sealix_dev</a><a href="https://github.com/sealix-dev/sealix" target="_blank" rel="noopener">GitHub</a>${PAGES.map(([s, n]) => `<a href="${href(s)}">${n}</a>`).join("")}</div>`;
  document.body.prepend(nav);
  nav.querySelector(".mnav").onclick = () => document.body.classList.toggle("mopen");
  const fx = document.createElement("div"); fx.innerHTML = '<div id="grain"></div><div id="glow"></div><div id="bar"></div>'; document.body.prepend(...fx.children);
  const foot = document.createElement("footer");
  foot.innerHTML = `<div class="wrap"><span>${BRAND} · sealed agent runs · enclave by Phala Confidential AI, Intel TDX</span><span>$SEALIX · <span class="mono">0xc13c…36a5</span> · every check on this site runs in your browser · <a href="https://x.com/sealix_dev" target="_blank" rel="noopener">X @sealix_dev</a> · <a href="https://github.com/sealix-dev" target="_blank" rel="noopener">GitHub</a></span></div>`;
  document.body.appendChild(foot);
  const reveal = (root = document) => {
  // word split
  root.querySelectorAll(".split").forEach((el) => {
    const walk = (n) => { [...n.childNodes].forEach((c) => { if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach((t) => { if (!t) return; if (/^\s+$/.test(t)) f.appendChild(document.createTextNode(t)); else { const s = document.createElement("span"); s.className = "w"; s.textContent = t; f.appendChild(s); } }); c.replaceWith(f); } else if (c.nodeType === 1) walk(c); }); };
    walk(el); el.querySelectorAll(".w").forEach((w, i) => (w.style.transitionDelay = i * 0.06 + "s"));
  });
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
  root.querySelectorAll(".rv,.split").forEach((el) => io.observe(el));
  };
  reveal();
  const glow = document.getElementById("glow"), bar = document.getElementById("bar");
  addEventListener("pointermove", (e) => { glow.style.left = e.clientX + "px"; glow.style.top = e.clientY + "px"; }, { passive: true });
  const sc = () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.width = (h > 0 ? (scrollY / h) * 100 : 0) + "%"; };
  addEventListener("scroll", sc, { passive: true }); sc();
  document.addEventListener("click", async (e) => { const b = e.target.closest("[data-copy]"); if (!b) return; const t = b.textContent; try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; } catch { b.textContent = "Select it"; } setTimeout(() => (b.textContent = t), 1400); });
  window.CL = { BRAND, ROOT, reveal, setHere: (s) => nav.querySelectorAll(".links a").forEach((a) => a.classList.toggle("here", a.dataset.s === s)) };
})();
