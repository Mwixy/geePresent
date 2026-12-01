'use strict';
/* geePresent — renders slides & elements to DOM (units: points) */
(function (GP) {
  const esc = GP.esc;
  let gid = 0;
  const nid = (p) => `${p}${++gid}`;

  // ---------------------------------------------------------------- fills
  function svgFill(fill, theme, defs, w, h, pres, phClr) {
    if (!fill || fill.type === 'none') return 'none';
    if (fill.type === 'solid') {
      const a = GP.colorAlpha(fill.color);
      return a < 1 ? `${GP.colorHex(fill.color, theme, phClr)}" fill-opacity="${a}` : GP.colorHex(fill.color, theme, phClr);
    }
    if (fill.type === 'grad') {
      const id = nid('g');
      const stops = (fill.stops || []).map((s) => `<stop offset="${(s.pos * 100).toFixed(1)}%" stop-color="${GP.colorHex(s.color, theme, phClr)}" stop-opacity="${GP.colorAlpha(s.color)}"/>`).join('');
      if (fill.path) defs.push(`<radialGradient id="${id}" cx="50%" cy="50%" r="70%">${stops}</radialGradient>`);
      else {
        const a = ((fill.angle || 0) * Math.PI) / 180;
        // gradient vector across the bounding box (scaled by aspect like OOXML "scaled")
        const dx = Math.cos(a) * 0.5, dy = Math.sin(a) * 0.5;
        defs.push(`<linearGradient id="${id}" x1="${0.5 - dx}" y1="${0.5 - dy}" x2="${0.5 + dx}" y2="${0.5 + dy}">${stops}</linearGradient>`);
      }
      return `url(#${id})`;
    }
    if (fill.type === 'image') {
      const id = nid('p');
      const url = GP.mediaUrl(pres, fill.mediaId);
      if (fill.tile) defs.push(`<pattern id="${id}" patternUnits="userSpaceOnUse" width="${fill.tw || 64}" height="${fill.th || 64}"><image href="${url}" width="${fill.tw || 64}" height="${fill.th || 64}"/></pattern>`);
      else defs.push(`<pattern id="${id}" patternUnits="objectBoundingBox" width="1" height="1"><image href="${url}" width="${w}" height="${h}" preserveAspectRatio="${fill.stretch === false ? 'xMidYMid slice' : 'none'}" opacity="${fill.alpha ?? 1}"/></pattern>`);
      return `url(#${id})`;
    }
    if (fill.type === 'pattern') return GP.colorHex(fill.fg || fill.color, theme, phClr);
    return 'none';
  }
  GP.cssFill = function (fill, theme, pres) {
    if (!fill || fill.type === 'none') return 'transparent';
    if (fill.type === 'solid') return GP.css(fill.color, theme);
    if (fill.type === 'grad') {
      const stops = fill.stops.map((s) => `${GP.css(s.color, theme)} ${(s.pos * 100).toFixed(1)}%`).join(',');
      return fill.path ? `radial-gradient(circle, ${stops})` : `linear-gradient(${(fill.angle || 0) + 90}deg, ${stops})`;
    }
    if (fill.type === 'image') return `center / ${fill.tile ? 'auto' : '100% 100%'} ${fill.tile ? 'repeat' : 'no-repeat'} url("${GP.mediaUrl(pres, fill.mediaId)}")`;
    if (fill.type === 'pattern') return GP.css(fill.fg || fill.color, theme);
    return 'transparent';
  };

  const DASH = { dash: [4, 3], sysDash: [3, 1], sysDot: [1, 1], dot: [1, 2], lgDash: [8, 3], dashDot: [4, 3, 1, 3], lgDashDot: [8, 3, 1, 3], lgDashDotDot: [8, 3, 1, 3, 1, 3], sysDashDot: [3, 1, 1, 1], sysDashDotDot: [3, 1, 1, 1, 1, 1] };
  function strokeAttrs(line, theme, defs, phClr) {
    if (!line || line.type === 'none' || !line.color) return { attr: 'stroke="none"', width: 0 };
    const w = line.width ?? 0.75;
    const col = GP.colorHex(line.color, theme, phClr);
    let s = `stroke="${col}" stroke-width="${w}" stroke-opacity="${GP.colorAlpha(line.color)}" stroke-linejoin="${line.join || 'round'}" stroke-linecap="${line.cap === 'rnd' ? 'round' : line.cap === 'sq' ? 'square' : 'butt'}"`;
    if (line.dash && DASH[line.dash]) s += ` stroke-dasharray="${DASH[line.dash].map((v) => v * Math.max(w, 1)).join(' ')}"`;
    const marker = (end, kind) => {
      if (!kind || kind === 'none') return '';
      const id = nid('m');
      const shapes = { triangle: 'M0,0 L10,5 L0,10 Z', arrow: 'M0,0 L10,5 L0,10', stealth: 'M0,0 L10,5 L0,10 L3,5 Z', diamond: 'M0,5 L5,0 L10,5 L5,10 Z', oval: 'M5,0 A5,5 0 1,1 5,10 A5,5 0 1,1 5,0' };
      const open = kind === 'arrow';
      defs.push(`<marker id="${id}" viewBox="0 0 10 10" refX="${kind === 'oval' || kind === 'diamond' ? 5 : 9}" refY="5" markerWidth="${3.2}" markerHeight="${3.2}" orient="${end === 'start' ? 'auto-start-reverse' : 'auto'}"><path d="${shapes[kind] || shapes.triangle}" fill="${open ? 'none' : col}" stroke="${col}" stroke-width="${open ? 1.6 : 0}"/></marker>`);
      return ` marker-${end}="url(#${id})"`;
    };
    s += marker('start', line.head) + marker('end', line.tail);
    return { attr: s, width: w };
  }

  function effectsCss(eff, theme) {
    if (!eff) return '';
    const parts = [];
    if (eff.shadow) {
      const s = eff.shadow; const a = ((s.dir || 45) * Math.PI) / 180; const d = s.dist ?? 3;
      parts.push(`drop-shadow(${(Math.cos(a) * d).toFixed(1)}pt ${(Math.sin(a) * d).toFixed(1)}pt ${(s.blur ?? 4) / 2}pt ${GP.css(s.color || { c: '#000000', mods: { alpha: 0.4 } }, theme)})`);
    }
    if (eff.glow) parts.push(`drop-shadow(0 0 ${eff.glow.rad || 5}pt ${GP.css(eff.glow.color, theme)})`);
    if (eff.softEdge) parts.push(`blur(${Math.min(eff.softEdge / 6, 4)}pt)`);
    return parts.length ? `filter:${parts.join(' ')};` : '';
  }

  // ---------------------------------------------------------------- text
  const ROMAN = (n) => { const m = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = ''; for (const [v, r] of m) while (n >= v) { s += r; n -= v; } return s; };
  const ALPHA = (n) => { let s = ''; while (n > 0) { n--; s = String.fromCharCode(97 + (n % 26)) + s; n = Math.floor(n / 26); } return s; };
  function autoNum(scheme, n) {
    const s = scheme || 'arabicPeriod';
    let v = s.startsWith('roman') ? ROMAN(n) : s.startsWith('alpha') ? ALPHA(n) : String(n);
    if (/Uc/.test(s)) v = v.toUpperCase(); else if (/Lc/.test(s)) v = v.toLowerCase();
    if (s.endsWith('ParenBoth')) return `(${v})`;
    if (s.endsWith('ParenR')) return `${v})`;
    if (s.endsWith('Period')) return `${v}.`;
    if (s.endsWith('Plain')) return v;
    return `${v}.`;
  }
  GP.paraStyle = (text, para) => ({ ...(text.lvls?.[para.lvl || 0] || text.lvls?.[0] || GP.LEVELS.other[0]), ...(para.pPr || {}) });
  GP.runStyle = (ps, run) => ({ size: ps.size, color: ps.color, font: ps.font, bold: ps.bold, italic: ps.italic, underline: ps.underline, strike: ps.strike, caps: ps.caps, spc: ps.spc, highlight: ps.highlight, baseline: ps.baseline, ...(run || {}) });

  function runCss(rs, theme, scale) {
    let s = `font-size:calc(${rs.size || 18}pt * var(--fs,1) * ${scale});font-family:${GP.fontCss(rs.font, theme)};`;
    if (rs.color) s += `color:${GP.css(rs.color, theme)};`;
    if (rs.gradFill) s += `background:${GP.cssFill(rs.gradFill, theme)};-webkit-background-clip:text;-webkit-text-fill-color:transparent;`;
    if (rs.bold) s += 'font-weight:700;';
    if (rs.italic) s += 'font-style:italic;';
    const deco = [rs.underline && rs.underline !== 'none' ? 'underline' : '', rs.strike && rs.strike !== 'noStrike' ? 'line-through' : ''].filter(Boolean).join(' ');
    if (deco) s += `text-decoration:${deco};`;
    if (rs.underline === 'dbl') s += 'text-decoration-style:double;';
    if (rs.caps === 'all') s += 'text-transform:uppercase;'; else if (rs.caps === 'small') s += 'font-variant:small-caps;';
    if (rs.spc) s += `letter-spacing:${rs.spc}pt;`;
    if (rs.highlight) s += `background-color:${GP.css(rs.highlight, theme)};`;
    if (rs.baseline) s += `vertical-align:${rs.baseline > 0 ? 'super' : 'sub'};font-size:calc(${(rs.size || 18) * 0.66}pt * var(--fs,1) * ${scale});`;
    if (rs.outline) s += `-webkit-text-stroke:${rs.outline.width || 0.75}pt ${GP.css(rs.outline.color, theme)};`;
    if (rs.shadow) s += `text-shadow:${rs.shadow.dx ?? 1.5}pt ${rs.shadow.dy ?? 1.5}pt ${rs.shadow.blur ?? 3}pt ${GP.css(rs.shadow.color || { c: '#000000', mods: { alpha: 0.4 } }, theme)};`;
    return s;
  }

  GP.renderText = function (text, theme, ctx = {}) {
    const scale = text.autofit?.fontScale || 1;
    const lnRed = text.autofit?.lnSpcRed || 0;
    const counters = [];
    let html = '';
    const paras = text.paras?.length ? text.paras : [{ runs: [] }];
    const empty = paras.every((p) => !p.runs.some((r) => r.text));
    if (empty && ctx.prompt) {
      const ps = GP.paraStyle(text, paras[0]);
      return `<p class="prompt" style="${paraCss(ps, theme, scale, lnRed)}"><span style="${runCss(GP.runStyle(ps, {}), theme, scale)}">${esc(ctx.prompt)}</span></p>`;
    }
    paras.forEach((p, pi) => {
      const ps = GP.paraStyle(text, p);
      const lvl = p.lvl || 0;
      const firstRun = GP.runStyle(ps, p.runs[0]);
      let bullet = '';
      const hasText = p.runs.some((r) => r.text);
      if (ps.bullet && hasText) {
        const bsize = (firstRun.size || 18) * (ps.bullet.sizePct || 1);
        const bcol = ps.bullet.color ? GP.css(ps.bullet.color, theme) : (firstRun.color ? GP.css(firstRun.color, theme) : 'inherit');
        const bfont = ps.bullet.font ? GP.fontCss(ps.bullet.font, theme) : GP.fontCss(firstRun.font, theme);
        let ch = '';
        if (ps.bullet.type === 'char') ch = esc(ps.bullet.char || '•');
        else if (ps.bullet.type === 'num') { counters[lvl] = (counters[lvl] || (ps.bullet.start || 1) - 1) + 1; counters.length = lvl + 1; ch = autoNum(ps.bullet.scheme, counters[lvl]); }
        else if (ps.bullet.type === 'pic' && ps.bullet.mediaId) ch = `<img src="${GP.mediaUrl(ctx.pres, ps.bullet.mediaId)}" style="height:0.8em">`;
        const ind = -(ps.indent ?? 0);
        bullet = `<span class="bul" contenteditable="false" style="display:inline-block;min-width:${Math.max(ind, 0)}pt;text-indent:0;color:${bcol};font-family:${bfont};font-size:calc(${bsize}pt * var(--fs,1) * ${scale})">${ch}</span>`;
      } else counters.length = Math.min(counters.length, lvl);
      if (!ps.bullet || ps.bullet.type !== 'num') { if (counters[lvl] && ps.bullet?.type !== 'num') counters[lvl] = 0; }
      const runs = p.runs.map((r) => {
        const rs = GP.runStyle(ps, r);
        let t = r.field === 'slidenum' && ctx.slideNum ? String(ctx.slideNum) : (r.text || '');
        t = esc(t).replace(/\t/g, '<span class="tab">\t</span>').replace(/\n/g, '<br>');
        if (r.br) return '<br>';
        const link = r.link ? ` data-link="${esc(r.link)}" class="lnk"` : '';
        const linkCss = r.link ? `color:${GP.css({ s: 'hlink' }, theme)};text-decoration:underline;` : '';
        return `<span${link} style="${runCss(rs, theme, scale)}${linkCss}"${r.field ? ` data-field="${r.field}"` : ''}>${t}</span>`;
      }).join('');
      const endSize = (p.endSize || firstRun.size || ps.size || 18);
      const content = runs || `<span style="font-size:calc(${endSize}pt * var(--fs,1) * ${scale});font-family:${GP.fontCss(firstRun.font, theme)}"><br></span>`;
      html += `<p data-p="${pi}" data-lvl="${lvl}" style="${paraCss(pi === 0 ? { ...ps, spcBef: 0 } : ps, theme, scale, lnRed)}">${bullet}${content}</p>`;
    });
    return html;
  };
  function paraCss(ps, theme, scale, lnRed) {
    const align = { l: 'left', ctr: 'center', r: 'right', just: 'justify', dist: 'justify' }[ps.align || 'l'] || 'left';
    const lh = ps.lnSpcPts ? `${ps.lnSpcPts}pt` : ((ps.lnSpc ?? 1) - lnRed) * 1.2;
    let s = `text-align:${align};margin:0;padding-left:${(ps.marL || 0)}pt;text-indent:${ps.indent || 0}pt;line-height:${lh};`;
    if (ps.spcBef) s += `margin-top:calc(${ps.spcBef}pt * var(--fs,1) * ${scale});`;
    if (ps.spcAft) s += `margin-bottom:calc(${ps.spcAft}pt * var(--fs,1) * ${scale});`;
    if (ps.rtl) s += 'direction:rtl;';
    return s;
  }

  function textBox(el, theme, ctx, rectOverride) {
    const t = el.text; if (!t) return '';
    const ins = t.insets || { l: 7.2, t: 3.6, r: 7.2, b: 3.6 };
    const [l, tp, r, b] = rectOverride || [0, 0, 0, 0];
    const anchor = { t: 'flex-start', ctr: 'center', b: 'flex-end' }[t.anchor || 't'];
    const prompt = ctx.mode === 'edit' && el.ph ? (el.ph.prompt || GP.PROMPTS[el.ph.type] || GP.PROMPTS.body) : null;
    const vert = t.vert === 'vert' ? 'writing-mode:vertical-rl;' : t.vert === 'vert270' ? 'writing-mode:vertical-rl;transform:rotate(180deg);' : '';
    const cols = t.cols > 1 ? `column-count:${t.cols};column-gap:${t.colSpc || 0}pt;` : '';
    const html = GP.renderText(t, theme, { ...ctx, prompt });
    return `<div class="txt" data-anchor="${t.anchor || 't'}" style="left:${l + ins.l}pt;top:${tp + ins.t}pt;right:${r + ins.r}pt;bottom:${b + ins.b}pt;justify-content:${anchor};${t.wrap === false ? 'white-space:pre;' : ''}${vert}${cols}"><div class="tx" ${ctx.mode === 'edit' ? 'spellcheck="true"' : ''}>${html}</div></div>`;
  }

  // ---------------------------------------------------------------- elements
  GP.renderElement = function (pres, el, ctx = {}) {
    const theme = pres.theme;
    const div = document.createElement('div');
    div.className = `el el-${el.type}${el.ph ? ' ph' : ''}${el.locked ? ' locked' : ''}`;
    div.dataset.id = el.id;
    const tf = [];
    if (el.rot) tf.push(`rotate(${el.rot}deg)`);
    if (el.flipH) tf.push('scaleX(-1)');
    if (el.flipV) tf.push('scaleY(-1)');
    div.style.cssText = `left:${el.x}pt;top:${el.y}pt;width:${Math.max(el.w, 0)}pt;height:${Math.max(el.h, 0)}pt;${tf.length ? `transform:${tf.join(' ')};` : ''}${el.hidden ? 'visibility:hidden;' : ''}${el.opacity != null ? `opacity:${el.opacity};` : ''}`;
    const w = Math.max(el.w, 0.01), h = Math.max(el.h, 0.01);
    const defs = [];
    let body = '';
    const phClr = el.styleClr;
    if (el.type === 'shape') {
      const g = el.cust ? GP.custPath(el.cust, w, h) : GP.geomPath(el.geom || 'rect', w, h, el.adj);
      const fill = g.open ? 'none' : svgFill(el.fill, theme, defs, w, h, pres, phClr);
      const st = strokeAttrs(el.line, theme, defs, phClr);
      const pad = Math.max(st.width * 3, 6);
      let paths = `<path d="${g.d}" fill="${fill}" ${st.attr} fill-rule="${g.evenodd ? 'evenodd' : 'nonzero'}"/>`;
      (g.extra || []).forEach((x) => {
        if (x.stroke) { paths += `<path d="${x.d}" fill="none" ${st.attr}/>`; return; }
        const base = el.fill?.type === 'solid' ? GP.colorHex(el.fill.color, theme, phClr) : null;
        const c = base ? shadeHex(base, x.shade) : fill;
        paths += `<path d="${x.d}" fill="${c}" ${st.attr}/>`;
      });
      const hasVisual = (el.fill && el.fill.type !== 'none') || (el.line && el.line.type !== 'none' && el.line.color);
      if (hasVisual || ctx.mode === 'edit') body += `<svg class="geo" style="left:-${pad}pt;top:-${pad}pt;width:${w + pad * 2}pt;height:${h + pad * 2}pt;${effectsCss(el.effects, theme)}" viewBox="${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}" overflow="visible"><defs>${defs.join('')}</defs>${hasVisual ? paths : `<path d="${g.d}" fill="none" stroke="none"/>`}</svg>`;
      if (el.text) body += textBox(el, theme, ctx, g.text);
      if (g.isLine || (g.open && !el.text)) div.classList.add('linelike');
    } else if (el.type === 'image') {
      const url = GP.mediaUrl(pres, el.mediaId);
      const c = el.crop || { l: 0, t: 0, r: 0, b: 0 };
      const iw = w / Math.max(0.01, 1 - c.l - c.r), ih = h / Math.max(0.01, 1 - c.t - c.b);
      const g = el.geom && el.geom !== 'rect' ? GP.geomPath(el.geom, w, h, el.adj) : null;
      const cid = nid('c');
      const st = strokeAttrs(el.line, theme, defs, phClr);
      if (g) defs.push(`<clipPath id="${cid}"><path d="${g.d}"/></clipPath>`);
      const filters = [];
      if (el.imgFx?.gray) filters.push('grayscale(1)');
      if (el.imgFx?.bright) filters.push(`brightness(${1 + el.imgFx.bright})`);
      if (el.imgFx?.contrast) filters.push(`contrast(${1 + el.imgFx.contrast})`);
      if (el.imgFx?.alpha != null) filters.push(`opacity(${el.imgFx.alpha})`);
      body += `<svg class="geo" style="left:0;top:0;width:${w}pt;height:${h}pt;overflow:visible;${effectsCss(el.effects, theme)}" viewBox="0 0 ${w} ${h}"><defs>${defs.join('')}</defs>
        <g ${g ? `clip-path="url(#${cid})"` : ''}><image href="${url}" x="${-c.l * iw}" y="${-c.t * ih}" width="${iw}" height="${ih}" preserveAspectRatio="none" style="${filters.length ? `filter:${filters.join(' ')}` : ''}"/></g>
        ${st.width ? `<path d="${g ? g.d : `M0,0 H${w} V${h} H0 Z`}" fill="none" ${st.attr}/>` : ''}</svg>`;
    } else if (el.type === 'media') {
      const url = GP.mediaUrl(pres, el.mediaId);
      const poster = el.posterId ? GP.mediaUrl(pres, el.posterId) : '';
      if (el.kind === 'audio') body += `<div class="media-audio"><span class="ms">volume_up</span>${ctx.mode !== 'thumb' ? `<audio src="${url}" ${ctx.mode === 'show' ? 'controls' : ''} preload="metadata"></audio>` : ''}</div>`;
      else body += ctx.mode === 'thumb' ? `<img src="${poster}" style="width:100%;height:100%;object-fit:cover;background:#000">` : `<video src="${url}" poster="${poster}" ${ctx.mode === 'show' ? 'controls' : ''} preload="metadata" style="width:100%;height:100%;object-fit:contain;background:#000"></video>`;
    } else if (el.type === 'table') {
      body += renderTable(pres, el, ctx);
    } else if (el.type === 'chart') {
      body += GP.renderChart(el, theme, w, h);
    } else if (el.type === 'group') {
      // groups are flattened on import; kept for safety
    }
    if (el.link && ctx.mode === 'show') div.dataset.link = el.link;
    div.innerHTML = body;
    return div;
  };
  function shadeHex(hex, k) {
    const [r, g, b] = GP.hex2rgb(hex);
    if (k > 1) return GP.rgb2hex(r + (255 - r) * (k - 1) * 1.6, g + (255 - g) * (k - 1) * 1.6, b + (255 - b) * (k - 1) * 1.6);
    return GP.rgb2hex(r * k, g * k, b * k);
  }

  function renderTable(pres, el, ctx) {
    const theme = pres.theme; const t = el.table;
    const totalW = t.cols.reduce((a, b) => a + b, 0) || 1;
    let html = `<table class="tbl" style="width:${el.w}pt"><colgroup>${t.cols.map((c) => `<col style="width:${(c / totalW) * el.w}pt">`).join('')}</colgroup>`;
    t.rows.forEach((row, ri) => {
      html += `<tr style="height:${row.h}pt">`;
      row.cells.forEach((cell, ci) => {
        if (cell.hMerge || cell.vMerge) return;
        const style = GP.tableCellStyle(t, ri, ci, theme);
        const fill = cell.fill !== undefined ? cell.fill : style.fill;
        const b = (side) => { const ln = cell.borders?.[side] !== undefined ? cell.borders[side] : style.borders?.[side]; return ln && ln.color ? `${ln.width || 1}pt solid ${GP.css(ln.color, theme)}` : 'none'; };
        const va = { t: 'top', ctr: 'middle', b: 'bottom' }[cell.anchor || 't'];
        const txt = { ...cell.text, lvls: cell.text?.lvls?.length ? cell.text.lvls : [{ ...GP.LEVELS.other[0], size: 18, color: style.color, bold: style.bold }] };
        if (style.color && !cell.text?.lvlsExplicit) txt.lvls = txt.lvls.map((l) => ({ ...l, color: l.colorExplicit ? l.color : style.color, bold: l.bold ?? style.bold }));
        html += `<td data-r="${ri}" data-c="${ci}" ${cell.gridSpan > 1 ? `colspan="${cell.gridSpan}"` : ''} ${cell.rowSpan > 1 ? `rowspan="${cell.rowSpan}"` : ''} style="background:${GP.cssFill(fill, theme, pres)};border-left:${b('l')};border-right:${b('r')};border-top:${b('t')};border-bottom:${b('b')};vertical-align:${va};padding:${cell.mar?.t ?? 3.6}pt ${cell.mar?.r ?? 7.2}pt ${cell.mar?.b ?? 3.6}pt ${cell.mar?.l ?? 7.2}pt"><div class="tx cell-tx">${GP.renderText(txt, theme, ctx)}</div></td>`;
      });
      html += '</tr>';
    });
    return html + '</table>';
  }

  // Table styles (Medium Style 2 - Accent N, etc.)
  GP.TABLE_STYLES = [
    { id: 'medium2', name: 'Medium Style 2', accent: 'accent1' }, { id: 'medium2-2', name: 'Medium Style 2 - Accent 2', accent: 'accent2' }, { id: 'medium2-3', name: 'Medium Style 2 - Accent 3', accent: 'accent3' },
    { id: 'medium2-4', name: 'Medium Style 2 - Accent 4', accent: 'accent4' }, { id: 'medium2-5', name: 'Medium Style 2 - Accent 5', accent: 'accent5' }, { id: 'medium2-6', name: 'Medium Style 2 - Accent 6', accent: 'accent6' },
    { id: 'light1', name: 'Light Style 1', accent: 'accent1', light: true }, { id: 'light1-2', name: 'Light Style 1 - Accent 2', accent: 'accent2', light: true },
    { id: 'dark1', name: 'Dark Style 1', accent: 'dk1', dark: true }, { id: 'none', name: 'No Style, Table Grid', none: true },
  ];
  GP.tableCellStyle = function (t, ri, ci, theme) {
    const st = GP.TABLE_STYLES.find((s) => s.id === (t.style || 'medium2')) || GP.TABLE_STYLES[0];
    const acc = { s: st.accent };
    const white = { s: 'lt1' };
    const border = { width: 1, color: white };
    const header = t.firstRow !== false && ri === 0;
    const total = t.lastRow && ri === t.rows.length - 1;
    const firstCol = t.firstCol && ci === 0;
    if (st.none) return { fill: null, color: { s: 'tx1' }, borders: { l: { width: 1, color: { s: 'tx1' } }, r: { width: 1, color: { s: 'tx1' } }, t: { width: 1, color: { s: 'tx1' } }, b: { width: 1, color: { s: 'tx1' } } } };
    if (st.light) {
      return { fill: t.bandRow !== false && !header && ri % 2 === 1 ? { type: 'solid', color: { s: st.accent, mods: { alpha: 0.2 } } } : null, color: { s: 'tx1' }, bold: header || total,
        borders: { t: header || ri === 0 ? { width: 1, color: acc } : null, b: header || ri === t.rows.length - 1 ? { width: 1, color: acc } : null } };
    }
    if (st.dark) return { fill: { type: 'solid', color: header ? { s: 'dk1' } : { s: 'dk1', mods: { lumMod: 0.75, lumOff: 0.25 } } }, color: { s: 'lt1' }, bold: header, borders: { b: { width: 1, color: { s: 'lt1' } } } };
    let fill;
    if (header || total) fill = { type: 'solid', color: acc };
    else if (firstCol) fill = { type: 'solid', color: acc };
    else if (t.bandRow !== false && (ri - (t.firstRow !== false ? 1 : 0)) % 2 === 0) fill = { type: 'solid', color: { s: st.accent, mods: { tint: 0.4 } } };
    else fill = { type: 'solid', color: { s: st.accent, mods: { tint: 0.2 } } };
    return { fill, color: header || total || firstCol ? white : { s: 'dk1' }, bold: header || total || firstCol, borders: { l: border, r: border, t: border, b: border } };
  };

  // ---------------------------------------------------------------- charts
  GP.renderChart = function (el, theme, w, h) {
    const c = el.chart || {}; const series = c.series || []; const cats = c.cats || [];
    const accents = ['accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'];
    const col = (i, s) => GP.css(s?.color || { s: accents[i % 6] }, theme);
    const fg = GP.css({ s: 'tx1', mods: { lumMod: 0.65, lumOff: 0.35 } }, theme);
    const titleH = c.title ? 28 : 8, legH = series.length > 1 || c.kind === 'pie' ? 22 : 0;
    let svg = `<svg class="geo" style="left:0;top:0;width:${w}pt;height:${h}pt" viewBox="0 0 ${w} ${h}" font-family="${GP.fontCss('+mn', theme).replace(/"/g, "'")}">`;
    if (c.title) svg += `<text x="${w / 2}" y="20" text-anchor="middle" font-size="14" fill="${fg}">${esc(c.title)}</text>`;
    const px = 36, py = titleH, pw = w - px - 12, ph = h - titleH - legH - 22;
    if (c.kind === 'pie' || c.kind === 'doughnut') {
      const vals = series[0]?.vals || []; const tot = vals.reduce((a, b) => a + Math.max(b, 0), 0) || 1;
      const r = Math.min(pw, ph + 16) / 2, cx = w / 2, cy = py + (ph + 16) / 2; let a0 = -90;
      vals.forEach((v, i) => {
        const a1 = a0 + (Math.max(v, 0) / tot) * 360; const large = a1 - a0 > 180 ? 1 : 0;
        const p = (a) => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
        const [x0, y0] = p(a0), [x1, y1] = p(a1);
        svg += `<path d="M${cx},${cy} L${x0},${y0} A${r},${r} 0 ${large},1 ${x1},${y1} Z" fill="${col(i, series[0]?.pointColors?.[i] ? { color: series[0].pointColors[i] } : null)}" stroke="#fff" stroke-width="1"/>`;
        a0 = a1;
      });
      if (c.kind === 'doughnut') svg += `<circle cx="${cx}" cy="${cy}" r="${r * 0.5}" fill="${GP.css({ s: 'bg1' }, theme)}"/>`;
      svg += legend(cats.map((k, i) => [k, col(i)]), w, h, fg);
      return svg + '</svg>';
    }
    const all = series.flatMap((s) => s.vals || []); const max = Math.max(1, ...all), min = Math.min(0, ...all);
    const steps = 5; const niceMax = niceNum(max), niceMin = min < 0 ? -niceNum(-min) : 0; const range = niceMax - niceMin || 1;
    const y = (v) => py + ph - ((v - niceMin) / range) * ph;
    for (let i = 0; i <= steps; i++) {
      const v = niceMin + (range / steps) * i; const yy = y(v);
      svg += `<line x1="${px}" x2="${px + pw}" y1="${yy}" y2="${yy}" stroke="#d9d9d9" stroke-width="0.75"/><text x="${px - 4}" y="${yy + 3}" text-anchor="end" font-size="9" fill="${fg}">${+v.toFixed(2)}</text>`;
    }
    const n = Math.max(cats.length, 1), bw = pw / n;
    cats.forEach((k, i) => { svg += `<text x="${px + bw * i + bw / 2}" y="${py + ph + 13}" text-anchor="middle" font-size="9" fill="${fg}">${esc(k)}</text>`; });
    if (c.kind === 'line') {
      series.forEach((s, si) => {
        const pts = (s.vals || []).map((v, i) => `${px + bw * i + bw / 2},${y(v)}`).join(' ');
        svg += `<polyline points="${pts}" fill="none" stroke="${col(si, s)}" stroke-width="2.25"/>`;
        (s.vals || []).forEach((v, i) => { svg += `<circle cx="${px + bw * i + bw / 2}" cy="${y(v)}" r="2.5" fill="${col(si, s)}"/>`; });
      });
    } else if (c.kind === 'bar') {
      // horizontal bars
      const bh = ph / n, inner = (bh * 0.7) / Math.max(series.length, 1);
      const x = (v) => px + ((v - niceMin) / range) * pw;
      series.forEach((s, si) => (s.vals || []).forEach((v, i) => {
        svg += `<rect x="${Math.min(x(0), x(v))}" y="${py + bh * i + bh * 0.15 + inner * si}" width="${Math.abs(x(v) - x(0))}" height="${inner}" fill="${col(si, s)}"/>`;
      }));
    } else {
      const inner = (bw * 0.7) / Math.max(series.length, 1);
      series.forEach((s, si) => (s.vals || []).forEach((v, i) => {
        svg += `<rect x="${px + bw * i + bw * 0.15 + inner * si}" y="${Math.min(y(v), y(0))}" width="${inner}" height="${Math.abs(y(0) - y(v))}" fill="${col(si, s)}"/>`;
      }));
    }
    if (legH) svg += legend(series.map((s, i) => [s.name || `Series ${i + 1}`, col(i, s)]), w, h, fg);
    return svg + '</svg>';
  };
  function niceNum(v) { const e = Math.pow(10, Math.floor(Math.log10(v))); const m = v / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e; }
  function legend(items, w, h, fg) {
    const tw = items.reduce((a, [t]) => a + String(t).length * 5.5 + 22, 0);
    let x = (w - tw) / 2, s = '';
    items.forEach(([t, c]) => { s += `<rect x="${x}" y="${h - 14}" width="8" height="8" fill="${c}"/><text x="${x + 11}" y="${h - 7}" font-size="9" fill="${fg}">${esc(t)}</text>`; x += String(t).length * 5.5 + 22; });
    return s;
  }

  // ---------------------------------------------------------------- slide
  GP.renderSlide = function (pres, slide, ctx = {}) {
    const root = document.createElement('div');
    root.className = 'slide';
    root.style.width = `${pres.width}pt`;
    root.style.height = `${pres.height}pt`;
    const bg = GP.bgFor(pres, slide);
    root.style.background = GP.cssFill(bg, pres.theme, pres);
    if (bg.type === 'solid' || !bg.type) root.style.backgroundColor = GP.css(bg.color || { s: 'bg1' }, pres.theme);
    const num = ctx.slideNum ?? ((pres.slides ? pres.slides.indexOf(slide) : 0) + 1);
    if (!slide.hideMaster) {
      GP.decorFor(pres, slide).forEach((d) => {
        const node = GP.renderElement(pres, { ...d, locked: true }, { ...ctx, mode: ctx.mode === 'edit' ? 'thumb' : ctx.mode, slideNum: num });
        node.classList.add('decor');
        root.appendChild(node);
      });
    }
    slide.elements.forEach((el) => {
      if (ctx.mode !== 'edit' && el.ph && !el.text?.paras?.some((p) => p.runs.some((r) => r.text)) && el.type === 'shape' && (!el.fill || el.fill.type === 'none') && !el.line?.color) return;
      root.appendChild(GP.renderElement(pres, el, { ...ctx, slideNum: num, pres }));
    });
    return root;
  };

  // Shrink text on overflow (normAutofit) — like PowerPoint's "Shrink text on overflow"
  GP.fitText = function (root) {
    root.querySelectorAll('.el').forEach((node) => {
      const txt = node.querySelector(':scope > .txt'); if (!txt) return;
      const el = node._model; if (!el?.text?.autofit || el.text.autofit.type !== 'norm' || el.text.autofit.fontScale) return;
      const tx = txt.firstElementChild; txt.style.setProperty('--fs', 1);
      let s = 1; let guard = 0;
      while (tx.scrollHeight > txt.clientHeight + 1 && s > 0.3 && guard++ < 20) { s -= 0.05; txt.style.setProperty('--fs', s.toFixed(2)); }
    });
  };

  // Scaled thumbnail
  GP.thumb = function (pres, slide, widthPx) {
    const wrap = document.createElement('div');
    wrap.className = 'thumb-wrap';
    const scale = widthPx / (pres.width * 4 / 3);
    wrap.style.width = `${widthPx}px`; wrap.style.height = `${(pres.height * 4 / 3) * scale}px`;
    const s = GP.renderSlide(pres, slide, { mode: 'thumb' });
    s.style.transform = `scale(${scale})`; s.style.transformOrigin = '0 0';
    wrap.appendChild(s);
    return wrap;
  };
})(window.GP);
