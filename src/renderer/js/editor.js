'use strict';
/* geePresent — slide canvas editor: selection, move/resize/rotate, text editing, drawing */
(function (GP) {
  const $ = GP.$, $$ = GP.$$;
  const A = GP.app;
  const PX = 4 / 3; // css px per pt at 100%
  const E = GP.editor = {};
  let slideNode = null;

  const k = () => PX * A.zoomVal; // screen px per pt
  const toPt = (clientX, clientY) => { const r = $('#canvas').getBoundingClientRect(); return { x: (clientX - r.left) / k(), y: (clientY - r.top) / k() }; };

  // ---------------------------------------------------------------- zoom
  E.fit = function () { A.zoom = 'fit'; E.applyZoom(); GP.updateStatus(); };
  E.applyZoom = function () {
    const wrap = $('#canvasWrap'); if (!wrap || !A.pres) return;
    if (A.zoom === 'fit') {
      const W = wrap.clientWidth - 48, H = wrap.clientHeight - 48;
      A.zoomVal = Math.max(0.1, Math.min(W / (A.pres.width * PX), H / (A.pres.height * PX)));
    } else A.zoomVal = A.zoom;
    const c = $('#canvas');
    c.style.width = `${A.pres.width * k()}px`; c.style.height = `${A.pres.height * k()}px`;
    $('#selLayer').style.width = c.style.width; $('#selLayer').style.height = c.style.height;
    if (slideNode) slideNode.style.transform = `scale(${A.zoomVal})`;
    const sl = $('#selLayer'); sl.style.left = `${c.offsetLeft}px`; sl.style.top = `${c.offsetTop}px`;
    if (A.ruler) GP.panes?.ruler();
    E.drawSelection();
    $('#zPct').textContent = `${Math.round(A.zoomVal * 100)}%`;
  };

  // ---------------------------------------------------------------- render
  E.render = function () {
    if (!A.pres || A.view === 'sorter') return;
    const c = $('#canvas');
    const editingId = A.editing;
    c.innerHTML = '';
    const s = A.slide();
    slideNode = GP.renderSlide(A.pres, s, { mode: 'edit', slideNum: A.cur + 1 });
    slideNode.style.transformOrigin = '0 0';
    slideNode.querySelectorAll('.el').forEach((n) => { n._model = s.elements.find((e) => e.id === n.dataset.id); });
    c.appendChild(slideNode);
    if (E._lastSlide !== s.id) { const sn = slideNode; sn.style.setProperty('--z', `scale(${A.zoomVal})`); sn.classList.add('slide-enter'); setTimeout(() => sn.classList.remove('slide-enter'), 320); E._lastSlide = s.id; }
    if (A.grid) c.classList.add('grid'); else c.classList.remove('grid');
    c.classList.toggle('guides', !!A.guides);
    GP.fitText(slideNode);
    E.applyZoom();
    if (editingId && A.el(editingId)) E.beginEdit(editingId, false, true);
    else A.editing = null;
    E.drawSelection();
  };
  E.renderElement = function (el) {
    const old = slideNode?.querySelector(`.el[data-id="${el.id}"]`); if (!old) return E.render();
    const n = GP.renderElement(A.pres, el, { mode: 'edit', slideNum: A.cur + 1, pres: A.pres }); n._model = el;
    old.replaceWith(n); GP.fitText(slideNode);
    return n;
  };
  E.node = (id) => slideNode?.querySelector(`.el[data-id="${id}"]`);

  // ---------------------------------------------------------------- selection overlay
  E.drawSelection = function (guides = []) {
    const layer = $('#selLayer'); if (!layer) return;
    layer.innerHTML = '';
    const K = k();
    const els = A.selected();
    els.forEach((el) => {
      const b = document.createElement('div');
      b.className = `sel-box${A.editing === el.id ? ' editing' : ''}${el.group ? ' grouped' : ''}`;
      b.dataset.id = el.id;
      Object.assign(b.style, { left: `${el.x * K}px`, top: `${el.y * K}px`, width: `${Math.max(1, el.w * K)}px`, height: `${Math.max(1, el.h * K)}px`, transform: el.rot ? `rotate(${el.rot}deg)` : '' });
      if (els.length === 1 && !el.locked) {
        const lineLike = E.node(el.id)?.classList.contains('linelike');
        const hs = lineLike ? ['nw', 'se'] : ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
        b.innerHTML = hs.map((h) => `<i class="hd h-${h}" data-h="${h}"></i>`).join('') + (lineLike ? '' : '<i class="hd rot" data-h="rot"><span class="ms">refresh</span></i>');
        if (el.adj && el.type === 'shape' && GP.PRESETS[el.geom] && !lineLike) b.insertAdjacentHTML('beforeend', '<i class="hd adj" data-h="adj"></i>');
      }
      layer.appendChild(b);
    });
    guides.forEach((g) => { const d = document.createElement('div'); d.className = `guide ${g.v ? 'v' : 'h'}`; if (g.v) Object.assign(d.style, { left: `${g.v * K}px`, top: 0, height: '100%' }); else Object.assign(d.style, { top: `${g.h * K}px`, left: 0, width: '100%' }); layer.appendChild(d); });
    if (A.guides) { [A.pres.width / 2].forEach((v) => layer.insertAdjacentHTML('beforeend', `<div class="guide static v" style="left:${v * K}px;top:0;height:100%"></div>`)); layer.insertAdjacentHTML('beforeend', `<div class="guide static h" style="top:${(A.pres.height / 2) * K}px;left:0;width:100%"></div>`); }
  };
  E.select = function (ids, add) {
    if (A.editing) E.commitText();
    if (!add) A.sel.clear();
    ids.forEach((id) => {
      const el = A.el(id); if (!el) return;
      if (el.group && !add) A.slide().elements.filter((e) => e.group === el.group).forEach((e) => A.sel.add(e.id));
      else if (add && A.sel.has(id)) A.sel.delete(id); else A.sel.add(id);
    });
    A.selAnim = null;
    E.drawSelection(); GP.ribbon.update(); GP.panes.update();
  };
  E.setCursor = function () { $('#canvasWrap').classList.toggle('tool-cross', !!A.tool && !A.tool.startsWith('eraser')); $('#canvasWrap').classList.toggle('tool-eraser', A.tool === 'eraser'); };

  // ---------------------------------------------------------------- mouse
  let drag = null;
  function onDown(e) {
    if (e.button === 2) return;
    const wrap = $('#canvasWrap');
    wrap.focus({ preventScroll: true });
    const p = toPt(e.clientX, e.clientY);
    // tools
    if (A.tool) {
      if (A.tool.startsWith('pen') || A.tool === 'scribble' || A.tool === 'freeform') { startInk(e, p); return; }
      if (A.tool === 'eraser') { eraseAt(e); drag = { mode: 'erase' }; return; }
      drag = { mode: 'create', start: p, cur: p };
      return;
    }
    const handle = e.target.closest('.hd');
    if (handle) { startHandle(e, handle.dataset.h, p); return; }
    // editing text: let clicks inside the edited text through
    if (A.editing && e.target.closest(`.el[data-id="${A.editing}"] .tx`)) return;
    const node = e.target.closest('.el:not(.decor)');
    const box = e.target.closest('.sel-box');
    const id = node?.dataset.id || box?.dataset.id;
    if (A.editing && A.editing !== id) E.commitText();
    if (id) {
      const el = A.el(id);
      if (e.shiftKey || e.ctrlKey) { E.select([id], true); return; }
      if (!A.sel.has(id)) E.select([id]);
      else if (el.group && A.sel.size > 1 && e.detail === 1 && drag?.lastId === id) { A.sel = new Set([id]); E.drawSelection(); }
      // second click on a selected text shape enters edit mode
      if (A.sel.has(id) && el.text && e.detail >= 2) { E.beginEdit(id); return; }
      const starts = A.selected().map((x) => ({ id: x.id, x: x.x, y: x.y }));
      drag = { mode: 'move', start: p, starts, moved: false, lastId: id, alt: e.altKey, clickTextEdit: el.text && A.sel.size === 1 && A.sel.has(id) && wasSelected(id) };
      return;
    }
    // empty area -> marquee
    if (!e.shiftKey) E.select([]);
    drag = { mode: 'marquee', start: p, cur: p };
  }
  let lastSelected = null;
  function wasSelected(id) { const r = lastSelected === id; return r; }
  function onMove(e) {
    if (!drag) {
      const hover = e.target.closest?.('.el:not(.decor)');
      $('#canvasWrap').classList.toggle('hover-move', !!hover && !A.tool && !(A.editing && hover.dataset.id === A.editing));
      return;
    }
    const p = toPt(e.clientX, e.clientY);
    if (drag.mode === 'move') {
      let dx = p.x - drag.start.x, dy = p.y - drag.start.y;
      if (!drag.moved && Math.hypot(dx, dy) * k() < 3) return;
      if (!drag.moved) { A.history.push(A.pres, 'Move'); drag.moved = true; if (drag.alt || e.ctrlKey) duplicateForDrag(); }
      if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      const els = drag.starts.map((s) => ({ s, el: A.el(s.id) })).filter((o) => o.el);
      // smart guides
      const guides = [];
      if (!e.altKey) {
        const bb = { x: Math.min(...els.map((o) => o.s.x)) + dx, y: Math.min(...els.map((o) => o.s.y)) + dy };
        bb.w = Math.max(...els.map((o) => o.s.x + o.el.w)) - Math.min(...els.map((o) => o.s.x)); bb.h = Math.max(...els.map((o) => o.s.y + o.el.h)) - Math.min(...els.map((o) => o.s.y));
        const tol = 5 / k();
        const xs = [0, A.pres.width / 2, A.pres.width]; const ys = [0, A.pres.height / 2, A.pres.height];
        A.slide().elements.forEach((o) => { if (A.sel.has(o.id)) return; xs.push(o.x, o.x + o.w / 2, o.x + o.w); ys.push(o.y, o.y + o.h / 2, o.y + o.h); });
        const snap = (pos, size, cands) => { for (const [off] of [[0], [size / 2], [size]]) for (const c of cands) if (Math.abs(pos + off - c) < tol) return { d: c - (pos + off), at: c }; return null; };
        const sx = snap(bb.x, bb.w, xs), sy = snap(bb.y, bb.h, ys);
        if (sx) { dx += sx.d; guides.push({ v: sx.at }); }
        if (sy) { dy += sy.d; guides.push({ h: sy.at }); }
      }
      els.forEach(({ s, el }) => { el.x = s.x + dx; el.y = s.y + dy; const n = E.node(el.id); if (n) { n.style.left = `${el.x}pt`; n.style.top = `${el.y}pt`; } });
      E.drawSelection(guides);
    } else if (drag.mode === 'marquee' || drag.mode === 'create') {
      drag.cur = p;
      let m = $('#marquee'); if (!m) { m = document.createElement('div'); m.id = 'marquee'; $('#selLayer').appendChild(m); }
      let x1 = Math.min(drag.start.x, p.x), y1 = Math.min(drag.start.y, p.y), x2 = Math.max(drag.start.x, p.x), y2 = Math.max(drag.start.y, p.y);
      if (drag.mode === 'create' && e.shiftKey) { const s = Math.max(x2 - x1, y2 - y1); x2 = x1 + s; y2 = y1 + s; }
      Object.assign(m.style, { left: `${x1 * k()}px`, top: `${y1 * k()}px`, width: `${(x2 - x1) * k()}px`, height: `${(y2 - y1) * k()}px` });
      m.className = drag.mode === 'create' ? 'creating' : '';
      drag.rect = { x1, y1, x2, y2 };
    } else if (drag.mode === 'handle') moveHandle(e, p);
    else if (drag.mode === 'ink') moveInk(p);
    else if (drag.mode === 'erase') eraseAt(e);
  }
  function onUp(e) {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.mode === 'move') {
      if (d.moved) { A.setDirty(); GP.refreshThumb(A.cur); GP.panes.update(); E.drawSelection(); }
      else if (d.clickTextEdit && !e.shiftKey) { E.beginEdit(d.lastId, false, false, e); }
      lastSelected = A.sel.size === 1 ? [...A.sel][0] : null;
    } else if (d.mode === 'marquee') {
      $('#marquee')?.remove();
      if (d.rect && (d.rect.x2 - d.rect.x1) * k() > 3) {
        const r = d.rect;
        const ids = A.slide().elements.filter((el) => el.x >= r.x1 && el.y >= r.y1 && el.x + el.w <= r.x2 && el.y + el.h <= r.y2).map((el) => el.id);
        E.select(ids, e.shiftKey);
      }
    } else if (d.mode === 'create') {
      $('#marquee')?.remove();
      const r = d.rect || { x1: d.start.x, y1: d.start.y, x2: d.start.x, y2: d.start.y };
      let w = r.x2 - r.x1, h = r.y2 - r.y1;
      const tool = A.tool;
      if (tool === 'textbox') {
        const el = GP.makeTextBox(r.x1, r.y1, w > 10 ? w : 160);
        if (h > 10) { el.h = h; el.text.autofit = null; }
        A.tool = null; E.setCursor();
        GP.addElement(el, 'Insert Text Box');
        E.beginEdit(el.id, true);
      } else if (tool?.startsWith('shape:')) {
        const geom = tool.slice(6);
        const isLine = GP.geomPath(geom, 10, 10).isLine;
        if (w < 3 && h < 3) { w = isLine ? 144 : 72; h = isLine ? 0 : 72; }
        const el = GP.makeShape(geom, r.x1, r.y1, w, isLine ? (d.cur.y - d.start.y) : h);
        if (isLine) { el.x = Math.min(d.start.x, d.cur.x); el.y = Math.min(d.start.y, d.cur.y); el.w = Math.abs(d.cur.x - d.start.x) || 144; el.h = Math.abs(d.cur.y - d.start.y); el.flipH = d.cur.x < d.start.x; el.flipV = d.cur.y < d.start.y; }
        A.tool = null; E.setCursor();
        GP.addElement(el, 'Insert Shape');
      }
    } else if (d.mode === 'handle') endHandle();
    else if (d.mode === 'ink') endInk();
  }
  function duplicateForDrag() {
    const s = A.slide();
    const copies = A.selected().map((el) => { const c = GP.clone(el); c.id = GP.uid(); s.elements.push(c); return c; });
    drag.starts = copies.map((c) => ({ id: c.id, x: c.x, y: c.y }));
    A.sel = new Set(copies.map((c) => c.id));
    copies.forEach((c) => { const n = GP.renderElement(A.pres, c, { mode: 'edit' }); n._model = c; slideNode.appendChild(n); });
  }

  // ---------------------------------------------------------------- handles (resize / rotate / adjust)
  function startHandle(e, h, p) {
    e.stopPropagation();
    const el = A.selected()[0]; if (!el) return;
    A.history.push(A.pres, h === 'rot' ? 'Rotate' : 'Resize');
    drag = { mode: 'handle', h, el, orig: { x: el.x, y: el.y, w: el.w, h: el.h, rot: el.rot || 0, adj: el.adj ? [...el.adj] : null, flipH: el.flipH, flipV: el.flipV }, start: p };
  }
  function moveHandle(e, p) {
    const { h, el, orig } = drag;
    const cx = orig.x + orig.w / 2, cy = orig.y + orig.h / 2;
    if (h === 'rot') {
      let a = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI + 90;
      if (e.shiftKey) a = Math.round(a / 15) * 15;
      el.rot = ((Math.round(a) % 360) + 360) % 360;
    } else if (h === 'adj') {
      const dx = (p.x - drag.start.x) / Math.max(orig.w, 1);
      el.adj = [GP.clamp((orig.adj?.[0] ?? 16667) + dx * 100000, 0, 50000), ...(orig.adj?.slice(1) || [])];
    } else {
      const rad = (orig.rot || 0) * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad);
      // pointer in element-local coords
      const lx = (p.x - cx) * cos + (p.y - cy) * sin, ly = -(p.x - cx) * sin + (p.y - cy) * cos;
      let l = -orig.w / 2, r = orig.w / 2, t = -orig.h / 2, b = orig.h / 2;
      const lineLike = E.node(el.id)?.classList.contains('linelike');
      if (lineLike) {
        // endpoints: move the dragged end freely
        const sx = orig.flipH ? orig.x + orig.w : orig.x, sy = orig.flipV ? orig.y + orig.h : orig.y;
        const ex = orig.flipH ? orig.x : orig.x + orig.w, ey = orig.flipV ? orig.y : orig.y + orig.h;
        let [ax, ay, bx, by] = h === 'nw' ? [p.x, p.y, ex, ey] : [sx, sy, p.x, p.y];
        if (e.shiftKey) { const ang = Math.round(Math.atan2(by - ay, bx - ax) / (Math.PI / 4)) * (Math.PI / 4); const L = Math.hypot(bx - ax, by - ay); if (h === 'nw') { ax = bx - Math.cos(ang) * L; ay = by - Math.sin(ang) * L; } else { bx = ax + Math.cos(ang) * L; by = ay + Math.sin(ang) * L; } }
        el.x = Math.min(ax, bx); el.y = Math.min(ay, by); el.w = Math.abs(bx - ax); el.h = Math.abs(by - ay); el.flipH = bx < ax; el.flipV = by < ay;
      } else {
        if (h.includes('w')) l = Math.min(lx, r - 1); if (h.includes('e')) r = Math.max(lx, l + 1);
        if (h.includes('n')) t = Math.min(ly, b - 1); if (h.includes('s')) b = Math.max(ly, t + 1);
        const keepAspect = e.shiftKey || (el.type === 'image' && h.length === 2 && !e.ctrlKey);
        if (keepAspect && h.length === 2) {
          const ar = orig.w / Math.max(orig.h, 0.01); let nw = r - l, nh = b - t;
          if (nw / nh > ar) nw = nh * ar; else nh = nw / ar;
          if (h.includes('w')) l = r - nw; else r = l + nw;
          if (h.includes('n')) t = b - nh; else b = t + nh;
        }
        if (e.ctrlKey && !keepAspect) { const mx = Math.max(Math.abs(l), Math.abs(r)), my = Math.max(Math.abs(t), Math.abs(b)); if (h.match(/[we]/)) { l = -mx; r = mx; } if (h.match(/[ns]/)) { t = -my; b = my; } }
        const nw = r - l, nh = b - t;
        const mcx = (l + r) / 2, mcy = (t + b) / 2; // local center offset
        const wcx = cx + mcx * cos - mcy * sin, wcy = cy + mcx * sin + mcy * cos;
        el.w = nw; el.h = nh; el.x = wcx - nw / 2; el.y = wcy - nh / 2;
        if (el.type === 'table') { const sx = nw / orig.w, sy = nh / orig.h; el.table.cols = el.table.cols.map((c) => c * sx); if (Math.abs(sy - 1) > 0.001) el.table.rows.forEach((rw) => { rw.h *= sy; }); drag.orig = { ...orig, w: nw, h: nh, x: el.x, y: el.y }; drag.start = p; }
      }
    }
    E.renderElement(el); E.drawSelection();
    showSizeTip(e, el);
  }
  function showSizeTip(e, el) {
    let t = $('#sizeTip'); if (!t) { t = document.createElement('div'); t.id = 'sizeTip'; document.body.appendChild(t); }
    t.textContent = drag?.h === 'rot' ? `${Math.round(el.rot || 0)}°` : `${(el.w / 72 * 2.54).toFixed(2)} cm × ${(el.h / 72 * 2.54).toFixed(2)} cm`;
    Object.assign(t.style, { left: `${e.clientX + 14}px`, top: `${e.clientY + 14}px`, display: 'block' });
  }
  function endHandle() { $('#sizeTip')?.remove(); A.setDirty(); GP.refreshThumb(A.cur); GP.panes.update(); GP.ribbon.update(); }

  // ---------------------------------------------------------------- ink / freeform
  let ink = null;
  function startInk(e, p) {
    const pen = A.pen || { color: '#000000', width: 1, alpha: 1 };
    ink = { pts: [p], pen, freeform: A.tool === 'freeform' || A.tool === 'scribble' };
    drag = { mode: 'ink' };
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'inkLive'; svg.setAttribute('class', 'ink-live');
    svg.innerHTML = `<polyline fill="none" stroke="${pen.color}" stroke-opacity="${pen.alpha}" stroke-width="${pen.width * k()}" stroke-linecap="round" stroke-linejoin="round"/>`;
    $('#selLayer').appendChild(svg);
  }
  function moveInk(p) {
    const last = ink.pts[ink.pts.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) < 0.8) return;
    ink.pts.push(p);
    $('#inkLive polyline').setAttribute('points', ink.pts.map((q) => `${q.x * k()},${q.y * k()}`).join(' '));
  }
  function endInk() {
    $('#inkLive')?.remove();
    const pts = ink.pts; const pen = ink.pen; const free = ink.freeform; ink = null;
    if (pts.length < 2) return;
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1;
    const S = 100;
    const cmds = [{ t: 'M', pts: [[(pts[0].x - x0) * S, (pts[0].y - y0) * S]] }];
    for (let i = 1; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; cmds.push({ t: 'Q', pts: [[(a.x - x0) * S, (a.y - y0) * S], [((a.x + b.x) / 2 - x0) * S, ((a.y + b.y) / 2 - y0) * S]] }); }
    const lp = pts[pts.length - 1]; cmds.push({ t: 'L', pts: [[(lp.x - x0) * S, (lp.y - y0) * S]] });
    const el = { id: GP.uid(), type: 'shape', geom: 'cust', name: free ? 'Freeform: Shape' : 'Ink', x: x0, y: y0, w, h, rot: 0, cust: [{ w: w * S, h: h * S, fill: 'none', cmds }], fill: null, line: { color: free ? { s: 'accent1' } : pen.color, width: free ? 1.5 : pen.width, cap: 'rnd' }, ink: !free };
    if (pen.alpha < 1 && !free) el.line.color = { c: pen.color, mods: { alpha: pen.alpha } };
    A.mutate(free ? 'Freeform' : 'Ink', () => { A.slide().elements.push(el); A.sel.clear(); });
    if (free) { A.tool = null; E.setCursor(); }
  }
  function eraseAt(e) {
    const n = document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest?.('.el')).find((x) => x && x._model?.ink);
    if (n) A.mutate('Erase', () => { A.slide().elements = A.slide().elements.filter((x) => x.id !== n.dataset.id); });
  }

  // ---------------------------------------------------------------- text editing
  let editSnap = null;
  E.beginEdit = function (id, selectAll, restore, clickEvent) {
    const el = A.el(id); if (!el || !el.text && el.type !== 'shape' && el.type !== 'table') return;
    if (el.type === 'shape' && !el.text) { A.history.push(A.pres, 'Add Text'); el.text = GP.emptyText('shape', { anchor: 'ctr' }); E.renderElement(el); }
    if (!restore) editSnap = A.history.snap(A.pres);
    A.editing = id; A.sel = new Set([id]);
    const node = E.node(id); if (!node) return;
    node.classList.add('editing');
    const tx = el.type === 'table' ? null : node.querySelector('.tx');
    if (el.type === 'table') { node.querySelectorAll('.cell-tx').forEach((c) => { c.contentEditable = 'true'; }); const td = clickEvent ? document.elementFromPoint(clickEvent.clientX, clickEvent.clientY)?.closest('.cell-tx') : node.querySelector('.cell-tx'); td?.focus(); E.drawSelection(); GP.ribbon.update(); return; }
    if (!tx) return;
    const prompt = tx.querySelector('.prompt');
    if (prompt) { prompt.classList.remove('prompt'); prompt.innerHTML = `<span style="${prompt.firstElementChild?.getAttribute('style') || ''}"><br></span>`; }
    tx.contentEditable = 'true';
    tx.focus({ preventScroll: true });
    const s = getSelection();
    if (selectAll || prompt) { const r = document.createRange(); r.selectNodeContents(tx); if (prompt) r.collapse(true); s.removeAllRanges(); s.addRange(r); }
    else if (clickEvent) { const r = document.caretRangeFromPoint(clickEvent.clientX, clickEvent.clientY); if (r && tx.contains(r.startContainer)) { s.removeAllRanges(); s.addRange(r); } }
    else if (!restore) { const r = document.createRange(); r.selectNodeContents(tx); r.collapse(false); s.removeAllRanges(); s.addRange(r); }
    tx.oninput = () => { autoGrow(el, node); };
    tx.onkeydown = (ev) => onEditKey(ev, el, tx);
    tx.onpaste = (ev) => {
      const items = [...(ev.clipboardData?.items || [])];
      if (items.some((i) => i.type.startsWith('image/'))) return; // handled globally
      ev.preventDefault();
      const text = ev.clipboardData.getData('text/plain');
      document.execCommand('insertText', false, text);
    };
    E.drawSelection(); GP.ribbon.update();
  };
  function autoGrow(el, node) {
    if (el.text.autofit?.type === 'shape') {
      const tx = node.querySelector('.tx'); const ins = el.text.insets || {};
      const need = tx.scrollHeight / k() * A.zoomVal / A.zoomVal; // in pt (tx scrolls in css px unscaled by zoom transform)
      const hpt = tx.scrollHeight * 0.75 + (ins.t ?? 3.6) + (ins.b ?? 3.6);
      void need;
      if (Math.abs(hpt - el.h) > 0.5) { el.h = hpt; node.style.height = `${hpt}pt`; E.drawSelection(); }
    } else if (el.text.autofit?.type === 'norm' && !el.text.autofit.fontScale) GP.fitText(slideNode);
  }
  function onEditKey(ev, el, tx) {
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); E.commitText(); E.drawSelection(); $('#canvasWrap').focus(); return; }
    if (ev.key === 'Tab') {
      ev.preventDefault(); ev.stopPropagation();
      if (isBulleted(el, tx)) { E.paraCmd(ev.shiftKey ? 'outdent' : 'indent'); return; }
      document.execCommand('insertText', false, '\t');
      return;
    }
    if (ev.key === 'Enter' && ev.shiftKey) { ev.preventDefault(); document.execCommand('insertLineBreak'); return; }
    ev.stopPropagation();
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey) {
      const key = ev.key.toLowerCase();
      const m = { b: 'bold', i: 'italic', u: 'underline', e: 'center', l: 'left', r: 'right', j: 'justify' };
      if (m[key]) { ev.preventDefault(); if (['center', 'left', 'right', 'justify'].includes(m[key])) E.paraCmd('align', { center: 'ctr', left: 'l', right: 'r', justify: 'just' }[m[key]]); else E.textCmd(m[key]); return; }
      if (ev.key === ']' || ev.key === '>') { ev.preventDefault(); E.textCmd('grow'); return; }
      if (ev.key === '[' || ev.key === '<') { ev.preventDefault(); E.textCmd('shrink'); return; }
      if (key === 'z') { ev.preventDefault(); document.execCommand(ev.shiftKey ? 'redo' : 'undo'); return; }
      if (key === 'y') { ev.preventDefault(); document.execCommand('redo'); return; }
      if (key === 's') { ev.preventDefault(); GP.cmd.save(); return; }
      if (key === 'a') { ev.preventDefault(); document.execCommand('selectAll'); return; }
    }
  }
  function isBulleted(el, tx) {
    const p = currentParaNode(tx); if (!p) return false;
    const ps = GP.paraStyle(el.text, { lvl: +p.dataset.lvl || 0, pPr: el.text.paras[+p.dataset.p]?.pPr });
    return !!ps.bullet;
  }
  function currentParaNode(tx) { let n = getSelection().anchorNode; while (n && n !== tx) { if (n.nodeName === 'P' || (n.nodeName === 'DIV' && n.parentNode === tx)) return n; n = n.parentNode; } return tx.querySelector('p'); }

  // DOM -> model
  const rgbToHex = (s) => { const m = s.match(/\d+(\.\d+)?/g); if (!m) return null; return GP.rgb2hex(+m[0], +m[1], +m[2]); };
  const alphaOf = (s) => { const m = s.match(/rgba\([^)]*,\s*([\d.]+)\)/); return m ? +m[1] : 1; };
  function parseTx(tx, el) {
    const text = el.text; const theme = A.pres.theme;
    const fs = parseFloat(getComputedStyle(tx.parentElement).getPropertyValue('--fs')) || 1;
    const scale = (text.autofit?.fontScale || 1) * fs;
    const blocks = [...tx.childNodes].filter((n) => n.nodeType === 1 || n.textContent.trim());
    const paras = [];
    const pushPara = (pNode) => {
      const pi = pNode.dataset?.p != null ? +pNode.dataset.p : -1;
      const orig = text.paras[pi];
      const lvl = pNode.dataset?.lvl != null ? +pNode.dataset.lvl : (orig?.lvl || 0);
      const para = { lvl, runs: [] };
      if (orig?.pPr) para.pPr = GP.clone(orig.pPr);
      if (orig?.endSize) para.endSize = orig.endSize;
      const ps = GP.paraStyle(text, para);
      const ta = pNode.style?.textAlign;
      if (ta) { const al = { left: 'l', center: 'ctr', right: 'r', justify: 'just' }[ta]; if (al && al !== (ps.align || 'l')) para.pPr = { ...(para.pPr || {}), align: al }; else if (al && para.pPr?.align && al === GP.paraStyle(text, { lvl }).align) delete para.pPr.align; }
      const walk = (n) => {
        if (n.nodeType === 3) { if (n.textContent) addRun(n.textContent, n.parentElement); return; }
        if (n.nodeType !== 1) return;
        if (n.classList?.contains('bul')) return;
        if (n.nodeName === 'BR') { if (n.nextSibling || n.parentElement !== pNode) addRun('\n', n.parentElement); return; }
        n.childNodes.forEach(walk);
      };
      const addRun = (t, parent) => {
        const cs = getComputedStyle(parent);
        const r = { text: t };
        const size = Math.round((parseFloat(cs.fontSize) * 0.75 / scale) * 2) / 2;
        const rs = GP.runStyle(ps, {});
        if (Math.abs(size - (rs.size || 18)) >= 0.5) r.size = size;
        const bold = parseInt(cs.fontWeight, 10) >= 600; if (bold !== !!rs.bold) r.bold = bold;
        const it = cs.fontStyle === 'italic'; if (it !== !!rs.italic) r.italic = it;
        let u = false, st = false, hl = null, link = null, field = null;
        for (let a = parent; a && a !== tx; a = a.parentElement) {
          const d = getComputedStyle(a).textDecorationLine; if (d.includes('underline')) u = true; if (d.includes('line-through')) st = true;
          const bg = a.style?.backgroundColor; if (bg && !hl && a.nodeName !== 'P') hl = rgbToHex(getComputedStyle(a).backgroundColor);
          if (a.dataset?.link && !link) link = a.dataset.link; if (a.dataset?.field && !field) field = a.dataset.field;
          if (a.nodeName === 'U') u = true; if (a.nodeName === 'S' || a.nodeName === 'STRIKE') st = true;
        }
        if (link) { r.link = link; u = false; }
        if (u !== !!(rs.underline && rs.underline !== 'none')) r.underline = u ? true : null;
        if (st !== !!(rs.strike && rs.strike !== 'noStrike')) r.strike = st ? 'sngStrike' : null;
        if (hl) r.highlight = hl;
        if (field) r.field = field;
        const col = rgbToHex(cs.color); const lvlCol = rs.color ? GP.colorHex(rs.color, theme) : null;
        if (!link && col && col !== lvlCol && !(cs.webkitTextFillColor && cs.webkitTextFillColor.includes('rgba(0, 0, 0, 0)'))) r.color = alphaOf(cs.color) < 1 ? { c: col, mods: { alpha: alphaOf(cs.color) } } : col;
        const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
        const lvlFam = GP.fontName(rs.font, theme);
        if (fam && fam !== lvlFam && fam !== GP.fontCss(rs.font, theme).split(',')[0].replace(/["']/g, '')) r.font = fam === theme.fonts.major ? '+mj-lt' : fam === theme.fonts.minor ? '+mn-lt' : fam;
        if (cs.textTransform === 'uppercase' && rs.caps !== 'all') r.caps = 'all';
        // carry over properties not visible in computed style from the original run
        const origRun = orig?.runs?.find((x) => x.text && t.includes(x.text.slice(0, 6)));
        if (origRun) ['spc', 'baseline', 'outline', 'shadow', 'gradFill'].forEach((key) => { if (origRun[key] != null) r[key] = origRun[key]; });
        const prev = para.runs[para.runs.length - 1];
        if (prev && sameProps(prev, r)) prev.text += t; else para.runs.push(r);
      };
      pNode.childNodes.forEach(walk);
      paras.push(para);
    };
    if (!blocks.length) return [{ runs: [] }];
    let inline = null;
    blocks.forEach((b) => {
      if (b.nodeName === 'P' || b.nodeName === 'DIV') { if (inline) { pushPara(inline); inline = null; } pushPara(b); }
      else { if (!inline) { inline = document.createElement('p'); } inline.appendChild(b.cloneNode(true)); }
    });
    if (inline) pushPara(inline);
    return paras;
  }
  function sameProps(a, b) { const ka = Object.keys(a).filter((x) => x !== 'text'), kb = Object.keys(b).filter((x) => x !== 'text'); return ka.length === kb.length && ka.every((x) => JSON.stringify(a[x]) === JSON.stringify(b[x])); }
  E.parseTx = parseTx;

  E.commitText = function () {
    const id = A.editing; if (!id) return;
    A.editing = null;
    const el = A.el(id); const node = E.node(id);
    if (!el || !node) return;
    let changed = false;
    if (el.type === 'table') {
      node.querySelectorAll('td').forEach((td) => {
        const cell = el.table.rows[+td.dataset.r]?.cells[+td.dataset.c]; if (!cell) return;
        const tx = td.querySelector('.cell-tx'); tx.contentEditable = 'false';
        const fake = { text: { ...cell.text, lvls: cell.text?.lvls?.length ? cell.text.lvls : [{ ...GP.LEVELS.other[0], size: 18 }] } };
        const paras = parseTx(tx, fake);
        if (JSON.stringify(paras) !== JSON.stringify(cell.text.paras)) { cell.text.paras = paras; changed = true; }
      });
    } else {
      const tx = node.querySelector('.tx'); if (!tx) return;
      tx.contentEditable = 'false';
      const paras = parseTx(tx, el);
      if (JSON.stringify(paras) !== JSON.stringify(el.text.paras)) { el.text.paras = paras; changed = true; }
      // empty non-placeholder text boxes are removed (PowerPoint behaviour)
      if (!el.ph && el.fill == null && el.line == null && el.geom === 'rect' && !GP.plainText(el.text).trim()) {
        A.slide().elements = A.slide().elements.filter((e) => e.id !== id); A.sel.delete(id); changed = true;
      }
    }
    node.classList.remove('editing');
    if (changed) { if (editSnap) { A.history.undoStack.push({ label: 'Typing', state: editSnap }); A.history.redoStack = []; } A.setDirty(); }
    editSnap = null;
    E.render(); GP.refreshThumb(A.cur); GP.ribbon.update();
  };

  // ---------------------------------------------------------------- text formatting
  const editingTx = () => (A.editing ? (E.node(A.editing)?.querySelector('.tx[contenteditable="true"], .cell-tx[contenteditable="true"]:focus') || E.node(A.editing)?.querySelector('.tx')) : null);
  function hasRange(tx) { const s = getSelection(); return s.rangeCount && tx.contains(s.anchorNode) && !s.isCollapsed; }
  function wrapSelection(style) {
    const s = getSelection(); if (!s.rangeCount) return;
    document.execCommand('styleWithCSS', false, true);
    document.execCommand('fontSize', false, '7');
    const tx = editingTx();
    tx.querySelectorAll('font[size="7"], span[style*="xxx-large"]').forEach((f) => {
      const sp = document.createElement('span'); Object.assign(sp.style, style);
      if (f.nodeName === 'SPAN') { f.style.fontSize = ''; Object.assign(f.style, style); return; }
      while (f.firstChild) sp.appendChild(f.firstChild); f.replaceWith(sp);
    });
  }
  const stateForRuns = (fn) => { const els = A.selected().filter((e) => e.text || e.type === 'table'); els.forEach((el) => forEachText(el, fn)); };
  function forEachText(el, fn) {
    if (el.type === 'table') el.table.rows.forEach((r) => r.cells.forEach((c) => { if (!c.text.lvls?.length) c.text.lvls = [{ ...GP.LEVELS.other[0], size: 18 }]; fn(c.text); }));
    else if (el.text) fn(el.text);
  }
  // apply run-level property
  E.textCmd = function (cmd, value) {
    const tx = editingTx();
    if (tx && A.editing) {
      tx.focus();
      const cur = E.textState();
      if (!hasRange(tx) && !['clear'].includes(cmd)) {
        // no selection: apply to the word under the caret like PowerPoint
        const s = getSelection(); if (s.rangeCount && s.isCollapsed) { s.modify('move', 'backward', 'word'); s.modify('extend', 'forward', 'word'); }
      }
      document.execCommand('styleWithCSS', false, true);
      switch (cmd) {
        case 'bold': document.execCommand('bold'); break;
        case 'italic': document.execCommand('italic'); break;
        case 'underline': document.execCommand('underline'); break;
        case 'strike': document.execCommand('strikeThrough'); break;
        case 'color': document.execCommand('foreColor', false, GP.colorHex(value, A.pres.theme)); break;
        case 'highlight': document.execCommand('hiliteColor', false, value ? GP.colorHex(value, A.pres.theme) : 'transparent'); break;
        case 'font': wrapSelection({ fontFamily: GP.fontCss(value, A.pres.theme) }); break;
        case 'size': wrapSelection({ fontSize: `${value}pt` }); break;
        case 'grow': case 'shrink': { const sizes = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48, 54, 60, 66, 72, 80, 88, 96]; const c = cur.size || 18; const nv = cmd === 'grow' ? sizes.find((s) => s > c + 0.1) || c + 8 : [...sizes].reverse().find((s) => s < c - 0.1) || Math.max(1, c - 1); wrapSelection({ fontSize: `${nv}pt` }); break; }
        case 'caps': wrapSelection({ textTransform: value === 'upper' ? 'uppercase' : value === 'lower' ? 'lowercase' : value === 'title' ? 'capitalize' : 'none' }); break;
        case 'spacing': wrapSelection({ letterSpacing: `${value}pt` }); break;
        case 'super': document.execCommand('superscript'); break;
        case 'sub': document.execCommand('subscript'); break;
        case 'clear': document.execCommand('removeFormat'); break;
        case 'link': if (value) document.execCommand('createLink', false, value); break;
        default: break;
      }
      // keep links as data-link spans for our parser
      tx.querySelectorAll('a[href]').forEach((a) => { const sp = document.createElement('span'); sp.dataset.link = a.getAttribute('href'); sp.className = 'lnk'; sp.style.color = GP.css({ s: 'hlink' }, A.pres.theme); sp.style.textDecoration = 'underline'; while (a.firstChild) sp.appendChild(a.firstChild); a.replaceWith(sp); });
      autoGrow(A.el(A.editing), E.node(A.editing));
      GP.ribbon.update();
      return;
    }
    if (!A.selected().some((e) => e.text || e.type === 'table')) return;
    A.mutate('Format Text', () => {
      stateForRuns((t) => {
        const st = (r) => GP.runStyle(GP.paraStyle(t, {}), r);
        const first = t.paras.flatMap((p) => p.runs)[0];
        const curBold = !!(first ? st(first).bold : t.lvls[0]?.bold);
        const curIt = !!(first ? st(first).italic : t.lvls[0]?.italic);
        const curU = !!(first ? st(first).underline : t.lvls[0]?.underline);
        const curS = !!(first ? st(first).strike : t.lvls[0]?.strike);
        const set = (key, v) => { t.lvls.forEach((l) => { if (l) l[key] = v; }); t.paras.forEach((p) => p.runs.forEach((r) => { if (v == null) delete r[key]; else r[key] = v; })); };
        const each = (fn) => { t.lvls.forEach((l) => l && fn(l)); t.paras.forEach((p) => p.runs.forEach((r) => fn(r, true))); };
        switch (cmd) {
          case 'bold': set('bold', !curBold); break;
          case 'italic': set('italic', !curIt); break;
          case 'underline': set('underline', curU ? null : true); break;
          case 'strike': set('strike', curS ? null : 'sngStrike'); break;
          case 'color': set('color', value); break;
          case 'highlight': set('highlight', value || null); break;
          case 'font': set('font', value); break;
          case 'size': each((o, isRun) => { if (isRun) { if (o.size) o.size = value; } else o.size = value; }); if (t.autofit?.fontScale) t.autofit.fontScale = null; break;
          case 'grow': case 'shrink': each((o) => { if (o.size) o.size = cmd === 'grow' ? Math.round(o.size * 1.1 + 1) : Math.max(1, Math.round(o.size / 1.1 - 1)); }); break;
          case 'caps': set('caps', value === 'upper' ? 'all' : null); if (value === 'lower' || value === 'title' || value === 'toggle' || value === 'sentence') t.paras.forEach((p) => p.runs.forEach((r) => { r.text = value === 'lower' ? r.text.toLowerCase() : value === 'title' ? r.text.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : value === 'sentence' ? r.text.charAt(0).toUpperCase() + r.text.slice(1).toLowerCase() : [...r.text].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join(''); })); break;
          case 'spacing': set('spc', value || null); break;
          case 'super': set('baseline', 30); break;
          case 'sub': set('baseline', -25); break;
          case 'clear': t.paras.forEach((p) => { p.runs.forEach((r) => Object.keys(r).forEach((key) => { if (key !== 'text' && key !== 'field') delete r[key]; })); }); break;
          case 'shadow': set('shadow', first && st(first).shadow ? null : { dx: 1.5, dy: 1.5, blur: 2, color: { c: '#000000', mods: { alpha: 0.4 } } }); break;
          default: break;
        }
      });
    }, { scope: 'slide' });
  };
  // paragraph-level commands work on the model; while editing, the caret is restored afterwards
  E.paraCmd = function (cmd, value) {
    const editing = A.editing; let paraIdx = null; let caret = null;
    if (editing) {
      const tx = editingTx(); const s = getSelection();
      if (tx && s.rangeCount) {
        const ps = [...tx.querySelectorAll('p')];
        const r = s.getRangeAt(0);
        paraIdx = ps.map((p, i) => (r.intersectsNode(p) ? i : -1)).filter((i) => i >= 0);
        caret = saveCaret(tx);
      }
      E.commitTextKeep();
    }
    const els = A.selected(); if (!els.length) return;
    A.mutate('Paragraph', () => {
      els.forEach((el) => forEachText(el, (t) => {
        const targets = paraIdx && paraIdx.length ? paraIdx.map((i) => t.paras[i]).filter(Boolean) : t.paras;
        targets.forEach((p) => {
          const ps = GP.paraStyle(t, p);
          p.pPr = p.pPr || {};
          switch (cmd) {
            case 'align': p.pPr.align = value; break;
            case 'bullet': {
              if (value === 'none' || (ps.bullet?.type === 'char' && !value)) p.pPr.bullet = null;
              else p.pPr.bullet = { type: 'char', char: value || '•', font: value && !'•o▪'.includes(value) ? 'Wingdings' : 'Arial' };
              if (p.pPr.bullet) { if (!(ps.marL > 0)) { p.pPr.marL = 18 + (p.lvl || 0) * 36; p.pPr.indent = -18; } } else if (!(t.lvls[p.lvl || 0]?.bullet)) { /* keep margins */ } else { p.pPr.marL = 0; p.pPr.indent = 0; }
              if (value && value !== 'none') p.pPr.bullet.char = value;
              break;
            }
            case 'number':
              if (value === 'none' || (ps.bullet?.type === 'num' && !value)) { p.pPr.bullet = null; p.pPr.marL = 0; p.pPr.indent = 0; }
              else { p.pPr.bullet = { type: 'num', scheme: value || 'arabicPeriod' }; if (!(ps.marL > 0)) { p.pPr.marL = 27 + (p.lvl || 0) * 36; p.pPr.indent = -27; } }
              break;
            case 'indent': p.lvl = Math.min(8, (p.lvl || 0) + 1); if (p.pPr.marL != null && !t.lvls[p.lvl]) p.pPr.marL += 36; break;
            case 'outdent': p.lvl = Math.max(0, (p.lvl || 0) - 1); break;
            case 'lineSpacing': p.pPr.lnSpc = value; delete p.pPr.lnSpcPts; break;
            case 'spcBef': p.pPr.spcBef = value; break;
            case 'spcAft': p.pPr.spcAft = value; break;
            case 'rtl': p.pPr.rtl = !ps.rtl; break;
            default: break;
          }
          if (!Object.keys(p.pPr).length) delete p.pPr;
        });
        if (cmd === 'anchor') t.anchor = value;
        if (cmd === 'cols') t.cols = value;
        if (cmd === 'vert') t.vert = value === 'horz' ? undefined : value;
      }));
    }, { scope: 'slide' });
    if (editing) { E.beginEdit(editing, false, true); const tx = editingTx(); if (tx && caret) restoreCaret(tx, caret); }
  };
  E.commitTextKeep = function () {
    const id = A.editing; if (!id) return;
    const el = A.el(id); const node = E.node(id); if (!el || !node || el.type === 'table') { E.commitText(); return; }
    const tx = node.querySelector('.tx'); const paras = parseTx(tx, el);
    if (JSON.stringify(paras) !== JSON.stringify(el.text.paras)) { if (editSnap) A.history.undoStack.push({ label: 'Typing', state: editSnap }); el.text.paras = paras; editSnap = A.history.snap(A.pres); }
    A.editing = null;
  };
  function saveCaret(tx) {
    const s = getSelection(); if (!s.rangeCount) return null;
    const r = s.getRangeAt(0);
    const off = (node, o) => { const rr = document.createRange(); rr.setStart(tx, 0); rr.setEnd(node, o); return rr.toString().length; };
    return { a: off(r.startContainer, r.startOffset), b: off(r.endContainer, r.endOffset) };
  }
  function restoreCaret(tx, c) {
    const walker = document.createTreeWalker(tx, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement.closest('.bul') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    let pos = 0, sN, sO, eN, eO, n;
    while ((n = walker.nextNode())) {
      const len = n.textContent.length;
      if (sN == null && c.a <= pos + len) { sN = n; sO = c.a - pos; }
      if (eN == null && c.b <= pos + len) { eN = n; eO = c.b - pos; break; }
      pos += len;
    }
    if (!sN) return;
    const r = document.createRange(); r.setStart(sN, Math.min(sO, sN.length)); r.setEnd(eN || sN, Math.min(eO ?? sO, (eN || sN).length));
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }

  // current text formatting (for the ribbon)
  E.textState = function () {
    const theme = A.pres.theme;
    if (A.editing) {
      const s = getSelection(); const tx = editingTx();
      let n = s.anchorNode; if (n && n.nodeType === 3) n = n.parentElement;
      if (tx && n && tx.contains(n)) {
        const cs = getComputedStyle(n); const fsv = parseFloat(getComputedStyle(tx.parentElement || tx).getPropertyValue('--fs')) || 1;
        const el = A.el(A.editing); const sc = (el?.text?.autofit?.fontScale || 1) * fsv;
        let u = false, st = false; for (let a = n; a && a !== tx; a = a.parentElement) { const d = getComputedStyle(a).textDecorationLine; if (d.includes('underline')) u = true; if (d.includes('line-through')) st = true; }
        const p = n.closest('p'); const al = p ? getComputedStyle(p).textAlign : 'left';
        return { font: cs.fontFamily.split(',')[0].replace(/["']/g, ''), size: Math.round(parseFloat(cs.fontSize) * 0.75 / sc * 2) / 2, bold: parseInt(cs.fontWeight, 10) >= 600, italic: cs.fontStyle === 'italic', underline: u, strike: st, color: rgbToHex(cs.color), align: { left: 'l', start: 'l', center: 'ctr', right: 'r', justify: 'just' }[al] || 'l', bullet: p ? isBulleted(el, tx) : false };
      }
    }
    const el = A.selected().find((e) => e.text) || null;
    if (!el) return {};
    const p = el.text.paras[0] || { runs: [] }; const ps = GP.paraStyle(el.text, p); const rs = GP.runStyle(ps, p.runs[0]);
    return { font: GP.fontName(rs.font, theme), size: rs.size ? Math.round(rs.size * (el.text.autofit?.fontScale || 1) * 2) / 2 : '', bold: !!rs.bold, italic: !!rs.italic, underline: !!rs.underline, strike: !!rs.strike, color: rs.color ? GP.colorHex(rs.color, theme) : null, align: ps.align || 'l', bullet: !!ps.bullet, anchor: el.text.anchor };
  };

  // ---------------------------------------------------------------- keyboard on canvas
  E.onKey = function (e) {
    if (A.editing) return false;
    const els = A.selected();
    const step = e.ctrlKey ? 1 : 6;
    const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (mv && els.length) {
      e.preventDefault();
      if (!E._nudge) { A.history.push(A.pres, 'Nudge'); }
      clearTimeout(E._nudgeT); E._nudge = true; E._nudgeT = setTimeout(() => { E._nudge = false; GP.refreshThumb(A.cur); }, 600);
      els.forEach((el) => { el.x += mv[0]; el.y += mv[1]; const n = E.node(el.id); if (n) { n.style.left = `${el.x}pt`; n.style.top = `${el.y}pt`; } });
      A.setDirty(); E.drawSelection(); return true;
    }
    if (e.key === 'F2' && els.length === 1) { e.preventDefault(); E.beginEdit(els[0].id, true); return true; }
    if (e.key === 'Enter' && els.length === 1 && (els[0].text || els[0].type === 'shape')) { e.preventDefault(); E.beginEdit(els[0].id, true); return true; }
    if (e.key === 'Escape') { if (A.tool) { A.tool = null; E.setCursor(); } else E.select([]); return true; }
    if (e.key === 'Tab' && A.slide().elements.length) {
      e.preventDefault(); const all = A.slide().elements; const i = all.findIndex((x) => A.sel.has(x.id));
      E.select([all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length].id]); return true;
    }
    // typing starts text editing on the selected shape (like PowerPoint)
    if (els.length === 1 && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && (els[0].text || els[0].type === 'shape')) {
      E.beginEdit(els[0].id, true);
      return false; // let the key go into the editor
    }
    return false;
  };

  // ---------------------------------------------------------------- init
  E.init = function () {
    const wrap = $('#canvasWrap');
    wrap.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    wrap.addEventListener('dblclick', (e) => {
      if (A.tool) return;
      const node = e.target.closest('.el:not(.decor)');
      if (node && A.editing !== node.dataset.id) {
        const el = A.el(node.dataset.id);
        if (el?.type === 'image') { GP.ribbon.showTab('pictureFormat'); return; }
        if (el?.type === 'chart') { GP.panes.open('chartData'); return; }
        E.beginEdit(node.dataset.id, false, false, e);
      }
    });
    wrap.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const node = e.target.closest('.el:not(.decor)');
      if (node && !A.sel.has(node.dataset.id)) E.select([node.dataset.id]);
      if (!node && !A.editing) E.select([]);
      GP.ribbon.canvasMenu(e);
    });
    wrap.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); GP.cmd.zoom(GP.clamp(A.zoomVal * (e.deltaY < 0 ? 1.1 : 1 / 1.1), 0.1, 4)); } }, { passive: false });
    new ResizeObserver(() => { if (A.zoom === 'fit') E.applyZoom(); }).observe(wrap);
    // links in edit mode with ctrl+click
    wrap.addEventListener('click', (e) => { const l = e.target.closest('[data-link]'); if (l && e.ctrlKey) { const u = l.dataset.link; if (/^https?:/.test(u)) (window.host?.openExternal || window.open)(u); } });
  };
})(window.GP);
