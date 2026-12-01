'use strict';
/* geePresent — PPTX (Office Open XML) writer */
(function (GP) {
  const E = (v) => Math.round((Number(v) || 0) * 12700);
  const x = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const NS_EXT = 'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" xmlns:p15="http://schemas.microsoft.com/office/powerpoint/2012/main"';
  const HDR = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const RT = { slide: `${REL}/slide`, layout: `${REL}/slideLayout`, master: `${REL}/slideMaster`, theme: `${REL}/theme`, image: `${REL}/image`, hyperlink: `${REL}/hyperlink`, notesSlide: `${REL}/notesSlide`, notesMaster: `${REL}/notesMaster`, video: `${REL}/video`, audio: `${REL}/audio`, media: 'http://schemas.microsoft.com/office/2007/relationships/media', presProps: `${REL}/presProps`, viewProps: `${REL}/viewProps`, tableStyles: `${REL}/tableStyles` };

  // ---------------------------------------------------------------- colors / fills / lines
  function clr(c) {
    if (!c) return '<a:srgbClr val="000000"/>';
    if (typeof c === 'string') return `<a:srgbClr val="${c.replace('#', '').toUpperCase().slice(0, 6)}"/>`;
    const mods = c.mods ? Object.entries(c.mods).filter(([, v]) => v != null).map(([k, v]) => `<a:${k} val="${Math.round(v * 100000)}"/>`).join('') : '';
    if (c.s) {
      const s = c.s === 'phClr' ? 'accent1' : c.s;
      return `<a:schemeClr val="${s}">${mods}</a:schemeClr>`;
    }
    return `<a:srgbClr val="${(c.c || '#000000').replace('#', '').toUpperCase()}">${mods}</a:srgbClr>`;
  }
  function fillXml(fill, ctx) {
    if (fill === undefined) return '';
    if (!fill || fill.type === 'none') return '<a:noFill/>';
    if (fill.type === 'solid') return `<a:solidFill>${clr(fill.color)}</a:solidFill>`;
    if (fill.type === 'pattern') return `<a:solidFill>${clr(fill.fg || fill.color)}</a:solidFill>`;
    if (fill.type === 'grad') {
      const gs = (fill.stops || []).map((s) => `<a:gs pos="${Math.round(GP.clamp(s.pos, 0, 1) * 100000)}">${clr(s.color)}</a:gs>`).join('');
      const shade = fill.path ? `<a:path path="${fill.path === 'rect' || fill.path === 'shape' ? fill.path : 'circle'}"><a:fillToRect l="50000" t="50000" r="50000" b="50000"/></a:path>` : `<a:lin ang="${Math.round((((fill.angle || 0) % 360) + 360) % 360 * 60000)}" scaled="0"/>`;
      return `<a:gradFill rotWithShape="1"><a:gsLst>${gs}</a:gsLst>${shade}</a:gradFill>`;
    }
    if (fill.type === 'image' && ctx) {
      const rid = ctx.media(fill.mediaId);
      if (!rid) return '<a:noFill/>';
      return `<a:blipFill dpi="0" rotWithShape="1"><a:blip r:embed="${rid}">${fill.alpha != null && fill.alpha < 1 ? `<a:alphaModFix amt="${Math.round(fill.alpha * 100000)}"/>` : ''}</a:blip><a:srcRect/>${fill.tile ? '<a:tile tx="0" ty="0" sx="100000" sy="100000" flip="none" algn="tl"/>' : '<a:stretch><a:fillRect/></a:stretch>'}</a:blipFill>`;
    }
    return '<a:noFill/>';
  }
  function lineXml(line) {
    if (line === undefined) return '';
    if (!line || line.type === 'none' || !line.color) return '<a:ln><a:noFill/></a:ln>';
    const cap = line.cap ? ` cap="${line.cap}"` : '';
    let s = `<a:ln w="${E(line.width ?? 0.75)}"${cap}><a:solidFill>${clr(line.color)}</a:solidFill>`;
    if (line.dash) s += `<a:prstDash val="${line.dash}"/>`;
    if (line.join === 'round') s += '<a:round/>'; else if (line.join === 'bevel') s += '<a:bevel/>'; else if (line.join === 'miter') s += '<a:miter lim="800000"/>';
    if (line.head) s += `<a:headEnd type="${line.head}"/>`;
    if (line.tail) s += `<a:tailEnd type="${line.tail}"/>`;
    return s + '</a:ln>';
  }
  function effectXml(eff) {
    if (!eff) return '';
    let s = '';
    if (eff.glow) s += `<a:glow rad="${E(eff.glow.rad || 5)}">${clr(eff.glow.color)}</a:glow>`;
    if (eff.shadow) s += `<a:outerShdw blurRad="${E(eff.shadow.blur ?? 4)}" dist="${E(eff.shadow.dist ?? 3)}" dir="${Math.round((eff.shadow.dir ?? 45) * 60000)}" algn="tl" rotWithShape="0">${clr(eff.shadow.color || { c: '#000000', mods: { alpha: 0.4 } })}</a:outerShdw>`;
    if (eff.softEdge) s += `<a:softEdge rad="${E(eff.softEdge)}"/>`;
    return s ? `<a:effectLst>${s}</a:effectLst>` : '';
  }
  function xfrm(el, tag = 'a:xfrm') {
    const a = [];
    if (el.rot) a.push(`rot="${Math.round((((el.rot % 360) + 360) % 360) * 60000)}"`);
    if (el.flipH) a.push('flipH="1"'); if (el.flipV) a.push('flipV="1"');
    return `<${tag}${a.length ? ' ' + a.join(' ') : ''}><a:off x="${E(el.x)}" y="${E(el.y)}"/><a:ext cx="${Math.max(0, E(el.w))}" cy="${Math.max(0, E(el.h))}"/></${tag}>`;
  }
  function geomXml(el) {
    if (el.geom === 'cust' && el.cust) {
      const paths = el.cust.map((p) => {
        const cmds = p.cmds.map((c) => {
          const P = (pts) => pts.map(([px, py]) => `<a:pt x="${Math.round(px)}" y="${Math.round(py)}"/>`).join('');
          if (c.t === 'M') return `<a:moveTo>${P(c.pts)}</a:moveTo>`;
          if (c.t === 'L') return `<a:lnTo>${P(c.pts)}</a:lnTo>`;
          if (c.t === 'C') return `<a:cubicBezTo>${P(c.pts)}</a:cubicBezTo>`;
          if (c.t === 'Q') return `<a:quadBezTo>${P(c.pts)}</a:quadBezTo>`;
          if (c.t === 'A') return `<a:arcTo wR="${Math.round(c.wR)}" hR="${Math.round(c.hR)}" stAng="${Math.round(c.st * 60000)}" swAng="${Math.round(c.sw * 60000)}"/>`;
          if (c.t === 'Z') return '<a:close/>';
          return '';
        }).join('');
        return `<a:path w="${Math.round(p.w)}" h="${Math.round(p.h)}"${p.fill === 'none' ? ' fill="none"' : ''}${p.stroke === false ? ' stroke="0"' : ''}>${cmds}</a:path>`;
      }).join('');
      return `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="l" t="t" r="r" b="b"/><a:pathLst>${paths}</a:pathLst></a:custGeom>`;
    }
    const g = GP.PRESETS[el.geom] ? el.geom : 'rect';
    const av = el.adj?.length ? el.adj.map((v, i) => `<a:gd name="adj${el.adj.length > 1 ? i + 1 : ''}" fmla="val ${Math.round(v)}"/>`).join('') : '';
    return `<a:prstGeom prst="${g}"><a:avLst>${av}</a:avLst></a:prstGeom>`;
  }

  // ---------------------------------------------------------------- text
  function rPrXml(rs, tag, ctx, extraAttr = '') {
    const a = [];
    if (rs.size) a.push(`sz="${Math.round(rs.size * 100)}"`);
    if (rs.bold != null) a.push(`b="${rs.bold ? 1 : 0}"`);
    if (rs.italic != null) a.push(`i="${rs.italic ? 1 : 0}"`);
    if (rs.underline) a.push(`u="${rs.underline === true ? 'sng' : rs.underline}"`);
    if (rs.strike) a.push(`strike="${rs.strike === true ? 'sngStrike' : rs.strike}"`);
    if (rs.caps) a.push(`cap="${rs.caps}"`);
    if (rs.spc) a.push(`spc="${Math.round(rs.spc * 100)}"`);
    if (rs.baseline) a.push(`baseline="${Math.round(rs.baseline * 1000)}"`);
    let inner = '';
    if (rs.outline) inner += `<a:ln w="${E(rs.outline.width || 0.75)}"><a:solidFill>${clr(rs.outline.color)}</a:solidFill></a:ln>`;
    if (rs.gradFill) inner += fillXml(rs.gradFill);
    else if (rs.color) inner += `<a:solidFill>${clr(rs.color)}</a:solidFill>`;
    if (rs.shadow) { const d = Math.hypot(rs.shadow.dx ?? 1.5, rs.shadow.dy ?? 1.5); const dir = Math.atan2(rs.shadow.dy ?? 1.5, rs.shadow.dx ?? 1.5) * 180 / Math.PI; inner += `<a:effectLst><a:outerShdw blurRad="${E((rs.shadow.blur ?? 3) * 2)}" dist="${E(d)}" dir="${Math.round(((dir + 360) % 360) * 60000)}" algn="tl" rotWithShape="0">${clr(rs.shadow.color || { c: '#000000', mods: { alpha: 0.4 } })}</a:outerShdw></a:effectLst>`; }
    if (rs.highlight) inner += `<a:highlight>${clr(rs.highlight)}</a:highlight>`;
    if (rs.font) inner += `<a:latin typeface="${x(rs.font)}"/><a:ea typeface="${x(rs.font)}"/><a:cs typeface="${x(rs.font)}"/>`;
    if (rs.link && ctx) { const rid = ctx.link(rs.link); if (rid) inner += `<a:hlinkClick r:id="${rid}"/>`; }
    return `<a:${tag} lang="en-US"${a.length ? ' ' + a.join(' ') : ''}${extraAttr} dirty="0">${inner}</a:${tag}>`;
  }
  function pPrInner(ps) {
    let s = '';
    if (ps.lnSpcPts) s += `<a:lnSpc><a:spcPts val="${Math.round(ps.lnSpcPts * 100)}"/></a:lnSpc>`;
    else if (ps.lnSpc != null) s += `<a:lnSpc><a:spcPct val="${Math.round(ps.lnSpc * 100000)}"/></a:lnSpc>`;
    if (ps.spcBef != null) s += `<a:spcBef><a:spcPts val="${Math.round(ps.spcBef * 100)}"/></a:spcBef>`;
    if (ps.spcAft != null) s += `<a:spcAft><a:spcPts val="${Math.round(ps.spcAft * 100)}"/></a:spcAft>`;
    if (ps.bullet === null) s += '<a:buNone/>';
    else if (ps.bullet) {
      if (ps.bullet.color) s += `<a:buClr>${clr(ps.bullet.color)}</a:buClr>`;
      if (ps.bullet.sizePct) s += `<a:buSzPct val="${Math.round(ps.bullet.sizePct * 100000)}"/>`;
      if (ps.bullet.font) s += `<a:buFont typeface="${x(ps.bullet.font)}"/>`;
      if (ps.bullet.type === 'num') s += `<a:buAutoNum type="${ps.bullet.scheme || 'arabicPeriod'}"${ps.bullet.start > 1 ? ` startAt="${ps.bullet.start}"` : ''}/>`;
      else s += `<a:buChar char="${x(ps.bullet.char || '•')}"/>`;
    }
    return s;
  }
  function pPrAttrs(ps) {
    const a = [];
    if (ps.marL != null) a.push(`marL="${E(ps.marL)}"`);
    if (ps.indent != null) a.push(`indent="${E(ps.indent)}"`);
    if (ps.align) a.push(`algn="${ps.align}"`);
    if (ps.rtl) a.push('rtl="1"');
    return a.join(' ');
  }
  function lstStyleXml(lvls) {
    if (!lvls?.length) return '<a:lstStyle/>';
    let s = '<a:lstStyle>';
    lvls.slice(0, 9).forEach((l, i) => {
      if (!l) return;
      const rs = { size: l.size, bold: l.bold, italic: l.italic, color: l.color, font: l.font, caps: l.caps, spc: l.spc };
      s += `<a:lvl${i + 1}pPr ${pPrAttrs(l)}>${pPrInner(l)}${rPrXml(rs, 'defRPr').replace(' lang="en-US"', '').replace(' dirty="0"', '')}</a:lvl${i + 1}pPr>`;
    });
    return s + '</a:lstStyle>';
  }
  function parasXml(text, ctx) {
    const paras = text.paras?.length ? text.paras : [{ runs: [] }];
    return paras.map((p) => {
      const lvl = p.lvl || 0;
      const pp = p.pPr || {};
      const attrs = [lvl ? `lvl="${lvl}"` : '', pPrAttrs(pp)].filter(Boolean).join(' ');
      const inner = pPrInner(pp);
      const pPr = attrs || inner ? `<a:pPr${attrs ? ' ' + attrs : ''}>${inner}</a:pPr>` : '';
      const runs = p.runs.map((r) => {
        const { text: t, field, ...rs } = r;
        if (t === '\n') return `<a:br>${rPrXml(rs, 'rPr', ctx)}</a:br>`;
        const parts = String(t || '').split('\n');
        return parts.map((seg, i) => {
          const br = i > 0 ? `<a:br>${rPrXml(rs, 'rPr', ctx)}</a:br>` : '';
          if (field === 'slidenum' && i === 0) return `${br}<a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum">${rPrXml(rs, 'rPr', ctx)}<a:t>${x(seg || '‹#›')}</a:t></a:fld>`;
          return seg || i === 0 ? `${br}<a:r>${rPrXml(rs, 'rPr', ctx)}<a:t>${x(seg)}</a:t></a:r>` : br;
        }).join('');
      }).join('');
      const end = p.endSize ? `<a:endParaRPr lang="en-US" sz="${Math.round(p.endSize * 100)}" dirty="0"/>` : '<a:endParaRPr lang="en-US" dirty="0"/>';
      return `<a:p>${pPr}${runs}${end}</a:p>`;
    }).join('');
  }
  function bodyPrXml(t) {
    const ins = t.insets || {};
    const a = [`wrap="${t.wrap === false ? 'none' : 'square'}"`, `lIns="${E(ins.l ?? 7.2)}"`, `tIns="${E(ins.t ?? 3.6)}"`, `rIns="${E(ins.r ?? 7.2)}"`, `bIns="${E(ins.b ?? 3.6)}"`, 'rtlCol="0"', `anchor="${t.anchor || 't'}"`];
    if (t.vert) a.push(`vert="${t.vert}"`);
    if (t.cols > 1) a.push(`numCol="${t.cols}" spcCol="${E(t.colSpc || 0)}"`);
    let fit = '<a:noAutofit/>';
    if (t.autofit?.type === 'norm') fit = t.autofit.fontScale ? `<a:normAutofit fontScale="${Math.round(t.autofit.fontScale * 100000)}"${t.autofit.lnSpcRed ? ` lnSpcReduction="${Math.round(t.autofit.lnSpcRed * 100000)}"` : ''}/>` : '<a:normAutofit/>';
    else if (t.autofit?.type === 'shape') fit = '<a:spAutoFit/>';
    return `<a:bodyPr ${a.join(' ')}>${fit}</a:bodyPr>`;
  }
  function txBodyXml(t, ctx, tag = 'p:txBody') {
    return `<${tag}>${bodyPrXml(t)}${lstStyleXml(t.lvls)}${parasXml(t, ctx)}</${tag}>`;
  }

  // ---------------------------------------------------------------- elements
  function phXml(ph, idx) {
    if (!ph) return '';
    const type = ph.type === 'obj' ? '' : ph.type;
    const needsIdx = !['title', 'ctrTitle'].includes(ph.type);
    return `<p:ph${type && type !== 'body' ? ` type="${type}"` : (type === 'body' ? ' type="body"' : '')}${needsIdx ? ` idx="${ph.idxOut ?? idx}"` : ''}/>`;
  }
  function spXml(el, id, ctx) {
    const isTxBox = !el.ph && el.text && (!el.fill || el.fill.type === 'none') && !el.line && el.geom === 'rect';
    const nv = `<p:nvSpPr><p:cNvPr id="${id}" name="${x(el.name || `Shape ${id}`)}"${el.alt ? ` descr="${x(el.alt)}"` : ''}${el.hidden ? ' hidden="1"' : ''}>${el.link ? `<a:hlinkClick r:id="${ctx.link(el.link)}"/>` : ''}</p:cNvPr><p:cNvSpPr${isTxBox ? ' txBox="1"' : ''}>${el.ph ? '<a:spLocks noGrp="1"/>' : ''}</p:cNvSpPr><p:nvPr>${phXml(el.ph, ctx.phIdx(el))}</p:nvPr></p:nvSpPr>`;
    const spPr = `<p:spPr>${xfrm(el)}${geomXml(el)}${fillXml(el.fill ?? null, ctx)}${lineXml(el.line ?? null)}${effectXml(el.effects)}</p:spPr>`;
    const tx = el.text ? txBodyXml(el.text, ctx) : '';
    return `<p:sp>${nv}${spPr}${tx}</p:sp>`;
  }
  function picXml(el, id, ctx) {
    const rid = ctx.media(el.mediaId);
    if (!rid) return '';
    const c = el.crop;
    const src = c && (c.l || c.t || c.r || c.b) ? `<a:srcRect l="${Math.round(c.l * 100000)}" t="${Math.round(c.t * 100000)}" r="${Math.round(c.r * 100000)}" b="${Math.round(c.b * 100000)}"/>` : '<a:srcRect/>';
    const fx = el.imgFx || {};
    const blipInner = `${fx.gray ? '<a:grayscl/>' : ''}${fx.alpha != null && fx.alpha < 1 ? `<a:alphaModFix amt="${Math.round(fx.alpha * 100000)}"/>` : ''}${fx.bright || fx.contrast ? `<a:lum bright="${Math.round((fx.bright || 0) * 100000)}" contrast="${Math.round((fx.contrast || 0) * 100000)}"/>` : ''}${ctx.svgExt(el.mediaId)}`;
    return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${x(el.name || `Picture ${id}`)}"${el.alt ? ` descr="${x(el.alt)}"` : ''}/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>
<p:blipFill><a:blip r:embed="${rid}">${blipInner}</a:blip>${src}<a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${xfrm(el)}<a:prstGeom prst="${el.geom && GP.PRESETS[el.geom] ? el.geom : 'rect'}"><a:avLst/></a:prstGeom>${el.line ? lineXml(el.line) : ''}${effectXml(el.effects)}</p:spPr></p:pic>`;
  }
  function mediaXml(el, id, ctx) {
    const poster = el.posterId ? ctx.media(el.posterId) : ctx.media(ctx.blankPoster());
    const { link, embed } = ctx.mediaFile(el.mediaId, el.kind);
    const tag = el.kind === 'audio' ? 'audioFile' : 'videoFile';
    return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${x(el.name || `Media ${id}`)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr><a:${tag} r:link="${link}"/><p:extLst><p:ext uri="{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}"><p14:media xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" r:embed="${embed}"/></p:ext></p:extLst></p:nvPr></p:nvPicPr>
<p:blipFill><a:blip r:embed="${poster}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${xfrm(el)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
  }
  function tableXml(el, id, ctx, theme) {
    const t = el.table;
    const totalW = t.cols.reduce((a, b) => a + b, 0) || 1;
    const scale = el.w / totalW;
    const grid = t.cols.map((c) => `<a:gridCol w="${E(c * scale)}"/>`).join('');
    const rows = t.rows.map((row, ri) => `<a:tr h="${E(row.h)}">${row.cells.map((cell, ci) => {
      const st = GP.tableCellStyle(t, ri, ci, theme);
      const fill = cell.fill !== undefined ? cell.fill : st.fill;
      const b = (side, tag) => { const ln = cell.borders?.[side] !== undefined ? cell.borders[side] : st.borders?.[side]; return ln && ln.color ? `<a:${tag} w="${E(ln.width || 1)}"><a:solidFill>${clr(ln.color)}</a:solidFill></a:${tag}>` : `<a:${tag} w="0"><a:noFill/></a:${tag}>`; };
      const txt = { ...cell.text, lvls: (cell.text?.lvls?.length ? cell.text.lvls : [{ size: 18 }]).map((l) => ({ ...l, color: l.color || st.color, bold: l.bold ?? st.bold })) };
      const m = cell.mar || {};
      const attrs = [cell.gridSpan > 1 ? `gridSpan="${cell.gridSpan}"` : '', cell.rowSpan > 1 ? `rowSpan="${cell.rowSpan}"` : '', cell.hMerge ? 'hMerge="1"' : '', cell.vMerge ? 'vMerge="1"' : ''].filter(Boolean).join(' ');
      return `<a:tc${attrs ? ' ' + attrs : ''}><a:txBody><a:bodyPr/>${lstStyleXml(txt.lvls)}${parasXml(txt, ctx)}</a:txBody><a:tcPr marL="${E(m.l ?? 7.2)}" marR="${E(m.r ?? 7.2)}" marT="${E(m.t ?? 3.6)}" marB="${E(m.b ?? 3.6)}" anchor="${cell.anchor || 't'}">${b('l', 'lnL')}${b('r', 'lnR')}${b('t', 'lnT')}${b('b', 'lnB')}${fill ? fillXml(fill, ctx) : '<a:noFill/>'}</a:tcPr></a:tc>`;
    }).join('')}</a:tr>`).join('');
    return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="${x(el.name || `Table ${id}`)}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>${xfrm({ ...el, rot: 0, flipH: false, flipV: false }, 'p:xfrm')}<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr${t.firstRow !== false ? ' firstRow="1"' : ''}${t.bandRow !== false ? ' bandRow="1"' : ''}><a:tableStyleId>{2D5ABB26-0587-4C30-8999-92F81FD0307C}</a:tableStyleId></a:tblPr><a:tblGrid>${grid}</a:tblGrid>${rows}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
  }
  function elementsXml(els, ctx, theme) {
    let out = '';
    for (const el of els) {
      const id = ctx.nextId(el);
      if (el.type === 'shape') out += spXml(el, id, ctx);
      else if (el.type === 'image') out += picXml(el, id, ctx);
      else if (el.type === 'media') out += mediaXml(el, id, ctx);
      else if (el.type === 'table') out += tableXml(el, id, ctx, theme);
      else if (el.type === 'chart' && ctx.chartImages[el.id]) out += picXml({ ...el, mediaId: ctx.chartImages[el.id], name: el.name || 'Chart' }, id, ctx);
    }
    return out;
  }
  const spTree = (inner) => `<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${inner}</p:spTree>`;
  const bgXml = (bg, ctx) => (bg ? `<p:bg><p:bgPr>${fillXml(bg, ctx)}<a:effectLst/></p:bgPr></p:bg>` : '');

  // ---------------------------------------------------------------- transitions
  const DIR4 = { l: 'l', r: 'r', u: 'u', d: 'd', left: 'l', right: 'r', top: 'u', bottom: 'd' };
  function transitionXml(tr) {
    if (!tr || !tr.type || tr.type === 'none') return '';
    const durMs = Math.round((tr.duration ?? 0.7) * 1000);
    const spd = durMs >= 1000 ? 'slow' : durMs >= 700 ? 'med' : 'fast';
    const adv = `${tr.advanceOnClick === false ? ' advClick="0"' : ''}${tr.advanceAfter != null ? ` advTm="${Math.round(tr.advanceAfter * 1000)}"` : ''}`;
    const d = DIR4[tr.dir] || null;
    const ecma = {
      fade: tr.dir === 'black' ? '<p:fade thruBlk="1"/>' : '<p:fade/>', cut: '<p:cut/>', push: `<p:push dir="${d || 'u'}"/>`, wipe: `<p:wipe dir="${d || 'l'}"/>`,
      split: `<p:split orient="${String(tr.dir || '').startsWith('v') ? 'vert' : 'horz'}" dir="${String(tr.dir || '').endsWith('in') ? 'in' : 'out'}"/>`,
      randomBars: `<p:randomBar dir="${tr.dir === 'vert' ? 'vert' : 'horz'}"/>`, shape: tr.dir === 'diamond' ? '<p:diamond/>' : tr.dir === 'plus' ? '<p:plus/>' : '<p:circle/>',
      uncover: `<p:pull dir="${d || 'l'}"/>`, cover: `<p:cover dir="${d || 'l'}"/>`, zoom: '<p:zoom/>', clock: '<p:wheel spokes="1"/>', blinds: `<p:blinds dir="${tr.dir === 'vert' ? 'vert' : 'horz'}"/>`,
      checkerboard: '<p:checker dir="horz"/>', dissolve: '<p:dissolve/>', comb: `<p:comb dir="${tr.dir === 'vert' ? 'vert' : 'horz'}"/>`, random: '<p:random/>',
    };
    const p14 = { vortex: `<p14:vortex dir="${d || 'l'}"/>`, switch: `<p14:switch dir="${d === 'r' ? 'r' : 'l'}"/>`, flip: `<p14:flip dir="${d === 'r' ? 'r' : 'l'}"/>`, ripple: '<p14:ripple/>', honeycomb: '<p14:honeycomb/>', cube: `<p14:prism dir="${d || 'l'}"/>`, box: `<p14:prism dir="${d || 'l'}" isInverted="1"/>`, doors: '<p14:doors dir="horz"/>', window: '<p14:window dir="horz"/>', ferris: `<p14:ferris dir="${d === 'r' ? 'r' : 'l'}"/>`, gallery: `<p14:gallery dir="${d === 'r' ? 'r' : 'l'}"/>`, conveyor: `<p14:conveyor dir="${d === 'r' ? 'r' : 'l'}"/>`, pan: `<p14:pan dir="${d || 'u'}"/>`, glitter: '<p14:glitter dir="l" pattern="diamond"/>', flythrough: '<p14:flythrough/>', flash: '<p14:flash/>', shred: '<p14:shred/>', reveal: `<p14:reveal dir="${d === 'r' ? 'r' : 'l'}"/>`, rotate: `<p14:prism dir="${d || 'l'}" isContent="1"/>`, orbit: `<p14:prism dir="${d || 'l'}" isContent="1" isInverted="1"/>` };
    const p15 = { fallOver: 'fallOver', drape: 'drape', curtains: 'curtains', wind: 'wind', prestige: 'prestige', fracture: 'fracture', crush: 'crush', peelOff: 'peelOff', pageCurl: 'pageCurlDouble', airplane: 'airplane', origami: 'origami' };
    if (ecma[tr.type]) return `<mc:AlternateContent><mc:Choice Requires="p14"><p:transition spd="${spd}" p14:dur="${durMs}"${adv}>${ecma[tr.type]}</p:transition></mc:Choice><mc:Fallback><p:transition spd="${spd}"${adv}>${ecma[tr.type]}</p:transition></mc:Fallback></mc:AlternateContent>`;
    if (p14[tr.type]) return `<mc:AlternateContent><mc:Choice Requires="p14"><p:transition spd="${spd}" p14:dur="${durMs}"${adv}>${p14[tr.type]}</p:transition></mc:Choice><mc:Fallback><p:transition spd="${spd}"${adv}><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>`;
    if (p15[tr.type]) return `<mc:AlternateContent><mc:Choice Requires="p15"><p:transition spd="${spd}" p14:dur="${durMs}"${adv}><p15:prstTrans prst="${p15[tr.type]}"${tr.dir === 'r' ? ' invX="1"' : ''}/></p:transition></mc:Choice><mc:Fallback><p:transition spd="${spd}"${adv}><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>`;
    if (tr.type === 'morph') return `<mc:AlternateContent xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main"><mc:Choice Requires="p159"><p:transition spd="${spd}" p14:dur="${durMs}"${adv}><p159:morph option="byObject"/></p:transition></mc:Choice><mc:Fallback><p:transition spd="${spd}"${adv}><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>`;
    return `<p:transition spd="${spd}"${adv}><p:fade/></p:transition>`;
  }

  // ---------------------------------------------------------------- animations
  const ENTR_ID = { appear: 1, flyIn: 2, blinds: 3, box: 4, checkerboard: 5, shape: 6, dissolve: 9, fade: 10, randomBars: 14, split: 16, swivel: 19, wheel: 21, wipe: 22, zoom: 53, random: 24, bounce: 26, growTurn: 31, floatIn: 42, rise: 37, peek: 12, spiral: 15, stretch: 17, strips: 18, wedge: 20, boomerang: 25, flip: 30, fadedZoom: 55 };
  const EMPH_ID = { fillColor: 1, fontColor: 3, growShrink: 6, lineColor: 7, spin: 8, transparency: 9, boldFlash: 10, pulse: 26, colorPulse: 27, teeter: 32, desaturate: 24, darken: 25, lighten: 30, complementary: 21, underline: 28, boldReveal: 15, wave: 34, brushColor: 5 };
  const SUB = { top: 1, right: 2, bottom: 4, left: 8, topRight: 3, bottomRight: 6, topLeft: 9, bottomLeft: 12, in: 16, out: 32 };
  const FILTER = { wipe: (d) => `wipe(${{ top: 'down', bottom: 'up', left: 'right', right: 'left' }[d] || 'up'})`, split: (d) => `barn(${String(d || '').startsWith('v') ? 'inVertical' : 'inHorizontal'})`, randomBars: () => 'randombar(horizontal)', wheel: () => 'wheel(1)', shape: () => 'circle(in)', checkerboard: () => 'checkerboard(across)', blinds: () => 'blinds(horizontal)', dissolve: () => 'dissolve', box: () => 'box(in)', strips: () => 'strips(downLeft)', wedge: () => 'wedge', peek: () => 'slide(fromBottom)' };
  function animXml(a, spid, ids, nodeType) {
    const cid = () => ids.n++;
    const dur = Math.max(1, Math.round((a.duration ?? 0.5) * 1000));
    const tgt = `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>`;
    const cBhvr = (d, attrs = [], extra = '') => `<p:cBhvr${extra}><p:cTn id="${cid()}" dur="${d}" fill="hold"/>${tgt}${attrs.length ? `<p:attrNameLst>${attrs.map((n) => `<p:attrName>${n}</p:attrName>`).join('')}</p:attrNameLst>` : ''}</p:cBhvr>`;
    const setVis = (val, delay = 0) => `<p:set><p:cBhvr><p:cTn id="${cid()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst></p:cTn>${tgt}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="${val}"/></p:to></p:set>`;
    const anim = (attr, from, to) => `<p:anim calcmode="lin" valueType="num">${cBhvr(dur, [attr], ' additive="base"')}<p:tavLst><p:tav tm="0"><p:val><p:strVal val="${from}"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="${to}"/></p:val></p:tav></p:tavLst></p:anim>`;
    const effect = (filter, tr) => `<p:animEffect transition="${tr}" filter="${filter}">${cBhvr(dur)}</p:animEffect>`;
    let cls = a.cls, presetID, sub = 0, inner = '';
    let eff = a.effect;
    if (cls === 'entr' || cls === 'exit') {
      const out = cls === 'exit';
      if (out) eff = eff === 'disappear' ? 'appear' : eff.replace(/Out$/, '');
      presetID = ENTR_ID[eff] || 10;
      sub = SUB[a.dir] || (eff === 'flyIn' || eff === 'floatIn' ? 4 : eff === 'zoom' ? 16 : 0);
      const tr = out ? 'out' : 'in';
      const pos = { bottom: ['#ppt_x', '1+#ppt_h/2', '#ppt_x', '#ppt_y'], top: ['#ppt_x', '0-#ppt_h/2', '#ppt_x', '#ppt_y'], left: ['0-#ppt_w/2', '#ppt_y', '#ppt_x', '#ppt_y'], right: ['1+#ppt_w/2', '#ppt_y', '#ppt_x', '#ppt_y'] }[a.dir || 'bottom'] || ['#ppt_x', '1+#ppt_h/2', '#ppt_x', '#ppt_y'];
      const pair = (from, to) => (out ? [to, from] : [from, to]);
      if (!out) inner += setVis('visible');
      if (eff === 'appear') { if (out) inner += setVis('hidden'); }
      else if (eff === 'flyIn') { inner += anim('ppt_x', ...pair(pos[0], pos[2])) + anim('ppt_y', ...pair(pos[1], pos[3])); }
      else if (eff === 'floatIn' || eff === 'rise') { inner += effect('fade', tr) + anim('ppt_x', '#ppt_x', '#ppt_x') + anim('ppt_y', ...pair(a.dir === 'top' ? '#ppt_y-.1' : '#ppt_y+.1', '#ppt_y')); }
      else if (eff === 'zoom' || eff === 'fadedZoom' || eff === 'stretch') { inner += anim('ppt_w', ...pair('0', '#ppt_w')) + anim('ppt_h', ...pair('0', '#ppt_h')) + effect('fade', tr); }
      else if (eff === 'growTurn' || eff === 'swivel' || eff === 'spiral' || eff === 'boomerang' || eff === 'flip') { inner += anim('ppt_w', ...pair('0', '#ppt_w')) + anim('ppt_h', ...pair('0', '#ppt_h')) + anim('style.rotation', ...pair('-90', '0')) + effect('fade', tr); }
      else if (eff === 'bounce') { inner += anim('ppt_y', ...pair('#ppt_y-.25', '#ppt_y')) + effect('fade', tr); }
      else if (FILTER[eff]) inner += effect(FILTER[eff](a.dir), tr);
      else inner += effect('fade', tr);
      if (out) inner += setVis('hidden', dur - 1);
    } else if (cls === 'emph') {
      presetID = EMPH_ID[eff] || 26;
      if (eff === 'spin') inner = `<p:animRot by="${Math.round((a.amount ?? 360) * 60000)}">${cBhvr(dur, ['r'])}</p:animRot>`;
      else if (eff === 'growShrink') { const k = Math.round((a.amount ?? 1.5) * 100000); inner = `<p:animScale>${cBhvr(dur)}<p:by x="${k}" y="${k}"/></p:animScale>`; }
      else if (eff === 'transparency') inner = `<p:set>${cBhvr(dur, ['style.opacity'])}<p:to><p:strVal val="0.5"/></p:to></p:set>`;
      else if (eff === 'teeter' || eff === 'wave') inner = `<p:animRot by="120000"><p:cBhvr><p:cTn id="${cid()}" dur="${Math.round(dur / 4)}" autoRev="1" repeatCount="2000" fill="hold"/>${tgt}<p:attrNameLst><p:attrName>r</p:attrName></p:attrNameLst></p:cBhvr></p:animRot>`;
      else inner = `<p:animScale><p:cBhvr><p:cTn id="${cid()}" dur="${Math.round(dur / 2)}" autoRev="1" fill="hold"/>${tgt}</p:cBhvr><p:by x="105000" y="105000"/></p:animScale>`;
    } else {
      cls = 'path'; presetID = 0;
      inner = `<p:animMotion origin="layout" path="${x(a.path || 'M 0 0 L 0.25 0 E')}" pathEditMode="relative" ptsTypes="">${cBhvr(dur, ['ppt_x', 'ppt_y'])}</p:animMotion>`;
    }
    const delay = Math.round((a.delay || 0) * 1000);
    const rep = a.repeat ? ` repeatCount="${Math.round(a.repeat * 1000)}"` : '';
    return `<p:par><p:cTn id="${cid()}" presetID="${presetID}" presetClass="${cls}" presetSubtype="${sub}"${rep} fill="hold" grpId="0" nodeType="${nodeType}"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst>${inner}</p:childTnLst></p:cTn></p:par>`;
  }
  function timingXml(slide, spidOf) {
    const anims = (slide.animations || []).filter((a) => spidOf[a.elId]);
    if (!anims.length) return '';
    const ids = { n: 3 };
    // group into click steps -> after-groups -> effects
    const steps = [];
    anims.forEach((a, i) => {
      if (a.trigger === 'click' || i === 0 || !steps.length) steps.push({ click: a.trigger === 'click', groups: [[a]] });
      else if (a.trigger === 'after') steps[steps.length - 1].groups.push([a]);
      else steps[steps.length - 1].groups[steps[steps.length - 1].groups.length - 1].push(a);
    });
    let seqInner = '';
    for (const st of steps) {
      let t = 0; let groupsXml = '';
      for (const g of st.groups) {
        const gEnd = Math.max(...g.map((a) => (a.delay || 0) + (a.duration ?? 0.5) * (a.repeat || 1)));
        const parId = ids.n++;
        const eff = g.map((a, i) => animXml(a, spidOf[a.elId], ids, i === 0 ? (a.trigger === 'click' ? 'clickEffect' : a.trigger === 'after' ? 'afterEffect' : 'withEffect') : 'withEffect')).join('');
        groupsXml += `<p:par><p:cTn id="${parId}" fill="hold"><p:stCondLst><p:cond delay="${Math.round(t * 1000)}"/></p:stCondLst><p:childTnLst>${eff}</p:childTnLst></p:cTn></p:par>`;
        t += gEnd;
      }
      const outerId = ids.n++;
      seqInner += `<p:par><p:cTn id="${outerId}" fill="hold"><p:stCondLst><p:cond delay="${st.click ? 'indefinite' : '0'}"/>${st.click ? '' : '<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>'}</p:stCondLst><p:childTnLst>${groupsXml}</p:childTnLst></p:cTn></p:par>`;
    }
    const bld = [...new Set(anims.map((a) => a.elId))].filter((id) => slide.elements.find((e) => e.id === id && e.type === 'shape' && e.text))
      .map((id) => `<p:bldP spid="${spidOf[id]}" grpId="0" animBg="1"/>`).join('');
    return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${seqInner}</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst>${bld ? `<p:bldLst>${bld}</p:bldLst>` : ''}</p:timing>`;
  }

  // ---------------------------------------------------------------- theme / master / layouts
  function themeXml(theme, name = 'Office Theme') {
    const c = theme.colors;
    const sys = (k, def) => `<a:${k}><a:srgbClr val="${(c[k] || def).replace('#', '')}"/></a:${k}>`;
    const keys = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
    return `${HDR}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${x(theme.name || name)}"><a:themeElements><a:clrScheme name="${x(theme.name || name)}">${keys.map((k) => sys(k, '#000000')).join('')}</a:clrScheme>
<a:fontScheme name="${x(theme.name || name)}"><a:majorFont><a:latin typeface="${x(theme.fonts.major)}" panose="020F0302020204030204"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="${x(theme.fonts.minor)}" panose="020F0502020204030204"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>
<a:fmtScheme name="Office"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:lumMod val="110000"/><a:satMod val="105000"/><a:tint val="67000"/></a:schemeClr></a:gs><a:gs pos="50000"><a:schemeClr val="phClr"><a:lumMod val="105000"/><a:satMod val="103000"/><a:tint val="73000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:lumMod val="105000"/><a:satMod val="109000"/><a:tint val="81000"/></a:schemeClr></a:gs></a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill><a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:satMod val="103000"/><a:lumMod val="102000"/><a:tint val="94000"/></a:schemeClr></a:gs><a:gs pos="50000"><a:schemeClr val="phClr"><a:satMod val="110000"/><a:lumMod val="100000"/><a:shade val="100000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:lumMod val="99000"/><a:satMod val="120000"/><a:shade val="78000"/></a:schemeClr></a:gs></a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill></a:fillStyleLst>
<a:lnStyleLst><a:ln w="12700" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/><a:miter lim="800000"/></a:ln><a:ln w="19050" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/><a:miter lim="800000"/></a:ln><a:ln w="25400" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/><a:miter lim="800000"/></a:ln></a:lnStyleLst>
<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst><a:outerShdw blurRad="57150" dist="19050" dir="5400000" algn="ctr" rotWithShape="0"><a:srgbClr val="000000"><a:alpha val="63000"/></a:srgbClr></a:outerShdw></a:effectLst></a:effectStyle></a:effectStyleLst>
<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"><a:tint val="95000"/><a:satMod val="170000"/></a:schemeClr></a:solidFill><a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:tint val="93000"/><a:satMod val="150000"/><a:shade val="98000"/><a:lumMod val="102000"/></a:schemeClr></a:gs><a:gs pos="50000"><a:schemeClr val="phClr"><a:tint val="98000"/><a:satMod val="130000"/><a:shade val="90000"/><a:lumMod val="103000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:shade val="63000"/><a:satMod val="120000"/></a:schemeClr></a:gs></a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;
  }
  const CLRMAP_DEF = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2', accent1: 'accent1', accent2: 'accent2', accent3: 'accent3', accent4: 'accent4', accent5: 'accent5', accent6: 'accent6', hlink: 'hlink', folHlink: 'folHlink' };
  const clrMapXml = (theme) => `<p:clrMap ${Object.entries({ ...CLRMAP_DEF, ...(theme?.clrMap || {}) }).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`;
  const CLRMAP = clrMapXml(null);
  function lvlStyle(levels) {
    return levels.map((l, i) => `<a:lvl${i + 1}pPr ${pPrAttrs({ ...l, align: l.align || 'l' })} defTabSz="914400" rtl="0" eaLnBrk="1" latinLnBrk="0" hangingPunct="1">${pPrInner(l)}<a:defRPr sz="${Math.round(l.size * 100)}" kern="1200"><a:solidFill>${clr(l.color || { s: 'tx1' })}</a:solidFill><a:latin typeface="${l.font || '+mn-lt'}"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl${i + 1}pPr>`).join('');
  }
  function masterXml(pres, layoutRids) {
    const W = pres.width, H = pres.height;
    const t = GP.LAYOUTS[1].phs[0], b = GP.LAYOUTS[1].phs[1];
    const ph = (id, name, type, p, idx) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="${type}"${idx ? ` idx="${idx}"` : ''}/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="${E(p.x * W)}" y="${E(p.y * H)}"/><a:ext cx="${E(p.w * W)}" cy="${E(p.h * H)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr vert="horz" lIns="91440" tIns="45720" rIns="91440" bIns="45720" rtlCol="0" anchor="${type === 'title' ? 'ctr' : 't'}"><a:normAutofit/></a:bodyPr><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>${type === 'title' ? 'Click to edit Master title style' : 'Click to edit Master text styles'}</a:t></a:r></a:p></p:txBody></p:sp>`;
    const body = GP.LEVELS.body.map((l) => ({ ...l }));
    const title = [{ ...GP.LEVELS.title[0] }];
    return `${HDR}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>${spTree(ph(2, 'Title Placeholder 1', 'title', t) + ph(3, 'Text Placeholder 2', 'body', b, 1))}</p:cSld>${clrMapXml(pres.theme)}<p:sldLayoutIdLst>${layoutRids.map((rid, i) => `<p:sldLayoutId id="${2147483649 + i}" r:id="${rid}"/>`).join('')}</p:sldLayoutIdLst>
<p:txStyles><p:titleStyle>${lvlStyle(title)}</p:titleStyle><p:bodyStyle>${lvlStyle(body)}</p:bodyStyle><p:otherStyle>${lvlStyle(GP.LEVELS.body.map((l, i) => ({ ...l, bullet: undefined, marL: i * 36, indent: 0, size: 18, spcBef: undefined, lnSpc: undefined })))}</p:otherStyle></p:txStyles></p:sldMaster>`;
  }
  function layoutXml(pres, layoutId, decor, bg, ctx) {
    const lay = GP.LAYOUTS.find((l) => l.id === layoutId) || GP.LAYOUTS[1];
    const W = pres.width, H = pres.height;
    let id = 2; let inner = '';
    const idxs = {};
    lay.phs.forEach((p, i) => {
      const type = p.ph === 'body' ? '' : p.ph === 'pic' ? 'pic' : p.ph;
      const idx = ['title', 'ctrTitle'].includes(p.ph) ? '' : ` idx="${i + 1}"`;
      idxs[i] = i + 1;
      inner += `<p:sp><p:nvSpPr><p:cNvPr id="${id++}" name="${x(GP.LAYOUTS[0] && p.ph)} ${i + 1}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph${type ? ` type="${type}"` : ''}${idx}/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="${E(p.x * W)}" y="${E(p.y * H)}"/><a:ext cx="${E(p.w * W)}" cy="${E(p.h * H)}"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>${x(GP.PROMPTS[p.ph] || 'Click to edit')}</a:t></a:r></a:p></p:txBody></p:sp>`;
    });
    const decorXml = elementsXml(decor, { ...ctx, nextId: () => id++ }, pres.theme);
    const typeAttr = { title: 'title', obj: 'obj', secHead: 'secHead', twoObj: 'twoObj', twoTxTwoObj: 'twoTxTwoObj', titleOnly: 'titleOnly', blank: 'blank', objTx: 'objTx', picTx: 'picTx' }[lay.id] || 'obj';
    return `${HDR}<p:sldLayout ${NS} type="${typeAttr}" preserve="1"${decor.length ? ' showMasterSp="0"' : ''}><p:cSld name="${x(lay.name)}">${bgXml(bg, ctx)}${spTree(decorXml + inner)}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
  }

  // ---------------------------------------------------------------- package helpers
  class Rels {
    constructor() { this.list = []; }
    add(type, target, external) { const id = `rId${this.list.length + 1}`; this.list.push({ id, type, target, external }); return id; }
    find(type, target) { return this.list.find((r) => r.type === type && r.target === target)?.id; }
    xml() { return `${HDR}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${this.list.map((r) => `<Relationship Id="${r.id}" Type="${r.type}" Target="${x(r.target)}"${r.external ? ' TargetMode="External"' : ''}/>`).join('')}</Relationships>`; }
  }
  async function rasterize(url, w, h) {
    const img = new Image(); img.src = url;
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
    const cv = document.createElement('canvas'); cv.width = w || img.naturalWidth || 512; cv.height = h || img.naturalHeight || 512;
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/png');
  }
  async function chartToPng(pres, el) {
    const svgEl = GP.renderElement(pres, el, { mode: 'thumb' }).querySelector('svg');
    const k = 2; const svgStr = new XMLSerializer().serializeToString(svgEl).replace(/style="[^"]*"/, `width="${el.w * k}" height="${el.h * k}"`);
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr.includes('xmlns=') ? svgStr : svgStr.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'));
    try { return await rasterize(url, el.w * k, el.h * k); } catch { return null; }
  }

  // ---------------------------------------------------------------- main
  GP.exportPptx = async function (pres) {
    const zip = new JSZip();
    const ct = { defaults: { rels: 'application/vnd.openxmlformats-package.relationships+xml', xml: 'application/xml' }, overrides: [] };
    const ov = (part, type) => ct.overrides.push([`/${part}`, type]);
    const mediaFiles = {}; // mediaId -> {file, ext}
    let mediaCount = 0;
    const svgPng = {};
    // pre-rasterize svg/webp/bmp images (PowerPoint needs PNG fallback)
    for (const [id, m] of Object.entries(pres.media)) {
      if (/svg|webp|bmp|gif/.test(m.mime) && /svg|webp|bmp/.test(m.mime)) { try { svgPng[id] = await rasterize(m.url); } catch { /* ignore */ } }
    }
    const chartImages = {};
    for (const s of pres.slides) for (const el of s.elements) if (el.type === 'chart') { const png = await chartToPng(pres, el); if (png) chartImages[el.id] = GP.addMedia(pres, png, 'image/png'); }
    function mediaPart(id, forceUrl) {
      const key = forceUrl ? `${id}:png` : id;
      if (mediaFiles[key]) return mediaFiles[key];
      const m = pres.media[id]; if (!m) return null;
      const url = forceUrl || m.url;
      const mime = forceUrl ? 'image/png' : m.mime;
      const ext = Object.entries(GP.MIME).find(([, v]) => v === mime)?.[0] || 'bin';
      const e = ext === 'jpeg' ? 'jpg' : ext;
      const file = `ppt/media/${['mp4', 'mov', 'webm', 'm4v', 'mp3', 'wav', 'm4a', 'ogg', 'wmv', 'wma'].includes(e) ? 'media' : 'image'}${++mediaCount}.${e}`;
      zip.file(file, GP.dataUrlToBytes(url));
      ct.defaults[e] = mime;
      mediaFiles[key] = { file, ext: e };
      return mediaFiles[key];
    }
    let blankPosterId = null;
    const makeCtx = (rels, partDir) => {
      let n = 2; const phCounter = { n: 10 };
      const rel = (file) => '../' + file.slice(file.indexOf('/') + 1);
      void partDir;
      return {
        chartImages,
        nextId: () => n++,
        phIdx: (el) => { if (el.ph?.idxOut) return el.ph.idxOut; return phCounter.n++; },
        media: (id) => {
          const usePng = svgPng[id];
          const mp = mediaPart(id, usePng || null); if (!mp) return null;
          return rels.find(RT.image, rel(mp.file)) || rels.add(RT.image, rel(mp.file));
        },
        svgExt: (id) => {
          if (!svgPng[id] || !/svg/.test(pres.media[id]?.mime || '')) return '';
          const mp = mediaPart(id); const rid = rels.find(RT.image, rel(mp.file)) || rels.add(RT.image, rel(mp.file));
          return `<a:extLst><a:ext uri="{96DAC541-7B7A-43D3-8B79-37D633B846F1}"><asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="${rid}"/></a:ext></a:extLst>`;
        },
        mediaFile: (id, kind) => {
          const mp = mediaPart(id); const r1 = rels.add(kind === 'audio' ? RT.audio : RT.video, rel(mp.file)); const r2 = rels.add(RT.media, rel(mp.file));
          return { link: r1, embed: r2 };
        },
        blankPoster: () => { if (!blankPosterId) blankPosterId = GP.addMedia(pres, 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'image/png'); return blankPosterId; },
        link: (url) => {
          if (!url || url === '#slide') return null;
          return rels.find(RT.hyperlink, url) || rels.add(RT.hyperlink, url, true);
        },
      };
    };

    // ---- layouts: one per unique (layout type, decoration set, background)
    const layoutKeys = []; const layoutOf = [];
    pres.slides.forEach((s) => {
      const decor = GP.decorFor(pres, s).map(({ id, locked, ...rest }) => rest);
      const bg = s.layoutBg || pres.theme.bg || null;
      const key = JSON.stringify([s.layout || 'obj', decor, bg]);
      let i = layoutKeys.findIndex((k) => k.key === key);
      if (i < 0) { layoutKeys.push({ key, layout: s.layout || 'obj', decor, bg }); i = layoutKeys.length - 1; }
      layoutOf.push(i);
    });
    // make sure the common layouts exist for "New Slide" in PowerPoint
    const masterRels = new Rels();
    const layoutRids = [];
    layoutKeys.forEach((lk, i) => {
      const file = `ppt/slideLayouts/slideLayout${i + 1}.xml`;
      const rels = new Rels(); rels.add(RT.master, '../slideMasters/slideMaster1.xml');
      zip.file(file, layoutXml(pres, lk.layout, lk.decor, lk.bg, makeCtx(rels)));
      zip.file(`ppt/slideLayouts/_rels/slideLayout${i + 1}.xml.rels`, rels.xml());
      ov(file, 'application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml');
      layoutRids.push(masterRels.add(RT.layout, `../slideLayouts/slideLayout${i + 1}.xml`));
    });
    masterRels.add(RT.theme, '../theme/theme1.xml');
    zip.file('ppt/slideMasters/slideMaster1.xml', masterXml(pres, layoutRids));
    zip.file('ppt/slideMasters/_rels/slideMaster1.xml.rels', masterRels.xml());
    ov('ppt/slideMasters/slideMaster1.xml', 'application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml');
    zip.file('ppt/theme/theme1.xml', themeXml(pres.theme));
    ov('ppt/theme/theme1.xml', 'application/vnd.openxmlformats-officedocument.theme+xml');

    // ---- notes master
    const hasNotes = pres.slides.some((s) => s.notes?.trim());
    if (hasNotes) {
      zip.file('ppt/theme/theme2.xml', themeXml(GP.makeTheme(GP.THEMES[0])));
      ov('ppt/theme/theme2.xml', 'application/vnd.openxmlformats-officedocument.theme+xml');
      zip.file('ppt/notesMasters/notesMaster1.xml', `${HDR}<p:notesMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>${spTree(`<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg" idx="2"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="685800" y="1143000"/><a:ext cx="5486400" cy="3086100"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln w="12700"><a:solidFill><a:prstClr val="black"/></a:solidFill></a:ln></p:spPr></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" sz="quarter" idx="3"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="685800" y="4400550"/><a:ext cx="5486400" cy="3600450"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>Click to edit Master text styles</a:t></a:r></a:p></p:txBody></p:sp>`)}</p:cSld>${CLRMAP}<p:notesStyle>${lvlStyle([{ size: 12, color: { s: 'tx1' }, font: '+mn-lt', marL: 0, indent: 0 }])}</p:notesStyle></p:notesMaster>`);
      zip.file('ppt/notesMasters/_rels/notesMaster1.xml.rels', `${HDR}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RT.theme}" Target="../theme/theme2.xml"/></Relationships>`);
      ov('ppt/notesMasters/notesMaster1.xml', 'application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml');
    }

    // ---- slides
    const presRels = new Rels();
    presRels.add(RT.master, 'slideMasters/slideMaster1.xml');
    const notesMasterRid = hasNotes ? presRels.add(RT.notesMaster, 'notesMasters/notesMaster1.xml') : null;
    const sldIds = [];
    pres.slides.forEach((s, si) => {
      const n = si + 1;
      const file = `ppt/slides/slide${n}.xml`;
      const rels = new Rels();
      rels.add(RT.layout, `../slideLayouts/slideLayout${layoutOf[si] + 1}.xml`);
      const ctx = makeCtx(rels);
      // placeholder idx consistent with layout: map body placeholders in order
      const lay = GP.LAYOUTS.find((l) => l.id === (s.layout || 'obj')) || GP.LAYOUTS[1];
      let bodyI = 0;
      const bodyIdx = lay.phs.map((p, i) => ({ p, idx: i + 1 })).filter((q) => !['title', 'ctrTitle'].includes(q.p.ph));
      s.elements.forEach((el) => { if (el.ph && !['title', 'ctrTitle'].includes(el.ph.type)) { const m = bodyIdx[bodyI++]; el.ph.idxOut = m ? m.idx : 100 + bodyI; } });
      const spidOf = {};
      const origNext = ctx.nextId;
      ctx.nextId = (el) => { const id = origNext(); if (el) spidOf[el.id] = id; return id; };
      const tree = elementsXml(s.elements, ctx, pres.theme);
      s.elements.forEach((el) => { if (el.ph) delete el.ph.idxOut; });
      const xml = `${HDR}<p:sld ${NS} ${NS_EXT} mc:Ignorable="p14 p15"${s.hidden ? ' show="0"' : ''}><p:cSld>${bgXml(s.bg, ctx)}${spTree(tree)}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${transitionXml(s.transition)}${timingXml(s, spidOf)}</p:sld>`;
      if (hasNotes && s.notes?.trim()) {
        const nf = `ppt/notesSlides/notesSlide${n}.xml`;
        const paras = s.notes.split('\n').map((l) => `<a:p><a:r><a:rPr lang="en-US" dirty="0"/><a:t>${x(l)}</a:t></a:r></a:p>`).join('');
        zip.file(nf, `${HDR}<p:notes ${NS}><p:cSld>${spTree(`<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr><p:spPr/></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${paras}</p:txBody></p:sp>`)}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`);
        zip.file(`ppt/notesSlides/_rels/notesSlide${n}.xml.rels`, `${HDR}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RT.notesMaster}" Target="../notesMasters/notesMaster1.xml"/><Relationship Id="rId2" Type="${RT.slide}" Target="../slides/slide${n}.xml"/></Relationships>`);
        ov(nf, 'application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml');
        rels.add(RT.notesSlide, `../notesSlides/notesSlide${n}.xml`);
      }
      zip.file(file, xml);
      zip.file(`ppt/slides/_rels/slide${n}.xml.rels`, rels.xml());
      ov(file, 'application/vnd.openxmlformats-officedocument.presentationml.slide+xml');
      sldIds.push(presRels.add(RT.slide, `slides/slide${n}.xml`));
    });
    presRels.add(RT.theme, 'theme/theme1.xml');
    presRels.add(RT.presProps, 'presProps.xml');
    presRels.add(RT.viewProps, 'viewProps.xml');
    presRels.add(RT.tableStyles, 'tableStyles.xml');

    const sections = pres.sections?.length ? `<p:extLst><p:ext uri="{521415D9-36F7-43E2-AB2F-B90AF26B5E84}"><p14:sectionLst xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main">${pres.sections.map((sec, i) => {
      const end = pres.sections[i + 1]?.start ?? pres.slides.length;
      const ids = []; for (let k = sec.start; k < end; k++) ids.push(`<p14:sldId id="${256 + k}"/>`);
      return `<p14:section name="${x(sec.name)}" id="{${crypto.randomUUID().toUpperCase()}}"><p14:sldIdLst>${ids.join('')}</p14:sldIdLst></p14:section>`;
    }).join('')}</p14:sectionLst></p:ext></p:extLst>` : '';
    zip.file('ppt/presentation.xml', `${HDR}<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>${notesMasterRid ? `<p:notesMasterIdLst><p:notesMasterId r:id="${notesMasterRid}"/></p:notesMasterIdLst>` : ''}<p:sldIdLst>${sldIds.map((rid, i) => `<p:sldId id="${256 + i}" r:id="${rid}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${E(pres.width)}" cy="${E(pres.height)}"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle>${lvlStyle(GP.LEVELS.body.map((l, i) => ({ size: 18, color: { s: 'tx1' }, font: '+mn-lt', marL: i * 36, indent: 0, align: 'l' })))}</p:defaultTextStyle>${sections}</p:presentation>`);
    zip.file('ppt/_rels/presentation.xml.rels', presRels.xml());
    ov('ppt/presentation.xml', 'application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml');
    zip.file('ppt/presProps.xml', `${HDR}<p:presentationPr ${NS}/>`);
    ov('ppt/presProps.xml', 'application/vnd.openxmlformats-officedocument.presentationml.presProps+xml');
    zip.file('ppt/viewProps.xml', `${HDR}<p:viewPr ${NS}><p:normalViewPr><p:restoredLeft sz="15620"/><p:restoredTop sz="94660"/></p:normalViewPr><p:gridSpacing cx="76200" cy="76200"/></p:viewPr>`);
    ov('ppt/viewProps.xml', 'application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml');
    zip.file('ppt/tableStyles.xml', `${HDR}<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>`);
    ov('ppt/tableStyles.xml', 'application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml');
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    zip.file('docProps/core.xml', `${HDR}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(pres.props?.title || '')}</dc:title><dc:creator>${x(pres.props?.author || '')}</dc:creator><cp:lastModifiedBy>geePresent</cp:lastModifiedBy><cp:revision>1</cp:revision><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`);
    ov('docProps/core.xml', 'application/vnd.openxmlformats-package.core-properties+xml');
    zip.file('docProps/app.xml', `${HDR}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>geePresent</Application><PresentationFormat>${Math.abs(pres.width / pres.height - 4 / 3) < 0.01 ? 'On-screen Show (4:3)' : 'Widescreen'}</PresentationFormat><Slides>${pres.slides.length}</Slides><AppVersion>16.0000</AppVersion></Properties>`);
    ov('docProps/app.xml', 'application/vnd.openxmlformats-officedocument.extended-properties+xml');
    zip.file('_rels/.rels', `${HDR}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>`);
    zip.file('[Content_Types].xml', `${HDR}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${Object.entries(ct.defaults).map(([e, t]) => `<Default Extension="${e}" ContentType="${t}"/>`).join('')}${ct.overrides.map(([p, t]) => `<Override PartName="${p}" ContentType="${t}"/>`).join('')}</Types>`);
    // cleanup temp chart media
    Object.values(chartImages).forEach((id) => delete pres.media[id]);
    if (blankPosterId) delete pres.media[blankPosterId];
    return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
  };
})(window.GP);
