'use strict';
/* geePresent — application state, file operations, commands */
(function (GP) {
  const $ = GP.$, $$ = GP.$$, esc = GP.esc;
  const A = GP.app = {
    pres: null, file: { path: null, name: 'Presentation1' }, dirty: false, cur: 0, sel: new Set(), selSlides: new Set([0]),
    history: new GP.History(), view: 'normal', zoom: 'fit', zoomVal: 1, tool: null, clipboard: null, editing: null, autosave: false,
    sidePane: null, showNotes: true, ribbonCollapsed: false, ruler: false, grid: false, guides: false,
  };
  GP.cmd = {};

  // ---------------------------------------------------------------- messages & dialogs
  let toastT;
  GP.toast = function (msg, ms = 3000) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
  };
  GP.dialog = function (title, html, buttons = [{ label: 'OK', primary: true }], opts = {}) {
    return new Promise((resolve) => {
      const sc = document.createElement('div'); sc.className = 'modal-scrim';
      sc.innerHTML = `<div class="modal" style="${opts.width ? `width:${opts.width}px` : ''}"><div class="mh"><span>${esc(title)}</span><button class="mx" title="Close"><span class="ms">close</span></button></div><div class="mb">${html}</div><div class="mf">${buttons.map((b, i) => `<button class="btn ${b.primary ? 'primary' : ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div></div>`;
      $('#popups').appendChild(sc);
      const close = (v) => { sc.classList.add('closing'); setTimeout(() => sc.remove(), 140); document.removeEventListener('keydown', key, true); resolve(v); };
      const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(null); } if (e.key === 'Enter' && !e.target.matches('textarea')) { const p = buttons.findIndex((b) => b.primary); if (p >= 0) { e.preventDefault(); e.stopPropagation(); sc.querySelector(`[data-i="${p}"]`).click(); } } };
      document.addEventListener('keydown', key, true);
      sc.querySelector('.mx').onclick = () => close(null);
      sc.querySelectorAll('.mf .btn').forEach((b) => b.onclick = () => { const btn = buttons[+b.dataset.i]; const r = btn.run ? btn.run(sc) : btn.value ?? btn.label; if (r !== false) close(r); });
      opts.onOpen?.(sc);
      setTimeout(() => sc.querySelector('input,select,textarea')?.focus(), 30);
    });
  };
  GP.confirm = (title, text, ok = 'OK') => GP.dialog(title, `<p>${esc(text)}</p>`, [{ label: ok, primary: true, value: true }, { label: 'Cancel', value: false }]);
  GP.prompt = async (title, label, value = '') => {
    const r = await GP.dialog(title, `<label class="fl">${esc(label)}<input id="dlgIn" value="${esc(value)}"></label>`, [{ label: 'OK', primary: true, run: (sc) => sc.querySelector('#dlgIn').value }, { label: 'Cancel', value: null }]);
    return r;
  };

  // ---------------------------------------------------------------- core state
  A.slide = () => A.pres.slides[A.cur];
  A.selected = () => A.slide()?.elements.filter((e) => A.sel.has(e.id)) || [];
  A.el = (id) => A.slide()?.elements.find((e) => e.id === id);
  A.setDirty = (d = true) => { A.dirty = d; GP.updateTitle(); };

  A.mutate = function (label, fn, opts = {}) {
    if (A.editing && !opts.keepEditing) GP.editor.commitText();
    A.history.push(A.pres, label);
    fn();
    A.setDirty();
    if (opts.render !== false) GP.refresh(opts.scope || 'all');
  };
  GP.cmd.undo = () => { if (A.editing) { document.execCommand('undo'); return; } const l = A.history.undo(A.pres); if (l != null) { A.cur = Math.min(A.cur, A.pres.slides.length - 1); A.sel.clear(); A.setDirty(); GP.refresh('all'); } };
  GP.cmd.redo = () => { if (A.editing) { document.execCommand('redo'); return; } const l = A.history.redo(A.pres); if (l != null) { A.cur = Math.min(A.cur, A.pres.slides.length - 1); A.sel.clear(); A.setDirty(); GP.refresh('all'); } };

  GP.refresh = function (scope = 'all') {
    if (!A.pres) return;
    if (scope === 'all' || scope === 'thumbs') GP.renderThumbs();
    else if (scope === 'slide') GP.refreshThumb(A.cur);
    if (A.view === 'sorter') GP.renderSorter();
    else GP.editor?.render();
    GP.updateStatus();
    GP.ribbon?.update();
    GP.panes?.update();
    $('#notes').value = A.slide()?.notes || '';
  };

  GP.updateTitle = function () {
    const t = `${A.file.name}${A.dirty ? ' •' : ''} - geePresent`;
    $('#docTitle').textContent = `${A.file.name} - geePresent`;
    document.title = t;
    $('#qUndo')?.toggleAttribute('disabled', !A.history.undoStack.length);
    $('#qRedo')?.toggleAttribute('disabled', !A.history.redoStack.length);
  };
  GP.updateStatus = function () {
    $('#stSlide').textContent = `Slide ${A.cur + 1} of ${A.pres.slides.length}`;
    $('#stLang').textContent = langName();
    $$('#status [data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === A.view));
    $('#stNotes').classList.toggle('on', A.showNotes);
    $('#zPct').textContent = `${Math.round(A.zoomVal * 100)}%`;
    $('#zoomSlider').value = Math.round(A.zoomVal * 100);
    GP.updateTitle();
  };
  function langName() {
    try { const l = navigator.language || 'en-US'; const dn = new Intl.DisplayNames([l], { type: 'language' }); const r = new Intl.DisplayNames(['en'], { type: 'region' }); const [lg, rg] = l.split('-'); return `${new Intl.DisplayNames(['en'], { type: 'language' }).of(lg)}${rg ? ` (${dn.of(l).match(/\((.*)\)/)?.[1] || r.of(rg)})` : ''}`; } catch { return 'English (United States)'; }
  }

  // ---------------------------------------------------------------- thumbnails
  let knownSlides = new Set();
  GP.renderThumbs = function () {
    const box = $('#thumbs');
    const fresh = knownSlides.size > 0;
    const st = box.scrollTop;
    box.innerHTML = '';
    const secAt = new Map((A.pres.sections || []).map((s) => [s.start, s]));
    A.pres.slides.forEach((s, i) => {
      if (secAt.has(i)) { const h = document.createElement('div'); h.className = 'sec-head'; h.innerHTML = `<span class="ms">expand_more</span>${esc(secAt.get(i).name)} <small>(${sectionCount(i)})</small>`; h.oncontextmenu = (e) => { e.preventDefault(); GP.ribbon.sectionMenu(e, secAt.get(i)); }; box.appendChild(h); }
      const item = document.createElement('div');
      item.className = `th${i === A.cur ? ' cur' : ''}${A.selSlides.has(i) ? ' sel' : ''}${s.hidden ? ' hid' : ''}${fresh && !knownSlides.has(s.id) ? ' th-new' : ''}`;
      item.dataset.i = i; item.draggable = true;
      item.innerHTML = `<div class="num">${i + 1}${s.transition && s.transition.type !== 'none' || s.animations?.length ? '<span class="ms star" title="Has transitions or animations">auto_awesome</span>' : ''}</div><div class="tb"></div>`;
      item.querySelector('.tb').appendChild(GP.thumb(A.pres, s, 200));
      box.appendChild(item);
    });
    box.scrollTop = st;
    knownSlides = new Set(A.pres.slides.map((s) => s.id));
    box.querySelector('.th.cur')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  function sectionCount(start) { const secs = A.pres.sections || []; const i = secs.findIndex((s) => s.start === start); const end = secs[i + 1]?.start ?? A.pres.slides.length; return `${end - start}`; }
  GP.refreshThumb = function (i) {
    const item = $(`#thumbs .th[data-i="${i}"] .tb`); if (!item) return GP.renderThumbs();
    item.innerHTML = ''; item.appendChild(GP.thumb(A.pres, A.pres.slides[i], 200));
  };
  GP.goSlide = function (i, opts = {}) {
    if (A.editing) GP.editor.commitText();
    A.cur = GP.clamp(i, 0, A.pres.slides.length - 1);
    if (!opts.keepSel) { A.sel.clear(); A.selSlides = new Set([A.cur]); }
    $$('#thumbs .th').forEach((t) => { t.classList.toggle('cur', +t.dataset.i === A.cur); t.classList.toggle('sel', A.selSlides.has(+t.dataset.i)); });
    $(`#thumbs .th[data-i="${A.cur}"]`)?.scrollIntoView({ block: 'nearest' });
    GP.editor.render(); GP.updateStatus(); GP.ribbon.update(); GP.panes.update();
    $('#notes').value = A.slide().notes || '';
  };

  // ---------------------------------------------------------------- slide sorter
  GP.renderSorter = function () {
    const box = $('#sorter'); box.innerHTML = '';
    A.pres.slides.forEach((s, i) => {
      const it = document.createElement('div'); it.className = `so${A.selSlides.has(i) ? ' sel' : ''}${s.hidden ? ' hid' : ''}`; it.dataset.i = i; it.draggable = true;
      it.appendChild(GP.thumb(A.pres, s, 240));
      it.insertAdjacentHTML('beforeend', `<div class="so-num">${i + 1}${s.transition?.type && s.transition.type !== 'none' ? ' <span class="ms">auto_awesome</span>' : ''}${s.transition?.advanceAfter != null ? ` <small>${s.transition.advanceAfter.toFixed(0)}s</small>` : ''}</div>`);
      box.appendChild(it);
    });
  };

  // ---------------------------------------------------------------- files
  GP.setPres = function (pres, file) {
    A.pres = pres; knownSlides = new Set(); A.file = file || { path: null, name: nextName() }; A.cur = 0; A.sel.clear(); A.selSlides = new Set([0]);
    A.history = new GP.History(); A.dirty = false; A.editing = null;
    GP.hideBackstage();
    GP.refresh('all');
    requestAnimationFrame(() => GP.editor.fit());
    if (pres.warnings?.length) GP.toast(`Opened with notes: ${pres.warnings.slice(0, 2).join(' ')}`, 6000);
  };
  let untitled = 1;
  function nextName() { return `Presentation${untitled++}`; }
  GP.cmd.newPres = async (themeId = 'office', variant) => {
    if (A.pres && A.dirty && !(await GP.saveGuard())) return;
    const p = GP.newPresentation(themeId, variant);
    GP.setPres(p);
  };
  GP.openBuffer = async function (buf, name, path) {
    GP.busy(`Opening ${name}...`);
    try {
      const pres = await GP.importPptx(buf, name.replace(/\.pptx$/i, ''));
      GP.setPres(pres, { path: path || null, name: name.replace(/\.pptx$/i, '') });
    } catch (e) {
      console.error(e);
      GP.dialog('geePresent', `<p>Sorry, geePresent can't read <b>${esc(name)}</b>.</p><p class="muted">${esc(e.message)}</p>`);
    } finally { GP.busy(false); }
  };
  GP.cmd.open = async () => {
    if (A.dirty && !(await GP.saveGuard())) return;
    if (window.host?.openDialog) {
      const f = await window.host.openDialog(); if (f) await GP.openBuffer(f.data, f.name, f.path);
    } else $('#fileInput').click();
  };
  GP.cmd.openRecent = async (path) => {
    if (A.dirty && !(await GP.saveGuard())) return;
    try { const f = await window.host.readFile(path); await GP.openBuffer(f.data, f.name, f.path); } catch (e) { GP.toast(`Couldn't open file: ${e.message}`); }
  };
  GP.cmd.save = async (saveAs = false) => {
    if (A.editing) GP.editor.commitText();
    GP.busy('Saving...');
    try {
      A.pres.props.title = A.pres.props.title || A.file.name;
      const data = await GP.exportPptx(A.pres);
      if (window.host?.save) {
        const r = await window.host.save({ path: A.file.path, data, saveAs, name: A.file.name });
        if (!r) return false;
        A.file = { path: r.path, name: r.name.replace(/\.pptx$/i, '') };
      } else {
        const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${A.file.name}.pptx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      A.setDirty(false);
      GP.toast(`Saved ${A.file.name}.pptx`);
      return true;
    } catch (e) { console.error(e); GP.dialog('Save', `<p>The file could not be saved.</p><p class="muted">${esc(e.message)}</p>`); return false; } finally { GP.busy(false); }
  };
  GP.cmd.saveAs = () => GP.cmd.save(true);
  GP.saveGuard = async function () {
    const r = await GP.dialog('geePresent', `<p>Do you want to save changes to <b>${esc(A.file.name)}</b>?</p>`, [{ label: 'Save', primary: true, value: 'save' }, { label: "Don't Save", value: 'no' }, { label: 'Cancel', value: null }]);
    if (r === 'save') return GP.cmd.save();
    return r === 'no';
  };
  GP.busy = function (msg) {
    let b = $('#busy');
    if (!msg) { b?.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'busy'; document.body.appendChild(b); }
    b.innerHTML = `<div class="bx"><div class="spin"></div><span>${esc(msg)}</span></div>`;
  };

  // export
  GP.renderAllForPrint = function (opts = {}) {
    const box = document.createElement('div'); box.id = 'printArea';
    const W = A.pres.width, H = A.pres.height;
    const style = document.createElement('style'); style.id = 'printStyle';
    style.textContent = `@page { size: ${W}pt ${H + (opts.notes ? 300 : 0)}pt; margin: 0 }`;
    document.head.appendChild(style);
    A.pres.slides.forEach((s, i) => {
      if (s.hidden && !opts.hidden) return;
      const pg = document.createElement('div'); pg.className = 'print-page'; pg.style.width = `${W}pt`; pg.style.height = `${H + (opts.notes ? 300 : 0)}pt`;
      const n = GP.renderSlide(A.pres, s, { mode: 'show', slideNum: i + 1 });
      n.querySelectorAll('.el').forEach((node) => { node._model = s.elements.find((e) => e.id === node.dataset.id); });
      pg.appendChild(n);
      if (opts.notes && s.notes) pg.insertAdjacentHTML('beforeend', `<div class="print-notes">${esc(s.notes).replace(/\n/g, '<br>')}</div>`);
      box.appendChild(pg);
    });
    document.body.appendChild(box);
    box.querySelectorAll('.slide').forEach((n) => GP.fitText(n));
    return () => { box.remove(); style.remove(); };
  };
  GP.cmd.exportPdf = async (opts = {}) => {
    const cleanup = GP.renderAllForPrint(opts);
    document.body.classList.add('printing');
    try {
      await new Promise((r) => setTimeout(r, 300));
      if (window.host?.exportPdf) { const p = await window.host.exportPdf({ name: A.file.name }); if (p) GP.toast(`Exported to ${p}`); }
      else window.print();
    } finally { document.body.classList.remove('printing'); cleanup(); }
  };
  GP.cmd.print = async (opts = {}) => {
    const cleanup = GP.renderAllForPrint(opts);
    document.body.classList.add('printing');
    try { await new Promise((r) => setTimeout(r, 300)); if (window.host?.print) await window.host.print(); else window.print(); } finally { document.body.classList.remove('printing'); cleanup(); }
  };
  // Renders a slide at 1:1 in a fixed layer and captures it (Electron only)
  GP.captureSlide = async function (i, widthPx = 1280) {
    const s = A.pres.slides[i];
    const scale = widthPx / (A.pres.width * 4 / 3);
    const wrap = document.createElement('div'); wrap.className = 'capture-layer';
    const h = Math.round(A.pres.height * 4 / 3 * scale);
    Object.assign(wrap.style, { width: `${widthPx}px`, height: `${h}px` });
    const n = GP.renderSlide(A.pres, s, { mode: 'show', slideNum: i + 1 });
    n.querySelectorAll('.el').forEach((node) => { node._model = s.elements.find((e) => e.id === node.dataset.id); });
    n.style.transform = `scale(${scale})`; n.style.transformOrigin = '0 0';
    wrap.appendChild(n); document.body.appendChild(wrap);
    GP.fitText(n);
    await Promise.all([...n.querySelectorAll('image')].map((im) => new Promise((r) => { const src = im.getAttribute('href'); if (!src) return r(); const img = new Image(); img.onload = img.onerror = r; img.src = src; })));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const dpr = window.devicePixelRatio || 1; void dpr;
    const b64 = await window.host.capture({ x: 0, y: 0, width: widthPx, height: h });
    wrap.remove();
    return b64;
  };
  GP.cmd.exportImages = async () => {
    if (!window.host?.exportImages) { GP.toast('Exporting pictures is available in the desktop app.'); return; }
    GP.busy('Exporting slides as pictures...');
    try {
      const images = []; for (let i = 0; i < A.pres.slides.length; i++) images.push(await GP.captureSlide(i, 1920));
      const dir = await window.host.exportImages({ name: A.file.name, images }); if (dir) GP.toast(`Saved ${images.length} pictures to ${dir}`);
    } finally { GP.busy(false); }
  };

  // self test hook used by `npm run selftest -- in.pptx out.pptx pngDir`
  GP.selftest = async function (b64, wantPng) {
    const bin = atob(b64); const buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const pres = await GP.importPptx(buf.buffer, 'selftest');
    GP.setPres(pres, { path: null, name: 'selftest' });
    await new Promise((r) => setTimeout(r, 300));
    const pngs = [];
    if (wantPng) for (let i = 0; i < pres.slides.length; i++) pngs.push(await GP.captureSlide(i, 1280));
    const out = await GP.exportPptx(pres);
    const u8 = new Uint8Array(out); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    const report = { slides: pres.slides.length, elements: pres.slides.map((x) => x.elements.length), anims: pres.slides.map((x) => x.animations.length), transitions: pres.slides.map((x) => x.transition?.type || '-'), warnings: pres.warnings };
    return { pptx: btoa(s), pngs, report };
  };

  // ---------------------------------------------------------------- slide commands
  GP.cmd.newSlide = (layoutId) => {
    A.mutate('New Slide', () => {
      const curLay = A.slide()?.layout;
      const lay = layoutId || (curLay === 'title' ? 'obj' : curLay || 'obj');
      const s = GP.newSlide(A.pres, lay);
      const cur = A.slide();
      if (cur?.layoutEls && !layoutId) { s.layoutEls = cur.layout === lay ? cur.layoutEls : findLayoutEls(lay) || cur.layoutEls; s.layoutBg = cur.layoutBg; }
      else if (cur?.layoutEls) { s.layoutEls = findLayoutEls(lay) || cur.layoutEls; s.layoutBg = cur.layoutBg; }
      if (cur?.layoutEls) adaptPlaceholders(s, lay);
      A.pres.slides.splice(A.cur + 1, 0, s);
      shiftSections(A.cur + 1, 1);
      A.cur++; A.sel.clear(); A.selSlides = new Set([A.cur]);
    });
  };
  // reuse placeholder styling of an imported deck when inserting new slides
  function findLayoutEls(lay) { const s = A.pres.slides.find((x) => x.layout === lay && x.layoutEls); return s?.layoutEls; }
  function adaptPlaceholders(s, lay) {
    const ref = A.pres.slides.find((x) => x.layout === lay && x !== s) || A.pres.slides.find((x) => x.elements.some((e) => e.ph));
    if (!ref) return;
    s.elements.forEach((e) => {
      const r = ref.elements.find((x) => x.ph && (x.ph.type === e.ph.type || (['title', 'ctrTitle'].includes(x.ph.type) && ['title', 'ctrTitle'].includes(e.ph.type))));
      if (r && r.text) { e.text.lvls = GP.clone(r.text.lvls); e.text.anchor = r.text.anchor; e.text.insets = GP.clone(r.text.insets); if (ref.layout === lay) Object.assign(e, { x: r.x, y: r.y, w: r.w, h: r.h }); }
    });
  }
  function shiftSections(at, d) { (A.pres.sections || []).forEach((s) => { if (s.start >= at && s.start > 0) s.start += d; }); }
  GP.cmd.duplicateSlide = () => A.mutate('Duplicate Slide', () => {
    const idx = [...A.selSlides].sort((a, b) => a - b);
    let off = 0;
    idx.forEach((i) => {
      const c = GP.clone(A.pres.slides[i + off]); c.id = GP.uid('s');
      const map = {}; c.elements.forEach((e) => { const n = GP.uid(); map[e.id] = n; e.id = n; });
      c.animations = (c.animations || []).map((a) => ({ ...a, id: GP.uid('a'), elId: map[a.elId] || a.elId }));
      A.pres.slides.splice(i + off + 1, 0, c); shiftSections(i + off + 1, 1); off++;
    });
    A.cur = idx[idx.length - 1] + off; A.selSlides = new Set([A.cur]);
  });
  GP.cmd.deleteSlide = () => {
    if (A.pres.slides.length <= 1 && A.selSlides.size >= 1) { A.mutate('Delete Slide', () => { A.pres.slides = []; A.pres.slides.push(GP.newSlide(A.pres, 'title')); A.cur = 0; }); return; }
    A.mutate('Delete Slide', () => {
      const idx = [...A.selSlides].sort((a, b) => b - a);
      idx.forEach((i) => { A.pres.slides.splice(i, 1); (A.pres.sections || []).forEach((s) => { if (s.start > i) s.start--; }); });
      if (!A.pres.slides.length) A.pres.slides.push(GP.newSlide(A.pres, 'title'));
      A.pres.sections = (A.pres.sections || []).filter((s, k, arr) => s.start < A.pres.slides.length && arr.findIndex((x) => x.start === s.start) === k);
      A.cur = Math.min(idx[idx.length - 1], A.pres.slides.length - 1); A.selSlides = new Set([A.cur]);
    });
  };
  GP.cmd.hideSlide = () => A.mutate('Hide Slide', () => { const on = !A.slide().hidden; A.selSlides.forEach((i) => { A.pres.slides[i].hidden = on; }); });
  GP.cmd.moveSlides = (from, to) => A.mutate('Move Slide', () => {
    const idx = [...A.selSlides].sort((a, b) => a - b); const items = idx.map((i) => A.pres.slides[i]);
    for (let k = idx.length - 1; k >= 0; k--) A.pres.slides.splice(idx[k], 1);
    let ins = to - idx.filter((i) => i < to).length; ins = GP.clamp(ins, 0, A.pres.slides.length);
    A.pres.slides.splice(ins, 0, ...items);
    A.cur = ins; A.selSlides = new Set(items.map((_, k) => ins + k));
    void from;
  });
  GP.cmd.layout = (id) => A.mutate('Layout', () => {
    A.selSlides.forEach((i) => {
      const s = A.pres.slides[i];
      const fresh = GP.newSlide(A.pres, id);
      const oldPh = s.elements.filter((e) => e.ph); const others = s.elements.filter((e) => !e.ph);
      const kept = fresh.elements.map((ph) => {
        const m = oldPh.find((o) => o.ph.type === ph.ph.type || (['title', 'ctrTitle'].includes(o.ph.type) && ['title', 'ctrTitle'].includes(ph.ph.type)) || (['body', 'subTitle', 'obj'].includes(o.ph.type) && ['body', 'subTitle', 'obj'].includes(ph.ph.type)));
        if (m) { oldPh.splice(oldPh.indexOf(m), 1); ph.text.paras = m.text?.paras?.length ? m.text.paras : ph.text.paras; }
        return ph;
      });
      const leftovers = oldPh.filter((o) => GP.plainText(o.text).trim()).map((o) => ({ ...o, ph: null }));
      s.elements = [...kept, ...leftovers, ...others];
      s.layout = id;
      if (s.layoutEls) { s.layoutEls = findLayoutEls(id) || s.layoutEls; adaptPlaceholders(s, id); }
    });
    A.sel.clear();
  });
  GP.cmd.resetSlide = () => A.mutate('Reset Slide', () => {
    const s = A.slide(); const fresh = GP.newSlide(A.pres, s.layout || 'obj');
    s.elements.forEach((e) => {
      if (!e.ph) return;
      const f = fresh.elements.find((x) => x.ph.type === e.ph.type);
      if (f) { Object.assign(e, { x: f.x, y: f.y, w: f.w, h: f.h, rot: 0, fill: null, line: null }); if (e.text) { e.text.lvls = f.text.lvls; e.text.paras.forEach((p) => { delete p.pPr; p.runs = p.runs.map((r) => ({ text: r.text })); }); } }
    });
    s.bg = null;
  });
  GP.cmd.addSection = async () => {
    const name = await GP.prompt('Rename Section', 'Section name:', 'Untitled Section');
    if (!name) return;
    A.mutate('Add Section', () => {
      A.pres.sections = A.pres.sections || [];
      if (!A.pres.sections.length && A.cur > 0) A.pres.sections.push({ name: 'Default Section', start: 0 });
      A.pres.sections = A.pres.sections.filter((s) => s.start !== A.cur);
      A.pres.sections.push({ name, start: A.cur });
      A.pres.sections.sort((a, b) => a.start - b.start);
    });
  };

  // ---------------------------------------------------------------- element commands
  const sel = () => A.selected();
  GP.addElement = function (el, label = 'Insert') {
    A.mutate(label, () => { A.slide().elements.push(el); A.sel = new Set([el.id]); });
    requestAnimationFrame(() => GP.editor.node(el.id)?.classList.add('el-new'));
  };
  GP.cmd.delete = () => {
    if (!A.sel.size) { if (document.activeElement?.closest('#thumbs')) GP.cmd.deleteSlide(); return; }
    A.mutate('Delete', () => {
      const s = A.slide();
      s.elements = s.elements.filter((e) => !A.sel.has(e.id));
      s.animations = (s.animations || []).filter((a) => !A.sel.has(a.elId));
      A.sel.clear();
    });
  };
  GP.cmd.copy = (cut) => {
    if (A.editing) { document.execCommand(cut ? 'cut' : 'copy'); return; }
    if (A.sel.size) {
      const els = GP.clone(sel());
      const media = {}; els.forEach((e) => { [e.mediaId, e.posterId, e.fill?.mediaId].forEach((m) => { if (m) media[m] = A.pres.media[m]; }); });
      A.clipboard = { kind: 'elements', els, media, anims: (A.slide().animations || []).filter((a) => A.sel.has(a.elId)) };
      try { navigator.clipboard.writeText(els.map((e) => GP.plainText(e.text)).filter(Boolean).join('\n')).catch(() => {}); } catch { /* */ }
      if (cut) GP.cmd.delete();
    } else if (document.activeElement?.closest('#thumbs') || A.view === 'sorter') {
      const idx = [...A.selSlides].sort((a, b) => a - b);
      const slides = GP.clone(idx.map((i) => A.pres.slides[i]));
      A.clipboard = { kind: 'slides', slides, media: A.pres.media };
      if (cut) GP.cmd.deleteSlide();
    }
  };
  GP.cmd.cut = () => GP.cmd.copy(true);
  GP.cmd.paste = async (special) => {
    if (A.editing) { document.execCommand(special === 'text' ? 'insertText' : 'paste'); return; }
    const c = A.clipboard;
    if (!c) return;
    if (c.kind === 'elements') {
      A.mutate('Paste', () => {
        const map = {};
        const els = GP.clone(c.els).map((e) => { const n = GP.uid(); map[e.id] = n; e.id = n; if (A.slide().elements.some((x) => Math.abs(x.x - e.x) < 1 && Math.abs(x.y - e.y) < 1)) { e.x += 12; e.y += 12; } return e; });
        Object.entries(c.media || {}).forEach(([k, v]) => { if (!A.pres.media[k] && v) A.pres.media[k] = v; });
        A.slide().elements.push(...els);
        if (special !== 'noAnim') A.slide().animations.push(...(c.anims || []).map((a) => ({ ...a, id: GP.uid('a'), elId: map[a.elId] })).filter((a) => a.elId));
        A.sel = new Set(els.map((e) => e.id));
        c.els = GP.clone(els);
      });
    } else if (c.kind === 'slides') {
      A.mutate('Paste Slides', () => {
        const ns = GP.clone(c.slides).map((s) => { s.id = GP.uid('s'); const map = {}; s.elements.forEach((e) => { const n = GP.uid(); map[e.id] = n; e.id = n; }); s.animations = (s.animations || []).map((a) => ({ ...a, elId: map[a.elId] })); return s; });
        A.pres.slides.splice(A.cur + 1, 0, ...ns); A.cur += 1; A.selSlides = new Set([A.cur]);
      });
    }
  };
  GP.cmd.duplicate = () => { if (!A.sel.size) return GP.cmd.duplicateSlide(); GP.cmd.copy(); GP.cmd.paste(); };
  GP.cmd.selectAll = () => { if (A.editing) { document.execCommand('selectAll'); return; } A.sel = new Set(A.slide().elements.map((e) => e.id)); GP.editor.render(); GP.ribbon.update(); GP.panes.update(); };

  GP.cmd.order = (how) => A.mutate('Arrange', () => {
    const s = A.slide(); const els = s.elements; const picked = els.filter((e) => A.sel.has(e.id));
    if (how === 'front') s.elements = [...els.filter((e) => !A.sel.has(e.id)), ...picked];
    else if (how === 'back') s.elements = [...picked, ...els.filter((e) => !A.sel.has(e.id))];
    else if (how === 'forward') { for (let i = els.length - 2; i >= 0; i--) if (A.sel.has(els[i].id) && !A.sel.has(els[i + 1].id)) [els[i], els[i + 1]] = [els[i + 1], els[i]]; }
    else if (how === 'backward') { for (let i = 1; i < els.length; i++) if (A.sel.has(els[i].id) && !A.sel.has(els[i - 1].id)) [els[i], els[i - 1]] = [els[i - 1], els[i]]; }
  });
  GP.cmd.align = (how, toSlide) => A.mutate('Align', () => {
    const els = sel(); if (!els.length) return;
    const useSlide = toSlide || els.length === 1;
    const bb = useSlide ? { x: 0, y: 0, x2: A.pres.width, y2: A.pres.height } : { x: Math.min(...els.map((e) => e.x)), y: Math.min(...els.map((e) => e.y)), x2: Math.max(...els.map((e) => e.x + e.w)), y2: Math.max(...els.map((e) => e.y + e.h)) };
    if (how === 'l') els.forEach((e) => { e.x = bb.x; });
    if (how === 'c') els.forEach((e) => { e.x = (bb.x + bb.x2) / 2 - e.w / 2; });
    if (how === 'r') els.forEach((e) => { e.x = bb.x2 - e.w; });
    if (how === 't') els.forEach((e) => { e.y = bb.y; });
    if (how === 'm') els.forEach((e) => { e.y = (bb.y + bb.y2) / 2 - e.h / 2; });
    if (how === 'b') els.forEach((e) => { e.y = bb.y2 - e.h; });
    if (how === 'dh' && els.length > 2) { const s = [...els].sort((a, b) => a.x - b.x); const tot = s.reduce((a, e) => a + e.w, 0); const gap = (bb.x2 - bb.x - tot) / (s.length - 1); let x = bb.x; s.forEach((e) => { e.x = x; x += e.w + gap; }); }
    if (how === 'dv' && els.length > 2) { const s = [...els].sort((a, b) => a.y - b.y); const tot = s.reduce((a, e) => a + e.h, 0); const gap = (bb.y2 - bb.y - tot) / (s.length - 1); let y = bb.y; s.forEach((e) => { e.y = y; y += e.h + gap; }); }
  });
  GP.cmd.group = () => { if (sel().length < 2) return; A.mutate('Group', () => { const g = GP.uid('g'); sel().forEach((e) => { e.group = g; }); }); };
  GP.cmd.ungroup = () => A.mutate('Ungroup', () => { sel().forEach((e) => { delete e.group; }); });
  GP.cmd.rotate = (how) => A.mutate('Rotate', () => sel().forEach((e) => {
    if (how === 'r90') e.rot = ((e.rot || 0) + 90) % 360; else if (how === 'l90') e.rot = ((e.rot || 0) + 270) % 360;
    else if (how === 'fh') e.flipH = !e.flipH; else if (how === 'fv') e.flipV = !e.flipV;
  }));
  GP.cmd.setProp = (label, fn) => { if (!sel().length) return; A.mutate(label, () => sel().forEach(fn)); };

  // insertion helpers
  GP.defaultShapeStyle = (geom) => {
    const line = ['line', 'straightConnector1', 'bentConnector3', 'curvedConnector3', 'arc', 'leftBracket', 'rightBracket', 'leftBrace', 'rightBrace', 'bracketPair', 'bracePair'].includes(geom);
    return line ? { fill: null, line: { color: { s: 'accent1' }, width: 0.75, tail: geom === 'straightConnector1' ? 'triangle' : undefined } }
      : { fill: { type: 'solid', color: { s: 'accent1' } }, line: { color: { s: 'accent1', mods: { shade: 0.5 } }, width: 1 } };
  };
  GP.makeShape = (geom, x, y, w, h) => {
    const st = GP.defaultShapeStyle(geom);
    const isLine = !!GP.PRESETS[geom] && GP.geomPath(geom, 10, 10).isLine;
    const el = { id: GP.uid(), type: 'shape', geom, name: `${GP.shapeName(geom)} ${A.slide().elements.length + 1}`, x, y, w, h, rot: 0, ...st };
    if (!isLine && !['arc', 'leftBracket', 'rightBracket', 'leftBrace', 'rightBrace', 'bracketPair', 'bracePair'].includes(geom)) { el.text = GP.emptyText('shape', { anchor: 'ctr' }); }
    return el;
  };
  GP.makeTextBox = (x, y, w, text = '') => {
    const t = GP.emptyText('other'); t.autofit = { type: 'shape' }; t.wrap = true;
    if (text) t.paras = text.split('\n').map((l) => ({ runs: l ? [{ text: l }] : [] }));
    return { id: GP.uid(), type: 'shape', geom: 'rect', name: `TextBox ${A.slide().elements.length + 1}`, x, y, w, h: 28, rot: 0, fill: null, line: null, text: t };
  };
  GP.insertImageData = async function (dataUrl, mime, name, at) {
    const img = new Image(); img.src = dataUrl;
    await new Promise((r) => { img.onload = r; img.onerror = r; });
    const W = A.pres.width, H = A.pres.height;
    let w = (img.naturalWidth || 400) * 0.75, h = (img.naturalHeight || 300) * 0.75;
    const k = Math.min(1, (W * 0.8) / w, (H * 0.8) / h); w *= k; h *= k;
    const id = GP.addMedia(A.pres, dataUrl, mime);
    // fill an empty picture/content placeholder if one is selected or available
    const ph = A.selected().find((e) => e.ph && ['pic', 'body', 'obj'].includes(e.ph.type) && !GP.plainText(e.text).trim());
    if (ph && !at) {
      const r = Math.max(ph.w / w, ph.h / h); const cw = w * r, ch = h * r;
      A.mutate('Insert Picture', () => { const s = A.slide(); const i = s.elements.indexOf(ph); s.elements[i] = { id: ph.id, type: 'image', name: name || 'Picture', x: ph.x, y: ph.y, w: ph.w, h: ph.h, rot: 0, mediaId: id, crop: { l: (cw - ph.w) / 2 / cw, r: (cw - ph.w) / 2 / cw, t: (ch - ph.h) / 2 / ch, b: (ch - ph.h) / 2 / ch } }; A.sel = new Set([ph.id]); });
      return;
    }
    GP.addElement({ id: GP.uid(), type: 'image', name: name || `Picture ${A.slide().elements.length + 1}`, x: at ? at.x - w / 2 : (W - w) / 2, y: at ? at.y - h / 2 : (H - h) / 2, w, h, rot: 0, mediaId: id }, 'Insert Picture');
  };
  GP.cmd.insertPicture = async () => {
    if (window.host?.pickMedia) {
      const files = await window.host.pickMedia('image');
      for (const f of files) { const mime = GP.MIME[f.ext] || 'image/png'; await GP.insertImageData(GP.bufToDataUrl(f.data, mime), mime, f.name); }
    } else { const inp = $('#mediaInput'); inp.accept = 'image/*'; inp.onchange = async () => { for (const f of inp.files) { const url = await readAsDataUrl(f); await GP.insertImageData(url, f.type, f.name); } inp.value = ''; }; inp.click(); }
  };
  GP.cmd.insertMedia = async (kind) => {
    const add = (url, mime, name) => {
      const W = A.pres.width, H = A.pres.height;
      const w = kind === 'audio' ? 36 : W * 0.5, h = kind === 'audio' ? 36 : H * 0.5;
      GP.addElement({ id: GP.uid(), type: 'media', kind, name: name || (kind === 'audio' ? 'Audio' : 'Video'), x: (W - w) / 2, y: (H - h) / 2, w, h, rot: 0, mediaId: GP.addMedia(A.pres, url, mime) }, `Insert ${kind === 'audio' ? 'Audio' : 'Video'}`);
    };
    if (window.host?.pickMedia) { const files = await window.host.pickMedia(kind); files.forEach((f) => add(GP.bufToDataUrl(f.data, GP.MIME[f.ext] || `${kind}/mp4`), GP.MIME[f.ext] || `${kind}/mp4`, f.name)); }
    else { const inp = $('#mediaInput'); inp.accept = `${kind}/*`; inp.onchange = async () => { for (const f of inp.files) add(await readAsDataUrl(f), f.type, f.name); inp.value = ''; }; inp.click(); }
  };
  function readAsDataUrl(file) { return new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); }); }
  GP.readAsDataUrl = readAsDataUrl;
  GP.cmd.insertTable = (rows = 3, cols = 3) => {
    const W = A.pres.width; const w = Math.min(W * 0.8, cols * 120); const rh = 28;
    const mk = () => ({ text: { lvls: [], paras: [{ runs: [] }] } });
    const el = { id: GP.uid(), type: 'table', name: `Table ${A.slide().elements.length + 1}`, x: (W - w) / 2, y: A.pres.height * 0.28, w, h: rows * rh, rot: 0, table: { cols: Array(cols).fill(w / cols), rows: Array.from({ length: rows }, () => ({ h: rh, cells: Array.from({ length: cols }, mk) })), firstRow: true, bandRow: true, style: 'medium2' } };
    // replace empty content placeholder like PowerPoint
    const ph = A.slide().elements.find((e) => e.ph && ['body', 'obj'].includes(e.ph.type) && !GP.plainText(e.text).trim());
    if (ph) { el.x = ph.x; el.y = ph.y; el.w = ph.w; el.table.cols = Array(cols).fill(ph.w / cols); A.mutate('Insert Table', () => { const s = A.slide(); s.elements.splice(s.elements.indexOf(ph), 1, el); A.sel = new Set([el.id]); }); return; }
    GP.addElement(el, 'Insert Table');
  };
  GP.cmd.insertChart = async (kind = 'col') => {
    const W = A.pres.width, H = A.pres.height;
    GP.addElement({ id: GP.uid(), type: 'chart', name: 'Chart', x: W * 0.15, y: H * 0.22, w: W * 0.7, h: H * 0.65, rot: 0, chart: { kind, title: 'Chart Title', cats: ['Category 1', 'Category 2', 'Category 3', 'Category 4'], series: [{ name: 'Series 1', vals: [4.3, 2.5, 3.5, 4.5] }, { name: 'Series 2', vals: [2.4, 4.4, 1.8, 2.8] }, { name: 'Series 3', vals: [2, 2, 3, 5] }].slice(0, kind === 'pie' || kind === 'doughnut' ? 1 : 3) } }, 'Insert Chart');
    GP.panes.open('chartData');
  };
  GP.cmd.insertTextBox = () => { A.tool = 'textbox'; GP.editor.setCursor(); GP.toast('Click or drag on the slide to draw a text box.'); };
  GP.cmd.insertShapeTool = (geom) => { A.tool = `shape:${geom}`; GP.editor.setCursor(); };
  GP.cmd.insertSlideNumber = () => {
    const W = A.pres.width, H = A.pres.height;
    A.mutate('Slide Number', () => {
      A.selSlides.forEach((i) => {
        const s = A.pres.slides[i]; if (s.elements.some((e) => e.ph?.type === 'sldNum')) return;
        const t = GP.emptyText('other', { anchor: 'ctr' }); t.lvls[0].size = 12; t.lvls[0].align = 'r'; t.lvls[0].color = { s: 'tx1', mods: { tint: 0.75 } };
        t.paras = [{ runs: [{ text: String(i + 1), field: 'slidenum' }] }];
        s.elements.push({ id: GP.uid(), type: 'shape', geom: 'rect', name: 'Slide Number Placeholder', x: W * 0.7062, y: H * 0.9271, w: W * 0.225, h: H * 0.0532, rot: 0, fill: null, line: null, ph: { type: 'sldNum' }, text: t });
      });
    });
  };
  GP.cmd.insertFooter = async () => {
    const html = `<label class="chk"><input type="checkbox" id="hfDate"> Date and time</label><label class="chk"><input type="checkbox" id="hfNum" checked> Slide number</label><label class="chk"><input type="checkbox" id="hfFoot"> Footer</label><input id="hfFootTxt" placeholder="Footer text" style="width:100%;margin:4px 0 8px 22px;width:calc(100% - 22px)"><label class="chk"><input type="checkbox" id="hfTitle" checked> Don't show on title slide</label>`;
    const r = await GP.dialog('Header and Footer', html, [{ label: 'Apply to All', primary: true, run: (sc) => ({ date: $('#hfDate', sc).checked, num: $('#hfNum', sc).checked, foot: $('#hfFoot', sc).checked ? $('#hfFootTxt', sc).value : null, title: $('#hfTitle', sc).checked }) }, { label: 'Cancel', value: null }]);
    if (!r) return;
    const W = A.pres.width, H = A.pres.height;
    A.mutate('Header and Footer', () => A.pres.slides.forEach((s, i) => {
      s.elements = s.elements.filter((e) => !['sldNum', 'dt', 'ftr'].includes(e.ph?.type));
      if (r.title && s.layout === 'title') return;
      const mk = (type, x, align, runs) => { const t = GP.emptyText('other', { anchor: 'ctr' }); t.lvls[0] = { ...t.lvls[0], size: 12, align, color: { s: 'tx1', mods: { tint: 0.75 } } }; t.paras = [{ runs }]; s.elements.push({ id: GP.uid(), type: 'shape', geom: 'rect', name: type, x: W * x, y: H * 0.9271, w: W * (type === 'ftr' ? 0.3375 : 0.225), h: H * 0.0532, rot: 0, fill: null, line: null, ph: { type }, text: t }); };
      if (r.date) mk('dt', 0.0688, 'l', [{ text: new Date().toLocaleDateString(), field: 'datetime' }]);
      if (r.foot) mk('ftr', 0.3313, 'ctr', [{ text: r.foot }]);
      if (r.num) mk('sldNum', 0.7062, 'r', [{ text: String(i + 1), field: 'slidenum' }]);
    }));
  };
  GP.cmd.insertWordArt = (style) => {
    const W = A.pres.width, H = A.pres.height;
    const el = GP.makeTextBox(W * 0.2, H * 0.38, W * 0.6, 'Your text here');
    el.text.lvls[0] = { ...el.text.lvls[0], size: 54, align: 'ctr', ...style };
    el.name = 'WordArt'; el.h = 80;
    GP.addElement(el, 'Insert WordArt');
    GP.editor.beginEdit(el.id, true);
  };
  GP.cmd.insertIcon = (name) => {
    const W = A.pres.width, H = A.pres.height; const s = 72;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><text x="48" y="84" font-family="Material Symbols Outlined" font-size="90" text-anchor="middle" fill="#000">${name}</text></svg>`;
    // rasterize via canvas so the icon survives without the icon font
    const cv = document.createElement('canvas'); cv.width = cv.height = 384; const ctx = cv.getContext('2d');
    ctx.font = "360px 'Material Symbols Outlined'"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = GP.colorHex({ s: 'accent1' }, A.pres.theme); ctx.fillText(name, 192, 200);
    void svg;
    const id = GP.addMedia(A.pres, cv.toDataURL('image/png'), 'image/png');
    GP.addElement({ id: GP.uid(), type: 'image', name: `Graphic ${name}`, x: (W - s) / 2, y: (H - s) / 2, w: s, h: s, rot: 0, mediaId: id }, 'Insert Icon');
  };
  GP.cmd.insertSymbol = (ch) => { if (A.editing) { document.execCommand('insertText', false, ch); return; } const W = A.pres.width, H = A.pres.height; GP.addElement(GP.makeTextBox(W * 0.4, H * 0.45, 120, ch), 'Insert Symbol'); };
  GP.cmd.insertDateTime = () => {
    const s = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    if (A.editing) { document.execCommand('insertText', false, s); return; }
    const W = A.pres.width, H = A.pres.height; GP.addElement(GP.makeTextBox(W * 0.35, H * 0.45, 260, s), 'Insert Date');
  };

  // themes / design
  GP.cmd.applyTheme = (themeId, variant) => A.mutate('Apply Theme', () => {
    const base = GP.THEMES.find((t) => t.id === themeId) || GP.THEMES[0];
    const t = GP.makeTheme(base);
    if (variant && GP.VARIANTS[variant]) Object.assign(t.colors, GP.VARIANTS[variant]);
    A.pres.theme = t; A.pres.themeId = base.id;
    A.pres.slides.forEach((s) => {
      s.layoutEls = null; s.layoutBg = null;
      // re-style placeholders to the theme's master styles
      s.elements.forEach((e) => {
        if (!e.ph || !e.text) return;
        const key = { ctrTitle: 'ctrTitle', title: s.layout === 'secHead' ? 'sectionTitle' : 'title', subTitle: 'subTitle', body: s.layout === 'secHead' ? 'sectionBody' : 'body', obj: 'body' }[e.ph.type];
        if (key) e.text.lvls = GP.clone(GP.LEVELS[key]);
        e.text.paras.forEach((p) => p.runs.forEach((r) => { delete r.font; if (r.color && typeof r.color === 'string') delete r.color; }));
      });
      if (s.layout === 'title' && ['coral'].includes(base.id)) s.elements.forEach((e) => { if (e.ph && e.text) e.text.lvls.forEach((l) => { l.align = 'l'; }); });
    });
  });
  GP.cmd.applyVariant = (v) => A.mutate('Variant', () => { const base = GP.THEMES.find((t) => t.id === A.pres.themeId); A.pres.theme.colors = { ...(base?.colors || A.pres.theme.colors), ...(GP.VARIANTS[v] || {}) }; });
  GP.cmd.applyColors = (i) => A.mutate('Theme Colors', () => { A.pres.theme.colors = { ...GP.COLOR_SETS[i].colors }; A.pres.theme.name = GP.COLOR_SETS[i].name; });
  GP.cmd.applyFonts = (i) => A.mutate('Theme Fonts', () => { const [mj, mn] = GP.FONT_SETS[i]; A.pres.theme.fonts = { major: mj, minor: mn }; });
  GP.cmd.slideSize = (ratio) => {
    const [w, h] = ratio === '4:3' ? [720, 540] : ratio === 'a4' ? [780, 540] : [960, 540];
    if (A.pres.width === w && A.pres.height === h) return;
    A.mutate('Slide Size', () => {
      const sx = w / A.pres.width, sy = h / A.pres.height; const k = Math.min(sx, sy);
      A.pres.slides.forEach((s) => {
        [...s.elements, ...(s.layoutEls || [])].forEach((e) => { e.x *= sx; e.w *= sx; e.y *= sy; e.h *= sy; if (e.type === 'table') e.table.cols = e.table.cols.map((c) => c * sx); if (k < 1 && e.text) e.text.lvls.forEach((l) => { l.size = Math.round(l.size * Math.max(k, 0.75)); }); });
      });
      A.pres.width = w; A.pres.height = h;
    });
    requestAnimationFrame(() => GP.editor.fit());
  };
  GP.cmd.background = (fill, all) => A.mutate('Format Background', () => { (all ? A.pres.slides : [...A.selSlides].map((i) => A.pres.slides[i])).forEach((s) => { s.bg = fill ? GP.clone(fill) : null; }); });
  GP.cmd.hideBgGraphics = (on) => A.mutate('Hide Background Graphics', () => { A.selSlides.forEach((i) => { A.pres.slides[i].hideMaster = on; }); });

  // transitions
  GP.cmd.transition = (type) => A.mutate('Transition', () => {
    A.selSlides.forEach((i) => {
      const s = A.pres.slides[i]; const old = s.transition || {};
      s.transition = type === 'none' ? (old.advanceAfter != null ? { type: 'none', duration: 0, advanceAfter: old.advanceAfter } : null) : { ...old, type, dir: GP.TRANSITION_OPTIONS[type]?.[0]?.[0], duration: old.duration && old.type !== 'none' ? old.duration : defaultDur(type) };
    });
  }, { scope: 'thumbs' });
  const defaultDur = (t) => ({ morph: 2, fade: 0.7, push: 1, wipe: 1, split: 1.5, reveal: 1.6, cut: 0.1, randomBars: 1, shape: 2, uncover: 1, cover: 1, flash: 0.75, fallOver: 2, drape: 2, curtains: 2, wind: 2, prestige: 2, fracture: 2, crush: 2, peelOff: 1.5, pageCurl: 1, airplane: 2, origami: 2, dissolve: 1.2, checkerboard: 1.5, blinds: 1.6, clock: 2, ripple: 1.4, honeycomb: 3, glitter: 2, vortex: 3, shred: 2.5, switch: 1.25, flip: 1.25, gallery: 1.6, cube: 1.2, doors: 1.4, box: 1.6, comb: 1.2, zoom: 0.5, random: 2, pan: 1, ferris: 2, conveyor: 2, rotate: 2, window: 1.6, orbit: 2, flythrough: 0.8 }[t] || 1);
  GP.cmd.transitionSet = (patch) => A.mutate('Transition Timing', () => { A.selSlides.forEach((i) => { const s = A.pres.slides[i]; s.transition = { type: 'none', duration: 0.7, ...(s.transition || {}), ...patch }; }); }, { scope: 'thumbs' });
  GP.cmd.applyTransitionToAll = () => A.mutate('Apply To All', () => { const t = A.slide().transition; A.pres.slides.forEach((s) => { s.transition = t ? GP.clone(t) : null; }); }, { scope: 'thumbs' });

  // animations
  GP.cmd.animate = (effect, add) => {
    const els = A.selected(); if (!els.length) { GP.toast('Select an object to animate.'); return; }
    A.mutate('Animation', () => {
      const s = A.slide(); s.animations = s.animations || [];
      const isPath = effect.startsWith('path:');
      const cls = isPath ? 'path' : GP.ANIMATIONS.entr.some((x) => x[0] === effect) ? 'entr' : GP.ANIMATIONS.exit.some((x) => x[0] === effect) ? 'exit' : 'emph';
      els.forEach((el) => {
        const preset = isPath ? effect.slice(5) : null;
        const a = { id: GP.uid('a'), elId: el.id, cls, effect: isPath ? 'path' : effect, trigger: 'click', duration: cls === 'emph' ? (effect === 'spin' ? 2 : 0.5) : effect === 'appear' || effect === 'disappear' ? 0 : 0.5, delay: 0 };
        if (isPath) { a.preset = preset; a.path = GP.PATH_PRESETS[preset]; a.duration = 2; }
        const dirs = GP.ANIM_DIRS[effect.replace(/Out$/, '')]; if (dirs) a.dir = dirs[0][0];
        const existing = s.animations.findIndex((x) => x.elId === el.id && x.id === A.selAnim);
        if (!add) {
          const idx = s.animations.findIndex((x) => x.elId === el.id);
          if (idx >= 0) { const old = s.animations[idx]; s.animations[idx] = { ...a, trigger: old.trigger, delay: old.delay }; A.selAnim = s.animations[idx].id; return; }
        }
        void existing;
        s.animations.push(a); A.selAnim = a.id;
      });
    }, { scope: 'thumbs' });
    if (A.previewOnApply !== false) setTimeout(() => GP.cmd.previewAnim(true), 60);
  };
  GP.cmd.animSet = (patch) => {
    const s = A.slide(); const targets = (s.animations || []).filter((a) => (A.selAnim ? a.id === A.selAnim : A.sel.has(a.elId)));
    if (!targets.length) return;
    A.mutate('Animation Timing', () => targets.forEach((a) => Object.assign(a, patch)), { scope: 'slide' });
  };
  GP.cmd.animRemove = () => A.mutate('Remove Animation', () => { const s = A.slide(); s.animations = (s.animations || []).filter((a) => !(A.selAnim ? a.id === A.selAnim : A.sel.has(a.elId))); A.selAnim = null; }, { scope: 'thumbs' });
  GP.cmd.animMove = (d) => A.mutate('Reorder Animation', () => {
    const s = A.slide(); const i = s.animations.findIndex((a) => a.id === A.selAnim || (!A.selAnim && A.sel.has(a.elId)));
    const j = i + d; if (i < 0 || j < 0 || j >= s.animations.length) return;
    [s.animations[i], s.animations[j]] = [s.animations[j], s.animations[i]];
  }, { scope: 'slide' });
  GP.cmd.previewAnim = async (onlySel) => {
    const canvas = $('#canvas .slide'); if (!canvas) return;
    const s = A.slide();
    const all = (s.animations || []);
    const anims = onlySel ? all.filter((a) => a.id === A.selAnim || A.sel.has(a.elId)) : all;
    if (!anims.length) return;
    const copy = GP.renderSlide(A.pres, s, { mode: 'show' });
    copy.querySelectorAll('.el').forEach((node) => { node._model = s.elements.find((e) => e.id === node.dataset.id); });
    copy.style.cssText = canvas.style.cssText; copy.classList.add('anim-preview');
    canvas.parentNode.appendChild(copy); GP.fitText(copy);
    GP.prepareAnimations(copy, { animations: anims });
    for (const st of GP.animSteps(anims.map((a, i) => ({ ...a, trigger: i === 0 ? 'click' : a.trigger })))) await GP.playStep(copy, s, st, A.pres);
    await new Promise((r) => setTimeout(r, 500));
    copy.remove();
  };
  GP.cmd.previewTransition = () => GP.previewTransition($('#canvas'), A.pres, A.cur);

  // slide show
  GP.cmd.showFromStart = () => startShow(0);
  GP.cmd.showFromCurrent = () => startShow(A.cur);
  GP.cmd.rehearse = () => startShow(0, { rehearse: true, onTimings: (t) => A.mutate('Rehearse Timings', () => t.forEach((sec, i) => { if (sec != null && A.pres.slides[i]) A.pres.slides[i].transition = { type: 'none', duration: 0, ...(A.pres.slides[i].transition || {}), advanceAfter: Math.round(sec) }; })) });
  GP.cmd.clearTimings = () => A.mutate('Clear Timings', () => A.pres.slides.forEach((s) => { if (s.transition) delete s.transition.advanceAfter; }));
  function startShow(i, extra = {}) {
    if (A.editing) GP.editor.commitText();
    new GP.SlideShow(A.pres, { start: i, loop: A.pres.showLoop, useTimings: A.pres.useTimings !== false, onEnd: (last) => { if (last != null && !extra.rehearse) GP.goSlide(last); }, ...extra });
  }

  // views & zoom
  GP.cmd.view = (v) => {
    if (v === 'reading') { startShow(A.cur); return; }
    if (A.editing) GP.editor.commitText();
    A.view = v;
    $('#workspace').classList.toggle('hidden', v === 'sorter');
    $('#sorter').classList.toggle('hidden', v !== 'sorter');
    $('#workspace').classList.toggle('outline-view', v === 'outline');
    $('#workspace').classList.toggle('notes-page', v === 'notesPage');
    GP.refresh('all');
    if (v === 'normal') requestAnimationFrame(() => GP.editor.fit());
  };
  GP.cmd.zoom = (v) => { A.zoom = v; GP.editor.applyZoom(); GP.updateStatus(); };
  GP.cmd.toggleNotes = () => { A.showNotes = !A.showNotes; $('#notesPane').classList.toggle('hidden', !A.showNotes); $('#notesSplit').classList.toggle('hidden', !A.showNotes); GP.updateStatus(); requestAnimationFrame(() => GP.editor.applyZoom()); };
})(window.GP);
