// The whole home page is one walk. Scrolling moves the visitor through the front door, down a gallery of brass
// arches with a lit room on the left or the right for every part of Sealix, turning to look into each room,
// and on to the last door, which leads to the app.
(() => {
  let gen = 0;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const ramp = (u, a, b) => ease(clamp((u - a) / (b - a)));

  function initJourney() {
    const sec = document.getElementById("journey"); if (!sec) return;
    const cv = sec.querySelector("canvas.hall"), ctx = cv.getContext("2d"), me = ++gen;
    const rooms = [...sec.querySelectorAll(".room")];
    const lines = [...sec.querySelectorAll("[data-at]")];
    const finale = sec.querySelector(".finale"), hint = sec.querySelector(".walkhint"), dots = sec.querySelector(".jdots");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const N = rooms.length, E = 1.6, F = 1.3, T = E + N + F;              // weights of entrance, rooms, finale
    const D0 = 12, SEG = 6, GAP = 2.0, WALL = 1.6;
    const roomZ = (k) => D0 + 1 + k * SEG + SEG * 0.5;
    const ENDZ = D0 + 1 + N * SEG + SEG * 0.75;
    let W, H, DPR, p = 0;
    const fit = () => { DPR = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); };
    fit(); addEventListener("resize", fit);
    if (dots) { dots.innerHTML = rooms.map((r, k) => `<button aria-label="${r.dataset.name}" data-k="${k}"><i></i><span>${r.dataset.name}</span></button>`).join(""); dots.querySelectorAll("button").forEach((b) => (b.onclick = () => go(+b.dataset.k))); }
    const span = () => sec.offsetHeight - innerHeight;
    const go = (k) => { const s = E + k + 0.6; scrollTo({ top: sec.offsetTop + (s / T) * span(), behavior: "smooth" }); };
    let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const dust = Array.from({ length: 320 }, () => ({ x: (R() - 0.5) * 3, y: R() * 2.4 - 1, z: R() * (ENDZ + 4), s: R() }));

    // where the visitor is, for a given scroll progress
    function state(p) {
      const s = p * T, st = { z: 0, pan: 0, side: 0, room: -1, roomShow: 0, entry: -1, flood: 0, doorOpen: 0, endOpen: 0, fin: 0 };
      if (s < E) {
        const u = s / E; st.entry = u;
        st.z = ramp(u, 0, 0.78) * (D0 - 2.4) + ramp(u, 0.86, 1) * 3.4;
        st.doorOpen = ramp(u, 0.7, 0.86); st.flood = ramp(u, 0.84, 1);
      } else if (s < E + N) {
        const k = Math.floor(s - E), u = s - E - k, z0 = D0 + 1 + k * SEG;
        st.room = k; st.side = rooms[k].dataset.side === "left" ? -1 : 1;
        // walk slowly most of the way, turn to look, a short look, turn back, keep walking
        const glide = (v, a, b) => clamp((v - a) / (b - a));
        st.z = z0 + glide(u, 0, 0.42) * SEG * 0.5 + glide(u, 0.68, 1) * SEG * 0.5;
        st.pan = ramp(u, 0.36, 0.46) * (1 - ramp(u, 0.6, 0.7));
        st.roomShow = st.pan;
        if (k === 0) st.flood = 1 - ramp(u, 0, 0.18);
      } else {
        const u = clamp((s - E - N) / F), z0 = D0 + 1 + N * SEG;
        st.z = z0 + ramp(u, 0, 0.5) * SEG * 0.5; st.endOpen = ramp(u, 0.45, 0.7); st.fin = ramp(u, 0.55, 0.85);
      }
      return st;
    }

    function arch(proj, X0, X1, y0, top, z, steps = 22) {
      const w = (X1 - X0) / 2, cx = (X0 + X1) / 2, q = [proj(X0, y0, z), proj(X0, top, z)];
      for (let a = 0; a <= steps; a++) { const ang = Math.PI + (a / steps) * Math.PI; q.push(proj(cx + Math.cos(ang) * w, top + Math.sin(ang) * w, z)); }
      q.push(proj(X1, top, z), proj(X1, y0, z)); return q.some((v) => !v) ? null : q;
    }
    const path = (q) => { ctx.beginPath(); q.forEach((v, i) => (i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]))); };

    function draw(t, st) {
      const f = Math.min(W, H) * 1.05, cy = H * 0.55, floorY = 1;
      const cx = W / 2 - st.side * st.pan * W * 0.42;                      // turning the head pans the hall
      const camZ = st.z, yaw = st.side * st.pan * 0.9;
      const proj = (X, Y, Z) => { const d = Z - camZ; if (d <= 0.05) return null; return [cx + (X * f) / d - yaw * f * 0.35, cy + (Y * f) / d, d]; };
      let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0b0806"); g.addColorStop(0.55, "#120d08"); g.addColorStop(1, "#050403");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const front = st.entry >= 0 && st.entry < 1 ? D0 : ENDZ;
      const fp = proj(0, 0.1, front > camZ ? front : ENDZ);
      if (fp) { g = ctx.createRadialGradient(fp[0], fp[1], 0, fp[0], fp[1], Math.max(W, H) * 0.6); g.addColorStop(0, "rgba(255,214,140,.30)"); g.addColorStop(1, "rgba(255,214,140,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      // floor
      ctx.lineWidth = 1;
      for (let i = 0; i < 30; i++) { const z = camZ + 0.4 + i * 1.0; const a = proj(-WALL, floorY, z), b = proj(WALL, floorY, z); if (!a || !b) continue; ctx.strokeStyle = `rgba(217,164,65,${Math.max(0, 0.12 - i * 0.0035)})`; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      for (let k = -4; k <= 4; k++) { const a = proj(k * 0.4, floorY, camZ + 0.3), b = proj(k * 0.4, floorY, camZ + 30); if (!a || !b) continue; ctx.strokeStyle = "rgba(217,164,65,.05)"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      // wall base lines
      for (const sx of [-WALL, WALL]) { const a = proj(sx, floorY, camZ + 0.3), b = proj(sx, floorY, camZ + 30); if (a && b) { ctx.strokeStyle = "rgba(217,164,65,.18)"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } }
      // side rooms: a lit doorway in the wall, with its name
      ctx.font = '500 11px "Geist Mono", monospace';
      for (let k = N - 1; k >= 0; k--) {
        const z = roomZ(k), d = z - camZ; if (d < 0.2 || d > 30) continue;
        const sx = rooms[k].dataset.side === "left" ? -WALL : WALL, z0 = z - 0.55, z1 = z + 0.55, top = -0.15;
        const q = [proj(sx, floorY, z0), proj(sx, top, z0), proj(sx, -0.75, z), proj(sx, top, z1), proj(sx, floorY, z1)];
        if (q.some((v) => !v)) continue;
        const near = clamp(2.2 / d), on = st.room === k ? st.pan : 0;
        // light spilling from under the door onto the floor
        const fl = proj(sx * 0.92, floorY, z);
        if (fl) { ctx.save(); ctx.translate(fl[0], fl[1]); ctx.scale(1, 0.3); const rr = Math.max(30, 260 / d); const sp = ctx.createRadialGradient(0, 0, 0, 0, 0, rr); sp.addColorStop(0, `rgba(255,214,140,${0.18 + near * 0.25 + on * 0.4})`); sp.addColorStop(1, "rgba(255,214,140,0)"); ctx.fillStyle = sp; ctx.fillRect(-rr, -rr, rr * 2, rr * 2); ctx.restore(); }
        // the door leaf: dark brass, with a thin line of light at its seam and edges
        path(q); ctx.closePath();
        const lg = ctx.createLinearGradient(q[0][0], 0, q[4][0], 0);
        lg.addColorStop(0, `rgba(${74 + on * 120},${53 + on * 100},${23 + on * 60},.97)`); lg.addColorStop(0.5, `rgba(${37 + on * 150},${26 + on * 120},${11 + on * 80},.97)`); lg.addColorStop(1, `rgba(${61 + on * 120},${44 + on * 100},${19 + on * 60},.97)`);
        ctx.fillStyle = lg; ctx.fill();
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        const sTop = proj(sx, -0.7, z), sBot = proj(sx, floorY, z);
        if (sTop && sBot) { ctx.strokeStyle = `rgba(255,226,160,${0.35 + near * 0.5})`; ctx.lineWidth = Math.max(1, 3 / d); ctx.beginPath(); ctx.moveTo(sTop[0], sTop[1]); ctx.lineTo(sBot[0], sBot[1]); ctx.stroke(); }
        ctx.restore();
        path(q); ctx.closePath();
        ctx.strokeStyle = `rgba(248,213,138,${0.4 + near * 0.55})`; ctx.lineWidth = Math.max(1, 3 / d); ctx.stroke();
        const lp = proj(sx * 0.99, 0.18, z);   // on the door itself, at eye height
        if (lp && d < 22) {
          // a brass name plaque above the doorway, sized by distance but never too small to read
          const a = clamp(near * 1.6 + 0.25), fs = Math.max(13, Math.min(30, 34 / d + 9));
          const name = rooms[k].dataset.name.toUpperCase(), num = "ROOM " + (k + 1);
          ctx.font = `700 ${fs}px "Inter Tight", sans-serif`; const w1 = ctx.measureText(name).width;
          ctx.font = `600 ${fs * 0.55}px "Geist Mono", monospace`; const w2 = ctx.measureText(num).width;
          const pw = Math.max(w1, w2) + fs * 1.4, ph = fs * 2.35, px = lp[0] - pw / 2, py = lp[1] - ph / 2;
          ctx.save(); ctx.globalAlpha = a;
          ctx.shadowColor = "rgba(255,200,110,.55)"; ctx.shadowBlur = 18;
          ctx.fillStyle = "rgba(22,16,9,.92)"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(px, py, pw, ph, 6) : ctx.rect(px, py, pw, ph); ctx.fill();
          ctx.shadowBlur = 0; ctx.strokeStyle = "rgba(248,213,138,.95)"; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.fillStyle = "#e8b75a"; ctx.font = `600 ${fs * 0.55}px "Geist Mono", monospace`; ctx.fillText(num, lp[0] - w2 / 2, py + fs * 0.85);
          ctx.fillStyle = "#fff4dc"; ctx.font = `700 ${fs}px "Inter Tight", sans-serif`; ctx.fillText(name, lp[0] - w1 / 2, py + fs * 1.95);
          ctx.restore();
        }
      }
      // arches spanning the hall
      const firstZ = Math.ceil((camZ + 0.1) / GAP) * GAP;
      for (let z = firstZ + GAP * 18; z >= firstZ; z -= GAP) {
        if (Math.abs(z - D0) < 0.6) continue;
        const q = arch(proj, -WALL, WALL, floorY, -0.35, z); if (!q) continue;
        const d = z - camZ, a = clamp(1.8 / d) * (d < 0.6 ? d / 0.6 : 1);
        ctx.strokeStyle = `rgba(232,183,90,${0.08 + a * 0.6})`; ctx.lineWidth = Math.max(0.5, Math.min(3.5, 2 / d)); path(q); ctx.stroke();
      }
      // a front door: the entrance one, then the last one
      const door = (Z, open, label) => {
        const fr = arch(proj, -0.63, 0.63, floorY, 0.0, Z), lf = arch(proj, -0.55, 0.55, floorY, 0.0, Z);
        if (!fr || !lf) return;
        ctx.save(); path(lf); ctx.closePath(); ctx.clip();
        ctx.fillStyle = `rgba(255,236,190,${0.25 + open * 0.75})`; ctx.fillRect(0, 0, W, H);
        const L = lf[0][0], Rr = lf[lf.length - 1][0], mid = (L + Rr) / 2, half = (Rr - L) / 2, sh = half * open;
        const gl = ctx.createLinearGradient(L, 0, Rr, 0); gl.addColorStop(0, "#4a3517"); gl.addColorStop(0.5, "#251a0b"); gl.addColorStop(1, "#3d2c13");
        ctx.fillStyle = gl; ctx.fillRect(L - sh, 0, half, H); ctx.fillRect(mid + sh, 0, half, H);
        if (open < 0.02) { ctx.fillStyle = "rgba(255,232,170,.9)"; ctx.fillRect(mid - 1.5, 0, 3, H); }
        ctx.restore();
        ctx.strokeStyle = "rgba(248,213,138,.95)"; ctx.lineWidth = Math.max(1.5, 5 / (Z - camZ)); path(fr); ctx.stroke();
        if (label) { const lp = proj(0, 0.3, Z); if (lp) { const fs = Math.max(14, Math.min(34, 40 / (Z - camZ) + 10)); ctx.font = `700 ${fs}px "Inter Tight", sans-serif`; const w = ctx.measureText(label).width, pw = w + fs * 1.4, ph = fs * 1.8; ctx.save(); ctx.shadowColor = "rgba(255,200,110,.6)"; ctx.shadowBlur = 20; ctx.fillStyle = "rgba(22,16,9,.92)"; ctx.fillRect(lp[0] - pw / 2, lp[1] - ph / 2, pw, ph); ctx.shadowBlur = 0; ctx.strokeStyle = "rgba(248,213,138,.95)"; ctx.lineWidth = 1.6; ctx.strokeRect(lp[0] - pw / 2, lp[1] - ph / 2, pw, ph); ctx.fillStyle = "#fff4dc"; ctx.fillText(label, lp[0] - w / 2, lp[1] + fs * 0.35); ctx.restore(); } }
        const fl = proj(0, floorY, Z);
        if (fl) { ctx.save(); ctx.translate(fl[0], fl[1]); ctx.scale(1, 0.22); const sp = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.5); sp.addColorStop(0, `rgba(255,220,150,${0.3 + open * 0.4})`); sp.addColorStop(1, "rgba(255,220,150,0)"); ctx.fillStyle = sp; ctx.fillRect(-W, -W, W * 2, W * 2); ctx.restore(); }
      };
      if (ENDZ - camZ < 34) door(ENDZ, st.endOpen, st.endOpen > 0.3 ? "" : "THE APP");
      if (D0 - camZ > 0.05) door(D0, st.doorOpen, "");
      // dust
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (const dd of dust) { const q = proj(dd.x, dd.y + Math.sin(t * 0.0004 + dd.s * 9) * 0.05, dd.z); if (!q || q[2] > 16) continue; ctx.fillStyle = `rgba(255,215,140,${Math.min(0.6, 1.4 / q[2]) * (0.4 + dd.s * 0.6)})`; const s = Math.max(1, 2.4 / q[2]); ctx.fillRect(q[0], q[1], s, s); }
      ctx.restore();
      g = ctx.createRadialGradient(W / 2, cy, H * 0.3, W / 2, cy, Math.max(W, H) * 0.8); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.72)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (st.pan > 0) { ctx.fillStyle = `rgba(8,6,4,${st.pan * 0.55})`; ctx.fillRect(0, 0, W, H); }
      if (st.flood > 0) { ctx.fillStyle = `rgba(255,236,196,${st.flood})`; ctx.fillRect(0, 0, W, H); }
      if (st.endOpen > 0.6) { ctx.fillStyle = `rgba(255,236,196,${(st.endOpen - 0.6) * 1.2})`; ctx.fillRect(0, 0, W, H); }
    }

    function place(st) {
      rooms.forEach((r, k) => {
        const on = st.room === k ? st.roomShow : 0, side = r.dataset.side === "left" ? -1 : 1;
        r.style.opacity = on; r.style.visibility = on > 0.01 ? "visible" : "hidden";
        r.style.transform = `translate(${(1 - on) * side * 70}vw,0) scale(${0.9 + on * 0.1})`;
        r.classList.toggle("active", on > 0.6);
      });
      lines.forEach((el) => { const [a, b] = el.dataset.at.split(",").map(Number); el.classList.toggle("on", st.room < 0 && st.fin === 0 && st.entry >= a && st.entry < b); });
      if (finale) { finale.style.opacity = st.fin; finale.style.visibility = st.fin > 0.01 ? "visible" : "hidden"; finale.style.transform = `scale(${0.94 + st.fin * 0.06})`; }
      if (hint) hint.style.opacity = st.entry >= 0 && st.entry < 0.04 ? 1 : 0;
      if (dots) { dots.classList.toggle("show", st.room >= 0 || st.fin > 0); dots.querySelectorAll("button").forEach((b, k) => b.classList.toggle("here", k === st.room)); }
    }
    const loop = (t) => {
      if (me !== gen || !cv.isConnected) return;
      const r = sec.getBoundingClientRect(), target = still ? 0 : clamp(-r.top / (span() || 1));
      p += (target - p) * 0.07; if (Math.abs(target - p) < 0.0002) p = target;
      const st = state(p); draw(t, st); place(st);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  window.CL_initJourney = initJourney;
  initJourney();
})();
