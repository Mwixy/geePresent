'use strict';
/* geePresent — startup & global wiring */
(function (GP) {
  const $ = GP.$, $$ = GP.$$;
  const A = GP.app;
  const host = window.host;

  function bindThumbs() {
    const box = $('#thumbs');
    box.addEventListener('mousedown', (e) => {
      const t = e.target.closest('.th'); if (!t) return;
      const i = +t.dataset.i;
      if (e.button === 2 && A.selSlides.has(i)) return;
      if (e.shiftKey) { const a = Math.min(A.cur, i), b = Math.max(A.cur, i); A.selSlides = new Set(); for (let k = a; k <= b; k++) A.selSlides.add(k); GP.goSlide(i, { keepSel: true }); }
      else if (e.ctrlKey) { if (A.selSlides.has(i) && A.selSlides.size > 1) A.selSlides.delete(i); else A.selSlides.add(i); GP.goSlide(i, { keepSel: true }); }
      else GP.goSlide(i);
      box.focus();
    });
    box.addEventListener('contextmenu', (e) => { e.preventDefault(); GP.ribbon.thumbMenu(e); });
    box.addEventListener('dblclick', (e) => { if (!e.target.closest('.th')) GP.cmd.newSlide(); });
    let dragFrom = null;
    box.addEventListener('dragstart', (e) => { const t = e.target.closest('.th'); if (!t) return; dragFrom = +t.dataset.i; if (!A.selSlides.has(dragFrom)) { A.selSlides = new Set([dragFrom]); } e.dataTransfer.effectAllowed = 'move'; });
    box.addEventListener('dragover', (e) => {
      if (dragFrom == null) return; e.preventDefault();
      $$('.th', box).forEach((t) => t.classList.remove('drop-before', 'drop-after'));
      const t = e.target.closest('.th'); if (!t) return;
      const r = t.getBoundingClientRect(); t.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
    });
    box.addEventListener('drop', (e) => {
      if (dragFrom == null) return; e.preventDefault();
      const t = e.target.closest('.th'); $$('.th', box).forEach((x) => x.classList.remove('drop-before', 'drop-after'));
      if (t) { const r = t.getBoundingClientRect(); const to = +t.dataset.i + (e.clientY < r.top + r.height / 2 ? 0 : 1); GP.cmd.moveSlides(dragFrom, to); }
      dragFrom = null;
    });
    box.addEventListener('dragend', () => { dragFrom = null; });
  }
  function bindSorter() {
    const box = $('#sorter');
    box.addEventListener('mousedown', (e) => { const t = e.target.closest('.so'); if (!t) return; const i = +t.dataset.i; if (e.ctrlKey) A.selSlides.has(i) ? A.selSlides.delete(i) : A.selSlides.add(i); else A.selSlides = new Set([i]); A.cur = i; GP.renderSorter(); GP.updateStatus(); });
    box.addEventListener('dblclick', (e) => { const t = e.target.closest('.so'); if (t) { A.cur = +t.dataset.i; GP.cmd.view('normal'); } });
    box.addEventListener('contextmenu', (e) => { e.preventDefault(); GP.ribbon.thumbMenu(e); });
    let from = null;
    box.addEventListener('dragstart', (e) => { const t = e.target.closest('.so'); if (t) { from = +t.dataset.i; if (!A.selSlides.has(from)) A.selSlides = new Set([from]); } });
    box.addEventListener('dragover', (e) => { if (from != null) e.preventDefault(); });
    box.addEventListener('drop', (e) => { const t = e.target.closest('.so'); if (from != null && t) { const r = t.getBoundingClientRect(); GP.cmd.moveSlides(from, +t.dataset.i + (e.clientX > r.left + r.width / 2 ? 1 : 0)); } from = null; });
  }
  function bindStatus() {
    $$('#status [data-view]').forEach((b) => b.onclick = () => GP.cmd.view(b.dataset.view));
    $$('#status [data-cmd], #titlebar [data-cmd]').forEach((b) => b.onclick = () => GP.cmd[b.dataset.cmd]());
    $('#titlebar [data-menu="undoList"]').onclick = (e) => {
      const items = [...A.history.undoStack].reverse().slice(0, 15).map((s, i) => ({ label: s.label, run: () => { for (let k = 0; k <= i; k++) GP.cmd.undo(); } }));
      GP.menu(e.currentTarget, items.length ? items : [{ label: 'Can\'t Undo', disabled: true }]);
    };
    $('#stNotes').onclick = GP.cmd.toggleNotes;
    $('#stComments').onclick = () => GP.panes.open('comments');
    $('#zIn').onclick = () => GP.cmd.zoom(Math.min(4, Math.round(A.zoomVal * 100 + 10) / 100));
    $('#zOut').onclick = () => GP.cmd.zoom(Math.max(0.1, Math.round(A.zoomVal * 100 - 10) / 100));
    $('#zoomSlider').oninput = (e) => GP.cmd.zoom(+e.target.value / 100);
    $('#zFit').onclick = () => GP.editor.fit();
    $('#zPct').onclick = () => GP.panes.zoomDialog();
    $('#notes').addEventListener('input', (e) => { A.slide().notes = e.target.value; A.setDirty(); });
    $('#notes').addEventListener('keydown', (e) => e.stopPropagation());
    $('#autosave').onclick = () => GP.setAutosave(!A.autosave);
    $('#avatar').onclick = () => GP.showBackstage('account');
    // splitters
    const drag = (sp, fn) => sp.addEventListener('mousedown', (e) => { e.preventDefault(); const mv = (ev) => fn(ev); const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); GP.editor.applyZoom(); }; window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up); });
    drag($('#thumbSplit'), (e) => { $('#thumbs').style.width = `${GP.clamp(e.clientX, 120, 420)}px`; });
    drag($('#notesSplit'), (e) => { const r = $('#editorArea').getBoundingClientRect(); $('#notesPane').style.height = `${GP.clamp(r.bottom - e.clientY, 30, r.height - 150)}px`; });
    // window controls
    if (host?.minimize) {
      $('#wcMin').onclick = host.minimize; $('#wcMax').onclick = async () => { const m = await host.maximize(); $('#wcMax .ms').textContent = m ? 'filter_none' : 'crop_square'; }; $('#wcClose').onclick = host.closeWindow;
    } else $$('.wc').forEach((b) => b.remove());
  }
  GP.setAutosave = function (on) {
    A.autosave = on; $('#autosave').classList.toggle('on', on); $('#autosave .tl').textContent = on ? 'On' : 'Off';
    clearInterval(A.autoT);
    if (on) { if (!A.file.path && host) GP.toast('AutoSave will start after you save the file once.'); A.autoT = setInterval(() => { if (A.dirty && A.file.path && host && !A.editing) GP.cmd.save(); }, 30000); }
  };

  function keys(e) {
    if (!$('#backstage').classList.contains('hidden')) { if (e.key === 'Escape' && A.pres) GP.hideBackstage(); return; }
    if ($('.modal-scrim') || $('.show-overlay')) return;
    const t = e.target;
    const inInput = t.closest?.('input, textarea, select') && !t.closest('#canvasWrap');
    const ctrl = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (e.key === 'F5') { e.preventDefault(); if (e.shiftKey) GP.cmd.showFromCurrent(); else GP.cmd.showFromStart(); return; }
    if (e.key === 'F12') { e.preventDefault(); GP.cmd.saveAs(); return; }
    if (e.key === 'F1' && ctrl) { e.preventDefault(); A.ribbonCollapsed = !A.ribbonCollapsed; GP.ribbon.render(); return; }
    if (ctrl && !e.altKey) {
      if (k === 's') { e.preventDefault(); if (e.shiftKey) GP.cmd.saveAs(); else GP.cmd.save(); return; }
      if (k === 'o') { e.preventDefault(); GP.cmd.open(); return; }
      if (k === 'n') { e.preventDefault(); GP.cmd.newPres(); return; }
      if (k === 'p') { e.preventDefault(); GP.showBackstage('print'); return; }
      if (k === 'f') { e.preventDefault(); GP.panes.findDialog(false); return; }
      if (k === 'h') { e.preventDefault(); GP.panes.findDialog(true); return; }
    }
    if (A.editing || inInput) return;
    if (ctrl) {
      const map = { z: GP.cmd.undo, y: GP.cmd.redo, c: () => GP.cmd.copy(), x: GP.cmd.cut, d: GP.cmd.duplicate, a: GP.cmd.selectAll, m: () => GP.cmd.newSlide(), k: () => GP.cmd.insertLink() };
      if (k === 'g') { e.preventDefault(); if (e.shiftKey) GP.cmd.ungroup(); else GP.cmd.group(); return; }
      if (k === 'v') return; // handled by paste event
      if (map[k]) { e.preventDefault(); map[k](); return; }
      if (['b', 'i', 'u'].includes(k) && A.sel.size) { e.preventDefault(); GP.editor.textCmd({ b: 'bold', i: 'italic', u: 'underline' }[k]); return; }
      if (['e', 'l', 'r', 'j'].includes(k) && A.sel.size) { e.preventDefault(); GP.editor.paraCmd('align', { e: 'ctr', l: 'l', r: 'r', j: 'just' }[k]); return; }
    }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); if (A.sel.size) GP.cmd.delete(); else if (t.closest?.('#thumbs') || A.view === 'sorter') GP.cmd.deleteSlide(); return; }
    if (t.closest?.('#thumbs') || A.view === 'sorter') {
      if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); GP.goSlide(A.cur + 1); if (A.view === 'sorter') GP.renderSorter(); return; }
      if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); GP.goSlide(A.cur - 1); if (A.view === 'sorter') GP.renderSorter(); return; }
      if (e.key === 'Enter') { e.preventDefault(); GP.cmd.newSlide(); return; }
    }
    if (!A.sel.size && (e.key === 'PageDown' || e.key === 'PageUp')) { e.preventDefault(); GP.goSlide(A.cur + (e.key === 'PageDown' ? 1 : -1)); return; }
    if (GP.editor.onKey(e)) return;
  }

  async function onPaste(e) {
    if ($('.modal-scrim') || e.target.closest?.('input, textarea')) return;
    const items = [...(e.clipboardData?.items || [])];
    const img = items.find((i) => i.type.startsWith('image/'));
    if (img) { e.preventDefault(); const f = img.getAsFile(); await GP.insertImageData(await GP.readAsDataUrl(f), f.type, 'Picture'); return; }
    if (A.editing) return; // text editor handles it
    e.preventDefault();
    const text = e.clipboardData?.getData('text/plain') || '';
    if (A.clipboard && (!text || A.clipboard.text === text || A.clipboard.kind)) { GP.cmd.paste(); return; }
    if (text.trim()) { const W = A.pres.width, H = A.pres.height; GP.addElement(GP.makeTextBox(W * 0.25, H * 0.4, W * 0.5, text), 'Paste'); }
  }
  async function onDrop(e) {
    if (e.target.closest?.('#thumbs, #sorter') && !e.dataTransfer.files.length) return;
    e.preventDefault();
    for (const f of e.dataTransfer.files) {
      if (/\.pptx$/i.test(f.name)) { if (A.dirty && !(await GP.saveGuard())) return; await GP.openBuffer(await f.arrayBuffer(), f.name, f.path || null); return; }
      if (f.type.startsWith('image/')) { const at = A.pres && e.target.closest?.('#canvasWrap') ? (() => { const r = $('#canvas').getBoundingClientRect(); const z = A.zoomVal * 4 / 3; return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z }; })() : null; await GP.insertImageData(await GP.readAsDataUrl(f), f.type, f.name, at); }
      else if (f.type.startsWith('video/') || f.type.startsWith('audio/')) { const kind = f.type.startsWith('video') ? 'video' : 'audio'; const W = A.pres.width, H = A.pres.height; GP.addElement({ id: GP.uid(), type: 'media', kind, name: f.name, x: W * 0.25, y: H * 0.25, w: kind === 'audio' ? 36 : W * 0.5, h: kind === 'audio' ? 36 : H * 0.5, rot: 0, mediaId: GP.addMedia(A.pres, await GP.readAsDataUrl(f), f.type) }, 'Insert Media'); }
    }
  }

  function init() {
    GP.editor.init();
    bindThumbs(); bindSorter(); bindStatus();
    GP.ribbon.initTellMe();
    document.addEventListener('keydown', keys);
    document.addEventListener('paste', onPaste);
    document.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
    document.addEventListener('drop', onDrop);
    document.addEventListener('mousedown', (e) => { if (!e.target.closest('.popup, .rb, .rcombo, .rgallery, #tellResults')) GP.closePopups(); });
    $('#fileInput').onchange = async () => { const f = $('#fileInput').files[0]; $('#fileInput').value = ''; if (f) await GP.openBuffer(await f.arrayBuffer(), f.name); };
    window.addEventListener('resize', () => GP.closePopups());
    window.addEventListener('beforeunload', (e) => { if (!host && A.dirty) { e.preventDefault(); e.returnValue = ''; } });
    if (host) {
      host.on('file:opened', (f) => GP.openBuffer(f.data, f.name, f.path));
      host.on('app:requestClose', async () => {
        if (A.editing) GP.editor.commitText();
        const r = await host.confirmClose({ dirty: A.dirty && !!A.pres, name: A.file.name });
        if (r === 'save') { const ok = await GP.cmd.save(); if (ok) host.forceClose(); }
      });
    }
    // start with a blank presentation behind the start screen
    GP.setPres(GP.newPresentation('office'));
    const author = localStorage.getItem('gp-author'); if (author) A.pres.props.author = author;
    if (!/selftest/.test(location.hash)) GP.showBackstage('home', true);
  }
  // wait for the icon font so ribbon icons don't flash as text
  (document.fonts?.load ? document.fonts.load("20px 'Material Symbols Outlined'", 'home').catch(() => {}) : Promise.resolve()).then(init);
})(window.GP);
