'use strict';
/* geePresent — preset & custom shape geometry (SVG paths) */
(function (GP) {
  const f = (n) => Math.round(n * 100) / 100;
  const pt = (x, y) => `${f(x)},${f(y)}`;
  const poly = (pts) => 'M' + pts.map(([x, y]) => pt(x, y)).join(' L') + ' Z';
  const regular = (w, h, n, rot = -90) => poly([...Array(n)].map((_, i) => { const a = (rot + (360 / n) * i) * Math.PI / 180; return [w / 2 + (w / 2) * Math.cos(a), h / 2 + (h / 2) * Math.sin(a)]; }));
  const star = (w, h, n, inner) => {
    const pts = [];
    for (let i = 0; i < n * 2; i++) { const a = (-90 + (180 / n) * i) * Math.PI / 180; const r = i % 2 ? inner : 1; pts.push([w / 2 + (w / 2) * r * Math.cos(a), h / 2 + (h / 2) * r * Math.sin(a)]); }
    return poly(pts);
  };
  const ellipse = (cx, cy, rx, ry) => `M${pt(cx - rx, cy)} A${f(rx)},${f(ry)} 0 1,0 ${pt(cx + rx, cy)} A${f(rx)},${f(ry)} 0 1,0 ${pt(cx - rx, cy)} Z`;
  const rrect = (x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); return `M${pt(x + r, y)} H${f(x + w - r)} A${f(r)},${f(r)} 0 0,1 ${pt(x + w, y + r)} V${f(y + h - r)} A${f(r)},${f(r)} 0 0,1 ${pt(x + w - r, y + h)} H${f(x + r)} A${f(r)},${f(r)} 0 0,1 ${pt(x, y + h - r)} V${f(y + r)} A${f(r)},${f(r)} 0 0,1 ${pt(x + r, y)} Z`; };
  const arcPt = (cx, cy, rx, ry, deg) => [cx + rx * Math.cos(deg * Math.PI / 180), cy + ry * Math.sin(deg * Math.PI / 180)];
  const arcPath = (cx, cy, rx, ry, a1, a2, move = true) => {
    let sw = a2 - a1; while (sw <= 0) sw += 360;
    const [x1, y1] = arcPt(cx, cy, rx, ry, a1); const [x2, y2] = arcPt(cx, cy, rx, ry, a1 + sw);
    return `${move ? 'M' : 'L'}${pt(x1, y1)} A${f(rx)},${f(ry)} 0 ${sw > 180 ? 1 : 0},1 ${pt(x2, y2)}`;
  };
  const A = (adj, i, def) => (adj && adj[i] != null ? adj[i] : def) / 100000;

  // Each preset: (w, h, adj) => { d, extra?: [{d, shade}], open?: bool, text?: [l,t,r,b] (absolute insets) }
  const P = {
    rect: (w, h) => ({ d: `M0,0 H${f(w)} V${f(h)} H0 Z` }),
    roundRect: (w, h, a) => ({ d: rrect(0, 0, w, h, Math.min(w, h) * A(a, 0, 16667)) }),
    snip1Rect: (w, h, a) => { const s = Math.min(w, h) * A(a, 0, 16667); return { d: poly([[0, 0], [w - s, 0], [w, s], [w, h], [0, h]]) }; },
    snip2SameRect: (w, h, a) => { const s = Math.min(w, h) * A(a, 0, 16667); return { d: poly([[s, 0], [w - s, 0], [w, s], [w, h], [0, h], [0, s]]) }; },
    snip2DiagRect: (w, h, a) => { const s = Math.min(w, h) * A(a, 1, 16667); return { d: poly([[0, 0], [w - s, 0], [w, s], [w, h], [s, h], [0, h - s]]) }; },
    snipRoundRect: (w, h, a) => { const r = Math.min(w, h) * A(a, 0, 16667); const s = Math.min(w, h) * A(a, 1, 16667); return { d: `M${pt(r, 0)} H${f(w - s)} L${pt(w, s)} V${f(h)} H0 V${f(r)} A${f(r)},${f(r)} 0 0,1 ${pt(r, 0)} Z` }; },
    round1Rect: (w, h, a) => { const r = Math.min(w, h) * A(a, 0, 16667); return { d: `M0,0 H${f(w - r)} A${f(r)},${f(r)} 0 0,1 ${pt(w, r)} V${f(h)} H0 Z` }; },
    round2SameRect: (w, h, a) => { const r = Math.min(w, h) * A(a, 0, 16667); return { d: `M${pt(r, 0)} H${f(w - r)} A${f(r)},${f(r)} 0 0,1 ${pt(w, r)} V${f(h)} H0 V${f(r)} A${f(r)},${f(r)} 0 0,1 ${pt(r, 0)} Z` }; },
    round2DiagRect: (w, h, a) => { const r = Math.min(w, h) * A(a, 0, 16667); return { d: `M${pt(r, 0)} H${f(w)} V${f(h - r)} A${f(r)},${f(r)} 0 0,1 ${pt(w - r, h)} H0 V${f(r)} A${f(r)},${f(r)} 0 0,1 ${pt(r, 0)} Z` }; },
    ellipse: (w, h) => ({ d: ellipse(w / 2, h / 2, w / 2, h / 2), text: [w * 0.146, h * 0.146, w * 0.146, h * 0.146] }),
    triangle: (w, h, a) => ({ d: poly([[w * A(a, 0, 50000), 0], [w, h], [0, h]]), text: [w * 0.25, h * 0.5, w * 0.25, 0] }),
    rtTriangle: (w, h) => ({ d: poly([[0, 0], [w, h], [0, h]]), text: [w * 0.08, h * 0.5, w * 0.5, h * 0.08] }),
    parallelogram: (w, h, a) => { const s = Math.min(w, h) * A(a, 0, 25000); return { d: poly([[s, 0], [w, 0], [w - s, h], [0, h]]) }; },
    trapezoid: (w, h, a) => { const s = Math.min(w, h) * A(a, 0, 25000); return { d: poly([[s, 0], [w - s, 0], [w, h], [0, h]]) }; },
    diamond: (w, h) => ({ d: poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]), text: [w / 4, h / 4, w / 4, h / 4] }),
    pentagon: (w, h) => ({ d: poly([[w / 2, 0], [w, h * 0.382], [w * 0.809, h], [w * 0.191, h], [0, h * 0.382]]) }),
    hexagon: (w, h, a) => { const s = Math.min(w, h) * A(a, 0, 25000); return { d: poly([[s, 0], [w - s, 0], [w, h / 2], [w - s, h], [s, h], [0, h / 2]]) }; },
    heptagon: (w, h) => ({ d: regular(w, h, 7) }),
    octagon: (w, h, a) => { const s = Math.min(w, h) * A(a, 0, 29289); return { d: poly([[s, 0], [w - s, 0], [w, s], [w, h - s], [w - s, h], [s, h], [0, h - s], [0, s]]) }; },
    decagon: (w, h) => ({ d: regular(w, h, 10, 0) }),
    dodecagon: (w, h) => ({ d: regular(w, h, 12, 0) }),
    pie: (w, h, a) => { const s = (a?.[0] ?? 0) / 60000, e = (a?.[1] ?? 16200000) / 60000; return { d: `M${pt(w / 2, h / 2)} ${arcPath(w / 2, h / 2, w / 2, h / 2, s, e, false)} Z` }; },
    chord: (w, h, a) => { const s = (a?.[0] ?? 2700000) / 60000, e = (a?.[1] ?? 16200000) / 60000; return { d: `${arcPath(w / 2, h / 2, w / 2, h / 2, s, e)} Z` }; },
    arc: (w, h, a) => { const s = (a?.[0] ?? 16200000) / 60000, e = (a?.[1] ?? 0) / 60000; return { d: arcPath(w / 2, h / 2, w / 2, h / 2, s, e), open: true }; },
    blockArc: (w, h, a) => { const s = (a?.[0] ?? 10800000) / 60000, e = (a?.[1] ?? 0) / 60000, t = Math.min(w, h) * A(a, 2, 25000); return { d: `${arcPath(w / 2, h / 2, w / 2, h / 2, s, e)} L${pt(...arcPt(w / 2, h / 2, w / 2 - t, h / 2 - t, e))} A${f(w / 2 - t)},${f(h / 2 - t)} 0 ${((e - s + 360) % 360) > 180 ? 1 : 0},0 ${pt(...arcPt(w / 2, h / 2, w / 2 - t, h / 2 - t, s))} Z` }; },
    donut: (w, h, a) => { const t = Math.min(w, h) * A(a, 0, 25000); return { d: ellipse(w / 2, h / 2, w / 2, h / 2) + ' ' + ellipse(w / 2, h / 2, w / 2 - t, h / 2 - t), evenodd: true }; },
    noSmoking: (w, h, a) => { const t = Math.min(w, h) * A(a, 0, 18750); const rx = w / 2 - t, ry = h / 2 - t; return { d: ellipse(w / 2, h / 2, w / 2, h / 2) + ' ' + ellipse(w / 2, h / 2, rx, ry) + ` M${pt(w / 2 - rx * 0.62, h / 2 - ry * 0.78)} L${pt(w / 2 + rx * 0.78, h / 2 + ry * 0.62)} L${pt(w / 2 + rx * 0.62, h / 2 + ry * 0.78)} L${pt(w / 2 - rx * 0.78, h / 2 - ry * 0.62)} Z`, evenodd: true }; },
    frame: (w, h, a) => { const t = Math.min(w, h) * A(a, 0, 12500); return { d: `M0,0 H${f(w)} V${f(h)} H0 Z M${pt(t, t)} V${f(h - t)} H${f(w - t)} V${f(t)} Z` }; },
    halfFrame: (w, h, a) => { const t1 = Math.min(w, h) * A(a, 0, 33333), t2 = Math.min(w, h) * A(a, 1, 33333); return { d: poly([[0, 0], [w, 0], [w - (w * t1 / h), t1], [t2, t1], [t2, h - (h * t2 / w)], [0, h]]) }; },
    corner: (w, h, a) => { const t1 = Math.min(w, h) * A(a, 0, 50000), t2 = Math.min(w, h) * A(a, 1, 50000); return { d: poly([[0, 0], [t2, 0], [t2, h - t1], [w, h - t1], [w, h], [0, h]]) }; },
    diagStripe: (w, h, a) => { const t = A(a, 0, 50000); return { d: poly([[0, h * t], [w * t, 0], [w, 0], [0, h]]) }; },
    plus: (w, h, a) => { const t = Math.min(w, h) * A(a, 0, 25000); return { d: poly([[t, 0], [w - t, 0], [w - t, t], [w, t], [w, h - t], [w - t, h - t], [w - t, h], [t, h], [t, h - t], [0, h - t], [0, t], [t, t]]) }; },
    plaque: (w, h, a) => { const r = Math.min(w, h) * A(a, 0, 16667); return { d: `M${pt(r, 0)} H${f(w - r)} A${f(r)},${f(r)} 0 0,0 ${pt(w, r)} V${f(h - r)} A${f(r)},${f(r)} 0 0,0 ${pt(w - r, h)} H${f(r)} A${f(r)},${f(r)} 0 0,0 ${pt(0, h - r)} V${f(r)} A${f(r)},${f(r)} 0 0,0 ${pt(r, 0)} Z` }; },
    can: (w, h, a) => { const ry = Math.min(w, h) * A(a, 0, 25000) / 2; return { d: `M0,${f(ry)} A${f(w / 2)},${f(ry)} 0 0,1 ${pt(w, ry)} V${f(h - ry)} A${f(w / 2)},${f(ry)} 0 0,1 ${pt(0, h - ry)} Z`, extra: [{ d: ellipse(w / 2, ry, w / 2, ry), shade: 1.2 }] }; },
    cube: (w, h, a) => { const d = Math.min(w, h) * A(a, 0, 25000); return { d: poly([[0, d], [w - d, d], [w - d, h], [0, h]]), extra: [{ d: poly([[0, d], [d, 0], [w, 0], [w - d, d]]), shade: 1.2 }, { d: poly([[w - d, d], [w, 0], [w, h - d], [w - d, h]]), shade: 0.8 }] }; },
    bevel: (w, h, a) => { const d = Math.min(w, h) * A(a, 0, 12500); return { d: `M0,0 H${f(w)} V${f(h)} H0 Z`, extra: [{ d: poly([[d, d], [w - d, d], [w - d, h - d], [d, h - d]]), shade: 1.08 }] }; },
    foldedCorner: (w, h, a) => { const d = Math.min(w, h) * A(a, 0, 16667); return { d: poly([[0, 0], [w, 0], [w, h - d], [w - d, h], [0, h]]), extra: [{ d: poly([[w - d, h], [w - d * 0.8, h - d * 0.8], [w, h - d]]), shade: 0.8 }] }; },
    heart: (w, h) => ({ d: `M${pt(w / 2, h * 0.25)} C${pt(w / 2, h * 0.1)} ${pt(w * 0.42, 0)} ${pt(w * 0.25, 0)} C${pt(w * 0.05, 0)} ${pt(0, h * 0.18)} ${pt(0, h * 0.32)} C${pt(0, h * 0.58)} ${pt(w * 0.3, h * 0.75)} ${pt(w / 2, h)} C${pt(w * 0.7, h * 0.75)} ${pt(w, h * 0.58)} ${pt(w, h * 0.32)} C${pt(w, h * 0.18)} ${pt(w * 0.95, 0)} ${pt(w * 0.75, 0)} C${pt(w * 0.58, 0)} ${pt(w / 2, h * 0.1)} ${pt(w / 2, h * 0.25)} Z` }),
    lightningBolt: (w, h) => ({ d: poly([[w * 0.39, 0], [w * 0.62, h * 0.35], [w * 0.53, h * 0.39], [w * 0.8, h * 0.66], [w * 0.7, h * 0.7], [w, h], [w * 0.47, h * 0.75], [w * 0.57, h * 0.7], [w * 0.22, h * 0.48], [w * 0.33, h * 0.43], [0, h * 0.18]]) }),
    sun: (w, h) => { let d = ellipse(w / 2, h / 2, w * 0.25, h * 0.25); for (let i = 0; i < 8; i++) { const a = i * 45; const p = (deg, r) => [w / 2 + w / 2 * r * Math.cos(deg * Math.PI / 180), h / 2 + h / 2 * r * Math.sin(deg * Math.PI / 180)]; d += ' ' + poly([p(a - 8, 0.62), p(a, 1), p(a + 8, 0.62)]); } return { d }; },
    moon: (w, h, a) => { const t = A(a, 0, 50000); return { d: `M${pt(w, 0)} A${f(w)},${f(h / 2)} 0 0,0 ${pt(w, h)} A${f(w * (1 - t))},${f(h / 2)} 0 0,1 ${pt(w, 0)} Z` }; },
    cloud: (w, h) => ({ d: `M${pt(w * 0.2, h * 0.8)} C${pt(-w * 0.05, h * 0.8)} ${pt(-w * 0.02, h * 0.42)} ${pt(w * 0.17, h * 0.42)} C${pt(w * 0.12, h * 0.15)} ${pt(w * 0.42, h * 0.02)} ${pt(w * 0.52, h * 0.2)} C${pt(w * 0.6, 0)} ${pt(w * 0.88, h * 0.05)} ${pt(w * 0.84, h * 0.32)} C${pt(w * 1.04, h * 0.36)} ${pt(w * 1.02, h * 0.78)} ${pt(w * 0.8, h * 0.8)} C${pt(w * 0.75, h * 1.02)} ${pt(w * 0.45, h * 1.02)} ${pt(w * 0.4, h * 0.86)} C${pt(w * 0.32, h * 0.98)} ${pt(w * 0.18, h * 0.95)} ${pt(w * 0.2, h * 0.8)} Z` }),
    smileyFace: (w, h) => ({ d: ellipse(w / 2, h / 2, w / 2, h / 2), extra: [{ d: ellipse(w * 0.34, h * 0.38, w * 0.06, h * 0.06) + ellipse(w * 0.66, h * 0.38, w * 0.06, h * 0.06), shade: 0.6 }, { d: `M${pt(w * 0.28, h * 0.64)} Q${pt(w / 2, h * 0.84)} ${pt(w * 0.72, h * 0.64)}`, stroke: true }] }),
    teardrop: (w, h) => ({ d: `M${pt(w / 2, 0)} H${f(w)} V${f(h / 2)} A${f(w / 2)},${f(h / 2)} 0 1,1 ${pt(w / 2, 0)} Z` }),
    wave: (w, h, a) => { const d = h * A(a, 0, 12500); return { d: `M0,${f(d)} C${pt(w / 3, -d)} ${pt(w * 2 / 3, d * 3)} ${pt(w, d)} V${f(h - d)} C${pt(w * 2 / 3, h - d * 3)} ${pt(w / 3, h + d)} ${pt(0, h - d)} Z` }; },
    doubleWave: (w, h, a) => { const d = h * A(a, 0, 6250); return { d: `M0,${f(d)} C${pt(w / 6, -d)} ${pt(w / 3, d * 3)} ${pt(w / 2, d)} C${pt(w * 2 / 3, -d)} ${pt(w * 5 / 6, d * 3)} ${pt(w, d)} V${f(h - d)} C${pt(w * 5 / 6, h - d * 3)} ${pt(w * 2 / 3, h + d)} ${pt(w / 2, h - d)} C${pt(w / 3, h - d * 3)} ${pt(w / 6, h + d)} ${pt(0, h - d)} Z` }; },
    // arrows
    rightArrow: (w, h, a) => { const t = h * A(a, 0, 50000), hd = Math.min(w, Math.min(w, h) * A(a, 1, 50000)); return { d: poly([[0, (h - t) / 2], [w - hd, (h - t) / 2], [w - hd, 0], [w, h / 2], [w - hd, h], [w - hd, (h + t) / 2], [0, (h + t) / 2]]) }; },
    leftArrow: (w, h, a) => { const t = h * A(a, 0, 50000), hd = Math.min(w, Math.min(w, h) * A(a, 1, 50000)); return { d: poly([[w, (h - t) / 2], [hd, (h - t) / 2], [hd, 0], [0, h / 2], [hd, h], [hd, (h + t) / 2], [w, (h + t) / 2]]) }; },
    upArrow: (w, h, a) => { const t = w * A(a, 0, 50000), hd = Math.min(h, Math.min(w, h) * A(a, 1, 50000)); return { d: poly([[(w - t) / 2, h], [(w - t) / 2, hd], [0, hd], [w / 2, 0], [w, hd], [(w + t) / 2, hd], [(w + t) / 2, h]]) }; },
    downArrow: (w, h, a) => { const t = w * A(a, 0, 50000), hd = Math.min(h, Math.min(w, h) * A(a, 1, 50000)); return { d: poly([[(w - t) / 2, 0], [(w - t) / 2, h - hd], [0, h - hd], [w / 2, h], [w, h - hd], [(w + t) / 2, h - hd], [(w + t) / 2, 0]]) }; },
    leftRightArrow: (w, h, a) => { const t = h * A(a, 0, 50000), hd = Math.min(w / 2, h * A(a, 1, 50000)); return { d: poly([[0, h / 2], [hd, 0], [hd, (h - t) / 2], [w - hd, (h - t) / 2], [w - hd, 0], [w, h / 2], [w - hd, h], [w - hd, (h + t) / 2], [hd, (h + t) / 2], [hd, h]]) }; },
    upDownArrow: (w, h, a) => { const t = w * A(a, 0, 50000), hd = Math.min(h / 2, w * A(a, 1, 50000)); return { d: poly([[w / 2, 0], [w, hd], [(w + t) / 2, hd], [(w + t) / 2, h - hd], [w, h - hd], [w / 2, h], [0, h - hd], [(w - t) / 2, h - hd], [(w - t) / 2, hd], [0, hd]]) }; },
    quadArrow: (w, h) => { const s = Math.min(w, h); const t = s * 0.11, hd = s * 0.22, aw = s * 0.11; const cx = w / 2, cy = h / 2;
      return { d: poly([[cx, 0], [cx + hd, hd], [cx + t, hd], [cx + t, cy - t], [w - hd, cy - t], [w - hd, cy - hd], [w, cy], [w - hd, cy + hd], [w - hd, cy + t], [cx + t, cy + t], [cx + t, h - hd], [cx + hd, h - hd], [cx, h], [cx - hd, h - hd], [cx - t, h - hd], [cx - t, cy + t], [hd, cy + t], [hd, cy + hd], [0, cy], [hd, cy - hd], [hd, cy - t], [cx - t, cy - t], [cx - t, hd], [cx - hd, hd]].map(([x, y]) => [x, y]).slice()) }; void aw; },
    notchedRightArrow: (w, h, a) => { const t = h * A(a, 0, 50000), hd = Math.min(w, h * A(a, 1, 50000) * 2), n = (h - t) / 2 * hd / (h / 2) * 0.5; return { d: poly([[0, (h - t) / 2], [w - hd, (h - t) / 2], [w - hd, 0], [w, h / 2], [w - hd, h], [w - hd, (h + t) / 2], [0, (h + t) / 2], [n + h * 0.15, h / 2]]) }; },
    stripedRightArrow: (w, h, a) => { const t = h * A(a, 0, 50000), hd = Math.min(w, h * A(a, 1, 50000) * 2), s = h * 0.08; return { d: poly([[s * 3, (h - t) / 2], [w - hd, (h - t) / 2], [w - hd, 0], [w, h / 2], [w - hd, h], [w - hd, (h + t) / 2], [s * 3, (h + t) / 2]]) + ` M0,${f((h - t) / 2)} H${f(s * 0.6)} V${f((h + t) / 2)} H0 Z M${f(s * 1.2)},${f((h - t) / 2)} H${f(s * 2.2)} V${f((h + t) / 2)} H${f(s * 1.2)} Z` }; },
    chevron: (w, h, a) => { const d = Math.min(w, h * A(a, 0, 50000)); return { d: poly([[0, 0], [w - d, 0], [w, h / 2], [w - d, h], [0, h], [d, h / 2]]) }; },
    homePlate: (w, h, a) => { const d = Math.min(w, h * A(a, 0, 50000)); return { d: poly([[0, 0], [w - d, 0], [w, h / 2], [w - d, h], [0, h]]) }; },
    rightArrowCallout: (w, h) => ({ d: poly([[0, 0], [w * 0.64, 0], [w * 0.64, h * 0.375], [w * 0.8, h * 0.375], [w * 0.8, h * 0.25], [w, h / 2], [w * 0.8, h * 0.75], [w * 0.8, h * 0.625], [w * 0.64, h * 0.625], [w * 0.64, h], [0, h]]) }),
    circularArrow: (w, h) => ({ d: `${arcPath(w / 2, h / 2, w / 2 * 0.9, h / 2 * 0.9, 180, 350)} L${pt(w * 0.98, h * 0.42)} L${pt(w * 0.8, h * 0.58)} L${pt(w * 0.72, h * 0.44)} L${pt(...arcPt(w / 2, h / 2, w / 2 * 0.7, h / 2 * 0.7, 352))} A${f(w / 2 * 0.7)},${f(h / 2 * 0.7)} 0 0,0 ${pt(...arcPt(w / 2, h / 2, w / 2 * 0.7, h / 2 * 0.7, 180))} Z` }),
    uturnArrow: (w, h) => ({ d: `M0,${f(h)} V${f(h * 0.4)} A${f(w * 0.35)},${f(h * 0.4)} 0 0,1 ${pt(w * 0.7, h * 0.4)} V${f(h * 0.55)} H${f(w)} L${pt(w * 0.55, h)} L${pt(w * 0.1 + w * 0.36, h * 0.55)} H${f(w * 0.5)} V${f(h * 0.4)} A${f(w * 0.15)},${f(h * 0.2)} 0 0,0 ${pt(w * 0.2, h * 0.4)} V${f(h)} Z` }),
    bentArrow: (w, h) => ({ d: `M0,${f(h)} V${f(h * 0.45)} A${f(w * 0.3)},${f(h * 0.3)} 0 0,1 ${pt(w * 0.3, h * 0.15)} H${f(w * 0.75)} V0 L${pt(w, h * 0.25)} L${pt(w * 0.75, h * 0.5)} V${f(h * 0.35)} H${f(w * 0.3)} A${f(w * 0.1)},${f(h * 0.1)} 0 0,0 ${pt(w * 0.2, h * 0.45)} V${f(h)} Z` }),
    // flowchart
    flowChartProcess: (w, h) => P.rect(w, h),
    flowChartAlternateProcess: (w, h) => ({ d: rrect(0, 0, w, h, Math.min(w, h) * 0.1667) }),
    flowChartDecision: (w, h) => P.diamond(w, h),
    flowChartInputOutput: (w, h) => ({ d: poly([[w * 0.2, 0], [w, 0], [w * 0.8, h], [0, h]]) }),
    flowChartPredefinedProcess: (w, h) => ({ d: `M0,0 H${f(w)} V${f(h)} H0 Z M${f(w * 0.125)},0 V${f(h)} M${f(w * 0.875)},0 V${f(h)}` }),
    flowChartDocument: (w, h) => ({ d: `M0,0 H${f(w)} V${f(h * 0.8)} C${pt(w * 0.75, h * 0.65)} ${pt(w * 0.5, h * 1.05)} ${pt(0, h * 0.9)} Z` }),
    flowChartMultidocument: (w, h) => ({ d: `M0,${f(h * 0.13)} H${f(w * 0.86)} V${f(h * 0.85)} C${pt(w * 0.6, h * 0.74)} ${pt(w * 0.4, h * 1.04)} ${pt(0, h * 0.94)} Z M${f(w * 0.07)},${f(h * 0.13)} V${f(h * 0.06)} H${f(w * 0.93)} V${f(h * 0.78)} H${f(w * 0.86)} M${f(w * 0.14)},${f(h * 0.06)} V0 H${f(w)} V${f(h * 0.71)} H${f(w * 0.93)}` }),
    flowChartTerminator: (w, h) => ({ d: rrect(0, 0, w, h, h / 2) }),
    flowChartPreparation: (w, h) => ({ d: poly([[w * 0.2, 0], [w * 0.8, 0], [w, h / 2], [w * 0.8, h], [w * 0.2, h], [0, h / 2]]) }),
    flowChartManualInput: (w, h) => ({ d: poly([[0, h * 0.2], [w, 0], [w, h], [0, h]]) }),
    flowChartManualOperation: (w, h) => ({ d: poly([[0, 0], [w, 0], [w * 0.8, h], [w * 0.2, h]]) }),
    flowChartConnector: (w, h) => P.ellipse(w, h),
    flowChartOffpageConnector: (w, h) => ({ d: poly([[0, 0], [w, 0], [w, h * 0.8], [w / 2, h], [0, h * 0.8]]) }),
    flowChartPunchedCard: (w, h) => ({ d: poly([[w * 0.2, 0], [w, 0], [w, h], [0, h], [0, h * 0.2]]) }),
    flowChartPunchedTape: (w, h) => ({ d: `M0,${f(h * 0.1)} Q${pt(w * 0.25, h * 0.3)} ${pt(w / 2, h * 0.1)} T${pt(w, h * 0.1)} V${f(h * 0.9)} Q${pt(w * 0.75, h * 0.7)} ${pt(w / 2, h * 0.9)} T${pt(0, h * 0.9)} Z` }),
    flowChartMerge: (w, h) => ({ d: poly([[0, 0], [w, 0], [w / 2, h]]) }),
    flowChartExtract: (w, h) => ({ d: poly([[w / 2, 0], [w, h], [0, h]]) }),
    flowChartOnlineStorage: (w, h) => ({ d: `M${f(w / 6)},0 H${f(w)} A${f(w / 6)},${f(h / 2)} 0 0,0 ${pt(w, h)} H${f(w / 6)} A${f(w / 6)},${f(h / 2)} 0 0,1 ${pt(w / 6, 0)} Z` }),
    flowChartMagneticDisk: (w, h) => P.can(w, h, [50000]),
    flowChartDelay: (w, h) => ({ d: `M0,0 H${f(w / 2)} A${f(w / 2)},${f(h / 2)} 0 0,1 ${pt(w / 2, h)} H0 Z` }),
    flowChartDisplay: (w, h) => ({ d: `M0,${f(h / 2)} L${pt(w / 6, 0)} H${f(w * 5 / 6)} A${f(w / 6)},${f(h / 2)} 0 0,1 ${pt(w * 5 / 6, h)} H${f(w / 6)} Z` }),
    flowChartSort: (w, h) => ({ d: poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]) + ` M0,${f(h / 2)} H${f(w)}` }),
    flowChartCollate: (w, h) => ({ d: poly([[0, 0], [w, 0], [0, h], [w, h]]) }),
    flowChartOr: (w, h) => ({ d: ellipse(w / 2, h / 2, w / 2, h / 2) + ` M${f(w / 2)},0 V${f(h)} M0,${f(h / 2)} H${f(w)}` }),
    flowChartSummingJunction: (w, h) => ({ d: ellipse(w / 2, h / 2, w / 2, h / 2) + ` M${pt(w * 0.15, h * 0.15)} L${pt(w * 0.85, h * 0.85)} M${pt(w * 0.85, h * 0.15)} L${pt(w * 0.15, h * 0.85)}` }),
    // stars & banners
    star4: (w, h, a) => ({ d: star(w, h, 4, A(a, 0, 12500) * 2 + 0.12) }),
    star5: (w, h) => ({ d: star(w, h, 5, 0.382), text: [w * 0.3, h * 0.38, w * 0.3, h * 0.22] }),
    star6: (w, h) => ({ d: star(w, h, 6, 0.577) }),
    star7: (w, h) => ({ d: star(w, h, 7, 0.6) }),
    star8: (w, h) => ({ d: star(w, h, 8, 0.75) }),
    star10: (w, h) => ({ d: star(w, h, 10, 0.8) }),
    star12: (w, h) => ({ d: star(w, h, 12, 0.8) }),
    star16: (w, h) => ({ d: star(w, h, 16, 0.84) }),
    star24: (w, h) => ({ d: star(w, h, 24, 0.86) }),
    star32: (w, h) => ({ d: star(w, h, 32, 0.88) }),
    irregularSeal1: (w, h) => ({ d: poly([[0.43, 0], [0.55, 0.26], [0.76, 0.1], [0.7, 0.33], [1, 0.36], [0.77, 0.5], [0.93, 0.72], [0.66, 0.66], [0.62, 1], [0.48, 0.73], [0.3, 0.9], [0.31, 0.65], [0, 0.66], [0.2, 0.47], [0.04, 0.25], [0.32, 0.3]].map(([x, y]) => [x * w, y * h])) }),
    irregularSeal2: (w, h) => P.irregularSeal1(w, h),
    ribbon2: (w, h) => ({ d: poly([[0, h * 0.25], [w * 0.2, h * 0.25], [w * 0.2, 0], [w * 0.8, 0], [w * 0.8, h * 0.25], [w, h * 0.25], [w * 0.88, h * 0.55], [w, h * 0.85], [w * 0.8, h * 0.85], [w * 0.8, h * 0.6], [w * 0.2, h * 0.6], [w * 0.2, h * 0.85], [0, h * 0.85], [w * 0.12, h * 0.55]]) }),
    ribbon: (w, h) => P.ribbon2(w, h),
    verticalScroll: (w, h) => ({ d: rrect(w * 0.1, 0, w * 0.8, h, w * 0.08) }),
    horizontalScroll: (w, h) => ({ d: rrect(0, h * 0.1, w, h * 0.8, h * 0.08) }),
    // callouts
    wedgeRectCallout: (w, h, a) => { const tx = w / 2 + w * A(a, 0, -20833), ty = h / 2 + h * A(a, 1, 62500); return { d: poly([[0, 0], [w, 0], [w, h], [w * 0.42, h], [tx, ty], [w * 0.17, h], [0, h]]) }; },
    wedgeRoundRectCallout: (w, h, a) => { const tx = w / 2 + w * A(a, 0, -20833), ty = h / 2 + h * A(a, 1, 62500); const r = Math.min(w, h) * 0.1667;
      return { d: `M${pt(r, 0)} H${f(w - r)} A${f(r)},${f(r)} 0 0,1 ${pt(w, r)} V${f(h - r)} A${f(r)},${f(r)} 0 0,1 ${pt(w - r, h)} H${f(w * 0.42)} L${pt(tx, ty)} L${pt(w * 0.17, h)} H${f(r)} A${f(r)},${f(r)} 0 0,1 ${pt(0, h - r)} V${f(r)} A${f(r)},${f(r)} 0 0,1 ${pt(r, 0)} Z` }; },
    wedgeEllipseCallout: (w, h, a) => { const tx = w / 2 + w * A(a, 0, -20833), ty = h / 2 + h * A(a, 1, 62500); return { d: `M${pt(...arcPt(w / 2, h / 2, w / 2, h / 2, 100))} A${f(w / 2)},${f(h / 2)} 0 1,1 ${pt(...arcPt(w / 2, h / 2, w / 2, h / 2, 120))} L${pt(tx, ty)} Z` }; },
    cloudCallout: (w, h) => ({ d: P.cloud(w, h * 0.85).d, extra: [{ d: ellipse(w * 0.22, h * 0.92, w * 0.04, h * 0.035) + ellipse(w * 0.12, h * 0.98, w * 0.025, h * 0.02), shade: 1 }] }),
    borderCallout1: (w, h) => ({ d: `M0,0 H${f(w)} V${f(h)} H0 Z M0,${f(h * 0.2)} L${pt(-w * 0.3, h * 1.1)}` }),
    // equation shapes
    mathPlus: (w, h) => P.plus(w, h, [23520]),
    mathMinus: (w, h) => ({ d: `M${f(w * 0.12)},${f(h * 0.38)} H${f(w * 0.88)} V${f(h * 0.62)} H${f(w * 0.12)} Z` }),
    mathMultiply: (w, h) => { const c = (x, y) => [w / 2 + (x - 0.5) * w, h / 2 + (y - 0.5) * h]; return { d: poly([c(0.2, 0.32), c(0.32, 0.2), c(0.5, 0.38), c(0.68, 0.2), c(0.8, 0.32), c(0.62, 0.5), c(0.8, 0.68), c(0.68, 0.8), c(0.5, 0.62), c(0.32, 0.8), c(0.2, 0.68), c(0.38, 0.5)]) }; },
    mathDivide: (w, h) => ({ d: `M${f(w * 0.12)},${f(h * 0.42)} H${f(w * 0.88)} V${f(h * 0.58)} H${f(w * 0.12)} Z ` + ellipse(w / 2, h * 0.24, w * 0.09, h * 0.09) + ellipse(w / 2, h * 0.76, w * 0.09, h * 0.09) }),
    mathEqual: (w, h) => ({ d: `M${f(w * 0.12)},${f(h * 0.26)} H${f(w * 0.88)} V${f(h * 0.44)} H${f(w * 0.12)} Z M${f(w * 0.12)},${f(h * 0.56)} H${f(w * 0.88)} V${f(h * 0.74)} H${f(w * 0.12)} Z` }),
    mathNotEqual: (w, h) => ({ d: P.mathEqual(w, h).d + ` M${pt(w * 0.56, h * 0.08)} L${pt(w * 0.66, h * 0.12)} L${pt(w * 0.44, h * 0.92)} L${pt(w * 0.34, h * 0.88)} Z` }),
    // brackets (open strokes)
    leftBracket: (w, h) => ({ d: `M${f(w)},0 Q0,0 0,${f(h * 0.08)} V${f(h * 0.92)} Q0,${f(h)} ${pt(w, h)}`, open: true }),
    rightBracket: (w, h) => ({ d: `M0,0 Q${pt(w, 0)} ${pt(w, h * 0.08)} V${f(h * 0.92)} Q${pt(w, h)} ${pt(0, h)}`, open: true }),
    leftBrace: (w, h) => ({ d: `M${f(w)},0 Q${pt(w / 2, 0)} ${pt(w / 2, h * 0.1)} V${f(h * 0.4)} Q${pt(w / 2, h / 2)} ${pt(0, h / 2)} Q${pt(w / 2, h / 2)} ${pt(w / 2, h * 0.6)} V${f(h * 0.9)} Q${pt(w / 2, h)} ${pt(w, h)}`, open: true }),
    rightBrace: (w, h) => ({ d: `M0,0 Q${pt(w / 2, 0)} ${pt(w / 2, h * 0.1)} V${f(h * 0.4)} Q${pt(w / 2, h / 2)} ${pt(w, h / 2)} Q${pt(w / 2, h / 2)} ${pt(w / 2, h * 0.6)} V${f(h * 0.9)} Q${pt(w / 2, h)} ${pt(0, h)}`, open: true }),
    bracketPair: (w, h) => { const r = Math.min(w, h) * 0.1667; return { d: `M${f(r)},${f(h)} A${f(r)},${f(r)} 0 0,1 0,${f(h - r)} V${f(r)} A${f(r)},${f(r)} 0 0,1 ${f(r)},0 M${f(w - r)},0 A${f(r)},${f(r)} 0 0,1 ${pt(w, r)} V${f(h - r)} A${f(r)},${f(r)} 0 0,1 ${pt(w - r, h)}`, open: true }; },
    bracePair: (w, h) => ({ d: P.leftBrace(w * 0.1, h).d + ' ' + P.rightBrace(w * 0.1, h).d.replace(/[\d.]+,[\d.]+/g, (m) => { const [x, y] = m.split(',').map(Number); return pt(x + w * 0.9, y); }), open: true }),
    // lines & connectors (handled as open paths from 0,0 to w,h)
    line: (w, h) => ({ d: `M0,0 L${pt(w, h)}`, open: true, isLine: true }),
    straightConnector1: (w, h) => P.line(w, h),
    bentConnector2: (w, h) => ({ d: `M0,0 H${f(w)} V${f(h)}`, open: true, isLine: true }),
    bentConnector3: (w, h, a) => { const x = w * A(a, 0, 50000); return { d: `M0,0 H${f(x)} V${f(h)} H${f(w)}`, open: true, isLine: true }; },
    bentConnector4: (w, h) => ({ d: `M0,0 H${f(w / 2)} V${f(h / 2)} H${f(w)} V${f(h)}`, open: true, isLine: true }),
    curvedConnector3: (w, h) => ({ d: `M0,0 C${pt(w / 2, 0)} ${pt(w / 2, h)} ${pt(w, h)}`, open: true, isLine: true }),
    curvedConnector2: (w, h) => ({ d: `M0,0 C${pt(w, 0)} ${pt(w, 0)} ${pt(w, h)}`, open: true, isLine: true }),
    // action buttons
    actionButtonBlank: (w, h) => P.bevel(w, h, [6000]),
    actionButtonForwardNext: (w, h) => ({ d: P.rect(w, h).d, extra: [{ d: poly([[w * 0.3, h * 0.25], [w * 0.75, h / 2], [w * 0.3, h * 0.75]]), shade: 0.6 }] }),
    actionButtonBackPrevious: (w, h) => ({ d: P.rect(w, h).d, extra: [{ d: poly([[w * 0.7, h * 0.25], [w * 0.25, h / 2], [w * 0.7, h * 0.75]]), shade: 0.6 }] }),
    actionButtonHome: (w, h) => ({ d: P.rect(w, h).d, extra: [{ d: poly([[w / 2, h * 0.2], [w * 0.8, h * 0.5], [w * 0.7, h * 0.5], [w * 0.7, h * 0.8], [w * 0.3, h * 0.8], [w * 0.3, h * 0.5], [w * 0.2, h * 0.5]]), shade: 0.6 }] }),
  };
  P.flowChartConnector = P.ellipse;
  P.ellipseRibbon = P.ribbon2; P.ellipseRibbon2 = P.ribbon2;
  P.curvedRightArrow = P.bentArrow; P.curvedLeftArrow = P.bentArrow; P.curvedUpArrow = P.uturnArrow; P.curvedDownArrow = P.uturnArrow;
  P.leftRightUpArrow = P.quadArrow; P.leftUpArrow = P.bentArrow; P.bentUpArrow = P.bentArrow;
  P.accentCallout1 = P.borderCallout1; P.callout1 = P.borderCallout1; P.borderCallout2 = P.borderCallout1; P.callout2 = P.borderCallout1;
  P.funnel = (w, h) => ({ d: `M0,${f(h * 0.1)} A${f(w / 2)},${f(h * 0.1)} 0 0,1 ${pt(w, h * 0.1)} L${pt(w * 0.58, h * 0.95)} A${f(w * 0.08)},${f(h * 0.05)} 0 0,1 ${pt(w * 0.42, h * 0.95)} Z` });
  P.gear6 = (w, h) => ({ d: star(w, h, 12, 0.78) }); P.gear9 = (w, h) => ({ d: star(w, h, 18, 0.82) });
  P.cornerTabs = P.rect; P.plaqueTabs = P.rect; P.squareTabs = P.rect; P.chartPlus = P.plus; P.chartX = P.mathMultiply; P.chartStar = P.star6;
  P.leftCircularArrow = P.circularArrow; P.swooshArrow = P.bentArrow; P.flowChartInternalStorage = (w, h) => ({ d: `M0,0 H${f(w)} V${f(h)} H0 Z M${f(w * 0.12)},0 V${f(h)} M0,${f(h * 0.12)} H${f(w)}` });
  P.flowChartMagneticTape = P.ellipse; P.flowChartMagneticDrum = P.can; P.flowChartOfflineStorage = P.flowChartMerge;
  P.upArrowCallout = P.rightArrowCallout; P.downArrowCallout = P.rightArrowCallout; P.leftArrowCallout = P.rightArrowCallout;
  P.verticalScroll = P.verticalScroll; P.wedgeCallout = P.wedgeRectCallout; P.pieWedge = (w, h) => ({ d: `M${pt(w, h)} H0 A${f(w)},${f(h)} 0 0,1 ${pt(w, 0)} Z` });
  P.nonIsoscelesTrapezoid = P.trapezoid; P.lineInv = (w, h) => ({ d: `M0,${f(h)} L${pt(w, 0)}`, open: true, isLine: true });

  GP.PRESETS = P;
  GP.geomPath = function (geom, w, h, adj) {
    const fn = P[geom] || P.rect;
    try { return fn(Math.max(w, 0.01), Math.max(h, 0.01), adj); } catch { return P.rect(w, h); }
  };

  // custom geometry from <a:custGeom>
  GP.custPath = function (paths, w, h) {
    let d = ''; let open = true;
    for (const p of paths) {
      const sx = p.w ? w / p.w : 1, sy = p.h ? h / p.h : 1;
      let cx = 0, cy = 0;
      for (const c of p.cmds) {
        if (c.t === 'M') { [cx, cy] = c.pts[0]; d += `M${pt(cx * sx, cy * sy)} `; }
        else if (c.t === 'L') { [cx, cy] = c.pts[0]; d += `L${pt(cx * sx, cy * sy)} `; }
        else if (c.t === 'C') { d += 'C' + c.pts.map(([x, y]) => pt(x * sx, y * sy)).join(' ') + ' '; [cx, cy] = c.pts[2]; }
        else if (c.t === 'Q') { d += 'Q' + c.pts.map(([x, y]) => pt(x * sx, y * sy)).join(' ') + ' '; [cx, cy] = c.pts[1]; }
        else if (c.t === 'A') {
          const st = c.st * Math.PI / 180, sw = c.sw * Math.PI / 180;
          const ccx = cx - c.wR * Math.cos(st), ccy = cy - c.hR * Math.sin(st);
          const ex = ccx + c.wR * Math.cos(st + sw), ey = ccy + c.hR * Math.sin(st + sw);
          if (Math.abs(c.sw) >= 359.9) {
            const mx = ccx + c.wR * Math.cos(st + sw / 2), my = ccy + c.hR * Math.sin(st + sw / 2);
            d += `A${f(c.wR * sx)},${f(c.hR * sy)} 0 0,${sw > 0 ? 1 : 0} ${pt(mx * sx, my * sy)} `;
          }
          d += `A${f(c.wR * sx)},${f(c.hR * sy)} 0 ${Math.abs(c.sw) > 180 && Math.abs(c.sw) < 359.9 ? 1 : 0},${sw > 0 ? 1 : 0} ${pt(ex * sx, ey * sy)} `;
          cx = ex; cy = ey;
        } else if (c.t === 'Z') { d += 'Z '; open = false; }
      }
    }
    return { d: d.trim(), open: open && paths.every((p) => p.fill === 'none') };
  };

  // shape gallery (Insert > Shapes)
  GP.SHAPE_GALLERY = [
    ['Lines', ['line', 'straightConnector1', 'bentConnector3', 'curvedConnector3', 'freeform', 'scribble']],
    ['Rectangles', ['rect', 'roundRect', 'snip1Rect', 'snip2SameRect', 'snip2DiagRect', 'snipRoundRect', 'round1Rect', 'round2SameRect', 'round2DiagRect']],
    ['Basic Shapes', ['textbox', 'ellipse', 'triangle', 'rtTriangle', 'parallelogram', 'trapezoid', 'diamond', 'pentagon', 'hexagon', 'heptagon', 'octagon', 'decagon', 'dodecagon', 'pie', 'chord', 'teardrop', 'frame', 'halfFrame', 'corner', 'diagStripe', 'plus', 'plaque', 'can', 'cube', 'bevel', 'donut', 'noSmoking', 'blockArc', 'foldedCorner', 'smileyFace', 'heart', 'lightningBolt', 'sun', 'moon', 'cloud', 'arc', 'bracketPair', 'bracePair', 'leftBracket', 'rightBracket', 'leftBrace', 'rightBrace']],
    ['Block Arrows', ['rightArrow', 'leftArrow', 'upArrow', 'downArrow', 'leftRightArrow', 'upDownArrow', 'quadArrow', 'bentArrow', 'uturnArrow', 'circularArrow', 'stripedRightArrow', 'notchedRightArrow', 'homePlate', 'chevron', 'rightArrowCallout']],
    ['Equation Shapes', ['mathPlus', 'mathMinus', 'mathMultiply', 'mathDivide', 'mathEqual', 'mathNotEqual']],
    ['Flowchart', ['flowChartProcess', 'flowChartAlternateProcess', 'flowChartDecision', 'flowChartInputOutput', 'flowChartPredefinedProcess', 'flowChartInternalStorage', 'flowChartDocument', 'flowChartMultidocument', 'flowChartTerminator', 'flowChartPreparation', 'flowChartManualInput', 'flowChartManualOperation', 'flowChartConnector', 'flowChartOffpageConnector', 'flowChartPunchedCard', 'flowChartPunchedTape', 'flowChartSummingJunction', 'flowChartOr', 'flowChartCollate', 'flowChartSort', 'flowChartExtract', 'flowChartMerge', 'flowChartOnlineStorage', 'flowChartDelay', 'flowChartMagneticDisk', 'flowChartDisplay']],
    ['Stars and Banners', ['irregularSeal1', 'star4', 'star5', 'star6', 'star7', 'star8', 'star10', 'star12', 'star16', 'star24', 'star32', 'ribbon2', 'wave', 'doubleWave', 'verticalScroll', 'horizontalScroll']],
    ['Callouts', ['wedgeRectCallout', 'wedgeRoundRectCallout', 'wedgeEllipseCallout', 'cloudCallout', 'borderCallout1']],
    ['Action Buttons', ['actionButtonBackPrevious', 'actionButtonForwardNext', 'actionButtonHome', 'actionButtonBlank']],
  ];
  GP.shapeName = (g) => ({ rect: 'Rectangle', roundRect: 'Rectangle: Rounded Corners', ellipse: 'Oval', triangle: 'Isosceles Triangle', rtTriangle: 'Right Triangle', line: 'Line', straightConnector1: 'Line Arrow', textbox: 'Text Box', freeform: 'Freeform: Shape', scribble: 'Freeform: Scribble' }[g]
    || g.replace(/^flowChart/, 'Flowchart: ').replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase()));

  GP.SHAPE_GLYPHS = {"textbox":["text_fields"],"freeform":["polyline"],"scribble":["gesture"],"line":["horizontal_rule","rotate(-45deg)"],"straightConnector1":["north_east"],"bentConnector3":["turn_right"],"curvedConnector3":["route"],"rect":["rectangle"],"roundRect":["crop_square"],"snip1Rect":["note"],"snip2SameRect":["label","rotate(-90deg)"],"snip2DiagRect":["crop_square"],"snipRoundRect":["note"],"round1Rect":["crop_square"],"round2SameRect":["crop_square"],"round2DiagRect":["crop_square"],"ellipse":["circle"],"triangle":["change_history"],"rtTriangle":["signal_cellular_0_bar"],"parallelogram":["rectangle","skewX(-18deg)"],"trapezoid":["change_history","scaleY(.6)"],"diamond":["crop_square","rotate(45deg) scale(.8)"],"pentagon":["pentagon"],"hexagon":["hexagon"],"heptagon":["hexagon"],"octagon":["stop_circle"],"decagon":["hexagon"],"dodecagon":["circle"],"pie":["pie_chart"],"chord":["contrast"],"teardrop":["water_drop"],"frame":["crop_free"],"halfFrame":["crop_free"],"corner":["rounded_corner"],"diagStripe":["texture"],"plus":["add"],"plaque":["crop_square"],"can":["database"],"cube":["deployed_code"],"bevel":["crop_square"],"donut":["donut_large"],"noSmoking":["block"],"blockArc":["data_usage"],"foldedCorner":["note"],"smileyFace":["sentiment_satisfied"],"heart":["favorite"],"lightningBolt":["bolt"],"sun":["sunny"],"moon":["dark_mode"],"cloud":["cloud"],"arc":["refresh"],"bracketPair":["data_array"],"bracePair":["data_object"],"leftBracket":["data_array"],"rightBracket":["data_array"],"leftBrace":["data_object"],"rightBrace":["data_object"],"rightArrow":["arrow_forward"],"leftArrow":["arrow_back"],"upArrow":["arrow_upward"],"downArrow":["arrow_downward"],"leftRightArrow":["swap_horiz"],"upDownArrow":["swap_vert"],"quadArrow":["open_with"],"bentArrow":["turn_right"],"uturnArrow":["u_turn_right"],"circularArrow":["autorenew"],"stripedRightArrow":["double_arrow"],"notchedRightArrow":["double_arrow"],"homePlate":["label"],"chevron":["chevron_right"],"rightArrowCallout":["forward"],"mathPlus":["add"],"mathMinus":["remove"],"mathMultiply":["close"],"mathDivide":["percent"],"mathEqual":["drag_handle"],"mathNotEqual":["do_not_disturb"],"flowChartProcess":["rectangle"],"flowChartAlternateProcess":["crop_square"],"flowChartDecision":["crop_square","rotate(45deg) scale(.8)"],"flowChartInputOutput":["rectangle","skewX(-18deg)"],"flowChartPredefinedProcess":["view_column"],"flowChartInternalStorage":["grid_view"],"flowChartDocument":["description"],"flowChartMultidocument":["file_copy"],"flowChartTerminator":["toggle_off"],"flowChartPreparation":["hexagon"],"flowChartManualInput":["keyboard"],"flowChartManualOperation":["change_history","rotate(180deg) scaleY(.6)"],"flowChartConnector":["circle"],"flowChartOffpageConnector":["shield"],"flowChartPunchedCard":["sim_card"],"flowChartPunchedTape":["flag"],"flowChartSummingJunction":["cancel"],"flowChartOr":["add_circle"],"flowChartCollate":["hourglass_empty"],"flowChartSort":["unfold_more"],"flowChartExtract":["change_history"],"flowChartMerge":["change_history","rotate(180deg)"],"flowChartOnlineStorage":["cloud_queue"],"flowChartDelay":["play_arrow"],"flowChartMagneticDisk":["database"],"flowChartDisplay":["tv"],"irregularSeal1":["flare"],"star4":["auto_awesome"],"star5":["star"],"star6":["hexagon"],"star7":["star"],"star8":["brightness_7"],"star10":["brightness_7"],"star12":["brightness_high"],"star16":["brightness_high"],"star24":["sunny"],"star32":["sunny"],"ribbon2":["bookmark"],"wave":["waves"],"doubleWave":["waves"],"verticalScroll":["receipt_long"],"horizontalScroll":["receipt"],"wedgeRectCallout":["chat_bubble"],"wedgeRoundRectCallout":["mode_comment"],"wedgeEllipseCallout":["chat"],"cloudCallout":["cloud"],"borderCallout1":["comment"],"actionButtonBackPrevious":["skip_previous"],"actionButtonForwardNext":["skip_next"],"actionButtonHome":["home"],"actionButtonBlank":["crop_square"]};
  // gallery icons use Material Symbols glyphs
  GP.shapeIconSvg = function (g, size = 20) {
    const [glyph, tf] = GP.SHAPE_GLYPHS[g] || ['category'];
    return `<span class="ms shp-ic" style="font-size:${size}px;${tf ? `transform:${tf};` : ''}">${glyph}</span>`;
  };
})(window.GP);
