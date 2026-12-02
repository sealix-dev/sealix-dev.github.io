// "The path of one task": hundreds of threads. Plain words (cream) gather into the seal, run as one tight
// brass braid through the gateway, open up and glow inside the enclave, then split: most curve back to you
// as the sealed answer, a few rise to the public receipt (green). Lights travel along every thread.
(() => {
  let gen = 0;
  function initFlow() {
    const box = document.getElementById("flow"); if (!box) return;
    const cv = box.querySelector("canvas"), ctx = cv.getContext("2d"), me = ++gen;
    let W, H, DPR, threads = [], t0 = performance.now();
    const NODES = { you: [0.06, 0.42], seal: [0.25, 0.42], gate: [0.45, 0.42], encl: [0.66, 0.42], split: [0.79, 0.42], receipt: [0.95, 0.12], back: [0.06, 0.86] };
    const P = (k) => [NODES[k][0] * W, NODES[k][1] * H];
    const rnd = (a, b) => a + Math.random() * (b - a);
    function build() {
      DPR = Math.min(2, devicePixelRatio || 1); const r = cv.getBoundingClientRect(); W = r.width; H = r.height;
      cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const n = W < 700 ? 90 : 170;
      threads = Array.from({ length: n }, (_, i) => {
        const toReceipt = i % 5 === 0, s = rnd(-1, 1), y0 = rnd(0.04, 0.8) * H, x0 = rnd(-0.02, 0.1) * W;
        const [sx, sy] = P("seal"), [gx, gy] = P("gate"), [ex, ey] = P("encl"), [px, py] = P("split");
        const pts = [
          [x0, y0],
          [sx - W * 0.08, sy + s * H * 0.16],
          [sx, sy + s * 4],
          [gx, gy + s * 3],
          [ex - W * 0.06, ey + s * H * 0.06],
          [ex, ey + s * H * 0.13],
          [ex + W * 0.06, ey + s * H * 0.06],
          [px, py + s * 5],
        ];
        if (toReceipt) { const [rx, ry] = P("receipt"); pts.push([px + W * 0.08, py - H * 0.12 + s * 6], [rx, ry + s * 6]); }
        else { const [bx, by] = P("back"); pts.push([px + W * 0.12, py + H * 0.18 + s * 10], [px, by + s * H * 0.06], [W * 0.45, by + s * H * 0.07], [bx + W * 0.06, by + s * 8], [bx, by + s * 4]); }
        return { pts, toReceipt, ph: Math.random(), sp: rnd(0.035, 0.07), w: rnd(0.4, 1) };
      });
    }
    // Catmull-Rom through the points
    function curve(pts) {
      const out = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        for (let k = 0; k < 14; k++) { const t = k / 14, t2 = t * t, t3 = t2 * t;
          out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]); }
      }
      out.push(pts[pts.length - 1]); return out;
    }
    build(); threads.forEach((t) => (t.c = curve(t.pts)));
    const ro = new ResizeObserver(() => { build(); threads.forEach((t) => (t.c = curve(t.pts))); }); ro.observe(cv);
    const segColor = (x, th, a) => {
      if (x < P("seal")[0]) return `rgba(243,234,217,${a * 0.7})`;
      if (th.toReceipt && x > P("split")[0] + 4) return `rgba(159,211,138,${a})`;
      return `rgba(217,164,65,${a})`;
    };
    function frame(now) {
      if (me !== gen || !cv.isConnected) { ro.disconnect(); return; }
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      const [ex, ey] = P("encl");
      const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, H * 0.4); g.addColorStop(0, `rgba(240,199,106,${0.14 + Math.sin(t * 1.6) * 0.04})`); g.addColorStop(1, "rgba(240,199,106,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.lineWidth = 0.7;
      for (const th of threads) {
        const c = th.c;
        // thread in three colour runs
        let start = 0;
        for (let i = 1; i < c.length; i++) {
          const a = segColor(c[i][0], th, 1), b = segColor(c[start][0], th, 1);
          if (a !== b || i === c.length - 1) {
            ctx.strokeStyle = segColor(c[start][0], th, 0.16 * th.w); ctx.beginPath(); ctx.moveTo(c[start][0], c[start][1]);
            for (let k = start + 1; k <= i; k++) ctx.lineTo(c[k][0], c[k][1]); ctx.stroke(); start = i;
          }
        }
        // travelling light
        const k = (th.ph + t * th.sp) % 1, idx = Math.floor(k * (c.length - 1)), [x, y] = c[idx];
        ctx.fillStyle = segColor(x, th, 0.95); ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill();
        const k2 = (k + 0.5) % 1, i2 = Math.floor(k2 * (c.length - 1)), [x2, y2] = c[i2];
        ctx.fillStyle = segColor(x2, th, 0.5); ctx.fillRect(x2 - 0.8, y2 - 0.8, 1.6, 1.6);
      }
      // seal knot and enclave frame
      const [sx, sy] = P("seal"); ctx.strokeStyle = "rgba(240,199,106,.9)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(sx, sy, 9 + Math.sin(t * 3) * 1.5, 0, 7); ctx.stroke();
      ctx.setLineDash([3, 5]); ctx.strokeStyle = "rgba(217,164,65,.6)"; ctx.strokeRect(ex - W * 0.075, ey - H * 0.22, W * 0.15, H * 0.44); ctx.setLineDash([]);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    const D = window.CL_DATA, kl = box.querySelector("[data-live=enclave]");
    const upd = () => { const d = window.CL_DATA; if (kl && d && d.att) kl.textContent = "intel tdx · keys " + d.att.report.workload_keyset_digest.slice(7, 13) + "…"; };
    upd(); addEventListener("cl:data", upd);
  }
  window.CL_initFlow = initFlow;
  initFlow();
})();
