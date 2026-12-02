// The sealed room: an octagonal chamber drawn in brass. Words drift in from the left, turn to hex at the wall,
// glow inside, and only a short receipt line leaves on the right.
(() => {
  const cv = document.getElementById("room"); if (!cv) return;
  const ctx = cv.getContext("2d");
  const WORDS = ["unreleased", "contract", "vault.sol", "term sheet", "diagnosis", "payroll", "roadmap", "api_key?", "draft", "salaries", "patent", "source", "board memo", "fix #212", "pitch", "customer list"];
  let W, H, DPR, t0 = performance.now(), mx = 0, my = 0, parts = [], outs = [];
  const fit = () => { DPR = Math.min(2, devicePixelRatio || 1); const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); };
  addEventListener("resize", fit); fit();
  addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  const N = 8, R = 1, HH = 1.15;
  const ring = (y, r) => Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2 + Math.PI / N; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const proj = (p, ry, rx, s, cx, cy) => {
    let [x, y, z] = p; const cr = Math.cos(ry), sr = Math.sin(ry); [x, z] = [x * cr - z * sr, x * sr + z * cr];
    const cx2 = Math.cos(rx), sx = Math.sin(rx); [y, z] = [y * cx2 - z * sx, y * sx + z * cx2];
    const d = 4.2 / (4.2 + z); return [cx + x * s * d, cy + y * s * d, z, d];
  };
  const HEX = "0123456789abcdef";
  const spawn = (now) => { parts.push({ w: WORDS[(Math.random() * WORDS.length) | 0], y: (Math.random() - 0.5) * 1.3, x: -2.05, v: 0.0045 + Math.random() * 0.003, born: now }); };
  let last = 0;
  const frame = (now) => {
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, W, H);
    const s = Math.min(W, H) * 0.27, cx = W / 2, cy = H / 2 + H * 0.02;
    const ry = t * 0.12 + mx * 0.6, rx = -0.32 + my * 0.25;
    // floor glow
    const g = ctx.createRadialGradient(cx, cy + s * 1.1, 0, cx, cy + s * 1.1, s * 1.9);
    g.addColorStop(0, "rgba(217,164,65,.22)"); g.addColorStop(1, "rgba(217,164,65,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // inner light, breathing
    const inner = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 1.05);
    inner.addColorStop(0, `rgba(240,199,106,${0.16 + Math.sin(t * 1.4) * 0.05})`); inner.addColorStop(1, "rgba(240,199,106,0)"); ctx.fillStyle = inner; ctx.fillRect(0, 0, W, H);
    const top = ring(-HH, R).map((p) => proj(p, ry, rx, s, cx, cy)), bot = ring(HH, R).map((p) => proj(p, ry, rx, s, cx, cy));
    const midR = ring(0, R).map((p) => proj(p, ry, rx, s, cx, cy));
    // panels: back first, with a faint hex fill on each face
    const faces = [];
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; faces.push({ i, j, z: (top[i][2] + top[j][2] + bot[i][2] + bot[j][2]) / 4 }); }
    faces.sort((a, b) => b.z - a.z);
    ctx.font = `${Math.max(8, s * 0.045)}px "Geist Mono", monospace`;
    for (const f of faces) {
      const a = top[f.i], b = top[f.j], c = bot[f.j], d = bot[f.i];
      const front = f.z < 0;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath();
      ctx.fillStyle = front ? "rgba(30,22,12,.30)" : "rgba(30,22,12,.55)"; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = `rgba(217,164,65,${front ? 0.10 : 0.18})`;
      const rows = 9; for (let r = 0; r < rows; r++) { const k = (r + 0.5) / rows; const x = a[0] + (d[0] - a[0]) * k, y = a[1] + (d[1] - a[1]) * k; let str = ""; for (let q = 0; q < 14; q++) str += HEX[((q * 7 + r * 13 + f.i * 5 + Math.floor(t * 3)) * 2654435761 >>> 0) % 16]; ctx.fillText(str, x, y); }
      ctx.restore();
      ctx.strokeStyle = front ? "rgba(217,164,65,.85)" : "rgba(217,164,65,.28)"; ctx.lineWidth = front ? 1.2 : 0.8; ctx.stroke();
    }
    // mid band: the seal line
    ctx.beginPath(); midR.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
    ctx.strokeStyle = `rgba(240,199,106,${0.35 + Math.sin(t * 2) * 0.15})`; ctx.setLineDash([3, 6]); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
    // words drifting in, hex inside, receipt out
    if (now - last > 700) { spawn(now); last = now; }
    const wall = -R * 0.92;
    ctx.textBaseline = "middle";
    parts = parts.filter((p) => {
      p.x += p.v * (1 + (p.x > wall ? 0.6 : 0));
      const P = proj([p.x, p.y, 0], ry * 0, rx * 0.4, s, cx, cy);
      if (p.x < wall) {
        const a = Math.min(1, (p.x + 2.05) * 2.2) * Math.min(1, (wall - p.x) * 3 + 0.2);
        ctx.font = `500 ${Math.max(11, s * 0.062)}px "Inter Tight", sans-serif`; ctx.fillStyle = `rgba(243,234,217,${a})`; ctx.fillText(p.w, P[0] - ctx.measureText(p.w).width / 2, P[1]);
      } else if (p.x < R * 0.9) {
        if (!p.hx) p.hx = Array.from({ length: Math.max(4, p.w.length) }, () => HEX[(Math.random() * 16) | 0]).join("");
        ctx.font = `${Math.max(10, s * 0.055)}px "Geist Mono", monospace`; ctx.fillStyle = `rgba(217,164,65,${0.85 - (p.x - wall) * 0.25})`; ctx.fillText(p.hx, P[0] - ctx.measureText(p.hx).width / 2, P[1]);
      } else { outs.push({ x: R * 0.95, y: p.y * 0.3, born: now }); return false; }
      return true;
    });
    outs = outs.filter((o) => {
      const k = (now - o.born) / 2200; if (k > 1) return false;
      const P = proj([o.x + k * 0.9, o.y, 0], 0, rx * 0.4, s, cx, cy);
      ctx.fillStyle = `rgba(159,211,138,${1 - k})`; ctx.font = `500 ${Math.max(10, s * 0.05)}px "Geist Mono", monospace`; ctx.fillText("✓ signed", P[0], P[1]);
      return true;
    });
    // edges top/bottom rings drawn over
    for (const rr of [top, bot]) { ctx.beginPath(); rr.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.strokeStyle = "rgba(217,164,65,.7)"; ctx.lineWidth = 1.1; ctx.stroke(); }
    // dust
    for (let i = 0; i < 40; i++) { const a = i * 2.39996 + t * 0.05, r = s * (1.3 + ((i * 37) % 50) / 60); const x = cx + Math.cos(a) * r, y = cy + Math.sin(a * 1.3) * r * 0.55; ctx.fillStyle = `rgba(217,164,65,${0.15 + 0.15 * Math.sin(t + i)})`; ctx.fillRect(x, y, 1.4, 1.4); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();
