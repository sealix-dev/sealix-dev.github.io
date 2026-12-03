// The way in: a corridor of brass arches drawn in perspective. Scrolling walks the visitor down the hall,
// the door at the end opens, light floods the screen, and the page continues "inside the room".
(() => {
  let gen = 0;
  function initWalk() {
    const sec = document.getElementById("walk"); if (!sec) return;
    const cv = sec.querySelector("canvas"), ctx = cv.getContext("2d"), me = ++gen;
    const lines = [...sec.querySelectorAll("[data-at]")];
    const hint = sec.querySelector(".walkhint");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W, H, DPR, p = 0, shown = 0;
    const PORTALS = 11, GAP = 2.2, DOOR = PORTALS * GAP + 1.2;   // world units along the corridor
    const fit = () => { DPR = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); };
    fit(); addEventListener("resize", fit);
    let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const dust = Array.from({ length: 260 }, () => ({ x: (R() - 0.5) * 3, y: R() * 2.4 - 1, z: R() * DOOR, s: R() }));
    const progress = () => { const r = sec.getBoundingClientRect(), span = r.height - innerHeight; return Math.max(0, Math.min(1, -r.top / (span || 1))); };

    function draw(t) {
      const camZ = (DOOR - 11) + Math.min(1, p / 0.8) * (11 - 2.6);   // start part-way down the hall, walk until just before the door
      const f = Math.min(W, H) * 1.05, cx = W / 2, cy = H * 0.55, floorY = 1;
      const proj = (X, Y, Z) => { const d = Z - camZ; if (d <= 0.05) return null; return [cx + (X * f) / d, cy + (Y * f) / d, d]; };
      // background
      let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0b0806"); g.addColorStop(0.55, "#120d08"); g.addColorStop(1, "#050403");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const near = Math.min(1, p / 0.8);
      // door glow, growing as we approach
      const dp = proj(0, 0.1, DOOR) || [cx, cy, 1];
      g = ctx.createRadialGradient(dp[0], dp[1], 0, dp[0], dp[1], Math.max(W, H) * (0.25 + near * 0.5));
      g.addColorStop(0, `rgba(255,214,140,${0.18 + near * 0.3})`); g.addColorStop(1, "rgba(255,214,140,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // floor lines
      ctx.lineWidth = 1;
      for (let i = 0; i < 26; i++) { const z = camZ + 0.4 + i * 1.1; const a = proj(-3, floorY, z), b = proj(3, floorY, z); if (!a || !b) continue; ctx.strokeStyle = `rgba(217,164,65,${Math.max(0, 0.12 - i * 0.004)})`; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      for (let k = -6; k <= 6; k++) { const a = proj(k * 0.5, floorY, camZ + 0.3), b = proj(k * 0.5, floorY, DOOR); if (!a || !b) continue; ctx.strokeStyle = "rgba(217,164,65,.05)"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      // portals, far to near
      for (let i = PORTALS - 1; i >= 0; i--) {
        const z = (i + 1) * GAP; if (z - camZ < 0.08) continue;
        const w = 1.25, top = -0.35, pts = [];
        pts.push(proj(-w, floorY, z), proj(-w, top, z));
        for (let a = 0; a <= 24; a++) { const ang = Math.PI + (a / 24) * Math.PI; pts.push(proj(Math.cos(ang) * w, top + Math.sin(ang) * w, z)); }
        pts.push(proj(w, top, z), proj(w, floorY, z));
        if (pts.some((q) => !q)) continue;
        const d = z - camZ, a = Math.max(0, Math.min(1, 1.6 / d)) * (d < 0.6 ? d / 0.6 : 1);
        ctx.strokeStyle = `rgba(232,183,90,${0.12 + a * 0.75})`; ctx.lineWidth = Math.max(0.6, Math.min(4, 2.2 / d));
        ctx.beginPath(); pts.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
        // inner line, a thinner second band gives the arch depth
        ctx.strokeStyle = `rgba(217,164,65,${0.05 + a * 0.25})`; ctx.lineWidth = Math.max(0.5, 1 / d);
        const pts2 = [proj(-w * 0.9, floorY, z + 0.15), proj(-w * 0.9, top, z + 0.15)];
        for (let s = 0; s <= 24; s++) { const ang = Math.PI + (s / 24) * Math.PI; pts2.push(proj(Math.cos(ang) * w * 0.9, top + Math.sin(ang) * w * 0.9, z + 0.15)); }
        pts2.push(proj(w * 0.9, top, z + 0.15), proj(w * 0.9, floorY, z + 0.15));
        if (!pts2.some((q) => !q)) { ctx.beginPath(); pts2.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); }
      }
      // the door
      const open = Math.max(0, Math.min(1, (p - 0.78) / 0.12));
      const dw = 0.55, dtop = 0.0, arcR = dw;
      const dpath = (inset, z) => { const q = [proj(-dw + inset, floorY, z), proj(-dw + inset, dtop, z)]; for (let a = 0; a <= 24; a++) { const ang = Math.PI + (a / 24) * Math.PI; q.push(proj(Math.cos(ang) * (arcR - inset), dtop + Math.sin(ang) * (arcR - inset), z)); } q.push(proj(dw - inset, dtop, z), proj(dw - inset, floorY, z)); return q; };
      const fr = dpath(-0.08, DOOR), lf = dpath(0, DOOR);
      if (!fr.some((q) => !q)) {
        // light behind the door
        ctx.save(); ctx.beginPath(); lf.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.clip();
        ctx.fillStyle = `rgba(255,236,190,${0.25 + open * 0.75})`; ctx.fillRect(0, 0, W, H);
        // two leaves slide apart
        const L = lf[0][0], Rr = lf[lf.length - 1][0], mid = (L + Rr) / 2, half = (Rr - L) / 2, shift = half * open;
        const gl = ctx.createLinearGradient(L, 0, Rr, 0); gl.addColorStop(0, "#4a3517"); gl.addColorStop(0.5, "#251a0b"); gl.addColorStop(1, "#3d2c13");
        ctx.fillStyle = gl; ctx.fillRect(L - shift, 0, half, H); ctx.fillRect(mid + shift, 0, half, H);
        if (open < 0.02) { const sg = ctx.createLinearGradient(0, lf[1][1], 0, lf[0][1]); sg.addColorStop(0, "rgba(255,232,170,.3)"); sg.addColorStop(1, "rgba(255,232,170,1)"); ctx.fillStyle = sg; ctx.fillRect(mid - 1.6, 0, 3.2, H); }
        ctx.restore();
        ctx.strokeStyle = "rgba(248,213,138,.95)"; ctx.lineWidth = Math.max(1.5, 3.5 * near + 1);
        ctx.beginPath(); fr.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
        if (open < 0.3) { const kp = proj(0, 0.35, DOOR); if (kp) { ctx.globalAlpha = 1 - open / 0.3; ctx.fillStyle = "#d9a441"; ctx.beginPath(); ctx.arc(kp[0], kp[1], Math.max(3, 9 * near + 3), 0, 7); ctx.fill(); ctx.globalAlpha = 1; } }
        // light spilling on the floor
        const fl = proj(0, floorY, DOOR);
        if (fl) { ctx.save(); ctx.translate(fl[0], fl[1]); ctx.scale(1, 0.22); const sp = ctx.createRadialGradient(0, 0, 0, 0, 0, W * (0.25 + near * 0.5)); sp.addColorStop(0, `rgba(255,220,150,${0.35 + open * 0.4})`); sp.addColorStop(1, "rgba(255,220,150,0)"); ctx.fillStyle = sp; ctx.fillRect(-W, -W, W * 2, W * 2); ctx.restore(); }
      }
      // dust drifting in the light
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (const d of dust) { const q = proj(d.x, d.y + Math.sin(t * 0.0004 + d.s * 9) * 0.05, d.z); if (!q || q[2] > 18) continue; const a = Math.min(0.6, 1.4 / q[2]) * (0.4 + d.s * 0.6); ctx.fillStyle = `rgba(255,215,140,${a})`; const s = Math.max(1, 2.4 / q[2]); ctx.fillRect(q[0], q[1], s, s); }
      ctx.restore();
      // vignette
      g = ctx.createRadialGradient(cx, cy, H * 0.3, cx, cy, Math.max(W, H) * 0.8); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.75)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // walking through: flood of light at the end
      const flood = Math.max(0, Math.min(1, (p - 0.88) / 0.1));
      if (flood > 0) { ctx.fillStyle = `rgba(255,236,196,${flood})`; ctx.fillRect(0, 0, W, H); }
    }
    const loop = (t) => {
      if (me !== gen || !cv.isConnected) return;
      const target = still ? 0 : progress(); p += (target - p) * 0.12;
      draw(t);
      lines.forEach((el) => { const [a, b] = el.dataset.at.split(",").map(Number), on = p >= a && p < b; el.classList.toggle("on", on); });
      if (hint) hint.style.opacity = p < 0.04 ? 1 : 0;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  window.CL_initWalk = initWalk;
  initWalk();
})();
