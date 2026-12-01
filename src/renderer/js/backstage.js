'use strict';
/* geePresent — File (backstage) view and start screen */
(function (GP) {
  const $ = GP.$, esc = GP.esc;
  const A = GP.app;
  const ic = (n) => `<span class="ms">${n}</span>`;

  function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }
  function relDate(t) {
    const d = new Date(t), now = new Date(); const diff = (now - d) / 1000;
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400 && d.getDate() === now.getDate()) return `${Math.floor(diff / 3600)}h ago`;
    const y = new Date(now); y.setDate(now.getDate() - 1);
    const hm = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === y.toDateString()) return `Yesterday at ${hm}`;
    if (d.getFullYear() === now.getFullYear()) return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
    return d.toLocaleDateString();
  }
  function themeCard(t, variant) {
    const th = GP.makeTheme(t); if (variant) Object.assign(th.colors, GP.VARIANTS[variant] || {});
    const pres = { width: 960, height: 540, theme: th, themeId: t.id, media: {} };
    const s = GP.newSlide(pres, 'title');
    s.elements[0].text.paras = [{ runs: [{ text: t.id === 'office' ? '' : t.name }] }];
    if (t.id !== 'office') s.elements[1].text.paras = [{ runs: [{ text: 'Presentation subtitle' }] }];
    return GP.thumb(pres, s, 160);
  }

  GP.showBackstage = async function (page = 'home', start = false) {
    if (A.editing) GP.editor.commitText();
    const bs = $('#backstage');
    clearTimeout(GP._bsT); bs.classList.remove('leaving', 'hidden'); bs.classList.toggle('start', start);
    const nav = start
      ? [['back', 'arrow_back', ''], ['home', 'home', 'Home'], ['new', 'add_circle', 'New'], ['open', 'folder_open', 'Open']]
      : [['back', 'arrow_back', ''], ['home', 'home', 'Home'], ['new', 'add_circle', 'New'], ['open', 'folder_open', 'Open'], '-', ['info', 'info', 'Info'], ['save', 'save', 'Save'], ['saveas', 'save_as', 'Save As'], ['print', 'print', 'Print'], ['export', 'ios_share', 'Export'], ['close', 'close', 'Close']];
    bs.innerHTML = `<aside class="bs-nav">${nav.map((n) => (n === '-' ? '<div class="bs-sep"></div>' : `<button class="bs-i${n[0] === page ? ' on' : ''}${n[0] === 'back' ? ' back' : ''}" data-p="${n[0]}" title="${n[2] || 'Back'}">${ic(n[1])}<span>${n[2]}</span></button>`)).join('')}
      <span class="grow"></span><button class="bs-i" data-p="account">${ic('person')}<span>Account</span></button><button class="bs-i" data-p="options">${ic('tune')}<span>Options</span></button></aside><main class="bs-main"></main>`;
    bs.querySelectorAll('.bs-i').forEach((b) => b.onclick = () => go(b.dataset.p, start));
    await renderPage(page, start);
  };
  GP.hideBackstage = () => {
    const bs = $('#backstage'); if (bs.classList.contains('hidden') || bs.classList.contains('leaving')) return;
    bs.classList.add('leaving');
    GP._bsT = setTimeout(() => { bs.classList.add('hidden'); bs.classList.remove('leaving'); }, 190);
  };
  async function go(p, start) {
    if (p === 'back') { if (!A.pres) GP.setPres(GP.newPresentation('office')); GP.hideBackstage(); return; }
    if (p === 'save') { GP.hideBackstage(); await GP.cmd.save(); return; }
    if (p === 'saveas') { GP.hideBackstage(); await GP.cmd.save(true); return; }
    if (p === 'open' && start) { await GP.cmd.open(); return; }
    if (p === 'close') { if (A.dirty && !(await GP.saveGuard())) return; A.pres = null; GP.showBackstage('home', true); return; }
    GP.showBackstage(p, start);
  }
  async function renderPage(page, start) {
    const m = $('#backstage .bs-main');
    if (page === 'home' || page === 'new') {
      const recent = window.host?.recent ? await window.host.recent() : [];
      const themes = page === 'new' ? GP.THEMES : GP.THEMES.slice(0, 7);
      m.innerHTML = `<h1>${page === 'home' ? greeting() : 'New'}</h1>
        <div class="bs-sec"><h2>${ic('expand_more')} New</h2><a class="more" data-x="more">More themes ${ic('arrow_forward')}</a></div>
        <div class="tpl-row">${themes.map((t, i) => `<div class="tpl${i === 0 ? ' blank' : ''}" data-t="${t.id}"><div class="tpl-img"></div><span>${i === 0 ? 'Blank Presentation' : esc(t.name)}</span></div>`).join('')}</div>
        ${page === 'home' ? `<div class="bs-filter"><button class="pill on">Recent</button><button class="pill" disabled>Favorites</button><button class="pill" disabled>Shared with Me</button><span class="grow"></span><div class="bs-search">${ic('search')}<input id="bsSearch" placeholder="Search for a file"></div></div>
        <div class="rec-head"><span>Name</span><span>Date modified</span></div>
        <div class="rec-list">${recent.length ? recent.map((r, i) => `<div class="rec" data-i="${i}" title="${esc(r.path)}"><span class="ficon"><img src="logo.png"></span><div class="rn"><b>${esc(r.name)}</b><small>${esc(r.dir)}</small></div><span class="rd">${relDate(r.time)}</span><button class="rx" title="Remove from list">${ic('close')}</button></div>`).join('') : '<p class="muted pad">Presentations you open or save will show up here.</p>'}</div>
        <a class="more" data-x="open" style="float:right;margin-top:10px">More presentations ${ic('arrow_forward')}</a>` : ''}`;
      m.querySelectorAll('.tpl').forEach((t) => {
        const th = GP.THEMES.find((x) => x.id === t.dataset.t);
        t.querySelector('.tpl-img').appendChild(themeCard(th));
        t.onclick = async () => { if (A.pres && A.dirty && !(await GP.saveGuard())) return; GP.setPres(GP.newPresentation(th.id)); };
      });
      m.querySelector('[data-x="more"]').onclick = () => GP.showBackstage('new', start);
      m.querySelector('[data-x="open"]')?.addEventListener('click', () => GP.cmd.open());
      m.querySelectorAll('.rec').forEach((r) => {
        const it = recent[+r.dataset.i];
        r.onclick = (e) => { if (e.target.closest('.rx')) { window.host.removeRecent(it.path).then(() => renderPage(page, start)); return; } GP.cmd.openRecent(it.path); };
      });
      m.querySelector('#bsSearch')?.addEventListener('input', (e) => { const q = e.target.value.toLowerCase(); m.querySelectorAll('.rec').forEach((r) => { r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none'; }); });
    } else if (page === 'open') {
      const recent = window.host?.recent ? await window.host.recent() : [];
      m.innerHTML = `<h1>Open</h1><div class="open-grid"><div class="open-src"><button class="src on">${ic('schedule')} Recent</button><button class="src" id="browse">${ic('folder_open')} Browse</button></div><div class="rec-list">${recent.map((r, i) => `<div class="rec" data-i="${i}"><span class="ficon"><img src="logo.png"></span><div class="rn"><b>${esc(r.name)}</b><small>${esc(r.dir)}</small></div><span class="rd">${relDate(r.time)}</span></div>`).join('') || '<p class="muted pad">No recent presentations.</p>'}</div></div>`;
      m.querySelector('#browse').onclick = () => GP.cmd.open();
      m.querySelectorAll('.rec').forEach((r) => r.onclick = () => GP.cmd.openRecent(recent[+r.dataset.i].path));
    } else if (page === 'info') {
      const p = A.pres; const n = p.slides.length; const words = p.slides.reduce((a, s) => a + s.elements.reduce((b, e) => b + GP.plainText(e.text).split(/\s+/).filter(Boolean).length, 0), 0);
      const media = Object.values(p.media).reduce((a, x) => a + x.url.length * 0.75, 0);
      m.innerHTML = `<h1>Info</h1><div class="info-grid"><div><h3>${esc(A.file.name)}</h3><p class="muted">${esc(A.file.path || 'Not saved yet')}</p>
        <div class="info-card">${ic('lock')}<div><b>Protect Presentation</b><p class="muted">Control what types of changes people can make to this presentation.</p></div></div>
        <div class="info-card">${ic('fact_check')}<div><b>Inspect Presentation</b><p class="muted">Before publishing this file, be aware that it contains: ${p.slides.some((s) => s.notes) ? 'presentation notes, ' : ''}${p.slides.some((s) => s.comments?.length) ? 'comments, ' : ''}document properties.</p><button class="btn sm" id="a11y">Check Accessibility</button></div></div>
        <div class="info-card">${ic('compress')}<div><b>Media Size and Performance</b><p class="muted">Media and pictures use about ${(media / 1048576).toFixed(1)} MB.</p></div></div></div>
        <div class="props"><h3>Properties</h3><table><tr><td>Size</td><td>${(media / 1048576).toFixed(1)} MB</td></tr><tr><td>Slides</td><td>${n}</td></tr><tr><td>Hidden slides</td><td>${p.slides.filter((s) => s.hidden).length}</td></tr><tr><td>Words</td><td>${words}</td></tr><tr><td>Notes</td><td>${p.slides.filter((s) => s.notes).length}</td></tr><tr><td>Title</td><td><input id="pTitle" value="${esc(p.props.title || '')}" placeholder="Add a title"></td></tr><tr><td>Author</td><td><input id="pAuthor" value="${esc(p.props.author || '')}" placeholder="Add an author"></td></tr><tr><td>Slide size</td><td>${(p.width / 72 * 2.54).toFixed(2)} × ${(p.height / 72 * 2.54).toFixed(2)} cm</td></tr></table></div></div>`;
      m.querySelector('#a11y').onclick = () => { GP.hideBackstage(); GP.panes.open('a11y'); };
      m.querySelector('#pTitle').onchange = (e) => { p.props.title = e.target.value; A.setDirty(); };
      m.querySelector('#pAuthor').onchange = (e) => { p.props.author = e.target.value; A.setDirty(); };
    } else if (page === 'print') {
      m.innerHTML = `<h1>Print</h1><div class="print-opts"><button class="btn primary big" id="doPrint">${ic('print')} Print</button><label class="fl">Settings<select id="prWhat"><option value="all">Print All Slides</option><option value="notes">Notes Pages</option></select></label><label class="chk"><input type="checkbox" id="prHidden"> Print hidden slides</label></div><div class="print-prev"></div>`;
      const pv = m.querySelector('.print-prev'); pv.appendChild(GP.thumb(A.pres, A.slide(), 520));
      m.querySelector('#doPrint').onclick = () => { GP.hideBackstage(); GP.cmd.print({ notes: m.querySelector('#prWhat').value === 'notes', hidden: m.querySelector('#prHidden').checked }); };
    } else if (page === 'export') {
      m.innerHTML = `<h1>Export</h1><div class="exp-list"><div class="exp" data-x="pdf">${ic('picture_as_pdf')}<div><b>Create PDF/XPS Document</b><p class="muted">Preserves layout, formatting, fonts, and images.</p></div></div><div class="exp" data-x="img">${ic('photo_library')}<div><b>Export slides as pictures</b><p class="muted">Save every slide as a PNG picture.</p></div></div><div class="exp" data-x="pptx">${ic('slideshow')}<div><b>Change File Type</b><p class="muted">Save as PowerPoint Presentation (*.pptx).</p></div></div><div class="exp" data-x="notes">${ic('description')}<div><b>Create Handouts</b><p class="muted">Create a PDF with slides and notes.</p></div></div></div>`;
      m.querySelectorAll('.exp').forEach((e) => e.onclick = () => { GP.hideBackstage(); const x = e.dataset.x; if (x === 'pdf') GP.cmd.exportPdf(); else if (x === 'img') GP.cmd.exportImages(); else if (x === 'pptx') GP.cmd.save(true); else GP.cmd.exportPdf({ notes: true }); });
    } else if (page === 'account') {
      m.innerHTML = `<h1>Account</h1><div class="info-card">${ic('person')}<div><b>User Information</b><p class="muted">Name used for comments and document properties.</p><input id="acName" value="${esc(localStorage.getItem('gp-author') || '')}" placeholder="Your name"></div></div><div class="info-card">${ic('info')}<div><b>About geePresent</b><p class="muted">Version 1.0 — opens, edits, presents and saves .pptx files.</p></div></div>`;
      m.querySelector('#acName').onchange = (e) => { localStorage.setItem('gp-author', e.target.value); if (A.pres) A.pres.props.author = e.target.value; };
    } else if (page === 'options') {
      m.innerHTML = `<h1>Options</h1><label class="chk"><input type="checkbox" id="opAuto" ${A.autosave ? 'checked' : ''}> AutoSave files that have been saved before</label><label class="chk"><input type="checkbox" id="opPrev" ${A.previewOnApply !== false ? 'checked' : ''}> Preview animations when they are applied</label><label class="chk"><input type="checkbox" id="opSpell" checked> Check spelling as you type</label>`;
      m.querySelector('#opAuto').onchange = (e) => GP.setAutosave(e.target.checked);
      m.querySelector('#opPrev').onchange = (e) => { A.previewOnApply = e.target.checked; };
      m.querySelector('#opSpell').onchange = (e) => { document.body.spellcheck = e.target.checked; };
    }
  }
})(window.GP);
