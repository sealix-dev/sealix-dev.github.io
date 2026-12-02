// Shared by every page: nav, footer, reveal-on-scroll, word reveal, cursor glow, scroll bar.
(() => {
  const BRAND = "SEALIX";
  const ROOT = document.documentElement.dataset.root || "./";
  const PAGES = [["how", "How it works"], ["seal", "Seal"], ["verify", "Verify"], ["docs", "Docs"]];
  const SPA = !!window.CL_SPA, href = (s) => (SPA ? "#" + (s || "home") : ROOT + (s ? s + "/" : ""));
  const here = document.body.dataset.page || "";
  const nav = document.createElement("nav");
  nav.innerHTML = `<div class="wrap"><a class="brand" href="${href("")}"><span class="mk"></span>${BRAND}</a><div class="links">${PAGES.map(([s, n]) => `<a data-s="${s}" href="${href(s)}"${s === here ? ' class="here"' : ""}>${n}</a>`).join("")}</div><a class="btn p" href="${href("app")}">Open the app</a><button class="mnav" aria-label="Menu">≡</button></div><div class="sheet"><a href="${href("app")}">Open the app</a>${PAGES.map(([s, n]) => `<a href="${href(s)}">${n}</a>`).join("")}</div>`;
  document.body.prepend(nav);
  nav.querySelector(".mnav").onclick = () => document.body.classList.toggle("mopen");
  const fx = document.createElement("div"); fx.innerHTML = '<div id="grain"></div><div id="glow"></div><div id="bar"></div>'; document.body.prepend(...fx.children);
  const foot = document.createElement("footer");
  foot.innerHTML = `<div class="wrap"><span>${BRAND} · sealed agent runs · enclave by Phala Confidential AI, Intel TDX</span><span>every check on this site runs in your browser · <a href="https://x.com/sealix_dev" target="_blank" rel="noopener">X @sealix_dev</a> · <a href="https://github.com/sealix-dev" target="_blank" rel="noopener">GitHub</a></span></div>`;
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
  window.CL = { BRAND, ROOT, reveal, setHere: (s) => nav.querySelectorAll(".links a").forEach((a) => a.classList.toggle("here", a.dataset.s === s)) };
})();
