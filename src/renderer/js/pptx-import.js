'use strict';
/* geePresent — PPTX (Office Open XML) importer */
(function (GP) {
  const EMU = 12700;
  const pt = (v) => (v == null || v === '' ? null : Number(v) / EMU);
  const kids = (n, name) => (n ? [...n.children].filter((c) => c.localName === name) : []);
  const kid = (n, name) => (n ? [...n.children].find((c) => c.localName === name) || null : null);
  const path = (n, ...names) => { let c = n; for (const nm of names) { c = kid(c, nm); if (!c) return null; } return c; };
  const desc = (n, name) => (n ? [...n.getElementsByTagNameNS('*', name)] : []);
  const at = (n, a) => (n ? n.getAttribute(a) : null);
  const num = (n, a, d = null) => { const v = at(n, a); return v == null ? d : Number(v); };
  const bool = (n, a) => { const v = at(n, a); return v == null ? null : v === '1' || v === 'true'; };
  const dirOf = (p) => p.slice(0, p.lastIndexOf('/'));
  const resolve = (base, target) => {
    if (target.startsWith('/')) return target.slice(1);
    const parts = dirOf(base).split('/');
    for (const seg of target.split('/')) { if (seg === '..') parts.pop(); else if (seg !== '.') parts.push(seg); }
    return parts.join('/');
  };

  // ---------------------------------------------------------------- AlternateContent
  function unwrapAC(n, preferChoice = false) {
    // returns list of real children with mc:AlternateContent replaced by its chosen branch's children
    const out = [];
    for (const c of n.children) {
      if (c.localName === 'AlternateContent') {
        const choice = kid(c, 'Choice'), fb = kid(c, 'Fallback');
        const pick = preferChoice ? (choice || fb) : (fb && fb.children.length ? fb : choice);
        if (pick) out.push(...unwrapAC(pick, preferChoice));
      } else out.push(c);
    }
    return out;
  }

  // ---------------------------------------------------------------- colors
  const PRST = { black: '#000000', white: '#FFFFFF', red: '#FF0000', green: '#008000', blue: '#0000FF', yellow: '#FFFF00', gray: '#808080', grey: '#808080', orange: '#FFA500', purple: '#800080', cyan: '#00FFFF', magenta: '#FF00FF', navy: '#000080', silver: '#C0C0C0', maroon: '#800000', olive: '#808000', teal: '#008080', lime: '#00FF00', darkGray: '#A9A9A9', lightGray: '#D3D3D3', darkBlue: '#00008B', darkRed: '#8B0000', darkGreen: '#006400', ltGray: '#D3D3D3', dkGray: '#A9A9A9' };
  function parseColor(n) {
    if (!n) return null;
    const c = [...n.children].find((x) => ['srgbClr', 'schemeClr', 'sysClr', 'prstClr', 'scrgbClr', 'hslClr'].includes(x.localName));
    if (!c) return null;
    let base;
    if (c.localName === 'srgbClr') base = { c: '#' + (at(c, 'val') || '000000').toUpperCase() };
    else if (c.localName === 'schemeClr') base = { s: at(c, 'val') };
    else if (c.localName === 'sysClr') base = { c: '#' + (at(c, 'lastClr') || (at(c, 'val') === 'window' ? 'FFFFFF' : '000000')) };
    else if (c.localName === 'prstClr') base = { c: PRST[at(c, 'val')] || '#000000' };
    else if (c.localName === 'scrgbClr') { const v = (a) => Math.round(GP.clamp(Number(at(c, a)) / 100000, 0, 1) * 255); base = { c: GP.rgb2hex(v('r'), v('g'), v('b')) }; }
    else base = { c: '#808080' };
    const mods = {};
    for (const m of c.children) {
      const v = Number(at(m, 'val')) / 100000;
      if (['lumMod', 'lumOff', 'tint', 'shade', 'alpha', 'satMod'].includes(m.localName)) mods[m.localName] = v;
    }
    if (Object.keys(mods).length) base.mods = mods;
    if (base.c && !base.mods) return base.c;
    return base;
  }
  // substitute phClr in a style template
  function withPh(obj, phColor) {
    if (!obj || !phColor) return obj;
    return JSON.parse(JSON.stringify(obj), (k, v) => {
      if (v && typeof v === 'object' && v.s === 'phClr') {
        const base = typeof phColor === 'string' ? { c: phColor } : { ...phColor };
        if (v.mods) base.mods = { ...(base.mods || {}), ...v.mods };
        return base.c && !base.mods ? base.c : base;
      }
      return v;
    });
  }

  // ---------------------------------------------------------------- reader
  class Reader {
    constructor(zip) { this.zip = zip; this.cache = {}; this.media = {}; this.warnings = []; }
    async text(p) { const f = this.zip.file(p); return f ? f.async('string') : null; }
    async xml(p) {
      if (this.cache[p] !== undefined) return this.cache[p];
      const s = await this.text(p);
      const d = s ? new DOMParser().parseFromString(s, 'application/xml') : null;
      this.cache[p] = d?.documentElement || null;
      return this.cache[p];
    }
    async rels(p) {
      const rp = `${dirOf(p)}/_rels/${p.slice(p.lastIndexOf('/') + 1)}.rels`;
      const x = await this.xml(rp); const out = {};
      if (!x) return out;
      for (const r of kids(x, 'Relationship')) {
        const ext = at(r, 'TargetMode') === 'External';
        out[at(r, 'Id')] = { type: at(r, 'Type') || '', target: ext ? at(r, 'Target') : resolve(p, at(r, 'Target')), external: ext };
      }
      return out;
    }
    async mediaId(pres, file) {
      if (this.media[file]) return this.media[file];
      const f = this.zip.file(file); if (!f) return null;
      const ext = file.split('.').pop().toLowerCase();
      const mime = GP.MIME[ext] || 'application/octet-stream';
      const buf = await f.async('arraybuffer');
      const id = GP.addMedia(pres, GP.bufToDataUrl(buf, mime), mime);
      this.media[file] = id;
      return id;
    }
  }

  // ---------------------------------------------------------------- fills / lines / effects
  async function parseFill(n, ctx) {
    if (!n) return undefined;
    for (const c of n.children) {
      switch (c.localName) {
        case 'noFill': return { type: 'none' };
        case 'solidFill': return { type: 'solid', color: parseColor(c) || '#000000' };
        case 'gradFill': {
          const stops = kids(kid(c, 'gsLst'), 'gs').map((g) => ({ pos: num(g, 'pos', 0) / 100000, color: parseColor(g) || '#000000' })).sort((a, b) => a.pos - b.pos);
          const lin = kid(c, 'lin'); const p = kid(c, 'path');
          return { type: 'grad', stops, angle: lin ? num(lin, 'ang', 0) / 60000 : 90, path: p ? at(p, 'path') || 'circle' : null };
        }
        case 'blipFill': {
          const blip = kid(c, 'blip'); const rid = at(blip, 'r:embed');
          const rel = ctx.rels[rid];
          const mediaId = rel && !rel.external ? await ctx.r.mediaId(ctx.pres, rel.target) : null;
          if (!mediaId) return { type: 'solid', color: '#D9D9D9' };
          const amt = kid(blip, 'alphaModFix');
          const duo = kid(blip, 'duotone');
          let mid = mediaId;
          if (duo || kid(blip, 'grayscl')) {
            const theme = ctx.theme || ctx.pres.theme;
            const cols = duo ? [...duo.children].map((x) => GP.colorHex(parseColor({ children: [x] }), theme)) : null;
            mid = await recolor(ctx.pres, mediaId, cols);
          }
          return { type: 'image', mediaId: mid, tile: !!kid(c, 'tile'), alpha: amt ? num(amt, 'amt', 100000) / 100000 : 1 };
        }
        case 'pattFill': return { type: 'pattern', fg: parseColor(kid(c, 'fgClr')) || '#000000', bg: parseColor(kid(c, 'bgClr')) || '#FFFFFF', prst: at(c, 'prst') };
        case 'grpFill': return ctx.grpFill || { type: 'none' };
        default: break;
      }
    }
    return undefined;
  }
  function parseLine(ln) {
    if (!ln) return undefined;
    const out = {};
    if (at(ln, 'w') != null) out.width = pt(at(ln, 'w'));
    if (kid(ln, 'noFill')) out.type = 'none';
    const sf = kid(ln, 'solidFill'); if (sf) out.color = parseColor(sf);
    const gf = kid(ln, 'gradFill'); if (gf) out.color = parseColor(kid(kid(gf, 'gsLst'), 'gs'));
    const d = kid(ln, 'prstDash'); if (d) out.dash = at(d, 'val') === 'solid' ? null : at(d, 'val');
    const h = kid(ln, 'headEnd'); if (h && at(h, 'type') !== 'none') out.head = at(h, 'type');
    const t = kid(ln, 'tailEnd'); if (t && at(t, 'type') !== 'none') out.tail = at(t, 'type');
    if (at(ln, 'cap')) out.cap = at(ln, 'cap');
    if (kid(ln, 'round')) out.join = 'round'; else if (kid(ln, 'bevel')) out.join = 'bevel'; else if (kid(ln, 'miter')) out.join = 'miter';
    return out;
  }
  function parseEffects(lst) {
    if (!lst) return null;
    const out = {};
    const sh = kid(lst, 'outerShdw');
    if (sh) out.shadow = { blur: pt(at(sh, 'blurRad')) || 4, dist: pt(at(sh, 'dist')) || 3, dir: num(sh, 'dir', 2700000) / 60000, color: parseColor(sh) || { c: '#000000', mods: { alpha: 0.4 } } };
    const gl = kid(lst, 'glow');
    if (gl) out.glow = { rad: pt(at(gl, 'rad')) || 5, color: parseColor(gl) || '#FFFF00' };
    const se = kid(lst, 'softEdge'); if (se) out.softEdge = pt(at(se, 'rad'));
    return Object.keys(out).length ? out : null;
  }

  // ---------------------------------------------------------------- text
  function parseRPr(r, ctx) {
    if (!r) return {};
    const o = {};
    if (at(r, 'sz')) o.size = num(r, 'sz') / 100;
    const b = bool(r, 'b'); if (b != null) o.bold = b;
    const i = bool(r, 'i'); if (i != null) o.italic = i;
    if (at(r, 'u')) o.underline = at(r, 'u') === 'none' ? null : at(r, 'u') === 'sng' ? true : at(r, 'u');
    if (at(r, 'strike')) o.strike = at(r, 'strike') !== 'noStrike' ? at(r, 'strike') : null;
    if (at(r, 'cap')) o.caps = at(r, 'cap') === 'none' ? null : at(r, 'cap');
    if (at(r, 'spc')) o.spc = num(r, 'spc') / 100;
    if (at(r, 'baseline')) o.baseline = num(r, 'baseline') / 1000;
    const sf = kid(r, 'solidFill'); if (sf) o.color = parseColor(sf);
    const gf = kid(r, 'gradFill');
    if (gf) { const stops = kids(kid(gf, 'gsLst'), 'gs').map((g) => ({ pos: num(g, 'pos', 0) / 100000, color: parseColor(g) })); o.gradFill = { type: 'grad', stops, angle: num(kid(gf, 'lin'), 'ang', 5400000) / 60000 }; o.color = stops[0]?.color; }
    const hl = kid(r, 'highlight'); if (hl) o.highlight = parseColor(hl);
    const lat = kid(r, 'latin') || kid(r, 'ea') || kid(r, 'cs');
    if (lat && at(lat, 'typeface')) o.font = at(lat, 'typeface');
    const ln = kid(r, 'ln');
    if (ln && !kid(ln, 'noFill') && kid(ln, 'solidFill')) o.outline = { width: pt(at(ln, 'w')) || 0.75, color: parseColor(kid(ln, 'solidFill')) };
    const eff = kid(r, 'effectLst');
    const sh = eff && kid(eff, 'outerShdw');
    if (sh) { const d = pt(at(sh, 'dist')) || 2, a = num(sh, 'dir', 2700000) / 60000 * Math.PI / 180; o.shadow = { dx: +(Math.cos(a) * d).toFixed(1), dy: +(Math.sin(a) * d).toFixed(1), blur: (pt(at(sh, 'blurRad')) || 3) / 2, color: parseColor(sh) }; }
    const hk = kid(r, 'hlinkClick');
    if (hk && ctx) { const rel = ctx.rels[at(hk, 'r:id')]; if (rel) o.link = rel.external ? rel.target : (at(hk, 'action') || '').includes('slide') ? '#slide' : rel.target; }
    return o;
  }
  function parsePPr(p, ctx) {
    if (!p) return {};
    const o = {};
    if (at(p, 'algn')) o.align = at(p, 'algn');
    if (at(p, 'marL') != null) o.marL = pt(at(p, 'marL'));
    if (at(p, 'indent') != null) o.indent = pt(at(p, 'indent'));
    if (at(p, 'rtl') === '1') o.rtl = true;
    const spc = (n) => { if (!n) return undefined; const pc = kid(n, 'spcPct'); const ps = kid(n, 'spcPts'); return pc ? { pct: num(pc, 'val') / 100000 } : ps ? { pts: num(ps, 'val') / 100 } : undefined; };
    const ls = spc(kid(p, 'lnSpc')); if (ls) { if (ls.pct != null) o.lnSpc = ls.pct; else o.lnSpcPts = ls.pts; }
    const sb = spc(kid(p, 'spcBef')); if (sb) o.spcBef = sb.pts != null ? sb.pts : sb.pct * 18;
    const sa = spc(kid(p, 'spcAft')); if (sa) o.spcAft = sa.pts != null ? sa.pts : sa.pct * 18;
    if (kid(p, 'buNone')) o.bullet = null;
    const bc = kid(p, 'buChar'); if (bc) o.bullet = { type: 'char', char: at(bc, 'char') || '•' };
    const ba = kid(p, 'buAutoNum'); if (ba) o.bullet = { type: 'num', scheme: at(ba, 'type'), start: num(ba, 'startAt', 1) };
    const bb = kid(p, 'buBlip'); if (bb) o.bullet = { type: 'char', char: '•' };
    if (o.bullet) {
      const bf = kid(p, 'buFont'); if (bf) o.bullet.font = at(bf, 'typeface');
      const bcl = kid(p, 'buClr'); if (bcl) o.bullet.color = parseColor(bcl);
      const bs = kid(p, 'buSzPct'); if (bs) o.bullet.sizePct = num(bs, 'val') / 100000;
    } else if (o.bullet === undefined) {
      // bullet properties without bullet type still apply to inherited bullet
      const bf = kid(p, 'buFont'), bcl = kid(p, 'buClr'), bs = kid(p, 'buSzPct');
      if (bf || bcl || bs) o.bulletMods = { font: bf ? at(bf, 'typeface') : undefined, color: bcl ? parseColor(bcl) : undefined, sizePct: bs ? num(bs, 'val') / 100000 : undefined };
    }
    const d = kid(p, 'defRPr'); if (d) Object.assign(o, parseRPr(d, ctx));
    return o;
  }
  function mergeLvl(base, add) {
    if (!add) return base;
    const o = { ...base, ...add };
    if (add.bulletMods) { if (o.bullet) o.bullet = { ...o.bullet, ...Object.fromEntries(Object.entries(add.bulletMods).filter(([, v]) => v !== undefined)) }; delete o.bulletMods; }
    if (add.bullet && base.bullet) o.bullet = { ...base.bullet, ...add.bullet };
    return o;
  }
  function parseLstStyle(n, ctx) {
    const out = [];
    if (!n) return out;
    for (let i = 0; i < 9; i++) { const l = kid(n, `lvl${i + 1}pPr`); out[i] = l ? parsePPr(l, ctx) : null; }
    const def = kid(n, 'defPPr'); if (def) out.def = parsePPr(def, ctx);
    return out;
  }
  function parseBodyPr(b) {
    if (!b) return {};
    const o = {};
    if (at(b, 'anchor')) o.anchor = at(b, 'anchor');
    const ins = {};
    if (at(b, 'lIns') != null) ins.l = pt(at(b, 'lIns'));
    if (at(b, 'tIns') != null) ins.t = pt(at(b, 'tIns'));
    if (at(b, 'rIns') != null) ins.r = pt(at(b, 'rIns'));
    if (at(b, 'bIns') != null) ins.b = pt(at(b, 'bIns'));
    if (Object.keys(ins).length) o.insets = ins;
    if (at(b, 'wrap') === 'none') o.wrap = false; else if (at(b, 'wrap') === 'square') o.wrap = true;
    if (at(b, 'vert') && at(b, 'vert') !== 'horz') o.vert = at(b, 'vert');
    if (at(b, 'numCol')) { o.cols = num(b, 'numCol'); o.colSpc = pt(at(b, 'spcCol')) || 0; }
    const na = kid(b, 'normAutofit');
    if (na) o.autofit = { type: 'norm', fontScale: at(na, 'fontScale') ? num(na, 'fontScale') / 100000 : null, lnSpcRed: at(na, 'lnSpcReduction') ? num(na, 'lnSpcReduction') / 100000 : 0 };
    else if (kid(b, 'spAutoFit')) o.autofit = { type: 'shape' };
    else if (kid(b, 'noAutofit')) o.autofit = null;
    return o;
  }

  async function parseTxBody(tb, ctx, lvls) {
    const paras = [];
    for (const p of kids(tb, 'p')) {
      const pPr = kid(p, 'pPr');
      const pp = parsePPr(pPr, ctx);
      const lvl = pPr ? num(pPr, 'lvl', 0) : 0;
      delete pp.size; // paragraph defRPr does not apply to runs in PowerPoint unless no run props
      const runs = [];
      for (const c of p.children) {
        if (c.localName === 'r' || c.localName === 'fld') {
          const t = kid(c, 't')?.textContent ?? '';
          const rp = parseRPr(kid(c, 'rPr'), ctx);
          if (c.localName === 'fld') { const ty = at(c, 'type') || ''; if (ty === 'slidenum') rp.field = 'slidenum'; else if (ty.startsWith('datetime')) rp.field = 'datetime'; }
          runs.push({ text: t, ...rp });
        } else if (c.localName === 'br') {
          runs.push({ text: '\n', ...parseRPr(kid(c, 'rPr'), ctx) });
        }
      }
      const end = kid(p, 'endParaRPr');
      const para = { lvl, runs };
      const ppNoDef = { ...pp };
      ['bold', 'italic', 'color', 'font', 'underline', 'strike', 'caps', 'spc', 'link', 'highlight', 'outline', 'shadow', 'gradFill', 'baseline'].forEach((k) => delete ppNoDef[k]);
      if (Object.keys(ppNoDef).length) para.pPr = ppNoDef;
      if (end && at(end, 'sz')) para.endSize = num(end, 'sz') / 100;
      paras.push(para);
    }
    // merge "\n" runs into breaks inside text
    for (const p of paras) p.runs = p.runs.filter((r) => r.text !== '' || r.field);
    void lvls;
    return paras;
  }

  // ---------------------------------------------------------------- geometry
  function parseCustGeom(cg) {
    const paths = [];
    for (const p of kids(kid(cg, 'pathLst'), 'path')) {
      const cmds = [];
      const P = (n) => [num(n, 'x', 0), num(n, 'y', 0)];
      for (const c of p.children) {
        const pts = kids(c, 'pt').map(P);
        if (c.localName === 'moveTo') cmds.push({ t: 'M', pts });
        else if (c.localName === 'lnTo') cmds.push({ t: 'L', pts });
        else if (c.localName === 'cubicBezTo') cmds.push({ t: 'C', pts });
        else if (c.localName === 'quadBezTo') cmds.push({ t: 'Q', pts });
        else if (c.localName === 'arcTo') cmds.push({ t: 'A', wR: num(c, 'wR', 0), hR: num(c, 'hR', 0), st: num(c, 'stAng', 0) / 60000, sw: num(c, 'swAng', 0) / 60000 });
        else if (c.localName === 'close') cmds.push({ t: 'Z' });
      }
      paths.push({ w: num(p, 'w', 0), h: num(p, 'h', 0), fill: at(p, 'fill') || 'norm', stroke: at(p, 'stroke') !== '0', cmds });
    }
    return paths;
  }
  function parseXfrm(x) {
    if (!x) return null;
    const off = kid(x, 'off'), ext = kid(x, 'ext');
    const o = { x: pt(at(off, 'x')) || 0, y: pt(at(off, 'y')) || 0, w: pt(at(ext, 'cx')) || 0, h: pt(at(ext, 'cy')) || 0, rot: num(x, 'rot', 0) / 60000, flipH: at(x, 'flipH') === '1', flipV: at(x, 'flipV') === '1' };
    const choff = kid(x, 'chOff'), chext = kid(x, 'chExt');
    if (choff) { o.chX = pt(at(choff, 'x')); o.chY = pt(at(choff, 'y')); o.chW = pt(at(chext, 'cx')); o.chH = pt(at(chext, 'cy')); }
    if (!off) { o.x = null; o.y = null; }
    return o;
  }

  // ---------------------------------------------------------------- placeholder inheritance
  function phInfo(n) {
    const nv = [...n.children].find((c) => /^nv/.test(c.localName));
    const ph = nv && path(nv, 'nvPr', 'ph');
    if (!ph) return null;
    return { type: at(ph, 'type') || 'body', idx: at(ph, 'idx') };
  }
  function findPh(tree, info) {
    if (!tree || !info) return null;
    const shapes = desc(tree, 'sp');
    const typeOf = (s) => phInfo(s);
    let m = null;
    if (info.idx != null) m = shapes.find((s) => { const p = typeOf(s); return p && p.idx === info.idx && (info.type === 'body' || p.type === info.type || !p.type || info.type === 'obj'); });
    if (!m) {
      const want = info.type === 'ctrTitle' ? ['ctrTitle', 'title'] : info.type === 'subTitle' ? ['subTitle', 'body'] : info.type === 'obj' ? ['obj', 'body'] : [info.type];
      for (const w of want) { m = shapes.find((s) => typeOf(s)?.type === w); if (m) break; }
    }
    if (!m && info.idx != null) m = shapes.find((s) => typeOf(s)?.idx === info.idx);
    return m;
  }

  // ---------------------------------------------------------------- theme
  async function parseTheme(r, file, pres) {
    const x = await r.xml(file);
    const theme = { name: 'Imported Theme', colors: {}, fonts: { major: 'Aptos Display', minor: 'Aptos' }, fillStyles: [], lineStyles: [], bgStyles: [] };
    if (!x) return GP.makeTheme(GP.THEMES[0]);
    theme.name = at(x, 'name') || theme.name;
    const te = kid(x, 'themeElements');
    const cs = kid(te, 'clrScheme');
    for (const c of cs ? cs.children : []) { const col = parseColor(c); theme.colors[c.localName] = typeof col === 'string' ? col : col?.c || '#000000'; }
    const fs = kid(te, 'fontScheme');
    const mj = path(fs, 'majorFont', 'latin'), mn = path(fs, 'minorFont', 'latin');
    if (mj) theme.fonts.major = at(mj, 'typeface'); if (mn) theme.fonts.minor = at(mn, 'typeface');
    const fm = kid(te, 'fmtScheme');
    const ctx = { r, rels: await r.rels(file), pres, theme };
    for (const f of kid(fm, 'fillStyleLst')?.children || []) { const wrap = { children: [f] }; theme.fillStyles.push(await parseFill(wrap, ctx)); }
    for (const l of kids(kid(fm, 'lnStyleLst'), 'ln')) theme.lineStyles.push(parseLine(l));
    for (const f of kid(fm, 'bgFillStyleLst')?.children || []) { const wrap = { children: [f] }; theme.bgStyles.push(await parseFill(wrap, ctx)); }
    for (const k of Object.keys(GP.THEMES[0].colors)) if (!theme.colors[k]) theme.colors[k] = GP.THEMES[0].colors[k];
    return theme;
  }

  // ---------------------------------------------------------------- shapes
  class ShapeParser {
    constructor(r, pres, theme) { this.r = r; this.pres = pres; this.theme = theme; }

    async background(cSld, ctx) {
      const bg = kid(cSld, 'bg'); if (!bg) return null;
      const bgPr = kid(bg, 'bgPr');
      if (bgPr) return (await parseFill(bgPr, ctx)) || null;
      const ref = kid(bg, 'bgRef');
      if (ref) {
        const idx = num(ref, 'idx', 0); const col = parseColor(ref);
        let tmpl = idx >= 1001 ? this.theme.bgStyles[idx - 1001] : this.theme.fillStyles[idx - 1];
        if (!tmpl) return { type: 'solid', color: col || '#FFFFFF' };
        return withPh(tmpl, col);
      }
      return null;
    }

    // master/layout chain for text styles
    levelsFor(info, chain, ownLst, fontRefColor, ctx) {
      const kind = !info ? 'other' : ['title', 'ctrTitle'].includes(info.type) ? 'title' : ['body', 'subTitle', 'obj', 'tbl', 'chart', 'dgm', 'media', 'clipArt', 'pic'].includes(info.type) ? 'body' : 'other';
      const base = chain.txStyles?.[kind] || [];
      const out = [];
      for (let i = 0; i < 9; i++) {
        let l = { size: 18, color: { s: 'tx1' }, font: kind === 'title' ? '+mj-lt' : '+mn-lt', align: 'l', marL: 0, indent: 0, bullet: null, lnSpc: 1 };
        if (chain.defaults?.[i]) l = mergeLvl(l, chain.defaults[i]);
        if (base[i]) l = mergeLvl(l, base[i]);
        if (fontRefColor) l.color = fontRefColor;
        for (const lst of [chain.masterLst, chain.layoutLst, ownLst]) if (lst?.[i]) l = mergeLvl(l, lst[i]);
        out.push(l);
      }
      void ctx;
      return out;
    }

    async shapes(tree, ctx, chain, opts = {}) {
      const out = [];
      for (const n of unwrapAC(tree)) {
        try {
          const ln = n.localName;
          if (ln === 'sp' || ln === 'cxnSp') { const e = await this.sp(n, ctx, chain, opts); if (e) out.push(e); }
          else if (ln === 'pic') { const e = await this.pic(n, ctx, chain, opts); if (e) out.push(e); }
          else if (ln === 'grpSp') out.push(...(await this.group(n, ctx, chain, opts)));
          else if (ln === 'graphicFrame') out.push(...(await this.frame(n, ctx, chain, opts)));
          else if (ln === 'contentPart') { /* ink: unsupported binary-ish, skip */ }
        } catch (e) { this.r.warnings.push(`Shape skipped: ${e.message}`); }
      }
      return out;
    }

    nv(n) {
      const nv = [...n.children].find((c) => /^nv/.test(c.localName));
      const c = kid(nv, 'cNvPr');
      return { spid: at(c, 'id'), name: at(c, 'name') || '', descr: at(c, 'descr') || '', hidden: at(c, 'hidden') === '1', link: c && kid(c, 'hlinkClick') };
    }

    async sp(n, ctx, chain, opts) {
      const info = phInfo(n);
      if (opts.skipPh && info) return null;
      const meta = this.nv(n);
      const spPr = kid(n, 'spPr');
      const lph = info && chain.layoutTree ? findPh(chain.layoutTree, info) : null;
      const mph = info && chain.masterTree ? findPh(chain.masterTree, info.type === 'body' && !lph ? info : (lph ? phInfo(lph) : info)) : null;
      let xf = parseXfrm(kid(spPr, 'xfrm'));
      if (!xf || xf.x == null) xf = parseXfrm(kid(kid(lph, 'spPr'), 'xfrm')) || parseXfrm(kid(kid(mph, 'spPr'), 'xfrm')) || xf;
      if (!xf) xf = { x: 0, y: 0, w: 100, h: 50, rot: 0 };
      const el = { id: GP.uid(), type: 'shape', name: meta.name, x: xf.x, y: xf.y, w: xf.w, h: xf.h, rot: xf.rot || 0, geom: 'rect' };
      if (xf.flipH) el.flipH = true; if (xf.flipV) el.flipV = true;
      if (meta.descr) el.alt = meta.descr;
      if (meta.hidden) el.hidden = true;
      // geometry
      const pg = kid(spPr, 'prstGeom'); const cg = kid(spPr, 'custGeom');
      if (pg) {
        el.geom = at(pg, 'prst') || 'rect';
        const av = kids(kid(pg, 'avLst'), 'gd');
        if (av.length) el.adj = av.map((g) => Number((at(g, 'fmla') || 'val 0').split(' ')[1]));
      } else if (cg) { el.geom = 'cust'; el.cust = parseCustGeom(cg); }
      else if (lph || mph) el.geom = 'rect';
      // style references
      const style = kid(n, 'style');
      let fill, line, fontRefColor = null;
      if (style) {
        const fr = kid(style, 'fillRef'), lr = kid(style, 'lnRef'), fo = kid(style, 'fontRef'), er = kid(style, 'effectRef');
        const fi = num(fr, 'idx', 0), li = num(lr, 'idx', 0);
        if (fi > 0) fill = withPh(fi >= 1001 ? this.theme.bgStyles[fi - 1001] : this.theme.fillStyles[fi - 1], parseColor(fr));
        if (li > 0) line = withPh(this.theme.lineStyles[li - 1], parseColor(lr));
        if (li > 0 && line && !line.color && parseColor(lr)) line.color = parseColor(lr);
        if (fo) fontRefColor = parseColor(fo);
        if (num(er, 'idx', 0) > 1) el.effects = { shadow: { blur: 4, dist: 2, dir: 90, color: { c: '#000000', mods: { alpha: 0.3 } } } };
      }
      const ownFill = await parseFill(spPr, ctx);
      if (ownFill !== undefined) fill = ownFill;
      const ownLine = parseLine(kid(spPr, 'ln'));
      if (ownLine) line = ownLine.type === 'none' ? { type: 'none' } : { ...(line || {}), ...ownLine };
      if (fill === undefined && (lph || mph)) {
        const lf = await parseFill(kid(lph, 'spPr'), ctx) ?? await parseFill(kid(mph, 'spPr'), ctx);
        if (lf) fill = lf;
      }
      el.fill = fill && fill.type !== 'none' ? fill : null;
      el.line = line && line.type !== 'none' && line.color ? { width: 0.75, ...line } : null;
      if (n.localName === 'cxnSp' && !el.line) el.line = { width: 0.75, color: { s: 'tx1' } };
      const eff = parseEffects(kid(spPr, 'effectLst')); if (eff) el.effects = eff;
      if (meta.link) { const rel = ctx.rels[at(meta.link, 'r:id')]; if (rel?.external) el.link = rel.target; }
      // text
      const tb = kid(n, 'txBody');
      const lTb = kid(lph, 'txBody'), mTb = kid(mph, 'txBody');
      if (tb || info) {
        const body = { ...parseBodyPr(kid(mTb, 'bodyPr')), ...parseBodyPr(kid(lTb, 'bodyPr')), ...parseBodyPr(kid(tb, 'bodyPr')) };
        if (kid(tb, 'bodyPr') && !path(tb, 'bodyPr', 'normAutofit') && !path(tb, 'bodyPr', 'spAutoFit') && path(tb, 'bodyPr', 'noAutofit')) body.autofit = null;
        const lvChain = { ...chain, masterLst: parseLstStyle(kid(mTb, 'lstStyle'), ctx), layoutLst: parseLstStyle(kid(lTb, 'lstStyle'), ctx) };
        if (!info) { lvChain.masterLst = null; lvChain.layoutLst = null; }
        const lvls = this.levelsFor(info, lvChain, parseLstStyle(kid(tb, 'lstStyle'), ctx), fontRefColor, ctx);
        const paras = tb ? await parseTxBody(tb, ctx, lvls) : [{ runs: [] }];
        el.text = { anchor: body.anchor || (info && ['ctrTitle'].includes(info.type) ? 'b' : 't'), wrap: body.wrap !== false, autofit: body.autofit || null, insets: { l: 7.2, t: 3.6, r: 7.2, b: 3.6, ...(body.insets || {}) }, lvls, paras };
        if (body.vert) el.text.vert = body.vert;
        if (body.cols) { el.text.cols = body.cols; el.text.colSpc = body.colSpc; }
        if (!tb && !info) delete el.text;
      }
      if (info) {
        el.ph = { type: info.type, idx: info.idx };
        if (opts.layoutMode) return null;
      }
      if (meta.spid) ctx.idMap[meta.spid] = el.id;
      return el;
    }

    async pic(n, ctx, chain, opts) {
      const meta = this.nv(n);
      const spPr = kid(n, 'spPr');
      const info = phInfo(n);
      let xf = parseXfrm(kid(spPr, 'xfrm'));
      if ((!xf || xf.x == null) && info) { const lph = findPh(chain.layoutTree, info); xf = parseXfrm(path(lph, 'spPr', 'xfrm')) || xf; }
      if (!xf) return null;
      const bf = kid(n, 'blipFill'); const blip = kid(bf, 'blip');
      let rid = at(blip, 'r:embed');
      // prefer SVG version if present
      const svg = blip && desc(blip, 'svgBlip')[0]; if (svg && at(svg, 'r:embed')) rid = at(svg, 'r:embed');
      const rel = ctx.rels[rid];
      let mediaId = rel && !rel.external ? await this.r.mediaId(this.pres, rel.target) : null;
      if (mediaId && /x-emf|x-wmf|tiff/.test(this.pres.media[mediaId].mime)) {
        const pngRel = ctx.rels[at(blip, 'r:embed')];
        if (pngRel && pngRel !== rel) mediaId = await this.r.mediaId(this.pres, pngRel.target);
        if (/x-emf|x-wmf|tiff/.test(this.pres.media[mediaId]?.mime || '')) { this.r.warnings.push('Some pictures use EMF/WMF/TIFF formats that cannot be displayed.'); mediaId = GP.addMedia(this.pres, placeholderImg(), 'image/svg+xml'); }
      }
      const el = { id: GP.uid(), type: 'image', name: meta.name, x: xf.x, y: xf.y, w: xf.w, h: xf.h, rot: xf.rot || 0, mediaId };
      if (xf.flipH) el.flipH = true; if (xf.flipV) el.flipV = true;
      if (meta.descr) el.alt = meta.descr;
      const sr = kid(bf, 'srcRect');
      if (sr) { const c = (a) => num(sr, a, 0) / 100000; el.crop = { l: c('l'), t: c('t'), r: c('r'), b: c('b') }; }
      const pg = kid(spPr, 'prstGeom'); if (pg && at(pg, 'prst') !== 'rect') el.geom = at(pg, 'prst');
      const lnn = parseLine(kid(spPr, 'ln')); if (lnn && lnn.type !== 'none' && lnn.color) el.line = { width: 0.75, ...lnn };
      const eff = parseEffects(kid(spPr, 'effectLst')); if (eff) el.effects = eff;
      const amt = blip && kid(blip, 'alphaModFix'); if (amt) el.imgFx = { alpha: num(amt, 'amt', 100000) / 100000 };
      if (blip && kid(blip, 'grayscl')) el.imgFx = { ...(el.imgFx || {}), gray: true };
      // media (video/audio)
      const nvPr = path([...n.children].find((c) => c.localName === 'nvPicPr'), 'nvPr');
      const vf = kid(nvPr, 'videoFile'), af = kid(nvPr, 'audioFile');
      const p14 = nvPr && desc(nvPr, 'media')[0];
      if (vf || af) {
        const mrel = (p14 && ctx.rels[at(p14, 'r:embed')]) || ctx.rels[at(vf || af, 'r:link')];
        if (mrel && !mrel.external) {
          const mid = await this.r.mediaId(this.pres, mrel.target);
          return { id: el.id, type: 'media', kind: vf ? 'video' : 'audio', name: meta.name, x: el.x, y: el.y, w: el.w, h: el.h, rot: el.rot, mediaId: mid, posterId: mediaId };
        }
      }
      if (meta.spid) ctx.idMap[meta.spid] = el.id;
      void opts;
      return el;
    }

    async group(n, ctx, chain, opts) {
      const xf = parseXfrm(kid(kid(n, 'grpSpPr'), 'xfrm'));
      const grpFill = await parseFill(kid(n, 'grpSpPr'), ctx);
      const children = await this.shapes(n, { ...ctx, grpFill }, chain, opts);
      if (!xf) return children;
      const sx = xf.chW ? xf.w / xf.chW : 1, sy = xf.chH ? xf.h / xf.chH : 1;
      const gid = GP.uid('g');
      const gcx = xf.x + xf.w / 2, gcy = xf.y + xf.h / 2;
      const rot = (xf.rot || 0) * Math.PI / 180;
      for (const c of children) {
        c.x = xf.x + (c.x - (xf.chX || 0)) * sx; c.y = xf.y + (c.y - (xf.chY || 0)) * sy;
        c.w *= sx; c.h *= sy;
        if (c.type === 'shape' && c.text && Math.abs(sy - 1) > 0.01) {
          // scale text inside scaled groups (PowerPoint keeps font size; slight scaling looks closer for big shrinks)
        }
        if (xf.flipH) { c.x = 2 * gcx - c.x - c.w; c.flipH = !c.flipH; }
        if (xf.flipV) { c.y = 2 * gcy - c.y - c.h; c.flipV = !c.flipV; }
        if (rot) {
          const cx = c.x + c.w / 2 - gcx, cy = c.y + c.h / 2 - gcy;
          const nx = cx * Math.cos(rot) - cy * Math.sin(rot), ny = cx * Math.sin(rot) + cy * Math.cos(rot);
          c.x = gcx + nx - c.w / 2; c.y = gcy + ny - c.h / 2; c.rot = ((c.rot || 0) + xf.rot) % 360;
        }
        c.group = c.group || gid;
      }
      return children;
    }

    async frame(n, ctx, chain, opts) {
      const meta = this.nv(n);
      const xf = parseXfrm(kid(n, 'xfrm')) || { x: 0, y: 0, w: 200, h: 100 };
      const gd = path(n, 'graphic', 'graphicData');
      const uri = at(gd, 'uri') || '';
      if (uri.endsWith('/table')) {
        const tbl = kid(gd, 'tbl');
        const el = await this.table(tbl, ctx, xf); el.name = meta.name;
        if (meta.spid) ctx.idMap[meta.spid] = el.id;
        return [el];
      }
      if (uri.endsWith('/chart')) {
        const c = kid(gd, 'chart'); const rel = ctx.rels[at(c, 'r:id')];
        const chart = rel ? await this.chart(rel.target) : null;
        const el = { id: GP.uid(), type: 'chart', name: meta.name, x: xf.x, y: xf.y, w: xf.w, h: xf.h, rot: 0, chart: chart || { kind: 'col', cats: [], series: [] } };
        if (meta.spid) ctx.idMap[meta.spid] = el.id;
        return [el];
      }
      if (uri.endsWith('/diagram')) {
        const drawRel = Object.values(ctx.rels).filter((r) => /diagramDrawing/.test(r.type));
        ctx.dgmIndex = (ctx.dgmIndex || 0);
        const rel = drawRel[ctx.dgmIndex++];
        if (rel) {
          const dx = await this.r.xml(rel.target);
          const tree = dx && desc(dx, 'spTree')[0];
          if (tree) {
            const dctx = { ...ctx, rels: await this.r.rels(rel.target), idMap: {} };
            const els = await this.shapes(tree, dctx, { ...chain, layoutTree: null, masterTree: null }, opts);
            const gid = GP.uid('g');
            els.forEach((e) => { e.group = gid; });
            if (meta.spid && els[0]) ctx.idMap[meta.spid] = els[0].id;
            return els;
          }
        }
      }
      // OLE objects & others: use fallback picture if any
      const pics = desc(n, 'pic');
      if (pics[0]) { const p = await this.pic(pics[0], ctx, chain, opts); if (p) { Object.assign(p, { x: xf.x, y: xf.y, w: xf.w, h: xf.h }); return [p]; } }
      return [];
    }

    async table(tbl, ctx, xf) {
      const cols = kids(kid(tbl, 'tblGrid'), 'gridCol').map((c) => pt(at(c, 'w')) || 50);
      const tp = kid(tbl, 'tblPr');
      const t = { cols, rows: [], firstRow: at(tp, 'firstRow') === '1', bandRow: at(tp, 'bandRow') === '1', lastRow: at(tp, 'lastRow') === '1', firstCol: at(tp, 'firstCol') === '1', style: 'medium2' };
      const sid = kid(tp, 'tableStyleId')?.textContent || '';
      t.styleId = sid;
      if (/5940675A-B579-460E-94D1-54222C63F5DA/i.test(sid)) t.style = 'none';
      for (const tr of kids(tbl, 'tr')) {
        const row = { h: pt(at(tr, 'h')) || 20, cells: [] };
        for (const tc of kids(tr, 'tc')) {
          const tcPr = kid(tc, 'tcPr');
          const lvls = this.levelsFor(null, {}, parseLstStyle(path(tc, 'txBody', 'lstStyle'), ctx), null, ctx);
          lvls.forEach((l) => { l.size = 18; delete l.colorExplicit; });
          const tb = kid(tc, 'txBody');
          const cell = { text: { lvls, paras: tb ? await parseTxBody(tb, ctx, lvls) : [{ runs: [] }] } };
          // text color inherited from table style unless runs override
          cell.text.lvls = cell.text.lvls.map((l) => { const o = { ...l }; delete o.color; return o; });
          if (at(tc, 'gridSpan')) cell.gridSpan = num(tc, 'gridSpan');
          if (at(tc, 'rowSpan')) cell.rowSpan = num(tc, 'rowSpan');
          if (at(tc, 'hMerge') === '1') cell.hMerge = true;
          if (at(tc, 'vMerge') === '1') cell.vMerge = true;
          if (tcPr) {
            const f = await parseFill(tcPr, ctx); if (f !== undefined) cell.fill = f.type === 'none' ? null : f;
            if (at(tcPr, 'anchor')) cell.anchor = at(tcPr, 'anchor');
            const m = {}; [['marL', 'l'], ['marR', 'r'], ['marT', 't'], ['marB', 'b']].forEach(([a, k]) => { if (at(tcPr, a) != null) m[k] = pt(at(tcPr, a)); });
            if (Object.keys(m).length) cell.mar = m;
            const b = {};
            [['lnL', 'l'], ['lnR', 'r'], ['lnT', 't'], ['lnB', 'b']].forEach(([a, k]) => { const ln = parseLine(kid(tcPr, a)); if (ln) b[k] = ln.type === 'none' ? null : { width: ln.width || 1, color: ln.color }; });
            if (Object.keys(b).length) cell.borders = b;
          }
          row.cells.push(cell);
        }
        t.rows.push(row);
      }
      return { id: GP.uid(), type: 'table', x: xf.x, y: xf.y, w: xf.w || cols.reduce((a, b) => a + b, 0), h: xf.h || t.rows.reduce((a, r) => a + r.h, 0), rot: 0, table: t };
    }

    async chart(file) {
      const x = await this.r.xml(file); if (!x) return null;
      const plot = desc(x, 'plotArea')[0]; if (!plot) return null;
      const types = { barChart: 'col', bar3DChart: 'col', lineChart: 'line', line3DChart: 'line', areaChart: 'line', pieChart: 'pie', pie3DChart: 'pie', doughnutChart: 'doughnut', scatterChart: 'line', radarChart: 'line' };
      const ch = [...plot.children].find((c) => types[c.localName]); if (!ch) return null;
      let kind = types[ch.localName];
      if (kind === 'col' && at(kid(ch, 'barDir'), 'val') === 'bar') kind = 'bar';
      const strPts = (n) => { const cache = n && (desc(n, 'strCache')[0] || desc(n, 'numCache')[0]); return cache ? kids(cache, 'pt').sort((a, b) => num(a, 'idx') - num(b, 'idx')).map((p) => kid(p, 'v')?.textContent ?? '') : []; };
      const series = kids(ch, 'ser').map((s) => {
        const sf = path(s, 'spPr', 'solidFill');
        return { name: strPts(kid(s, 'tx'))[0] || '', vals: strPts(kid(s, 'val') || kid(s, 'yVal')).map(Number), color: sf ? parseColor(sf) : null, pointColors: kids(s, 'dPt').map((d) => parseColor(path(d, 'spPr', 'solidFill'))) };
      });
      const firstSer = kids(ch, 'ser')[0];
      const cats = strPts(kid(firstSer, 'cat') || kid(firstSer, 'xVal'));
      const tEl = desc(x, 'title')[0];
      const title = tEl ? desc(tEl, 't').map((t) => t.textContent).join('') : '';
      return { kind, cats, series, title };
    }
  }

  // bake duotone / grayscale picture effects into a new bitmap
  async function recolor(pres, mediaId, cols) {
    try {
      const img = new Image(); img.src = pres.media[mediaId].url;
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
      const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, cv.width, cv.height); const p = d.data;
      const c1 = cols?.[0] ? GP.hex2rgb(cols[0]) : null, c2 = cols?.[1] ? GP.hex2rgb(cols[1]) : null;
      for (let i = 0; i < p.length; i += 4) {
        const L = (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114) / 255;
        if (c1 && c2) { p[i] = c1[0] + (c2[0] - c1[0]) * L; p[i + 1] = c1[1] + (c2[1] - c1[1]) * L; p[i + 2] = c1[2] + (c2[2] - c1[2]) * L; }
        else { p[i] = p[i + 1] = p[i + 2] = L * 255; }
      }
      g.putImageData(d, 0, 0);
      return GP.addMedia(pres, cv.toDataURL('image/jpeg', 0.92), 'image/jpeg');
    } catch { return mediaId; }
  }
  function placeholderImg() {
    return 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect width="200" height="120" fill="#eeeeee"/><text x="100" y="65" font-family="Arial" font-size="13" text-anchor="middle" fill="#888">Picture</text></svg>');
  }

  // ---------------------------------------------------------------- transitions & animations
  const TRANS_MAP = { fade: 'fade', push: 'push', wipe: 'wipe', split: 'split', cut: 'cut', randomBar: 'randomBars', circle: 'shape', diamond: 'shape', plus: 'shape', pull: 'uncover', cover: 'cover', zoom: 'zoom', newsflash: 'zoom', wheel: 'clock', wheelReverse: 'clock', wedge: 'clock', blinds: 'blinds', checker: 'checkerboard', dissolve: 'dissolve', strips: 'wipe', comb: 'comb', random: 'random',
    vortex: 'vortex', switch: 'switch', flip: 'flip', ripple: 'ripple', honeycomb: 'honeycomb', prism: 'cube', doors: 'doors', window: 'window', ferris: 'ferris', gallery: 'gallery', conveyor: 'conveyor', pan: 'pan', glitter: 'glitter', warp: 'zoom', flythrough: 'flythrough', flash: 'flash', shred: 'shred', reveal: 'reveal', morph: 'morph' };
  const P15 = { fallOver: 'fallOver', drape: 'drape', curtains: 'curtains', wind: 'wind', prestige: 'prestige', fracture: 'fracture', crush: 'crush', peelOff: 'peelOff', pageCurlDouble: 'pageCurl', pageCurlSingle: 'pageCurl', airplane: 'airplane', origami: 'origami' };
  function parseTransition(sld) {
    const tr = unwrapAC(sld, true).find((c) => c.localName === 'transition');
    if (!tr) return null;
    const spd = at(tr, 'spd');
    let dur = at(tr, 'p14:dur') ? Number(at(tr, 'p14:dur')) / 1000 : spd === 'slow' ? 1 : spd === 'med' ? 0.75 : 0.5;
    const out = { type: 'none', duration: dur };
    if (at(tr, 'advTm')) out.advanceAfter = Number(at(tr, 'advTm')) / 1000;
    if (at(tr, 'advClick') === '0') out.advanceOnClick = false;
    for (const c of tr.children) {
      if (c.localName === 'sndAc') continue;
      if (c.localName === 'prstTrans') { out.type = P15[at(c, 'prst')] || 'fade'; if (at(c, 'invX') === '1') out.dir = 'r'; }
      else if (TRANS_MAP[c.localName]) {
        out.type = TRANS_MAP[c.localName];
        const d = at(c, 'dir'); if (d) out.dir = d;
        if (c.localName === 'split') out.dir = `${at(c, 'orient') === 'vert' ? 'v' : 'h'}${at(c, 'dir') === 'in' ? 'in' : 'out'}`;
        if (c.localName === 'fade' && at(c, 'thruBlk') === '1') out.dir = 'black';
        if (c.localName === 'circle' || c.localName === 'diamond' || c.localName === 'plus') out.dir = c.localName;
      }
      if (out.type !== 'none') break;
    }
    if (!tr.children.length || (out.type === 'none' && !tr.children.length)) out.type = 'none';
    return out;
  }
  const ENTR = { 1: 'appear', 2: 'flyIn', 3: 'blinds', 4: 'box', 5: 'checkerboard', 6: 'shape', 8: 'shape', 9: 'dissolve', 10: 'fade', 12: 'peek', 13: 'shape', 14: 'randomBars', 15: 'spiral', 16: 'split', 17: 'stretch', 18: 'strips', 19: 'swivel', 20: 'wedge', 21: 'wheel', 22: 'wipe', 23: 'zoom', 24: 'random', 25: 'boomerang', 26: 'bounce', 30: 'flip', 31: 'growTurn', 37: 'rise', 42: 'floatIn', 47: 'floatIn', 52: 'thread', 53: 'zoom', 55: 'fadedZoom', 56: 'growTurn' };
  const EMPH = { 1: 'fillColor', 2: 'fontColor', 3: 'fontColor', 4: 'pulse', 5: 'brushColor', 6: 'growShrink', 7: 'lineColor', 8: 'spin', 9: 'transparency', 10: 'boldFlash', 14: 'pulse', 15: 'boldReveal', 16: 'teeter', 19: 'colorPulse', 21: 'complementary', 24: 'desaturate', 25: 'darken', 26: 'pulse', 27: 'colorPulse', 28: 'underline', 30: 'lighten', 32: 'teeter', 34: 'wave', 35: 'pulse', 36: 'wave' };
  const DIR = { 1: 'top', 2: 'right', 3: 'topRight', 4: 'bottom', 6: 'bottomRight', 8: 'left', 9: 'topLeft', 12: 'bottomLeft', 16: 'in', 32: 'out', 5: 'v', 10: 'h', 21: 'vin', 26: 'hin', 37: 'vout', 42: 'hout' };
  function parseTiming(sld, idMap) {
    const timing = kid(sld, 'timing'); if (!timing) return [];
    const anims = [];
    for (const ctn of desc(timing, 'cTn')) {
      const cls = at(ctn, 'presetClass'); if (!cls || !['entr', 'exit', 'emph', 'path'].includes(cls)) continue;
      const pid = num(ctn, 'presetID', 0); const sub = num(ctn, 'presetSubtype', 0);
      const node = at(ctn, 'nodeType') || 'clickEffect';
      const tgt = desc(ctn, 'spTgt')[0]; const spid = at(tgt, 'spid');
      const elId = idMap[spid]; if (!elId) continue;
      let dur = 0.5;
      const beh = desc(ctn, 'cTn').find((c) => at(c, 'dur') && at(c, 'dur') !== 'indefinite');
      if (beh) dur = Number(at(beh, 'dur')) / 1000;
      const stc = kid(ctn, 'stCondLst'); const cond = kid(stc, 'cond'); const delay = cond && at(cond, 'delay') && at(cond, 'delay') !== 'indefinite' ? Number(at(cond, 'delay')) / 1000 : 0;
      let effect;
      if (cls === 'entr') effect = ENTR[pid] || 'fade';
      else if (cls === 'exit') effect = pid === 1 ? 'disappear' : (ENTR[pid] || 'fade') + 'Out';
      else if (cls === 'emph') effect = EMPH[pid] || 'pulse';
      else effect = 'path';
      const a = { id: GP.uid('a'), elId, cls, effect, trigger: node === 'withEffect' ? 'with' : node === 'afterEffect' ? 'after' : 'click', duration: dur, delay };
      if (DIR[sub]) a.dir = DIR[sub];
      if (cls === 'path') { const m = desc(ctn, 'animMotion')[0]; a.path = at(m, 'path') || 'M 0 0 L 0.25 0 E'; }
      if (cls === 'emph' && effect === 'spin') { const r = desc(ctn, 'animRot')[0]; a.amount = r ? Number(at(r, 'by')) / 60000 : 360; }
      if (cls === 'emph' && effect === 'growShrink') { const s = desc(ctn, 'animScale')[0]; const by = kid(s, 'by'); a.amount = by ? num(by, 'x', 150000) / 100000 : 1.5; }
      const rep = at(ctn, 'repeatCount'); if (rep && rep !== 'indefinite') a.repeat = Number(rep) / 1000;
      anims.push(a);
    }
    return anims;
  }

  // ---------------------------------------------------------------- main
  GP.importPptx = async function (buf, name) {
    const zip = await JSZip.loadAsync(buf);
    const r = new Reader(zip);
    const presFile = 'ppt/presentation.xml';
    const px = await r.xml(presFile);
    if (!px) throw new Error('This file is not a valid PowerPoint presentation.');
    const prels = await r.rels(presFile);
    const sz = kid(px, 'sldSz');
    const pres = { width: pt(at(sz, 'cx')) || 960, height: pt(at(sz, 'cy')) || 540, media: {}, slides: [], sections: [], props: { title: name || '' }, themeId: 'imported' };
    // default text style
    const defaults = parseLstStyle(kid(px, 'defaultTextStyle'), null);
    // first master theme
    const slideIds = kids(kid(px, 'sldIdLst'), 'sldId').map((s) => prels[at(s, 'r:id')]?.target).filter(Boolean);
    const masterFiles = kids(kid(px, 'sldMasterIdLst'), 'sldMasterId').map((s) => prels[at(s, 'r:id')]?.target).filter(Boolean);
    const firstMasterRels = masterFiles[0] ? await r.rels(masterFiles[0]) : {};
    const themeFile = Object.values(firstMasterRels).find((x) => /\/theme$/.test(x.type))?.target || Object.values(prels).find((x) => /\/theme$/.test(x.type))?.target;
    const theme = await parseTheme(r, themeFile, pres);
    pres.theme = theme;
    // slide master color map (e.g. dark decks map bg1->dk1, tx1->lt1)
    const mx0 = masterFiles[0] ? await r.xml(masterFiles[0]) : null;
    const cm = mx0 && kid(mx0, 'clrMap');
    if (cm) {
      const map = {};
      for (const k of ['bg1', 'tx1', 'bg2', 'tx2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink']) { const v = at(cm, k); if (v && v !== k) map[k] = v; }
      const def = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' };
      if (Object.entries(map).some(([k, v]) => def[k] !== v)) theme.clrMap = { ...def, ...map };
    }
    const sp = new ShapeParser(r, pres, theme);
    // sections
    const secLst = desc(px, 'sectionLst')[0];
    if (secLst) {
      const idToIndex = {}; kids(kid(px, 'sldIdLst'), 'sldId').forEach((s, i) => { idToIndex[at(s, 'id')] = i; });
      for (const s of kids(secLst, 'section')) {
        const first = desc(s, 'sldId')[0];
        if (first) pres.sections.push({ name: at(s, 'name'), start: idToIndex[at(first, 'id')] ?? 0 });
      }
    }
    const layoutCache = {};
    async function layoutInfo(layoutFile) {
      if (layoutCache[layoutFile]) return layoutCache[layoutFile];
      const lx = await r.xml(layoutFile); const lrels = await r.rels(layoutFile);
      const masterFile = Object.values(lrels).find((x) => /slideMaster$/.test(x.type))?.target;
      const mx = masterFile ? await r.xml(masterFile) : null; const mrels = masterFile ? await r.rels(masterFile) : {};
      const ts = kid(mx, 'txStyles');
      const txStyles = { title: parseLstStyle(kid(ts, 'titleStyle')), body: parseLstStyle(kid(ts, 'bodyStyle')), other: parseLstStyle(kid(ts, 'otherStyle')) };
      const chainBase = { txStyles, defaults, masterTree: mx && path(mx, 'cSld', 'spTree'), layoutTree: lx && path(lx, 'cSld', 'spTree') };
      const mctx = { r, rels: mrels, pres, idMap: {} }; const lctx = { r, rels: lrels, pres, idMap: {} };
      const showMaster = at(lx, 'showMasterSp') !== '0';
      const masterEls = showMaster && mx ? await sp.shapes(path(mx, 'cSld', 'spTree'), mctx, { txStyles, defaults }, { skipPh: true }) : [];
      const layoutEls = lx ? await sp.shapes(path(lx, 'cSld', 'spTree'), lctx, { ...chainBase, layoutTree: null }, { skipPh: true }) : [];
      const bg = (lx && await sp.background(kid(lx, 'cSld'), lctx)) || (mx && await sp.background(kid(mx, 'cSld'), mctx)) || null;
      const info = { chainBase, decor: [...masterEls, ...layoutEls].map((e) => ({ ...e, locked: true })), bg, type: at(lx, 'type') || 'obj', name: path(lx, 'cSld') ? at(kid(lx, 'cSld'), 'name') : '', masterEls, layoutEls };
      layoutCache[layoutFile] = info;
      return info;
    }
    const LAYOUT_IDS = { title: 'title', obj: 'obj', secHead: 'secHead', twoObj: 'twoObj', twoTxTwoObj: 'twoTxTwoObj', titleOnly: 'titleOnly', blank: 'blank', objTx: 'objTx', picTx: 'picTx', tx: 'obj', cust: 'obj' };
    for (const file of slideIds) {
      try {
        const sx = await r.xml(file); if (!sx) continue;
        const srels = await r.rels(file);
        const layoutFile = Object.values(srels).find((x) => /slideLayout$/.test(x.type))?.target;
        const li = layoutFile ? await layoutInfo(layoutFile) : { chainBase: { defaults }, decor: [], bg: null, type: 'obj' };
        const ctx = { r, rels: srels, pres, idMap: {} };
        const cSld = kid(sx, 'cSld');
        const elements = await sp.shapes(path(cSld, 'spTree'), ctx, li.chainBase, {});
        const slide = { id: GP.uid('s'), layout: LAYOUT_IDS[li.type] || 'obj', layoutName: li.name, elements, bg: await sp.background(cSld, ctx), layoutBg: li.bg || { type: 'solid', color: { s: 'bg1' } }, layoutEls: at(sx, 'showMasterSp') === '0' ? [] : li.decor, transition: parseTransition(sx), animations: parseTiming(sx, ctx.idMap), notes: '', hidden: at(sx, 'show') === '0', comments: [] };
        // notes
        const nrel = Object.values(srels).find((x) => /notesSlide$/.test(x.type));
        if (nrel) {
          const nx = await r.xml(nrel.target);
          const body = nx && desc(nx, 'sp').find((s) => phInfo(s)?.type === 'body');
          if (body) slide.notes = kids(kid(body, 'txBody'), 'p').map((p) => desc(p, 't').map((t) => t.textContent).join('')).join('\n').trim();
        }
        pres.slides.push(slide);
      } catch (e) {
        r.warnings.push(`Slide ${pres.slides.length + 1} could not be fully read: ${e.message}`);
      }
    }
    if (!pres.slides.length) pres.slides.push({ id: GP.uid('s'), layout: 'blank', elements: [], bg: null, transition: null, animations: [], notes: '', comments: [] });
    // core props
    const core = await r.xml('docProps/core.xml');
    if (core) { pres.props.title = desc(core, 'title')[0]?.textContent || pres.props.title; pres.props.author = desc(core, 'creator')[0]?.textContent || ''; }
    pres.warnings = [...new Set(r.warnings)];
    return pres;
  };
})(window.GP);
