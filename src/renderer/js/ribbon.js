'use strict';
/* geePresent — ribbon (tabs, groups, galleries, menus) */
(function (GP) {
  const $ = GP.$, $$ = GP.$$, esc = GP.esc;
  const A = GP.app;
  const R = GP.ribbon = { tab: 'home' };
  const ic = (n, c = '') => `<span class="ms ${c}">${n}</span>`;
  const sel = () => A.selected();
  const one = () => A.selected()[0];
  const hasSel = () => A.sel.size > 0;
  const hasText = () => A.selected().some((e) => e.text || e.type === 'table') || !!A.editing;

  // ---------------------------------------------------------------- popups / menus
  GP.closePopups = () => { $$('.popup:not(.closing)').forEach((p) => { p.classList.add('closing'); p.style.pointerEvents = 'none'; setTimeout(() => p.remove(), 110); }); $$('.rb.open').forEach((b) => b.classList.remove('open')); };
  GP.popup = function (anchor, html, opts = {}) {
    GP.closePopups();
    const p = document.createElement('div'); p.className = `popup ${opts.cls || ''}`; p.innerHTML = html;
    document.body.appendChild(p);
    const r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y };
    let left = opts.alignRight ? r.right - p.offsetWidth : r.left; let top = opts.side ? r.top : r.bottom + 2;
    if (opts.side) left = r.right + 2;
    left = Math.max(4, Math.min(left, innerWidth - p.offsetWidth - 4));
    if (top + p.offsetHeight > innerHeight - 4) top = Math.max(4, (opts.side ? r.bottom : r.top) - p.offsetHeight - 2);
    p.style.left = `${left}px`; p.style.top = `${top}px`;
    anchor.classList?.add('open');
    setTimeout(() => {
      const h = (e) => { if (!p.contains(e.target) && !anchor.contains?.(e.target)) { p.remove(); anchor.classList?.remove('open'); document.removeEventListener('mousedown', h, true); } };
      document.addEventListener('mousedown', h, true);
    }, 0);
    return p;
  };
  // items: {label, icon, run, sub:[...] , check, disabled, kbd} | '-' | {header}
  GP.menu = function (anchor, items, opts = {}) {
    const html = items.map((it, i) => {
      if (it === '-') return '<div class="msep"></div>';
      if (it.header) return `<div class="mhd">${esc(it.header)}</div>`;
      if (it.html) return `<div class="mhtml" data-i="${i}">${it.html}</div>`;
      return `<div class="mi${it.disabled ? ' dis' : ''}${it.sub ? ' has-sub' : ''}" data-i="${i}">${it.check != null ? `<span class="mck">${it.check ? ic('check') : ''}</span>` : ''}${it.icon ? (it.icon.startsWith('<') ? `<span class="mic">${it.icon}</span>` : ic(it.icon, it.iconCls || '')) : '<span class="mic"></span>'}<span class="ml">${esc(it.label)}</span>${it.kbd ? `<span class="mk">${esc(it.kbd)}</span>` : ''}${it.sub ? ic('chevron_right', 'sub') : ''}</div>`;
    }).join('');
    const p = GP.popup(anchor, `<div class="menu-list">${html}</div>`, opts);
    p.querySelectorAll('.mi').forEach((m) => {
      const it = items[+m.dataset.i];
      if (it.sub) m.addEventListener('mouseenter', () => { p.querySelectorAll('.submenu').forEach((s) => s.remove()); const sp = document.createElement('div'); sp.className = 'popup submenu'; sp.innerHTML = `<div class="menu-list">${it.sub.map((s, j) => s === '-' ? '<div class="msep"></div>' : `<div class="mi" data-j="${j}">${s.icon ? (s.icon.startsWith('<') ? `<span class="mic">${s.icon}</span>` : ic(s.icon)) : '<span class="mic"></span>'}<span class="ml">${esc(s.label)}</span></div>`).join('')}</div>`; document.body.appendChild(sp); const r = m.getBoundingClientRect(); sp.style.left = `${Math.min(r.right, innerWidth - sp.offsetWidth - 4)}px`; sp.style.top = `${Math.min(r.top, innerHeight - sp.offsetHeight - 4)}px`; sp.querySelectorAll('.mi').forEach((x) => x.onclick = () => { GP.closePopups(); $$('.submenu').forEach((s) => s.remove()); it.sub[+x.dataset.j].run?.(); }); });
      else m.addEventListener('mouseenter', () => p.querySelectorAll('.submenu').forEach((s) => s.remove()));
      if (!it.sub && !it.disabled) m.onclick = () => { GP.closePopups(); $$('.submenu').forEach((s) => s.remove()); it.run?.(); };
    });
    p.querySelectorAll('.mhtml').forEach((m) => items[+m.dataset.i].bind?.(m, p));
    return p;
  };

  // ---------------------------------------------------------------- color picker
  const STD = ['#C00000', '#FF0000', '#FFC000', '#FFFF00', '#92D050', '#00B050', '#00B0F0', '#0070C0', '#002060', '#7030A0'];
  const SCHEME_KEYS = ['bg1', 'tx1', 'bg2', 'tx2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'];
  const SHADES = [null, { lumMod: 0.95 }, { lumMod: 0.85 }, { lumMod: 0.75 }, { lumMod: 0.65 }, { lumMod: 0.5 }];
  const DARK_SHADES = [null, { lumMod: 0.2, lumOff: 0.8 }, { lumMod: 0.4, lumOff: 0.6 }, { lumMod: 0.6, lumOff: 0.4 }, { lumMod: 0.75 }, { lumMod: 0.5 }];
  GP.recentColors = [];
  GP.colorPicker = function (anchor, onPick, opts = {}) {
    const theme = A.pres.theme;
    const cell = (c, title) => `<button class="sw" data-c='${JSON.stringify(c)}' title="${esc(title)}" style="background:${GP.css(c, theme)}"></button>`;
    let rows = '';
    for (let r = 0; r < 6; r++) {
      rows += '<div class="swr">' + SCHEME_KEYS.map((k) => {
        const light = k === 'bg1' || k === 'bg2';
        const mods = r === 0 ? null : (light ? SHADES[r] : DARK_SHADES[r]);
        const c = mods ? { s: k, mods } : { s: k };
        return cell(c, `${k}${mods ? ` ${Object.entries(mods).map(([a, v]) => `${a} ${Math.round(v * 100)}%`).join(' ')}` : ''}`);
      }).join('') + '</div>';
    }
    const html = `<div class="cp">${opts.extra || ''}<div class="cph">Theme Colors</div>${rows}<div class="cph">Standard Colors</div><div class="swr">${STD.map((c) => cell(c, c)).join('')}</div>
      ${GP.recentColors.length ? `<div class="cph">Recent Colors</div><div class="swr">${GP.recentColors.map((c) => cell(c, c)).join('')}</div>` : ''}
      <div class="msep"></div>${opts.none ? `<div class="mi" data-x="none">${ic('format_color_reset')}<span class="ml">${esc(opts.none)}</span></div>` : ''}
      <div class="mi" data-x="more">${ic('palette')}<span class="ml">More Colors...</span></div>${opts.eyedrop !== false && window.EyeDropper ? `<div class="mi" data-x="eye">${ic('colorize')}<span class="ml">Eyedropper</span></div>` : ''}${opts.after || ''}</div>`;
    const p = GP.popup(anchor, html);
    p.querySelectorAll('.sw').forEach((b) => b.onclick = () => { GP.closePopups(); onPick(JSON.parse(b.dataset.c)); });
    p.querySelector('[data-x="none"]')?.addEventListener('click', () => { GP.closePopups(); onPick(null); });
    p.querySelector('[data-x="more"]').onclick = () => { GP.closePopups(); const i = document.createElement('input'); i.type = 'color'; i.style.cssText = 'position:fixed;left:-100px'; document.body.appendChild(i); i.oninput = () => { const c = i.value.toUpperCase(); GP.recentColors = [c, ...GP.recentColors.filter((x) => x !== c)].slice(0, 10); onPick(c); }; i.onchange = () => i.remove(); i.click(); };
    p.querySelector('[data-x="eye"]')?.addEventListener('click', async () => { GP.closePopups(); try { const r = await new EyeDropper().open(); onPick(r.sRGBHex.toUpperCase()); } catch { /* */ } });
    opts.bind?.(p);
    return p;
  };

  // ---------------------------------------------------------------- galleries
  function themeThumb(t, variant) {
    const th = GP.makeTheme(t); if (variant) Object.assign(th.colors, GP.VARIANTS[variant] || {});
    const pres = { width: 960, height: 540, theme: th, themeId: t.id, media: {} };
    const slide = { elements: [], layout: 'title' };
    const n = GP.renderSlide(pres, slide, { mode: 'thumb' });
    const box = document.createElement('div'); box.className = 'theme-th';
    n.style.transform = `scale(${86 / 1280})`; n.style.transformOrigin = '0 0';
    box.appendChild(n);
    box.insertAdjacentHTML('beforeend', `<span class="aa" style="font-family:${GP.fontCss('+mj', th)};color:${GP.css({ s: 'tx1' }, th)}">Aa</span><span class="bars">${['accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'].map((k) => `<i style="background:${th.colors[k]}"></i>`).join('')}</span>`);
    return box;
  }
  function layoutThumb(lay) {
    const th = A.pres.theme;
    const pres = { ...A.pres, width: A.pres.width, height: A.pres.height };
    const s = GP.newSlide(pres, lay.id);
    const ref = A.slide();
    if (ref?.layoutEls) { s.layoutEls = A.pres.slides.find((x) => x.layout === lay.id && x.layoutEls)?.layoutEls || ref.layoutEls; s.layoutBg = ref.layoutBg; }
    const n = GP.renderSlide(pres, s, { mode: 'edit' });
    n.querySelectorAll('.el.ph').forEach((e) => e.classList.add('show-ph'));
    const box = document.createElement('div'); box.className = 'layout-th';
    const sc = 110 / (A.pres.width * 4 / 3);
    n.style.transform = `scale(${sc})`; n.style.transformOrigin = '0 0';
    box.style.height = `${A.pres.height * 4 / 3 * sc}px`;
    box.appendChild(n); void th;
    return box;
  }
  function layoutMenu(anchor, onPick, title = 'Office Theme') {
    const p = GP.popup(anchor, `<div class="lay-menu"><div class="cph">${esc(A.pres.theme.name || title)}</div><div class="lay-grid"></div><div class="msep"></div><div class="mi" data-x="dup">${ic('content_copy')}<span class="ml">Duplicate Selected Slides</span></div><div class="mi" data-x="reuse">${ic('upload_file')}<span class="ml">Reuse Slides...</span></div></div>`);
    const g = p.querySelector('.lay-grid');
    GP.LAYOUTS.forEach((l) => { const d = document.createElement('div'); d.className = 'lay-item'; d.appendChild(layoutThumb(l)); d.insertAdjacentHTML('beforeend', `<span>${esc(l.name)}</span>`); d.onclick = () => { GP.closePopups(); onPick(l.id); }; g.appendChild(d); });
    p.querySelector('[data-x="dup"]').onclick = () => { GP.closePopups(); GP.cmd.duplicateSlide(); };
    p.querySelector('[data-x="reuse"]').onclick = () => { GP.closePopups(); GP.cmd.reuseSlides(); };
  }
  function shapesMenu(anchor, onPick) {
    const html = `<div class="shape-menu">${GP.SHAPE_GALLERY.map(([cat, list]) => `<div class="cph">${esc(cat)}</div><div class="shape-grid">${list.map((g) => `<button class="shp" data-g="${g}" title="${esc(GP.shapeName(g))}">${GP.shapeIconSvg(g, 20)}</button>`).join('')}</div>`).join('')}</div>`;
    const p = GP.popup(anchor, html);
    p.querySelectorAll('.shp').forEach((b) => b.onclick = () => { GP.closePopups(); onPick(b.dataset.g); });
  }
  function pickShape(g) {
    if (g === 'textbox') return GP.cmd.insertTextBox();
    if (g === 'freeform' || g === 'scribble') { A.tool = g; GP.editor.setCursor(); return; }
    GP.cmd.insertShapeTool(g);
  }
  function tableGrid(anchor) {
    const p = GP.popup(anchor, `<div class="tgrid-wrap"><div class="cph" id="tgLbl">Insert Table</div><div class="tgrid">${Array.from({ length: 80 }, (_, i) => `<i data-r="${Math.floor(i / 10) + 1}" data-c="${(i % 10) + 1}"></i>`).join('')}</div><div class="msep"></div><div class="mi" data-x="ins">${ic('table')}<span class="ml">Insert Table...</span></div></div>`);
    const cells = p.querySelectorAll('.tgrid i');
    cells.forEach((c) => { c.onmouseenter = () => { const r = +c.dataset.r, cc = +c.dataset.c; cells.forEach((x) => x.classList.toggle('on', +x.dataset.r <= r && +x.dataset.c <= cc)); p.querySelector('#tgLbl').textContent = `${cc}x${r} Table`; }; c.onclick = () => { GP.closePopups(); GP.cmd.insertTable(+c.dataset.r, +c.dataset.c); }; });
    p.querySelector('[data-x="ins"]').onclick = async () => {
      GP.closePopups();
      const r = await GP.dialog('Insert Table', '<label class="fl">Number of columns:<input type="number" id="tc" value="5" min="1" max="75"></label><label class="fl">Number of rows:<input type="number" id="tr" value="2" min="1" max="75"></label>', [{ label: 'OK', primary: true, run: (sc) => [+$('#tr', sc).value, +$('#tc', sc).value] }, { label: 'Cancel', value: null }]);
      if (r) GP.cmd.insertTable(...r);
    };
  }
  const WORDART = [
    { color: { s: 'tx1' } }, { color: { s: 'accent1' } }, { color: { s: 'accent2' }, outline: { width: 0.75, color: { s: 'accent2', mods: { lumMod: 0.5 } } } },
    { color: { s: 'bg1' }, outline: { width: 1, color: { s: 'accent1' } }, shadow: { dx: 2, dy: 2, blur: 2, color: { s: 'accent1' } } }, { color: { s: 'accent4' }, shadow: { dx: 1.5, dy: 1.5, blur: 3 } },
    { gradFill: { type: 'grad', angle: 90, stops: [{ pos: 0, color: { s: 'accent1', mods: { lumMod: 0.6, lumOff: 0.4 } } }, { pos: 1, color: { s: 'accent1', mods: { lumMod: 0.5 } } }] }, color: { s: 'accent1' } },
    { color: { s: 'accent2' }, bold: true, shadow: { dx: 0, dy: 3, blur: 4, color: { c: '#000000', mods: { alpha: 0.5 } } } }, { color: { s: 'bg1' }, outline: { width: 1.5, color: { s: 'tx1' } } },
    { gradFill: { type: 'grad', angle: 0, stops: [{ pos: 0, color: '#FF6B6B' }, { pos: 0.5, color: '#FFD93D' }, { pos: 1, color: '#6BCB77' }] }, color: '#FF6B6B', bold: true },
  ];
  function wordArtMenu(anchor, onPick) {
    const th = A.pres.theme;
    const html = `<div class="wa-grid">${WORDART.map((w, i) => `<button class="wa" data-i="${i}" style="font-family:${GP.fontCss('+mj', th)}"><span style="${waCss(w, th)}">A</span></button>`).join('')}</div>`;
    const p = GP.popup(anchor, html);
    p.querySelectorAll('.wa').forEach((b) => b.onclick = () => { GP.closePopups(); onPick(GP.clone(WORDART[+b.dataset.i])); });
  }
  function waCss(w, th) {
    let s = `font-size:34px;font-weight:${w.bold ? 700 : 400};`;
    if (w.gradFill) s += `background:${GP.cssFill(w.gradFill, th)};-webkit-background-clip:text;-webkit-text-fill-color:transparent;`; else s += `color:${GP.css(w.color, th)};`;
    if (w.outline) s += `-webkit-text-stroke:${w.outline.width}px ${GP.css(w.outline.color, th)};`;
    if (w.shadow) s += `text-shadow:${w.shadow.dx}px ${w.shadow.dy}px ${w.shadow.blur}px ${GP.css(w.shadow.color || { c: '#000000', mods: { alpha: 0.4 } }, th)};`;
    return s;
  }
  // shape quick styles (7 columns x 6 rows like PowerPoint)
  function quickStyles() {
    const acc = ['tx1', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'];
    const rows = [
      (k) => ({ fill: { type: 'solid', color: { s: 'bg1' } }, line: { width: 1, color: { s: k } }, tc: { s: 'tx1' } }),
      (k) => ({ fill: { type: 'solid', color: { s: k, mods: { lumMod: 0.2, lumOff: 0.8 } } }, line: { width: 1, color: { s: k } }, tc: { s: 'tx1' } }),
      (k) => ({ fill: { type: 'solid', color: { s: k } }, line: { width: 1, color: { s: k, mods: { shade: 0.5 } } }, tc: { s: 'bg1' } }),
      (k) => ({ fill: { type: 'solid', color: { s: k } }, line: { width: 3, color: { s: 'bg1' } }, tc: { s: 'bg1' }, effects: { shadow: { blur: 4, dist: 2, dir: 90, color: { c: '#000000', mods: { alpha: 0.35 } } } } }),
      (k) => ({ fill: { type: 'grad', angle: 90, stops: [{ pos: 0, color: { s: k, mods: { lumMod: 0.6, lumOff: 0.4 } } }, { pos: 1, color: { s: k } }] }, line: null, tc: { s: 'bg1' } }),
      (k) => ({ fill: { type: 'solid', color: { s: k } }, line: null, tc: { s: 'bg1' }, effects: { shadow: { blur: 8, dist: 4, dir: 90, color: { c: '#000000', mods: { alpha: 0.4 } } } } }),
    ];
    return rows.flatMap((r) => acc.map((k) => r(k)));
  }
  function quickStyleMenu(anchor) {
    const th = A.pres.theme; const st = quickStyles();
    const html = `<div class="cph">Theme Styles</div><div class="qs-grid">${st.map((s, i) => `<button class="qs" data-i="${i}" style="background:${GP.cssFill(s.fill, th)};border:${s.line ? `${Math.min(s.line.width, 3)}px solid ${GP.css(s.line.color, th)}` : 'none'};color:${GP.css(s.tc, th)};${s.effects ? 'box-shadow:0 2px 4px rgba(0,0,0,.35)' : ''}">Abc</button>`).join('')}</div>`;
    const p = GP.popup(anchor, html);
    p.querySelectorAll('.qs').forEach((b) => b.onclick = () => { GP.closePopups(); const s = st[+b.dataset.i]; GP.cmd.setProp('Shape Style', (el) => { if (el.type !== 'shape') return; el.fill = GP.clone(s.fill); el.line = s.line ? GP.clone(s.line) : null; el.effects = s.effects ? GP.clone(s.effects) : null; if (el.text) el.text.lvls.forEach((l) => { l.color = s.tc; }); el.text?.paras.forEach((p2) => p2.runs.forEach((r) => delete r.color)); }); });
  }
  function fillMenu(anchor, target = 'shape') {
    const apply = (fill) => GP.cmd.setProp(target === 'shape' ? 'Shape Fill' : 'Fill', (el) => { if (el.type === 'shape' || el.type === 'image') el.fill = fill; if (el.type === 'table') el.table.rows.forEach((r) => r.cells.forEach((c) => { c.fill = fill; })); });
    GP.colorPicker(anchor, (c) => apply(c ? { type: 'solid', color: c } : null), {
      none: 'No Fill',
      after: `<div class="mi" data-x="pic">${ic('image')}<span class="ml">Picture...</span></div><div class="mi has-sub" data-x="grad">${ic('gradient')}<span class="ml">Gradient</span></div>`,
      bind: (p) => {
        p.querySelector('[data-x="pic"]').onclick = async () => { GP.closePopups(); const url = await pickImageUrl(); if (url) { const id = GP.addMedia(A.pres, url); apply({ type: 'image', mediaId: id }); } };
        p.querySelector('[data-x="grad"]').onclick = (e) => { const base = one()?.fill?.color || { s: 'accent1' }; GP.menu(e.currentTarget, [['Linear Down', 90], ['Linear Right', 0], ['Linear Diagonal', 45], ['Linear Up', 270], ['From Center', 'path']].map(([label, ang]) => ({ label, icon: 'gradient', run: () => apply({ type: 'grad', angle: ang === 'path' ? 0 : ang, path: ang === 'path' ? 'circle' : null, stops: [{ pos: 0, color: lighten(base) }, { pos: 1, color: base }] }) })), { side: true }); };
      },
    });
  }
  const lighten = (c) => (typeof c === 'string' ? { c, mods: { lumMod: 0.6, lumOff: 0.4 } } : { ...c, mods: { ...(c.mods || {}), lumMod: 0.6, lumOff: 0.4 } });
  async function pickImageUrl() {
    if (window.host?.pickMedia) { const f = (await window.host.pickMedia('image'))[0]; return f ? GP.bufToDataUrl(f.data, GP.MIME[f.ext] || 'image/png') : null; }
    return new Promise((res) => { const i = $('#mediaInput'); i.accept = 'image/*'; i.onchange = async () => { res(i.files[0] ? await GP.readAsDataUrl(i.files[0]) : null); i.value = ''; }; i.click(); });
  }
  function outlineMenu(anchor) {
    const set = (fn, label = 'Shape Outline') => GP.cmd.setProp(label, (el) => { if (el.type === 'shape' || el.type === 'image') { el.line = el.line || { width: 0.75, color: { s: 'accent1' } }; fn(el.line); } });
    GP.colorPicker(anchor, (c) => { if (!c) GP.cmd.setProp('No Outline', (el) => { el.line = null; }); else set((l) => { l.color = c; }); }, {
      none: 'No Outline',
      after: `<div class="mi has-sub" data-x="w">${ic('line_weight')}<span class="ml">Weight</span></div><div class="mi has-sub" data-x="d">${ic('line_style')}<span class="ml">Dashes</span></div><div class="mi has-sub" data-x="a">${ic('arrow_right_alt')}<span class="ml">Arrows</span></div>`,
      bind: (p) => {
        p.querySelector('[data-x="w"]').onclick = (e) => GP.menu(e.currentTarget, [0.25, 0.5, 0.75, 1, 1.5, 2.25, 3, 4.5, 6].map((w) => ({ label: `${w} pt`, icon: `<svg width="40" height="10"><line x1="0" y1="5" x2="40" y2="5" stroke="#333" stroke-width="${Math.max(w, 0.6)}"/></svg>`, run: () => set((l) => { l.width = w; }) })), { side: true });
        p.querySelector('[data-x="d"]').onclick = (e) => GP.menu(e.currentTarget, [['Solid', null], ['Round Dot', 'sysDot'], ['Square Dot', 'sysDash'], ['Dash', 'dash'], ['Dash Dot', 'dashDot'], ['Long Dash', 'lgDash'], ['Long Dash Dot', 'lgDashDot']].map(([label, d]) => ({ label, run: () => set((l) => { l.dash = d; }) })), { side: true });
        p.querySelector('[data-x="a"]').onclick = (e) => GP.menu(e.currentTarget, [['No arrows', null, null], ['End arrow', null, 'triangle'], ['Start arrow', 'triangle', null], ['Both ends', 'triangle', 'triangle'], ['Open end arrow', null, 'arrow'], ['Stealth end arrow', null, 'stealth'], ['Oval ends', 'oval', 'oval']].map(([label, h, t]) => ({ label, run: () => set((l) => { l.head = h; l.tail = t; }) })), { side: true });
      },
    });
  }
  function effectsMenu(anchor) {
    const set = (label, fn) => GP.cmd.setProp(label, (el) => { el.effects = el.effects || {}; fn(el.effects); if (!Object.keys(el.effects).filter((k) => el.effects[k]).length) el.effects = null; });
    GP.menu(anchor, [
      { label: 'Shadow', icon: 'shadow', sub: [{ label: 'No Shadow', run: () => set('Shadow', (f) => { delete f.shadow; }) }, { label: 'Offset: Bottom Right', run: () => set('Shadow', (f) => { f.shadow = { blur: 4, dist: 3, dir: 45, color: { c: '#000000', mods: { alpha: 0.4 } } }; }) }, { label: 'Offset: Bottom', run: () => set('Shadow', (f) => { f.shadow = { blur: 4, dist: 3, dir: 90, color: { c: '#000000', mods: { alpha: 0.4 } } }; }) }, { label: 'Outer: Large', run: () => set('Shadow', (f) => { f.shadow = { blur: 14, dist: 6, dir: 90, color: { c: '#000000', mods: { alpha: 0.45 } } }; }) }, { label: 'Perspective: Below', run: () => set('Shadow', (f) => { f.shadow = { blur: 10, dist: 10, dir: 90, color: { c: '#000000', mods: { alpha: 0.25 } } }; }) }] },
      { label: 'Glow', icon: 'flare', sub: [{ label: 'No Glow', run: () => set('Glow', (f) => { delete f.glow; }) }, ...['accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'].map((a, i) => ({ label: `Glow: 8 pt; Accent color ${i + 1}`, run: () => set('Glow', (f) => { f.glow = { rad: 8, color: { s: a, mods: { alpha: 0.6 } } }; }) }))] },
      { label: 'Soft Edges', icon: 'blur_on', sub: [0, 2.5, 5, 10, 25].map((v) => ({ label: v ? `${v} Point` : 'No Soft Edges', run: () => set('Soft Edges', (f) => { if (v) f.softEdge = v; else delete f.softEdge; }) })) },
    ]);
  }

  // ---------------------------------------------------------------- tab definitions
  const btn = (o) => ({ t: 'big', ...o });
  const sm = (o) => ({ t: 'sm', ...o });
  const row = (...items) => ({ t: 'row', items });
  const col = (...items) => ({ t: 'col', items });
  const NA = (what) => () => GP.toast(`${what} isn't available in geePresent yet.`);
  const fontSizes = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48, 54, 60, 66, 72, 80, 88, 96];

  const fontGroup = () => ({ name: 'Font', launcher: () => GP.panes.fontDialog(), items: [col(
    row({ t: 'combo', id: 'fontName', w: 150, list: () => GP.FONT_LIST, value: () => GP.editor.textState().font || '', onset: (v) => GP.editor.textCmd('font', v), enabled: hasText, fontPreview: true },
      { t: 'combo', id: 'fontSize', w: 50, list: () => fontSizes.map(String), value: () => GP.editor.textState().size || '', onset: (v) => { const n = parseFloat(v); if (n > 0) GP.editor.textCmd('size', n); }, enabled: hasText },
      sm({ icon: 'text_increase', tip: 'Increase Font Size (Ctrl+Shift+>)', run: () => GP.editor.textCmd('grow'), enabled: hasText }), sm({ icon: 'text_decrease', tip: 'Decrease Font Size (Ctrl+Shift+<)', run: () => GP.editor.textCmd('shrink'), enabled: hasText }),
      sm({ icon: 'format_clear', tip: 'Clear All Formatting', run: () => GP.editor.textCmd('clear'), enabled: hasText })),
    row(sm({ icon: 'format_bold', tip: 'Bold (Ctrl+B)', run: () => GP.editor.textCmd('bold'), on: () => GP.editor.textState().bold, enabled: hasText }), sm({ icon: 'format_italic', tip: 'Italic (Ctrl+I)', run: () => GP.editor.textCmd('italic'), on: () => GP.editor.textState().italic, enabled: hasText }),
      sm({ icon: 'format_underlined', tip: 'Underline (Ctrl+U)', run: () => GP.editor.textCmd('underline'), on: () => GP.editor.textState().underline, enabled: hasText }), sm({ icon: 'shadow', tip: 'Text Shadow', run: () => GP.editor.textCmd('shadow'), enabled: hasText }),
      sm({ icon: 'strikethrough_s', tip: 'Strikethrough', run: () => GP.editor.textCmd('strike'), on: () => GP.editor.textState().strike, enabled: hasText }),
      sm({ icon: 'format_letter_spacing', tip: 'Character Spacing', menu: (a) => GP.menu(a, [['Very Tight', -3], ['Tight', -1.5], ['Normal', 0], ['Loose', 3], ['Very Loose', 6]].map(([l, v]) => ({ label: l, run: () => GP.editor.textCmd('spacing', v) }))), enabled: hasText }),
      sm({ icon: 'match_case', tip: 'Change Case', menu: (a) => GP.menu(a, [['Sentence case.', 'sentence'], ['lowercase', 'lower'], ['UPPERCASE', 'upper'], ['Capitalize Each Word', 'title'], ['tOGGLE cASE', 'toggle']].map(([l, v]) => ({ label: l, run: () => GP.editor.textCmd('caps', v) }))), enabled: hasText }),
      { t: 'color', id: 'hl', icon: 'ink_highlighter', tip: 'Text Highlight Color', def: '#FFFF00', pick: (c) => GP.editor.textCmd('highlight', c), none: 'No Color', enabled: hasText },
      { t: 'color', id: 'fc', icon: 'format_color_text', tip: 'Font Color', def: '#C00000', pick: (c) => GP.editor.textCmd('color', c || { s: 'tx1' }), none: 'Automatic', enabled: hasText })) ] });
  const paraGroup = () => ({ name: 'Paragraph', launcher: () => GP.panes.paragraphDialog(), items: [col(
    row(sm({ icon: 'format_list_bulleted', tip: 'Bullets', split: true, run: () => GP.editor.paraCmd('bullet'), on: () => GP.editor.textState().bullet, enabled: hasText, menu: (a) => GP.menu(a, [['None', 'none', 'block'], ['Filled Round Bullets', '•', 'fiber_manual_record'], ['Hollow Round Bullets', 'o', 'radio_button_unchecked'], ['Filled Square Bullets', '▪', 'stop'], ['Hollow Square Bullets', '□', 'check_box_outline_blank'], ['Star Bullets', '★', 'star'], ['Arrow Bullets', '➢', 'arrow_right'], ['Checkmark Bullets', '✓', 'check']].map(([l, v, i]) => ({ label: l, icon: i, run: () => GP.editor.paraCmd('bullet', v) }))) }),
      sm({ icon: 'format_list_numbered', tip: 'Numbering', split: true, run: () => GP.editor.paraCmd('number'), enabled: hasText, menu: (a) => GP.menu(a, [['None', 'none'], ['1. 2. 3.', 'arabicPeriod'], ['1) 2) 3)', 'arabicParenR'], ['I. II. III.', 'romanUcPeriod'], ['A. B. C.', 'alphaUcPeriod'], ['a) b) c)', 'alphaLcParenR'], ['a. b. c.', 'alphaLcPeriod'], ['i. ii. iii.', 'romanLcPeriod']].map(([l, v]) => ({ label: l, run: () => GP.editor.paraCmd('number', v) }))) }),
      sm({ icon: 'format_indent_decrease', tip: 'Decrease List Level', run: () => GP.editor.paraCmd('outdent'), enabled: hasText }), sm({ icon: 'format_indent_increase', tip: 'Increase List Level', run: () => GP.editor.paraCmd('indent'), enabled: hasText }),
      sm({ icon: 'format_line_spacing', tip: 'Line Spacing', menu: (a) => GP.menu(a, [1, 1.5, 2, 2.5, 3].map((v) => ({ label: v.toFixed(1), run: () => GP.editor.paraCmd('lineSpacing', v * 0.9 / 0.9) }))), enabled: hasText }),
      sm({ icon: 'text_rotate_vertical', tip: 'Text Direction', label: 'Text Direction', menu: (a) => GP.menu(a, [['Horizontal', 'horz'], ['Rotate all text 90°', 'vert'], ['Rotate all text 270°', 'vert270']].map(([l, v]) => ({ label: l, run: () => GP.editor.paraCmd('vert', v) }))), enabled: hasText })),
    row(sm({ icon: 'format_align_left', tip: 'Align Left (Ctrl+L)', run: () => GP.editor.paraCmd('align', 'l'), on: () => GP.editor.textState().align === 'l', enabled: hasText }), sm({ icon: 'format_align_center', tip: 'Center (Ctrl+E)', run: () => GP.editor.paraCmd('align', 'ctr'), on: () => GP.editor.textState().align === 'ctr', enabled: hasText }),
      sm({ icon: 'format_align_right', tip: 'Align Right (Ctrl+R)', run: () => GP.editor.paraCmd('align', 'r'), on: () => GP.editor.textState().align === 'r', enabled: hasText }), sm({ icon: 'format_align_justify', tip: 'Justify (Ctrl+J)', run: () => GP.editor.paraCmd('align', 'just'), on: () => GP.editor.textState().align === 'just', enabled: hasText }),
      sm({ icon: 'view_column', tip: 'Add or Remove Columns', menu: (a) => GP.menu(a, [1, 2, 3].map((n) => ({ label: `${['One', 'Two', 'Three'][n - 1]} Column${n > 1 ? 's' : ''}`, run: () => GP.editor.paraCmd('cols', n) }))), enabled: hasText }),
      sm({ icon: 'vertical_align_center', tip: 'Align Text', label: 'Align Text', menu: (a) => GP.menu(a, [['Top', 't', 'vertical_align_top'], ['Middle', 'ctr', 'vertical_align_center'], ['Bottom', 'b', 'vertical_align_bottom']].map(([l, v, i]) => ({ label: l, icon: i, check: GP.editor.textState().anchor === v, run: () => GP.editor.paraCmd('anchor', v) }))), enabled: hasText }))) ] });
  const arrangeMenu = (a) => GP.menu(a, [
    { header: 'Order Objects' }, { label: 'Bring to Front', icon: 'flip_to_front', run: () => GP.cmd.order('front') }, { label: 'Send to Back', icon: 'flip_to_back', run: () => GP.cmd.order('back') }, { label: 'Bring Forward', icon: 'move_up', run: () => GP.cmd.order('forward') }, { label: 'Send Backward', icon: 'move_down', run: () => GP.cmd.order('backward') },
    { header: 'Group Objects' }, { label: 'Group', icon: 'group_work', run: GP.cmd.group, disabled: sel().length < 2 }, { label: 'Ungroup', icon: 'workspaces', run: GP.cmd.ungroup, disabled: !sel().some((e) => e.group) },
    { header: 'Position Objects' }, { label: 'Align', icon: 'align_horizontal_left', sub: alignItems() }, { label: 'Rotate', icon: 'rotate_right', sub: rotateItems() }, '-', { label: 'Selection Pane...', icon: 'layers', run: () => GP.panes.open('selection') },
  ]);
  const alignItems = () => [{ label: 'Align Left', icon: 'align_horizontal_left', run: () => GP.cmd.align('l') }, { label: 'Align Center', icon: 'align_horizontal_center', run: () => GP.cmd.align('c') }, { label: 'Align Right', icon: 'align_horizontal_right', run: () => GP.cmd.align('r') }, { label: 'Align Top', icon: 'align_vertical_top', run: () => GP.cmd.align('t') }, { label: 'Align Middle', icon: 'align_vertical_center', run: () => GP.cmd.align('m') }, { label: 'Align Bottom', icon: 'align_vertical_bottom', run: () => GP.cmd.align('b') }, '-', { label: 'Distribute Horizontally', icon: 'horizontal_distribute', run: () => GP.cmd.align('dh') }, { label: 'Distribute Vertically', icon: 'vertical_distribute', run: () => GP.cmd.align('dv') }];
  const rotateItems = () => [{ label: 'Rotate Right 90°', icon: 'rotate_90_degrees_cw', run: () => GP.cmd.rotate('r90') }, { label: 'Rotate Left 90°', icon: 'rotate_90_degrees_ccw', run: () => GP.cmd.rotate('l90') }, { label: 'Flip Vertical', icon: 'flip', iconCls: 'rot90', run: () => GP.cmd.rotate('fv') }, { label: 'Flip Horizontal', icon: 'flip', run: () => GP.cmd.rotate('fh') }];
  const drawingGroup = () => ({ name: 'Drawing', launcher: () => GP.panes.open('format'), items: [
    { t: 'shapes-mini' },
    btn({ icon: 'stacks', label: 'Arrange', menu: arrangeMenu, cls: 'c-blue', enabled: hasSel }),
    btn({ icon: 'style', label: 'Quick Styles', menu: quickStyleMenu, cls: 'c-orange', enabled: () => sel().some((e) => e.type === 'shape') }),
    col(sm({ icon: 'format_color_fill', label: 'Shape Fill', menu: (a) => fillMenu(a), cls: 'c-orange', enabled: hasSel }), sm({ icon: 'border_color', label: 'Shape Outline', menu: outlineMenu, cls: 'c-blue', enabled: hasSel }), sm({ icon: 'auto_fix_high', label: 'Shape Effects', menu: effectsMenu, cls: 'c-blue', enabled: hasSel })),
  ] });
  const arrangeGroup = () => ({ name: 'Arrange', items: [col(sm({ icon: 'move_up', label: 'Bring Forward', run: () => GP.cmd.order('forward'), enabled: hasSel }), sm({ icon: 'move_down', label: 'Send Backward', run: () => GP.cmd.order('backward'), enabled: hasSel }), sm({ icon: 'layers', label: 'Selection Pane', run: () => GP.panes.open('selection') })),
    col(sm({ icon: 'align_horizontal_left', label: 'Align', menu: (a) => GP.menu(a, alignItems()), enabled: hasSel }), sm({ icon: 'group_work', label: 'Group', menu: (a) => GP.menu(a, [{ label: 'Group', run: GP.cmd.group }, { label: 'Ungroup', run: GP.cmd.ungroup }]), enabled: hasSel }), sm({ icon: 'rotate_right', label: 'Rotate', menu: (a) => GP.menu(a, rotateItems()), enabled: hasSel }))] });
  const sizeGroup = () => ({ name: 'Size', launcher: () => GP.panes.open('format', 'size'), items: [col(
    { t: 'spin', icon: 'height', tip: 'Shape Height', get: () => (one() ? (one().h / 72 * 2.54).toFixed(2) + ' cm' : ''), set: (v) => GP.cmd.setProp('Size', (el) => { const n = parseFloat(v); if (n > 0) el.h = n / 2.54 * 72; }), step: 0.1, enabled: hasSel },
    { t: 'spin', icon: 'width', tip: 'Shape Width', get: () => (one() ? (one().w / 72 * 2.54).toFixed(2) + ' cm' : ''), set: (v) => GP.cmd.setProp('Size', (el) => { const n = parseFloat(v); if (n > 0) el.w = n / 2.54 * 72; }), step: 0.1, enabled: hasSel })] });

  const TABS = {
    home: { name: 'Home', groups: () => [
      { name: 'Clipboard', items: [btn({ icon: 'content_paste', label: 'Paste', cls: 'c-paste', split: true, run: () => GP.cmd.paste(), menu: (a) => GP.menu(a, [{ label: 'Use Destination Theme', icon: 'content_paste', run: () => GP.cmd.paste() }, { label: 'Keep Text Only', icon: 'text_fields', run: () => GP.cmd.paste('text') }, { label: 'Paste without animations', icon: 'content_paste_off', run: () => GP.cmd.paste('noAnim') }]) }),
        col(sm({ icon: 'content_cut', label: 'Cut', run: GP.cmd.cut, enabled: () => hasSel() || !!A.editing }), sm({ icon: 'content_copy', label: 'Copy', run: () => GP.cmd.copy(), enabled: () => hasSel() || !!A.editing }), sm({ icon: 'format_paint', label: 'Format Painter', run: () => GP.cmd.formatPainter(), on: () => !!A.painter, enabled: hasSel }))] },
      { name: 'Slides', items: [btn({ icon: 'add_box', label: 'New\nSlide', cls: 'c-orange', split: true, run: () => GP.cmd.newSlide(), menu: (a) => layoutMenu(a, (id) => GP.cmd.newSlide(id)) }),
        col(sm({ icon: 'dashboard', label: 'Layout', menu: (a) => layoutMenu(a, (id) => GP.cmd.layout(id)) }), sm({ icon: 'restart_alt', label: 'Reset', run: GP.cmd.resetSlide }), sm({ icon: 'view_agenda', label: 'Section', menu: (a) => GP.menu(a, [{ label: 'Add Section', icon: 'add', run: GP.cmd.addSection }, { label: 'Rename Section', icon: 'edit', run: () => GP.cmd.renameSection(), disabled: !A.pres.sections?.length }, { label: 'Remove All Sections', icon: 'delete', run: () => A.mutate('Remove Sections', () => { A.pres.sections = []; }), disabled: !A.pres.sections?.length }]) }))] },
      fontGroup(), paraGroup(), drawingGroup(),
      { name: 'Editing', items: [col(sm({ icon: 'search', label: 'Find', run: () => GP.panes.findDialog(false) }), sm({ icon: 'find_replace', label: 'Replace', split: true, run: () => GP.panes.findDialog(true), menu: (a) => GP.menu(a, [{ label: 'Replace...', run: () => GP.panes.findDialog(true) }, { label: 'Replace Fonts...', run: () => GP.panes.replaceFonts() }]) }), sm({ icon: 'arrow_selector_tool', label: 'Select', menu: (a) => GP.menu(a, [{ label: 'Select All', icon: 'select_all', kbd: 'Ctrl+A', run: GP.cmd.selectAll }, { label: 'Select Objects', icon: 'arrow_selector_tool', run: () => { A.tool = null; GP.editor.setCursor(); } }, { label: 'Selection Pane...', icon: 'layers', run: () => GP.panes.open('selection') }]) }))] },
      { name: 'Voice', items: [btn({ icon: 'mic', label: 'Dictate', cls: 'c-blue', run: () => GP.cmd.dictate(), on: () => !!GP.dictating })] },
      { name: 'Designer', items: [btn({ icon: 'auto_awesome', label: 'Designer', cls: 'c-orange', run: () => GP.panes.open('designer') })] },
    ] },
    insert: { name: 'Insert', groups: () => [
      { name: 'Slides', items: [btn({ icon: 'add_box', label: 'New\nSlide', cls: 'c-orange', split: true, run: () => GP.cmd.newSlide(), menu: (a) => layoutMenu(a, (id) => GP.cmd.newSlide(id)) })] },
      { name: 'Tables', items: [btn({ icon: 'table', label: 'Table', cls: 'c-blue', menu: tableGrid })] },
      { name: 'Images', items: [btn({ icon: 'image', label: 'Pictures', cls: 'c-blue', menu: (a) => GP.menu(a, [{ label: 'This Device...', icon: 'computer', run: GP.cmd.insertPicture }, { label: 'From Clipboard', icon: 'content_paste', run: () => GP.cmd.pasteImageFromClipboard() }]) }), btn({ icon: 'screenshot_monitor', label: 'Screenshot', cls: 'c-blue', run: () => GP.cmd.screenshot() }), btn({ icon: 'photo_library', label: 'Photo\nAlbum', cls: 'c-blue', run: () => GP.cmd.photoAlbum() })] },
      { name: 'Illustrations', items: [btn({ icon: 'category', label: 'Shapes', cls: 'c-blue', menu: (a) => shapesMenu(a, pickShape) }), btn({ icon: 'emoji_symbols', label: 'Icons', cls: 'c-blue', run: () => GP.panes.iconsDialog() }), btn({ icon: 'view_in_ar', label: '3D\nModels', cls: 'c-blue', run: NA('3D Models') }), btn({ icon: 'account_tree', label: 'SmartArt', cls: 'c-green', menu: (a) => GP.menu(a, [['Basic Process', 'process'], ['Basic Cycle', 'cycle'], ['Hierarchy', 'hierarchy'], ['Basic Venn', 'venn'], ['Vertical Bullet List', 'list'], ['Basic Pyramid', 'pyramid']].map(([l, v]) => ({ label: l, icon: 'account_tree', run: () => GP.cmd.smartArt(v) }))) }), btn({ icon: 'bar_chart', label: 'Chart', cls: 'c-green', menu: (a) => GP.menu(a, [['Column', 'col', 'bar_chart'], ['Bar', 'bar', 'align_horizontal_left'], ['Line', 'line', 'show_chart'], ['Pie', 'pie', 'pie_chart'], ['Doughnut', 'doughnut', 'donut_large']].map(([l, v, i]) => ({ label: l, icon: i, run: () => GP.cmd.insertChart(v) }))) })] },
      { name: 'Links', items: [btn({ icon: 'zoom_in_map', label: 'Zoom', cls: 'c-blue', menu: (a) => GP.menu(a, [{ label: 'Summary Zoom', run: () => GP.cmd.summaryZoom() }, { label: 'Slide Zoom', run: () => GP.cmd.slideZoom() }]) }), btn({ icon: 'link', label: 'Link', cls: 'c-blue', run: () => GP.cmd.insertLink(), enabled: () => hasSel() || !!A.editing }), btn({ icon: 'touch_app', label: 'Action', cls: 'c-gray', run: () => GP.cmd.insertLink(true), enabled: hasSel })] },
      { name: 'Comments', items: [btn({ icon: 'add_comment', label: 'Comment', cls: 'c-green', run: () => GP.panes.newComment() })] },
      { name: 'Text', items: [btn({ icon: 'text_fields', label: 'Text\nBox', cls: 'c-blue', run: GP.cmd.insertTextBox }), btn({ icon: 'call_to_action', label: 'Header\n& Footer', cls: 'c-orange', run: GP.cmd.insertFooter }), btn({ icon: 'format_shapes', label: 'WordArt', cls: 'c-blue', menu: (a) => wordArtMenu(a, (st) => GP.cmd.insertWordArt(st)) }), btn({ icon: 'calendar_month', label: 'Date &\nTime', cls: 'c-blue', run: GP.cmd.insertDateTime }), btn({ icon: 'tag', label: 'Slide\nNumber', cls: 'c-blue', run: GP.cmd.insertSlideNumber }), btn({ icon: 'widgets', label: 'Object', cls: 'c-gray', run: NA('Embedded objects') })] },
      { name: 'Symbols', items: [btn({ icon: 'functions', label: 'Equation', cls: 'c-blue', run: () => GP.panes.equationDialog() }), btn({ icon: 'emoji_symbols', label: 'Symbol', cls: 'c-blue', run: () => GP.panes.symbolDialog() })] },
      { name: 'Media', items: [btn({ icon: 'movie', label: 'Video', cls: 'c-blue', run: () => GP.cmd.insertMedia('video') }), btn({ icon: 'volume_up', label: 'Audio', cls: 'c-blue', run: () => GP.cmd.insertMedia('audio') }), btn({ icon: 'screen_record', label: 'Screen\nRecording', cls: 'c-red', run: () => GP.cmd.screenRecording() })] },
    ] },
    draw: { name: 'Draw', groups: () => [
      { name: 'Undo', items: [col(sm({ icon: 'undo', run: GP.cmd.undo, tip: 'Undo' }), sm({ icon: 'redo', run: GP.cmd.redo, tip: 'Redo' }))] },
      { name: 'Drawing Tools', items: [{ t: 'pens' }] },
      { name: 'Stencils', items: [btn({ icon: 'straighten', label: 'Ruler', cls: 'c-gray', run: () => { A.ruler = !A.ruler; GP.panes.ruler(); R.render(); }, on: () => A.ruler })] },
      { name: 'Convert', items: [btn({ icon: 'interests', label: 'Ink to\nShape', cls: 'c-blue', run: () => GP.cmd.inkToShape(), on: () => !!A.inkToShape }), btn({ icon: 'functions', label: 'Ink to\nMath', cls: 'c-blue', run: NA('Ink to Math') })] },
      { name: 'Replay', items: [btn({ icon: 'replay', label: 'Ink\nReplay', cls: 'c-green', run: () => GP.cmd.inkReplay() })] },
      { name: 'Help', items: [btn({ icon: 'help', label: 'Ink\nHelp', cls: 'c-blue', run: () => GP.panes.helpDialog('draw') })] },
    ] },
    design: { name: 'Design', groups: () => [
      { name: 'Themes', items: [{ t: 'gallery', id: 'themes', w: 1320, items: GP.THEMES, render: (t) => themeThumb(t), active: (t) => A.pres.themeId === t.id, pick: (t) => GP.cmd.applyTheme(t.id), tip: (t) => t.name, more: (a) => GP.menu(a, [{ label: 'Browse for Themes...', icon: 'folder_open', run: () => GP.cmd.browseTheme() }, { label: 'Save Current Theme...', icon: 'save', run: NA('Saving .thmx themes') }]) }] },
      { name: 'Variants', items: [{ t: 'gallery', id: 'variants', w: 260, items: Object.keys(GP.VARIANTS).slice(0, 4), render: (v) => themeThumb(GP.THEMES.find((t) => t.id === A.pres.themeId) || GP.THEMES[0], v), pick: (v) => GP.cmd.applyVariant(v), tip: (v) => `Variant: ${v}`, more: (a) => GP.menu(a, [
        { label: 'Colors', icon: 'palette', sub: GP.COLOR_SETS.map((c, i) => ({ label: c.name, icon: `<span class="cset">${['dk1', 'lt1', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'].map((k) => `<i style="background:${c.colors[k]}"></i>`).join('')}</span>`, run: () => GP.cmd.applyColors(i) })) },
        { label: 'Fonts', icon: 'text_format', sub: GP.FONT_SETS.map(([a2, b], i) => ({ label: `${a2} / ${b}`, icon: `<b style="font-family:'${a2}'">Aa</b>`, run: () => GP.cmd.applyFonts(i) })) },
        { label: 'Effects', icon: 'auto_awesome', sub: [{ label: 'Office', run: () => {} }, { label: 'Subtle Solids', run: () => {} }, { label: 'Glossy', run: () => {} }] },
        { label: 'Background Styles', icon: 'format_paint', sub: bgStyles().map((b, i) => ({ label: `Style ${i + 1}`, icon: `<i class="bgsw" style="background:${GP.cssFill(b, A.pres.theme, A.pres)}"></i>`, run: () => GP.cmd.background(b, true) })) },
      ]) }] },
      { name: 'Customize', items: [btn({ icon: 'aspect_ratio', label: 'Slide\nSize', cls: 'c-blue', menu: (a) => GP.menu(a, [{ label: 'Standard (4:3)', check: Math.abs(A.pres.width / A.pres.height - 4 / 3) < 0.01, run: () => GP.cmd.slideSize('4:3') }, { label: 'Widescreen (16:9)', check: Math.abs(A.pres.width / A.pres.height - 16 / 9) < 0.01, run: () => GP.cmd.slideSize('16:9') }, '-', { label: 'Custom Slide Size...', run: () => GP.panes.slideSizeDialog() }]) }), btn({ icon: 'format_paint', label: 'Format\nBackground', cls: 'c-blue', run: () => GP.panes.open('background') })] },
      { name: 'Designer', items: [btn({ icon: 'auto_awesome', label: 'Designer', cls: 'c-orange', run: () => GP.panes.open('designer') })] },
    ] },
    transitions: { name: 'Transitions', groups: () => [
      { name: 'Preview', items: [btn({ icon: 'preview', label: 'Preview', cls: 'c-blue', run: GP.cmd.previewTransition, enabled: () => A.slide().transition?.type && A.slide().transition.type !== 'none' })] },
      { name: 'Transition to This Slide', items: [{ t: 'gallery', id: 'trans', w: 1380, tile: true, items: Object.values(GP.TRANSITIONS).flat(), render: (t) => iconTile(TRANS_ICONS[t[0]] || 'auto_awesome', t[1]), active: (t) => (A.slide().transition?.type || 'none') === t[0], pick: (t) => GP.cmd.transition(t[0]), tip: (t) => t[1], expand: (a) => catalogue(a, GP.TRANSITIONS, TRANS_ICONS, (k) => GP.cmd.transition(k), A.slide().transition?.type || 'none') },
        btn({ icon: 'tune', label: 'Effect\nOptions', cls: 'c-blue', menu: (a) => GP.menu(a, (GP.TRANSITION_OPTIONS[A.slide().transition?.type] || []).map(([v, l]) => ({ label: l, check: A.slide().transition?.dir === v, run: () => GP.cmd.transitionSet({ dir: v }) }))), enabled: () => !!GP.TRANSITION_OPTIONS[A.slide().transition?.type] })] },
      { name: 'Timing', items: [col(
        { t: 'select', label: 'Sound:', icon: 'volume_up', w: 110, options: () => [['', '[No Sound]']], value: () => '', onset: () => {} },
        { t: 'spin', label: 'Duration:', icon: 'schedule', w: 70, get: () => (A.slide().transition?.duration ?? 0).toFixed(2).replace('.', ','), set: (v) => GP.cmd.transitionSet({ duration: Math.max(0.01, parseFloat(String(v).replace(',', '.')) || 0) }), step: 0.25 },
        sm({ icon: 'select_all', label: 'Apply To All', run: GP.cmd.applyTransitionToAll })),
      col({ t: 'label', text: 'Advance Slide' }, { t: 'check', label: 'On Mouse Click', get: () => A.slide().transition?.advanceOnClick !== false, set: (v) => GP.cmd.transitionSet({ advanceOnClick: v }) },
        row({ t: 'check', label: 'After:', get: () => A.slide().transition?.advanceAfter != null, set: (v) => GP.cmd.transitionSet({ advanceAfter: v ? 0 : undefined }) }, { t: 'spin', w: 70, get: () => fmtTime(A.slide().transition?.advanceAfter ?? 0), set: (v) => GP.cmd.transitionSet({ advanceAfter: parseTime(v) }), step: 1 }))] },
    ] },
    animations: { name: 'Animations', groups: () => [
      { name: 'Preview', items: [btn({ icon: 'star', label: 'Preview', cls: 'c-gold', run: () => GP.cmd.previewAnim(false), enabled: () => A.slide().animations?.length > 0 })] },
      { name: 'Animation', launcher: () => GP.panes.open('animation'), items: [{ t: 'gallery', id: 'anims', w: 1180, tile: true, items: [['none', 'None', 'block'], ...GP.ANIMATIONS.entr, ...GP.ANIMATIONS.emph.slice(0, 6), ...GP.ANIMATIONS.exit.slice(0, 4)], render: (t) => iconTile(t[2], t[1], animCls(t[0])), active: (t) => curAnim()?.effect === t[0] || (!curAnim() && t[0] === 'none' && hasSel()), pick: (t) => (t[0] === 'none' ? GP.cmd.animRemove() : GP.cmd.animate(t[0])), tip: (t) => t[1], enabled: hasSel, expand: (a) => animCatalogue(a, false) },
        btn({ icon: 'tune', label: 'Effect\nOptions', cls: 'c-blue', menu: (a) => { const c = curAnim(); const dirs = c ? GP.ANIM_DIRS[c.effect.replace(/Out$/, '')] : null; GP.menu(a, (dirs || []).map(([v, l]) => ({ label: l, check: c.dir === v, run: () => GP.cmd.animSet({ dir: v }) }))); }, enabled: () => { const c = curAnim(); return !!(c && GP.ANIM_DIRS[c.effect.replace(/Out$/, '')]); } })] },
      { name: 'Advanced Animation', items: [btn({ icon: 'add_circle', label: 'Add\nAnimation', cls: 'c-gold', menu: (a) => animCatalogue(a, true), enabled: hasSel }),
        col(sm({ icon: 'view_list', label: 'Animation Pane', run: () => GP.panes.open('animation'), on: () => A.sidePane === 'animation' }), sm({ icon: 'bolt', label: 'Trigger', menu: (a) => GP.menu(a, [{ label: 'On Click of', sub: A.slide().elements.filter((e) => !A.sel.has(e.id)).map((e) => ({ label: e.name || e.type, run: () => GP.cmd.animSet({ triggerEl: e.id }) })) }, { label: 'Remove trigger', run: () => GP.cmd.animSet({ triggerEl: undefined }) }]), enabled: () => !!curAnim() }), sm({ icon: 'format_paint', label: 'Animation Painter', run: () => GP.cmd.animPainter(), enabled: () => !!curAnim(), on: () => !!A.animPainter }))] },
      { name: 'Timing', items: [col(
        { t: 'select', label: 'Start:', icon: 'play_arrow', w: 120, options: () => [['click', 'On Click'], ['with', 'With Previous'], ['after', 'After Previous']], value: () => curAnim()?.trigger || '', onset: (v) => GP.cmd.animSet({ trigger: v }), enabled: () => !!curAnim() },
        { t: 'spin', label: 'Duration:', icon: 'schedule', w: 70, get: () => (curAnim() ? (curAnim().duration ?? 0.5).toFixed(2).replace('.', ',') : ''), set: (v) => GP.cmd.animSet({ duration: Math.max(0.01, parseFloat(String(v).replace(',', '.')) || 0.5) }), step: 0.25, enabled: () => !!curAnim() },
        { t: 'spin', label: 'Delay:', icon: 'hourglass_empty', w: 70, get: () => (curAnim() ? (curAnim().delay ?? 0).toFixed(2).replace('.', ',') : ''), set: (v) => GP.cmd.animSet({ delay: Math.max(0, parseFloat(String(v).replace(',', '.')) || 0) }), step: 0.25, enabled: () => !!curAnim() }),
      col({ t: 'label', text: 'Reorder Animation' }, sm({ icon: 'keyboard_arrow_up', label: 'Move Earlier', run: () => GP.cmd.animMove(-1), enabled: () => !!curAnim() }), sm({ icon: 'keyboard_arrow_down', label: 'Move Later', run: () => GP.cmd.animMove(1), enabled: () => !!curAnim() }))] },
    ] },
    slideshow: { name: 'Slide Show', groups: () => [
      { name: 'Start Slide Show', items: [btn({ icon: 'slideshow', label: 'From\nBeginning', cls: 'c-green', run: GP.cmd.showFromStart }), btn({ icon: 'play_circle', label: 'From\nCurrent Slide', cls: 'c-green', run: GP.cmd.showFromCurrent }), btn({ icon: 'playlist_play', label: 'Custom Slide\nShow', cls: 'c-blue', menu: (a) => GP.menu(a, [...(A.pres.customShows || []).map((cs) => ({ label: cs.name, run: () => new GP.SlideShow(A.pres, { custom: cs.slides, start: cs.slides[0] }) })), { label: 'Custom Shows...', run: () => GP.panes.customShowsDialog() }]) })] },
      { name: 'Rehearse', items: [btn({ icon: 'record_voice_over', label: 'Rehearse\nwith Coach', cls: 'c-blue', run: GP.cmd.rehearse })] },
      { name: 'Set Up', items: [btn({ icon: 'settings_applications', label: 'Set Up\nSlide Show', cls: 'c-blue', run: () => GP.panes.setupShowDialog() }), btn({ icon: 'visibility_off', label: 'Hide\nSlide', cls: 'c-blue', run: GP.cmd.hideSlide, on: () => !!A.slide().hidden }), btn({ icon: 'timer', label: 'Rehearse\nTimings', cls: 'c-blue', run: GP.cmd.rehearse }), btn({ icon: 'radio_button_checked', label: 'Record', cls: 'c-red', run: GP.cmd.rehearse }),
        col({ t: 'check', label: 'Keep Slides Updated', get: () => true, set: () => {}, disabled: true }, { t: 'check', label: 'Play Narrations', get: () => true, set: () => {} }),
        col({ t: 'check', label: 'Use Timings', get: () => A.pres.useTimings !== false, set: (v) => { A.pres.useTimings = v; } }, { t: 'check', label: 'Show Media Controls', get: () => A.pres.mediaControls !== false, set: (v) => { A.pres.mediaControls = v; } })] },
      { name: 'Monitors', items: [col({ t: 'select', label: 'Monitor:', icon: 'monitor', w: 140, options: () => [['auto', 'Automatic'], ['primary', 'Primary Monitor']], value: () => 'auto', onset: () => {} }, { t: 'check', label: 'Use Presenter View', get: () => !!A.pres.presenterView, set: (v) => { A.pres.presenterView = v; } })] },
      { name: 'Captions & Subtitles', items: [col({ t: 'check', label: 'Always Use Subtitles', get: () => false, set: NA('Live subtitles') }, sm({ icon: 'subtitles', label: 'Subtitle Settings', run: NA('Subtitle settings') }))] },
    ] },
    record: { name: 'Record', groups: () => [
      { name: 'Record', items: [btn({ icon: 'radio_button_checked', label: 'From\nBeginning', cls: 'c-red', run: GP.cmd.rehearse }), btn({ icon: 'fiber_smart_record', label: 'From Current\nSlide', cls: 'c-red', run: () => GP.cmd.rehearse() })] },
      { name: 'Content', items: [btn({ icon: 'screenshot_monitor', label: 'Screenshot', cls: 'c-blue', run: () => GP.cmd.screenshot() }), btn({ icon: 'screen_record', label: 'Screen\nRecording', cls: 'c-red', run: () => GP.cmd.screenRecording() }), btn({ icon: 'volume_up', label: 'Audio', cls: 'c-blue', run: () => GP.cmd.insertMedia('audio') })] },
      { name: 'Timings', items: [btn({ icon: 'timer_off', label: 'Clear\nTimings', cls: 'c-blue', run: GP.cmd.clearTimings })] },
      { name: 'Save', items: [btn({ icon: 'picture_as_pdf', label: 'Export\nto PDF', cls: 'c-red', run: () => GP.cmd.exportPdf() }), btn({ icon: 'photo_library', label: 'Export as\nPictures', cls: 'c-blue', run: GP.cmd.exportImages })] },
    ] },
    review: { name: 'Review', groups: () => [
      { name: 'Proofing', items: [btn({ icon: 'spellcheck', label: 'Spelling', cls: 'c-blue', run: () => GP.panes.spelling() }), btn({ icon: 'menu_book', label: 'Thesaurus', cls: 'c-blue', run: NA('Thesaurus') })] },
      { name: 'Accessibility', items: [btn({ icon: 'accessibility_new', label: 'Check\nAccessibility', cls: 'c-blue', run: () => GP.panes.open('a11y') })] },
      { name: 'Language', items: [btn({ icon: 'translate', label: 'Language', cls: 'c-blue', run: () => GP.toast(`Proofing language: ${navigator.language}`) })] },
      { name: 'Comments', items: [btn({ icon: 'add_comment', label: 'New\nComment', cls: 'c-green', run: () => GP.panes.newComment() }), btn({ icon: 'delete', label: 'Delete', cls: 'c-gray', run: () => GP.panes.deleteComments(), enabled: () => A.slide().comments?.length > 0 }), col(sm({ icon: 'arrow_back', label: 'Previous', run: () => GP.panes.nextComment(-1) }), sm({ icon: 'arrow_forward', label: 'Next', run: () => GP.panes.nextComment(1) })), btn({ icon: 'comment', label: 'Show\nComments', cls: 'c-green', run: () => GP.panes.open('comments'), on: () => A.sidePane === 'comments' })] },
      { name: 'Compare', items: [btn({ icon: 'compare', label: 'Compare', cls: 'c-blue', run: NA('Compare') })] },
    ] },
    view: { name: 'View', groups: () => [
      { name: 'Presentation Views', items: [btn({ icon: 'splitscreen_left', label: 'Normal', cls: 'c-blue', run: () => GP.cmd.view('normal'), on: () => A.view === 'normal' }), btn({ icon: 'format_list_bulleted', label: 'Outline\nView', cls: 'c-blue', run: () => GP.cmd.view('outline'), on: () => A.view === 'outline' }), btn({ icon: 'grid_view', label: 'Slide\nSorter', cls: 'c-blue', run: () => GP.cmd.view('sorter'), on: () => A.view === 'sorter' }), btn({ icon: 'note_alt', label: 'Notes\nPage', cls: 'c-blue', run: () => GP.cmd.view('notesPage'), on: () => A.view === 'notesPage' }), btn({ icon: 'menu_book', label: 'Reading\nView', cls: 'c-blue', run: () => GP.cmd.view('reading') })] },
      { name: 'Master Views', items: [btn({ icon: 'view_quilt', label: 'Slide\nMaster', cls: 'c-blue', run: NA('Slide Master view') })] },
      { name: 'Show', items: [col({ t: 'check', label: 'Ruler', get: () => A.ruler, set: (v) => { A.ruler = v; GP.panes.ruler(); } }, { t: 'check', label: 'Gridlines', get: () => A.grid, set: (v) => { A.grid = v; GP.editor.render(); } }, { t: 'check', label: 'Guides', get: () => A.guides, set: (v) => { A.guides = v; GP.editor.render(); } }), btn({ icon: 'notes', label: 'Notes', cls: 'c-blue', run: GP.cmd.toggleNotes, on: () => A.showNotes })] },
      { name: 'Zoom', items: [btn({ icon: 'zoom_in', label: 'Zoom', cls: 'c-blue', run: () => GP.panes.zoomDialog() }), btn({ icon: 'fit_screen', label: 'Fit to\nWindow', cls: 'c-blue', run: () => GP.editor.fit() })] },
      { name: 'Color/Grayscale', items: [col(sm({ icon: 'palette', label: 'Color', run: () => setColorMode(''), on: () => !A.colorMode }), sm({ icon: 'filter_b_and_w', label: 'Grayscale', run: () => setColorMode('gray'), on: () => A.colorMode === 'gray' }), sm({ icon: 'contrast', label: 'Black and White', run: () => setColorMode('bw'), on: () => A.colorMode === 'bw' }))] },
      { name: 'Window', items: [btn({ icon: 'open_in_new', label: 'New\nWindow', cls: 'c-blue', run: () => (window.host?.newWindow ? window.host.newWindow() : NA('New Window')()) })] },
    ] },
    help: { name: 'Help', groups: () => [
      { name: 'Help', items: [btn({ icon: 'help', label: 'Help', cls: 'c-blue', run: () => GP.panes.helpDialog() }), btn({ icon: 'keyboard', label: 'Keyboard\nShortcuts', cls: 'c-blue', run: () => GP.panes.helpDialog('keys') }), btn({ icon: 'info', label: 'About', cls: 'c-blue', run: () => GP.panes.aboutDialog() })] },
    ] },
    shapeFormat: { name: 'Shape Format', ctx: true, groups: () => [
      { name: 'Insert Shapes', items: [{ t: 'shapes-mini' }, col(sm({ icon: 'edit_square', label: 'Edit Shape', menu: (a) => GP.menu(a, [{ label: 'Change Shape', icon: 'category', run: () => shapesMenu(a, (g) => { if (g === 'textbox' || g === 'freeform' || g === 'scribble') return; GP.cmd.setProp('Change Shape', (el) => { if (el.type === 'shape') { el.geom = g; delete el.cust; delete el.adj; } }); }) }]), enabled: () => sel().some((e) => e.type === 'shape') }), sm({ icon: 'text_fields', label: 'Text Box', run: GP.cmd.insertTextBox }))] },
      { name: 'Shape Styles', launcher: () => GP.panes.open('format'), items: [{ t: 'qstyles' }, col(sm({ icon: 'format_color_fill', label: 'Shape Fill', menu: (a) => fillMenu(a), cls: 'c-orange' }), sm({ icon: 'border_color', label: 'Shape Outline', menu: outlineMenu, cls: 'c-blue' }), sm({ icon: 'auto_fix_high', label: 'Shape Effects', menu: effectsMenu, cls: 'c-blue' }))] },
      { name: 'WordArt Styles', launcher: () => GP.panes.open('format', 'text'), items: [btn({ icon: 'format_shapes', label: 'Quick\nStyles', cls: 'c-blue', menu: (a) => wordArtMenu(a, (st) => GP.cmd.setProp('WordArt Style', (el) => { if (!el.text) return; el.text.lvls.forEach((l) => { delete l.gradFill; delete l.outline; delete l.shadow; Object.assign(l, GP.clone(st)); }); el.text.paras.forEach((p) => p.runs.forEach((r) => { delete r.color; delete r.gradFill; delete r.outline; delete r.shadow; })); })), enabled: hasText }),
        col({ t: 'color', icon: 'format_color_text', label: 'Text Fill', def: '#C00000', pick: (c) => GP.editor.textCmd('color', c || { s: 'tx1' }), enabled: hasText }, sm({ icon: 'border_color', label: 'Text Outline', menu: (a) => GP.colorPicker(a, (c) => GP.cmd.setProp('Text Outline', (el) => { if (!el.text) return; el.text.lvls.forEach((l) => { l.outline = c ? { width: 0.75, color: c } : null; }); el.text.paras.forEach((p) => p.runs.forEach((r) => delete r.outline)); }), { none: 'No Outline' }), enabled: hasText }), sm({ icon: 'blur_on', label: 'Text Effects', menu: (a) => GP.menu(a, [{ label: 'Shadow', run: () => GP.editor.textCmd('shadow') }, { label: 'No Shadow', run: () => GP.cmd.setProp('Text Effects', (el) => { el.text?.lvls.forEach((l) => delete l.shadow); el.text?.paras.forEach((p) => p.runs.forEach((r) => delete r.shadow)); }) }]), enabled: hasText }))] },
      { name: 'Accessibility', items: [btn({ icon: 'description', label: 'Alt\nText', cls: 'c-blue', run: () => GP.panes.altText() })] },
      arrangeGroup(), sizeGroup(),
    ] },
    pictureFormat: { name: 'Picture Format', ctx: true, groups: () => [
      { name: 'Adjust', items: [btn({ icon: 'auto_fix_off', label: 'Remove\nBackground', cls: 'c-blue', run: NA('Background removal') }), col(sm({ icon: 'tune', label: 'Corrections', menu: (a) => GP.menu(a, [-0.4, -0.2, 0, 0.2, 0.4].flatMap((b) => [{ label: `Brightness ${b > 0 ? '+' : ''}${Math.round(b * 100)}%`, run: () => GP.cmd.setProp('Corrections', (el) => { el.imgFx = { ...(el.imgFx || {}), bright: b }; }) }]).concat(['-', ...[-0.4, 0, 0.4].map((c) => ({ label: `Contrast ${c > 0 ? '+' : ''}${Math.round(c * 100)}%`, run: () => GP.cmd.setProp('Corrections', (el) => { el.imgFx = { ...(el.imgFx || {}), contrast: c }; }) }))])) }), sm({ icon: 'invert_colors', label: 'Color', menu: (a) => GP.menu(a, [{ label: 'Original color', run: () => GP.cmd.setProp('Color', (el) => { if (el.imgFx) delete el.imgFx.gray; }) }, { label: 'Grayscale', run: () => GP.cmd.setProp('Color', (el) => { el.imgFx = { ...(el.imgFx || {}), gray: true }; }) }]) }), sm({ icon: 'opacity', label: 'Transparency', menu: (a) => GP.menu(a, [0, 0.15, 0.3, 0.5, 0.65, 0.8].map((t) => ({ label: `Transparency: ${Math.round(t * 100)}%`, run: () => GP.cmd.setProp('Transparency', (el) => { el.imgFx = { ...(el.imgFx || {}), alpha: 1 - t }; }) }))) })),
        col(sm({ icon: 'swap_horiz', label: 'Change Picture', run: () => GP.cmd.changePicture() }), sm({ icon: 'restart_alt', label: 'Reset Picture', run: () => GP.cmd.setProp('Reset Picture', (el) => { delete el.imgFx; delete el.crop; delete el.effects; delete el.line; delete el.geom; }) }))] },
      { name: 'Picture Styles', launcher: () => GP.panes.open('format'), items: [{ t: 'picstyles' }, col(sm({ icon: 'border_style', label: 'Picture Border', menu: outlineMenu }), sm({ icon: 'auto_fix_high', label: 'Picture Effects', menu: effectsMenu }))] },
      { name: 'Accessibility', items: [btn({ icon: 'description', label: 'Alt\nText', cls: 'c-blue', run: () => GP.panes.altText() })] },
      arrangeGroup(),
      { name: 'Size', items: [btn({ icon: 'crop', label: 'Crop', cls: 'c-blue', split: true, run: () => GP.cmd.cropMode(), menu: (a) => GP.menu(a, [{ label: 'Crop to Shape', icon: 'category', run: () => shapesMenu(a, (g) => GP.cmd.setProp('Crop to Shape', (el) => { el.geom = g; })) }, { label: 'Aspect Ratio', icon: 'aspect_ratio', sub: [['1:1', 1], ['3:4', 0.75], ['4:3', 4 / 3], ['16:9', 16 / 9], ['9:16', 9 / 16]].map(([l, r]) => ({ label: l, run: () => GP.cmd.cropAspect(r) })) }]) }), ...sizeGroup().items] },
    ] },
    tableDesign: { name: 'Table Design', ctx: true, groups: () => [
      { name: 'Table Style Options', items: [col(tblCheck('firstRow', 'Header Row', true), tblCheck('lastRow', 'Total Row'), tblCheck('bandRow', 'Banded Rows', true)), col(tblCheck('firstCol', 'First Column'), tblCheck('lastCol', 'Last Column'), tblCheck('bandCol', 'Banded Columns'))] },
      { name: 'Table Styles', items: [{ t: 'tblstyles' }, col({ t: 'color', icon: 'format_color_fill', label: 'Shading', def: '#FFC000', pick: (c) => GP.cmd.tableShade(c) }, sm({ icon: 'border_all', label: 'Borders', menu: (a) => GP.menu(a, [['No Border', 'none'], ['All Borders', 'all'], ['Outside Borders', 'out'], ['Inside Borders', 'in'], ['Bottom Border', 'b'], ['Top Border', 't']].map(([l, v]) => ({ label: l, run: () => GP.cmd.tableBorders(v) }))) }))] },
    ] },
    tableLayout: { name: 'Layout', ctx: true, groups: () => [
      { name: 'Rows & Columns', items: [btn({ icon: 'delete', label: 'Delete', cls: 'c-red', menu: (a) => GP.menu(a, [{ label: 'Delete Columns', run: () => GP.cmd.tableOp('delCol') }, { label: 'Delete Rows', run: () => GP.cmd.tableOp('delRow') }, { label: 'Delete Table', run: GP.cmd.delete }]) }), btn({ icon: 'arrow_upward', label: 'Insert\nAbove', cls: 'c-blue', run: () => GP.cmd.tableOp('rowAbove') }), col(sm({ icon: 'arrow_downward', label: 'Insert Below', run: () => GP.cmd.tableOp('rowBelow') }), sm({ icon: 'arrow_back', label: 'Insert Left', run: () => GP.cmd.tableOp('colLeft') }), sm({ icon: 'arrow_forward', label: 'Insert Right', run: () => GP.cmd.tableOp('colRight') }))] },
      { name: 'Cell Size', items: [col(sm({ icon: 'table_rows', label: 'Distribute Rows', run: () => GP.cmd.tableOp('distRows') }), sm({ icon: 'view_column', label: 'Distribute Columns', run: () => GP.cmd.tableOp('distCols') }))] },
      { name: 'Alignment', items: [col(row(sm({ icon: 'format_align_left', run: () => GP.editor.paraCmd('align', 'l') }), sm({ icon: 'format_align_center', run: () => GP.editor.paraCmd('align', 'ctr') }), sm({ icon: 'format_align_right', run: () => GP.editor.paraCmd('align', 'r') })), row(sm({ icon: 'vertical_align_top', run: () => GP.cmd.tableAnchor('t') }), sm({ icon: 'vertical_align_center', run: () => GP.cmd.tableAnchor('ctr') }), sm({ icon: 'vertical_align_bottom', run: () => GP.cmd.tableAnchor('b') })))] },
      arrangeGroup(),
    ] },
  };
  R.TABS = TABS;
  const tblCheck = (k, label, def) => ({ t: 'check', label, get: () => { const t = one()?.table; return t ? (t[k] ?? !!def) !== false && (t[k] ?? def) : false; }, set: (v) => GP.cmd.setProp('Table Style Options', (el) => { if (el.table) el.table[k] = v; }) });
  function setColorMode(m) { A.colorMode = m; $('#canvas').style.filter = m === 'gray' ? 'grayscale(1)' : m === 'bw' ? 'grayscale(1) contrast(4)' : ''; R.render(); }
  function bgStyles() { return [{ type: 'solid', color: { s: 'bg1' } }, { type: 'solid', color: { s: 'bg2' } }, { type: 'solid', color: { s: 'tx2' } }, { type: 'solid', color: { s: 'tx1' } }, { type: 'grad', angle: 90, stops: [{ pos: 0, color: { s: 'bg1' } }, { pos: 1, color: { s: 'bg2' } }] }, { type: 'grad', angle: 90, stops: [{ pos: 0, color: { s: 'bg2' } }, { pos: 1, color: { s: 'tx2', mods: { lumMod: 0.75 } } }] }, { type: 'grad', angle: 45, stops: [{ pos: 0, color: { s: 'tx2' } }, { pos: 1, color: { s: 'tx1' } }] }, { type: 'grad', angle: 90, path: 'circle', stops: [{ pos: 0, color: { s: 'bg1' } }, { pos: 1, color: { s: 'accent1', mods: { lumMod: 0.4, lumOff: 0.6 } } }] }]; }
  const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
  const parseTime = (v) => { const m = String(v).replace(',', '.').split(':'); return m.length > 1 ? (+m[0] || 0) * 60 + (+m[1] || 0) : (+m[0] || 0); };
  const curAnim = () => { const s = A.slide(); return (s.animations || []).find((a) => a.id === A.selAnim) || (s.animations || []).find((a) => A.sel.has(a.elId)); };
  const animCls = (k) => (GP.ANIMATIONS.entr.some((x) => x[0] === k) ? 'a-entr' : GP.ANIMATIONS.exit.some((x) => x[0] === k) ? 'a-exit' : k.startsWith('path') ? 'a-path' : k === 'none' ? 'a-none' : 'a-emph');
  const TRANS_ICONS = { none: 'block', morph: 'animation', fade: 'gradient', push: 'arrow_upward', wipe: 'swipe_left', split: 'vertical_split', reveal: 'flip_to_front', cut: 'content_cut', randomBars: 'view_week', shape: 'radio_button_checked', uncover: 'arrow_back', cover: 'arrow_forward', flash: 'flash_on', fallOver: 'crop_rotate', drape: 'curtains', curtains: 'curtains_closed', wind: 'air', prestige: 'workspace_premium', fracture: 'broken_image', crush: 'compress', peelOff: 'sticky_note_2', pageCurl: 'menu_book', airplane: 'flight', origami: 'filter_drama', dissolve: 'blur_on', checkerboard: 'grid_on', blinds: 'blinds', clock: 'schedule', ripple: 'water', honeycomb: 'hive', glitter: 'auto_awesome', vortex: 'cyclone', shred: 'content_cut', switch: 'swap_horiz', flip: 'flip', gallery: 'view_carousel', cube: 'view_in_ar', doors: 'door_open', box: 'check_box_outline_blank', comb: 'view_agenda', zoom: 'zoom_out_map', random: 'question_mark', pan: 'pan_tool', ferris: 'attractions', conveyor: 'conveyor_belt', rotate: '3d_rotation', window: 'window', orbit: 'public', flythrough: 'flight_takeoff' };
  function iconTile(icon, label, cls = '') { const d = document.createElement('div'); d.className = `tile ${cls}`; d.innerHTML = `${ic(icon)}<span>${esc(label)}</span>`; return d; }
  function catalogue(anchor, groups, icons, onPick, active) {
    const html = `<div class="catalogue">${Object.entries(groups).map(([g, list]) => `<div class="cph">${esc(g)}</div><div class="cat-grid">${list.map(([k, l]) => `<button class="tile ${k === active ? 'on' : ''}" data-k="${k}" title="${esc(l)}">${ic(icons[k] || 'auto_awesome')}<span>${esc(l)}</span></button>`).join('')}</div>`).join('')}</div>`;
    const p = GP.popup(anchor, html, { alignRight: true });
    p.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { GP.closePopups(); onPick(b.dataset.k); });
  }
  function animCatalogue(anchor, add) {
    const html = `<div class="catalogue">${[['None', [['none', 'None', 'block']], 'a-none'], ['Entrance', GP.ANIMATIONS.entr, 'a-entr'], ['Emphasis', GP.ANIMATIONS.emph, 'a-emph'], ['Exit', GP.ANIMATIONS.exit, 'a-exit'], ['Motion Paths', GP.ANIMATIONS.path, 'a-path']].filter(([n]) => !(add && n === 'None')).map(([n, list, cls]) => `<div class="cph">${n}</div><div class="cat-grid">${list.map(([k, l, i]) => `<button class="tile ${cls}" data-k="${k}" title="${esc(l)}">${ic(i)}<span>${esc(l)}</span></button>`).join('')}</div>`).join('')}</div>`;
    const p = GP.popup(anchor, html, { alignRight: !add });
    p.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { GP.closePopups(); if (b.dataset.k === 'none') GP.cmd.animRemove(); else GP.cmd.animate(b.dataset.k, add); });
  }

  // ---------------------------------------------------------------- rendering
  R.contextTabs = function () {
    const els = A.selected();
    if (!els.length && !A.editing) return [];
    if (els.length && els.every((e) => e.type === 'image')) return ['pictureFormat'];
    if (els.length === 1 && els[0].type === 'table') return ['tableDesign', 'tableLayout', 'shapeFormat'];
    if (els.some((e) => e.type === 'shape')) return ['shapeFormat'];
    return [];
  };
  R.showTab = function (t) { R.tab = t; R.render(); };
  R.renderTabs = function () {
    const ctx = R.contextTabs();
    if (TABS[R.tab]?.ctx && !ctx.includes(R.tab)) R.tab = R.lastTab || 'home';
    const order = ['home', 'insert', 'draw', 'design', 'transitions', 'animations', 'slideshow', 'record', 'review', 'view', 'help'];
    $('#tabs').innerHTML = `<button class="tab file" data-t="file">File</button>${order.map((t) => `<button class="tab${R.tab === t ? ' on' : ''}" data-t="${t}">${TABS[t].name}</button>`).join('')}${ctx.map((t) => `<button class="tab ctx${R.tab === t ? ' on' : ''}" data-t="${t}">${TABS[t].name}</button>`).join('')}
      <span class="grow"></span><button class="tb-btn" id="btnComments">${ic('comment')} Comments</button><button class="tb-btn share" id="btnPresent">${ic('co_present')} Present <span class="ms">arrow_drop_down</span></button>`;
    $$('#tabs .tab').forEach((b) => b.onclick = () => {
      if (b.dataset.t === 'file') { GP.showBackstage('home'); return; }
      if (R.tab === b.dataset.t && A.ribbonCollapsed) { A.ribbonCollapsed = false; }
      if (!TABS[b.dataset.t].ctx) R.lastTab = b.dataset.t;
      R.tab = b.dataset.t; R.render();
    });
    $$('#tabs .tab').forEach((b) => b.ondblclick = () => { A.ribbonCollapsed = !A.ribbonCollapsed; R.render(); });
    const ink = document.createElement('i'); ink.id = 'tabInk'; $('#tabs').appendChild(ink);
    const onT = $('#tabs .tab.on');
    if (onT) { const prev = R._ink; if (prev) { ink.style.transition = 'none'; ink.style.left = `${prev.l}px`; ink.style.width = `${prev.w}px`; ink.getBoundingClientRect(); ink.style.transition = ''; } const l = onT.offsetLeft + 9, w = onT.offsetWidth - 18; requestAnimationFrame(() => { ink.style.left = `${l}px`; ink.style.width = `${w}px`; }); R._ink = { l, w }; } else ink.style.opacity = 0;
    $('#btnComments').onclick = () => GP.panes.open('comments');
    $('#btnPresent').onclick = (e) => GP.menu(e.currentTarget, [{ label: 'From Beginning', icon: 'slideshow', kbd: 'F5', run: GP.cmd.showFromStart }, { label: 'From Current Slide', icon: 'play_circle', kbd: 'Shift+F5', run: GP.cmd.showFromCurrent }], { alignRight: true });
  };
  R.render = function () {
    R.renderTabs();
    const rb = $('#ribbon');
    rb.classList.toggle('collapsed', !!A.ribbonCollapsed);
    if (A.ribbonCollapsed) { rb.innerHTML = ''; return; }
    const groups = TABS[R.tab].groups();
    rb.innerHTML = '';
    rb.classList.toggle('rb-anim', R._shownTab !== R.tab); R._shownTab = R.tab;
    groups.forEach((g, gi) => {
      const gd = document.createElement('div'); gd.className = 'grp';
      gd.innerHTML = `<div class="gi"></div><div class="gl">${esc(g.name)}${g.launcher ? `<button class="launch" title="${esc(g.name)} settings">${ic('open_in_new')}</button>` : ''}</div>`;
      const gi2 = gd.querySelector('.gi');
      g.items.forEach((it) => gi2.appendChild(renderItem(it)));
      if (g.launcher) gd.querySelector('.launch').onclick = g.launcher;
      rb.appendChild(gd); void gi;
    });
    rb.insertAdjacentHTML('beforeend', `<button class="rb-collapse" title="Collapse the Ribbon (Ctrl+F1)">${ic('expand_less')}</button>`);
    rb.querySelector('.rb-collapse').onclick = () => { A.ribbonCollapsed = true; R.render(); requestAnimationFrame(() => GP.editor.applyZoom()); };
  };
  function bindCmd(el, it) {
    const enabled = it.enabled ? it.enabled() : true;
    if (!enabled || it.disabled) { el.classList.add('dis'); return; }
    if (it.on && it.on()) el.classList.add('on');
    if (it.split && it.menu) {
      el.querySelector('.main').onclick = (e) => { e.stopPropagation(); it.run(); };
      el.querySelector('.drop').onclick = (e) => { e.stopPropagation(); it.menu(el); };
    } else el.onclick = (e) => { e.stopPropagation(); if (it.menu) it.menu(el); else it.run?.(); };
  }
  function renderItem(it) {
    const d = document.createElement('div');
    if (it.t === 'big') {
      d.className = `rb big ${it.cls || ''}${it.split ? ' split' : ''}`; d.title = it.tip || it.label.replace('\n', ' ');
      const lab = esc(it.label).replace('\n', '<br>');
      d.innerHTML = it.split ? `<div class="main">${ic(it.icon, 'lg')}</div><div class="drop"><span>${lab}</span>${ic('arrow_drop_down', 'dd')}</div>` : `${ic(it.icon, 'lg')}<span>${lab}${it.menu ? ic('arrow_drop_down', 'dd') : ''}</span>`;
      bindCmd(d, it);
    } else if (it.t === 'sm') {
      d.className = `rb sm ${it.cls || ''}${it.split ? ' split' : ''}${it.label ? '' : ' ico'}`; d.title = it.tip || it.label || '';
      const iconHtml = it.html || ic(it.icon);
      d.innerHTML = it.split ? `<span class="main">${iconHtml}${it.label ? `<span>${esc(it.label)}</span>` : ''}</span><span class="drop">${ic('arrow_drop_down', 'dd')}</span>` : `${iconHtml}${it.label ? `<span>${esc(it.label)}</span>` : ''}${it.menu ? ic('arrow_drop_down', 'dd') : ''}`;
      bindCmd(d, it);
    } else if (it.t === 'row' || it.t === 'col') {
      d.className = it.t === 'row' ? 'rrow' : 'rcol';
      it.items.forEach((x) => d.appendChild(renderItem(x)));
    } else if (it.t === 'label') { d.className = 'rlabel'; d.textContent = it.text; }
    else if (it.t === 'combo') {
      d.className = 'rcombo'; d.style.width = `${it.w}px`;
      const en = it.enabled ? it.enabled() : true;
      d.innerHTML = `<input value="${esc(en ? it.value() : '')}" ${en ? '' : 'disabled'} spellcheck="false"><button tabindex="-1">${ic('expand_more')}</button>`;
      const inp = d.querySelector('input');
      inp.id = `rc-${it.id}`;
      inp.onmousedown = () => { R.saveSel(); };
      inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); R.restoreSel(); it.onset(inp.value); } if (e.key === 'Escape') { inp.blur(); R.restoreSel(); } };
      d.querySelector('button').onmousedown = (e) => { e.preventDefault(); R.saveSel(); };
      d.querySelector('button').onclick = () => {
        if (!en) return;
        const list = it.list();
        const p = GP.popup(d, `<div class="combo-list">${list.map((v) => `<div class="ci" data-v="${esc(v)}" ${it.fontPreview ? `style="font-family:${GP.fontCss(v)};font-size:15px"` : ''}>${esc(v)}</div>`).join('')}</div>`);
        p.querySelectorAll('.ci').forEach((c) => { c.onmousedown = (e) => e.preventDefault(); c.onclick = () => { GP.closePopups(); R.restoreSel(); it.onset(c.dataset.v); }; });
        p.querySelector(`.ci[data-v="${CSS.escape(inp.value)}"]`)?.scrollIntoView({ block: 'center' });
      };
    } else if (it.t === 'select') {
      d.className = 'rselect';
      const en = it.enabled ? it.enabled() : true;
      d.innerHTML = `${it.icon ? ic(it.icon) : ''}<label>${esc(it.label || '')}</label><select ${en ? '' : 'disabled'} style="width:${it.w || 120}px">${it.options().map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select>`;
      const s = d.querySelector('select'); s.value = it.value(); s.onchange = () => it.onset(s.value);
    } else if (it.t === 'spin') {
      d.className = 'rspin';
      const en = it.enabled ? it.enabled() : true;
      d.innerHTML = `${it.icon ? ic(it.icon) : ''}${it.label ? `<label>${esc(it.label)}</label>` : ''}<span class="sp"><input value="${esc(en ? it.get() : '')}" style="width:${it.w || 80}px" ${en ? '' : 'disabled'}><span class="arr"><button data-d="1">${ic('arrow_drop_up')}</button><button data-d="-1">${ic('arrow_drop_down')}</button></span></span>`;
      if (it.tip) d.title = it.tip;
      const inp = d.querySelector('input');
      inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') it.set(inp.value); };
      inp.onchange = () => it.set(inp.value);
      d.querySelectorAll('.arr button').forEach((b) => b.onclick = () => { if (!en) return; const v = parseFloat(String(inp.value).replace(',', '.').replace(/^\d+:/, '')) || 0; const mm = String(inp.value).match(/^(\d+):/); const nv = Math.max(0, v + (+b.dataset.d) * (it.step || 1)); it.set(mm ? `${mm[1]}:${nv}` : String(nv)); });
    } else if (it.t === 'check') {
      d.className = `rcheck${it.disabled ? ' dis' : ''}`;
      d.innerHTML = `<input type="checkbox" ${it.get() ? 'checked' : ''} ${it.disabled ? 'disabled' : ''}><span>${esc(it.label)}</span>`;
      d.querySelector('input').onchange = (e) => { it.set(e.target.checked); R.render(); };
      d.onclick = (e) => { if (e.target.nodeName !== 'INPUT' && !it.disabled) { const c = d.querySelector('input'); c.checked = !c.checked; it.set(c.checked); R.render(); } };
    } else if (it.t === 'color') {
      d.className = `rb sm split color ${it.label ? '' : 'ico'}`; d.title = it.tip || it.label;
      const en = it.enabled ? it.enabled() : true;
      const last = R.lastColor[it.id || it.icon] || it.def;
      d.innerHTML = `<span class="main">${ic(it.icon)}<i class="cbar" style="background:${GP.css(last, A.pres.theme)}"></i>${it.label ? `<span>${esc(it.label)}</span>` : ''}</span><span class="drop">${ic('arrow_drop_down', 'dd')}</span>`;
      if (!en) d.classList.add('dis');
      else {
        d.querySelector('.main').onmousedown = (e) => { e.preventDefault(); };
        d.querySelector('.drop').onmousedown = (e) => { e.preventDefault(); };
        d.querySelector('.main').onclick = () => it.pick(R.lastColor[it.id || it.icon] || it.def);
        d.querySelector('.drop').onclick = () => GP.colorPicker(d, (c) => { R.lastColor[it.id || it.icon] = c || it.def; it.pick(c); R.render(); }, { none: it.none });
      }
    } else if (it.t === 'gallery') {
      const en = it.enabled ? it.enabled() : true;
      d.className = `rgallery${it.tile ? ' tiles' : ''}${en ? '' : ' dis'}`;
      d.style.maxWidth = `${Math.min(it.w, Math.max(300, innerWidth - 900))}px`;
      const strip = document.createElement('div'); strip.className = 'gstrip';
      it.items.forEach((x) => {
        const b = document.createElement('button'); b.className = `gitem${it.active?.(x) ? ' on' : ''}`; b.title = it.tip ? it.tip(x) : '';
        b.appendChild(it.render(x)); if (en) b.onclick = () => it.pick(x);
        strip.appendChild(b);
      });
      d.appendChild(strip);
      const nav = document.createElement('div'); nav.className = 'gnav';
      nav.innerHTML = `<button data-n="-1">${ic('arrow_drop_up')}</button><button data-n="1">${ic('arrow_drop_down')}</button><button data-n="x">${ic('expand_more')}</button>`;
      nav.querySelectorAll('button').forEach((b) => b.onclick = (e) => {
        if (b.dataset.n === 'x') { if (it.expand) it.expand(d); else if (it.more) it.more(d); else { strip.classList.toggle('expanded'); } return; }
        strip.scrollBy({ top: (+b.dataset.n) * strip.clientHeight, behavior: 'smooth' }); void e;
      });
      d.appendChild(nav);
      if (it.more && it.expand) d.oncontextmenu = (e) => { e.preventDefault(); it.more(d); };
      if (it.more && !it.expand) nav.querySelector('[data-n="x"]').onclick = () => it.more(d);
      requestAnimationFrame(() => strip.querySelector('.gitem.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    } else if (it.t === 'shapes-mini') {
      d.className = 'shapes-mini';
      const list = ['textbox', 'rect', 'ellipse', 'triangle', 'line', 'straightConnector1', 'rightArrow', 'roundRect', 'pentagon', 'star5', 'leftBrace', 'rightBrace', 'wedgeRectCallout', 'heart', 'cloud', 'flowChartDecision', 'can', 'lightningBolt'];
      d.innerHTML = `<div class="sm-grid">${list.map((g) => `<button class="shp" data-g="${g}" title="${esc(GP.shapeName(g))}">${GP.shapeIconSvg(g, 18)}</button>`).join('')}</div><button class="sm-more">${ic('expand_more')}</button>`;
      d.querySelectorAll('.shp').forEach((b) => b.onclick = () => pickShape(b.dataset.g));
      d.querySelector('.sm-more').onclick = () => shapesMenu(d, pickShape);
    } else if (it.t === 'qstyles') {
      d.className = 'rgallery qsg'; const th = A.pres.theme;
      d.innerHTML = `<div class="gstrip">${quickStyles().slice(14, 28).map((s, i) => `<button class="gitem qs" data-i="${i + 14}" style="background:${GP.cssFill(s.fill, th)};border:${s.line ? `${Math.min(s.line.width, 2)}px solid ${GP.css(s.line.color, th)}` : 'none'};color:${GP.css(s.tc, th)}">Abc</button>`).join('')}</div><div class="gnav"><button data-x="1">${ic('expand_more')}</button></div>`;
      const st = quickStyles();
      d.querySelectorAll('.qs').forEach((b) => b.onclick = () => { const s = st[+b.dataset.i]; GP.cmd.setProp('Shape Style', (el) => { if (el.type !== 'shape') return; el.fill = GP.clone(s.fill); el.line = s.line ? GP.clone(s.line) : null; el.effects = s.effects ? GP.clone(s.effects) : null; el.text?.lvls.forEach((l) => { l.color = s.tc; }); el.text?.paras.forEach((p) => p.runs.forEach((r) => delete r.color)); }); });
      d.querySelector('[data-x]').onclick = () => quickStyleMenu(d);
    } else if (it.t === 'picstyles') {
      d.className = 'rgallery qsg';
      const ps = [['Simple Frame, White', { line: { width: 6, color: '#FFFFFF' }, effects: { shadow: { blur: 4, dist: 2, dir: 90, color: { c: '#000000', mods: { alpha: 0.35 } } } }, geom: null }], ['Rounded Rectangle', { geom: 'roundRect', line: null, effects: null }], ['Oval', { geom: 'ellipse', line: null, effects: null }], ['Drop Shadow', { geom: null, line: null, effects: { shadow: { blur: 12, dist: 6, dir: 45, color: { c: '#000000', mods: { alpha: 0.45 } } } } }], ['Thick Black Frame', { geom: null, line: { width: 8, color: '#000000' }, effects: null }], ['Soft Edge', { geom: null, line: null, effects: { softEdge: 10 } }], ['Snip Corner', { geom: 'snip2DiagRect', line: null, effects: null }], ['Reset', { geom: null, line: null, effects: null }]];
      d.innerHTML = `<div class="gstrip">${ps.map(([n], i) => `<button class="gitem ps" data-i="${i}" title="${esc(n)}"><span class="ms">image</span><small>${esc(n)}</small></button>`).join('')}</div>`;
      d.querySelectorAll('.ps').forEach((b) => b.onclick = () => { const s = ps[+b.dataset.i][1]; GP.cmd.setProp('Picture Style', (el) => { if (el.type !== 'image') return; el.geom = s.geom; el.line = s.line ? GP.clone(s.line) : null; el.effects = s.effects ? GP.clone(s.effects) : null; }); });
    } else if (it.t === 'tblstyles') {
      d.className = 'rgallery qsg'; const th = A.pres.theme;
      d.innerHTML = `<div class="gstrip">${GP.TABLE_STYLES.map((s) => { const t = { rows: [{}, {}, {}, {}], firstRow: true, bandRow: true, style: s.id }; const cells = [0, 1, 2, 3].map((r) => { const st = GP.tableCellStyle(t, r, 1, th); return `<i style="background:${GP.cssFill(st.fill, th)};border-bottom:1px solid ${st.borders?.b?.color ? GP.css(st.borders.b.color, th) : 'transparent'}"></i>`; }).join(''); return `<button class="gitem tsw${one()?.table?.style === s.id ? ' on' : ''}" data-s="${s.id}" title="${esc(s.name)}">${cells}</button>`; }).join('')}</div>`;
      d.querySelectorAll('.tsw').forEach((b) => b.onclick = () => GP.cmd.setProp('Table Style', (el) => { if (el.table) el.table.style = b.dataset.s; }));
    } else if (it.t === 'pens') {
      d.className = 'pens';
      const pens = [['select', 'arrow_selector_tool', null], ['lasso', 'lasso_select', null], ['eraser', 'ink_eraser', null], ['pen:black', 'stylus', { color: '#000000', width: 1, alpha: 1 }], ['pen:red', 'stylus', { color: '#E81123', width: 1, alpha: 1 }], ['pen:pencil', 'edit', { color: '#7F7F7F', width: 1, alpha: 0.9 }], ['pen:hl', 'ink_highlighter', { color: '#FFFF00', width: 8, alpha: 0.5 }], ['pen:blue', 'stylus', { color: '#0F6CBD', width: 1, alpha: 1 }], ['pen:green', 'stylus', { color: '#107C10', width: 1, alpha: 1 }]];
      d.innerHTML = pens.map(([k, icon, pen]) => `<button class="pen${(A.tool === k || (k === 'select' && !A.tool)) ? ' on' : ''}" data-k="${k}" title="${esc(k.replace('pen:', '').replace(/^./, (c) => c.toUpperCase()))}">${ic(icon, 'lg')}${pen ? `<i style="background:${pen.color}"></i>` : ''}</button>`).join('') + `<button class="pen add" title="Add Pen">${ic('add', 'lg')}<span>Add</span></button>`;
      d.querySelectorAll('.pen[data-k]').forEach((b) => b.onclick = () => {
        const k = b.dataset.k; const pen = pens.find((p) => p[0] === k)[2];
        if (k === 'select' || k === 'lasso') { A.tool = null; } else if (A.tool === k) { penOptions(b, k); return; } else { A.tool = k === 'eraser' ? 'eraser' : k; if (pen) A.pen = R.penOverrides[k] || { ...pen }; }
        GP.editor.setCursor(); R.render();
      });
      d.querySelector('.add').onclick = (e) => GP.colorPicker(e.currentTarget, (c) => { if (!c) return; A.tool = 'pen:custom'; A.pen = { color: GP.colorHex(c, A.pres.theme), width: 1.5, alpha: 1 }; GP.editor.setCursor(); R.render(); });
    }
    return d;
  }
  R.penOverrides = {};
  function penOptions(anchor, k) {
    const cur = A.pen || { color: '#000', width: 1, alpha: 1 };
    GP.menu(anchor, [{ header: 'Thickness' }, ...[0.5, 1, 2, 3.5, 5, 8].map((w) => ({ label: `${w} mm`, check: Math.abs(cur.width - w) < 0.01, icon: `<svg width="30" height="12"><line x1="2" y1="6" x2="28" y2="6" stroke="${cur.color}" stroke-width="${Math.min(w * 1.4, 10)}" stroke-linecap="round"/></svg>`, run: () => { A.pen = { ...cur, width: w }; R.penOverrides[k] = A.pen; } })),
      '-', { label: 'Color...', icon: 'palette', run: () => GP.colorPicker(anchor, (c) => { if (c) { A.pen = { ...cur, color: GP.colorHex(c, A.pres.theme) }; R.penOverrides[k] = A.pen; R.render(); } }) }]);
  }
  R.lastColor = {};
  // keep the text selection when using ribbon inputs
  let savedRange = null;
  R.saveSel = () => { const s = getSelection(); savedRange = s.rangeCount && A.editing ? s.getRangeAt(0).cloneRange() : null; };
  R.restoreSel = () => { if (savedRange && A.editing) { const tx = GP.editor.node(A.editing)?.querySelector('.tx'); tx?.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(savedRange); } };
  let upT;
  R.update = function () { clearTimeout(upT); upT = setTimeout(() => R.render(), 30); };

  // ---------------------------------------------------------------- context menus
  R.canvasMenu = function (e) {
    const els = A.selected(); const at = { x: e.clientX, y: e.clientY };
    const anchor = { getBoundingClientRect: () => ({ left: at.x, right: at.x, top: at.y, bottom: at.y }), classList: { add() {}, remove() {} }, contains: () => false };
    if (!els.length) {
      return GP.menu(anchor, [{ label: 'Paste', icon: 'content_paste', run: () => GP.cmd.paste(), disabled: !A.clipboard }, '-', { label: 'Layout', icon: 'dashboard', sub: GP.LAYOUTS.map((l) => ({ label: l.name, run: () => GP.cmd.layout(l.id) })) }, { label: 'Reset Slide', icon: 'restart_alt', run: GP.cmd.resetSlide }, '-', { label: 'Grid and Guides', icon: 'grid_on', sub: [{ label: 'Gridlines', run: () => { A.grid = !A.grid; GP.editor.render(); } }, { label: 'Guides', run: () => { A.guides = !A.guides; GP.editor.render(); } }] }, { label: 'Ruler', icon: 'straighten', run: () => { A.ruler = !A.ruler; GP.panes.ruler(); } }, { label: 'Format Background...', icon: 'format_paint', run: () => GP.panes.open('background') }, '-', { label: 'New Comment', icon: 'add_comment', run: () => GP.panes.newComment() }]);
    }
    const el = els[0];
    GP.menu(anchor, [
      { label: 'Cut', icon: 'content_cut', kbd: 'Ctrl+X', run: GP.cmd.cut }, { label: 'Copy', icon: 'content_copy', kbd: 'Ctrl+C', run: () => GP.cmd.copy() }, { label: 'Paste', icon: 'content_paste', kbd: 'Ctrl+V', run: () => GP.cmd.paste(), disabled: !A.clipboard && !A.editing },
      '-',
      ...(el.text || el.type === 'shape' ? [{ label: 'Edit Text', icon: 'edit', run: () => GP.editor.beginEdit(el.id, true) }] : []),
      ...(el.type === 'image' ? [{ label: 'Change Picture', icon: 'swap_horiz', run: () => GP.cmd.changePicture() }, { label: 'Save as Picture...', icon: 'save', run: () => GP.cmd.savePicture() }] : []),
      ...(el.type === 'shape' ? [{ label: 'Edit Points', icon: 'polyline', disabled: true }] : []),
      { label: 'Group', icon: 'group_work', sub: [{ label: 'Group', run: GP.cmd.group }, { label: 'Ungroup', run: GP.cmd.ungroup }] },
      { label: 'Bring to Front', icon: 'flip_to_front', sub: [{ label: 'Bring to Front', run: () => GP.cmd.order('front') }, { label: 'Bring Forward', run: () => GP.cmd.order('forward') }] },
      { label: 'Send to Back', icon: 'flip_to_back', sub: [{ label: 'Send to Back', run: () => GP.cmd.order('back') }, { label: 'Send Backward', run: () => GP.cmd.order('backward') }] },
      '-', { label: 'Link', icon: 'link', run: () => GP.cmd.insertLink() }, { label: 'New Comment', icon: 'add_comment', run: () => GP.panes.newComment() },
      { label: 'Edit Alt Text...', icon: 'description', run: () => GP.panes.altText() },
      { label: 'Size and Position...', icon: 'aspect_ratio', run: () => GP.panes.open('format', 'size') },
      { label: el.type === 'image' ? 'Format Picture...' : 'Format Shape...', icon: 'format_shapes', run: () => GP.panes.open('format') },
      '-', { label: 'Delete', icon: 'delete', kbd: 'Del', run: GP.cmd.delete },
    ]);
  };
  R.thumbMenu = function (e) {
    const at = { x: e.clientX, y: e.clientY };
    const anchor = { getBoundingClientRect: () => ({ left: at.x, right: at.x, top: at.y, bottom: at.y }), classList: { add() {}, remove() {} }, contains: () => false };
    GP.menu(anchor, [
      { label: 'Cut', icon: 'content_cut', run: () => { $('#thumbs').focus(); GP.cmd.copy(true); } }, { label: 'Copy', icon: 'content_copy', run: () => { $('#thumbs').focus(); GP.cmd.copy(); } }, { label: 'Paste', icon: 'content_paste', run: () => GP.cmd.paste(), disabled: A.clipboard?.kind !== 'slides' },
      '-', { label: 'New Slide', icon: 'add_box', run: () => GP.cmd.newSlide() }, { label: 'Duplicate Slide', icon: 'content_copy', run: GP.cmd.duplicateSlide }, { label: 'Delete Slide', icon: 'delete', run: GP.cmd.deleteSlide },
      '-', { label: 'Add Section', icon: 'view_agenda', run: GP.cmd.addSection },
      '-', { label: 'Layout', icon: 'dashboard', sub: GP.LAYOUTS.map((l) => ({ label: l.name, run: () => GP.cmd.layout(l.id) })) }, { label: 'Reset Slide', icon: 'restart_alt', run: GP.cmd.resetSlide }, { label: 'Format Background...', icon: 'format_paint', run: () => GP.panes.open('background') },
      { label: 'Photo Album...', icon: 'photo_library', run: () => GP.cmd.photoAlbum() },
      { label: A.slide().hidden ? 'Unhide Slide' : 'Hide Slide', icon: 'visibility_off', run: GP.cmd.hideSlide },
      '-', { label: 'New Comment', icon: 'add_comment', run: () => GP.panes.newComment() },
    ]);
  };
  R.sectionMenu = function (e, sec) {
    const at = { x: e.clientX, y: e.clientY };
    const anchor = { getBoundingClientRect: () => ({ left: at.x, right: at.x, top: at.y, bottom: at.y }), classList: { add() {}, remove() {} }, contains: () => false };
    GP.menu(anchor, [{ label: 'Rename Section', icon: 'edit', run: () => GP.cmd.renameSection(sec) }, { label: 'Remove Section', icon: 'delete', run: () => A.mutate('Remove Section', () => { A.pres.sections = A.pres.sections.filter((s) => s !== sec); }) }, { label: 'Remove Section & Slides', icon: 'delete_forever', run: () => A.mutate('Remove Section & Slides', () => { const i = A.pres.sections.indexOf(sec); const end = A.pres.sections[i + 1]?.start ?? A.pres.slides.length; const n = end - sec.start; A.pres.slides.splice(sec.start, n); A.pres.sections.splice(i, 1); A.pres.sections.forEach((s) => { if (s.start > sec.start) s.start -= n; }); if (!A.pres.slides.length) A.pres.slides.push(GP.newSlide(A.pres, 'title')); A.cur = Math.min(A.cur, A.pres.slides.length - 1); }) }]);
  };
  GP.cmd.renameSection = async (sec) => {
    sec = sec || [...(A.pres.sections || [])].reverse().find((s) => s.start <= A.cur); if (!sec) return;
    const n = await GP.prompt('Rename Section', 'Section name:', sec.name); if (n) A.mutate('Rename Section', () => { sec.name = n; });
  };

  // ---------------------------------------------------------------- tell me search
  R.initTellMe = function () {
    const inp = $('#tellMe'); const res = $('#tellResults');
    const all = () => {
      const out = [];
      Object.entries(TABS).forEach(([tk, t]) => t.groups().forEach((g) => {
        const walk = (it) => { if (it.items) it.items.forEach(walk); else if ((it.t === 'big' || it.t === 'sm') && (it.label || it.tip)) out.push({ label: (it.label || it.tip).replace('\n', ' '), icon: it.icon, it, tab: tk }); };
        g.items.forEach(walk);
      }));
      return out;
    };
    inp.oninput = () => {
      const q = inp.value.trim().toLowerCase(); if (!q) { res.classList.add('hidden'); return; }
      const found = all().filter((x) => x.label.toLowerCase().includes(q)).filter((x, i, arr) => arr.findIndex((y) => y.label === x.label) === i).slice(0, 10);
      res.innerHTML = found.length ? found.map((f, i) => `<div class="mi" data-i="${i}">${ic(f.icon)}<span class="ml">${esc(f.label)}</span><span class="mk">${esc(TABS[f.tab].name)}</span></div>`).join('') : '<div class="mi dis"><span class="ml">No results</span></div>';
      res.classList.remove('hidden');
      res.querySelectorAll('.mi[data-i]').forEach((m) => m.onmousedown = (e) => { e.preventDefault(); const f = found[+m.dataset.i]; res.classList.add('hidden'); inp.value = ''; inp.blur(); if (!TABS[f.tab].ctx) R.showTab(f.tab); setTimeout(() => { if (f.it.menu) { const btnEl = [...$$('#ribbon .rb')].find((b) => b.title === (f.it.tip || f.it.label.replace('\n', ' '))); if (btnEl) f.it.menu(btnEl); } else f.it.run?.(); }, 50); });
    };
    inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') { inp.value = ''; res.classList.add('hidden'); inp.blur(); } if (e.key === 'Enter') res.querySelector('.mi[data-i]')?.dispatchEvent(new MouseEvent('mousedown')); };
    inp.onblur = () => setTimeout(() => res.classList.add('hidden'), 150);
  };
})(window.GP);
