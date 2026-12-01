'use strict';
/* geePresent — side panes, dialogs and the remaining commands */
(function (GP) {
  const $ = GP.$, $$ = GP.$$, esc = GP.esc;
  const A = GP.app;
  const P = GP.panes = {};
  const ic = (n, c = '') => `<span class="ms ${c}">${n}</span>`;
  const one = () => A.selected()[0];
  const cm = (pt) => (pt / 72 * 2.54).toFixed(2);
  const fromCm = (v) => parseFloat(String(v).replace(',', '.')) / 2.54 * 72;

  // ---------------------------------------------------------------- pane host
  P.open = function (name, section) {
    if (A.sidePane === name && !section) { P.close(); return; }
    A.sidePane = name; A.paneSection = section || A.paneSection;
    $('#sidePane').classList.remove('hidden');
    P.update(true);
    requestAnimationFrame(() => GP.editor.applyZoom());
  };
  P.close = function () {
    A.sidePane = null; const sp = $('#sidePane');
    sp.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(28px)' }], { duration: 180, easing: 'ease-in' }).finished.then(() => { if (!A.sidePane) { sp.classList.add('hidden'); sp.innerHTML = ''; GP.editor.applyZoom(); } });
    GP.ribbon.update();
  };
  let upT;
  P.update = function (now) {
    if (!A.sidePane) return;
    clearTimeout(upT);
    const run = () => {
      const box = $('#sidePane'); const st = box.querySelector('.pb')?.scrollTop || 0;
      const r = RENDER[A.sidePane]?.();
      if (!r) return;
      box.innerHTML = `<div class="ph"><span>${esc(r.title)}</span><button class="px" title="Close">${ic('close')}</button></div><div class="pb">${r.html}</div>`;
      box.querySelector('.px').onclick = P.close;
      r.bind?.(box);
      const pb = box.querySelector('.pb'); if (pb) pb.scrollTop = st;
    };
    if (now) run(); else upT = setTimeout(run, 40);
  };
  const RENDER = {};

  // ---------------------------------------------------------------- Format Shape / Picture
  const fillKind = (f) => (!f ? 'none' : f.type);
  RENDER.format = () => {
    const el = one();
    if (!el) return { title: 'Format Shape', html: '<p class="muted">Select an object to format it.</p>' };
    const sec = A.paneSection || 'fill';
    const theme = A.pres.theme;
    const fk = fillKind(el.fill); const lk = el.line ? 'solid' : 'none';
    const sw = (c, attr) => `<button class="cbtn" data-pick="${attr}" style="background:${c ? GP.css(c, theme) : 'transparent'}">${ic('arrow_drop_down')}</button>`;
    const isImg = el.type === 'image';
    const tabs = `<div class="ptabs"><button data-s="fill" class="${sec === 'fill' ? 'on' : ''}" title="Fill & Line">${ic('format_color_fill')}</button><button data-s="effects" class="${sec === 'effects' ? 'on' : ''}" title="Effects">${ic('pentagon')}</button><button data-s="size" class="${sec === 'size' ? 'on' : ''}" title="Size & Properties">${ic('aspect_ratio')}</button>${el.text ? `<button data-s="text" class="${sec === 'text' ? 'on' : ''}" title="Text Options">${ic('text_fields')}</button>` : ''}${isImg ? `<button data-s="picture" class="${sec === 'picture' ? 'on' : ''}" title="Picture">${ic('image')}</button>` : ''}</div>`;
    let html = tabs;
    if (sec === 'fill') {
      const g = el.fill?.type === 'grad' ? el.fill : null;
      html += `<details open><summary>Fill</summary>
        ${[['none', 'No fill'], ['solid', 'Solid fill'], ['grad', 'Gradient fill'], ['image', 'Picture or texture fill'], ['pattern', 'Pattern fill']].map(([v, l]) => `<label class="rad"><input type="radio" name="fk" value="${v}" ${fk === v ? 'checked' : ''}> ${l}</label>`).join('')}
        ${fk === 'solid' ? `<div class="frow"><span>Color</span>${sw(el.fill.color, 'fill')}</div><div class="frow"><span>Transparency</span><input type="range" min="0" max="100" value="${Math.round((1 - GP.colorAlpha(el.fill.color)) * 100)}" data-k="fillAlpha"><span class="val">${Math.round((1 - GP.colorAlpha(el.fill.color)) * 100)}%</span></div>` : ''}
        ${g ? `<div class="frow"><span>Type</span><select data-k="gradType"><option value="lin" ${!g.path ? 'selected' : ''}>Linear</option><option value="path" ${g.path ? 'selected' : ''}>Radial</option></select></div><div class="frow"><span>Angle</span><input type="number" data-k="gradAngle" value="${Math.round(g.angle || 0)}" style="width:70px">°</div><div class="stops">${g.stops.map((s, i) => `<div class="frow"><span>Stop ${i + 1}</span>${sw(s.color, `stop${i}`)}<input type="number" data-stop="${i}" value="${Math.round(s.pos * 100)}" style="width:56px">%</div>`).join('')}</div><div class="frow"><button class="btn sm" data-a="addStop">Add stop</button><button class="btn sm" data-a="rmStop">Remove stop</button></div>` : ''}
        ${fk === 'image' ? '<div class="frow"><button class="btn sm" data-a="fillPic">Insert picture...</button></div>' : ''}
      </details>
      <details open><summary>Line</summary>
        ${[['none', 'No line'], ['solid', 'Solid line']].map(([v, l]) => `<label class="rad"><input type="radio" name="lk" value="${v}" ${lk === v ? 'checked' : ''}> ${l}</label>`).join('')}
        ${el.line ? `<div class="frow"><span>Color</span>${sw(el.line.color, 'line')}</div><div class="frow"><span>Width</span><input type="number" step="0.25" data-k="lineW" value="${el.line.width ?? 0.75}" style="width:70px"> pt</div>
        <div class="frow"><span>Dash type</span><select data-k="dash">${[['', 'Solid'], ['sysDot', 'Round Dot'], ['sysDash', 'Square Dot'], ['dash', 'Dash'], ['dashDot', 'Dash Dot'], ['lgDash', 'Long Dash']].map(([v, l]) => `<option value="${v}" ${(el.line.dash || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="frow"><span>Begin arrow</span><select data-k="head">${['', 'triangle', 'arrow', 'stealth', 'diamond', 'oval'].map((v) => `<option value="${v}" ${(el.line.head || '') === v ? 'selected' : ''}>${v || 'None'}</option>`).join('')}</select></div>
        <div class="frow"><span>End arrow</span><select data-k="tail">${['', 'triangle', 'arrow', 'stealth', 'diamond', 'oval'].map((v) => `<option value="${v}" ${(el.line.tail || '') === v ? 'selected' : ''}>${v || 'None'}</option>`).join('')}</select></div>` : ''}
      </details>`;
    } else if (sec === 'effects') {
      const s = el.effects?.shadow; const gl = el.effects?.glow;
      html += `<details open><summary>Shadow</summary><label class="chk"><input type="checkbox" data-k="shadowOn" ${s ? 'checked' : ''}> Shadow</label>
        ${s ? `<div class="frow"><span>Color</span><button class="cbtn" data-pick="shadow" style="background:${GP.css(s.color, theme)}">${ic('arrow_drop_down')}</button></div><div class="frow"><span>Blur</span><input type="number" data-k="shBlur" value="${s.blur}" style="width:60px"> pt</div><div class="frow"><span>Distance</span><input type="number" data-k="shDist" value="${s.dist}" style="width:60px"> pt</div><div class="frow"><span>Angle</span><input type="number" data-k="shDir" value="${Math.round(s.dir)}" style="width:60px">°</div>` : ''}</details>
        <details open><summary>Glow</summary><label class="chk"><input type="checkbox" data-k="glowOn" ${gl ? 'checked' : ''}> Glow</label>${gl ? `<div class="frow"><span>Color</span><button class="cbtn" data-pick="glow" style="background:${GP.css(gl.color, theme)}">${ic('arrow_drop_down')}</button></div><div class="frow"><span>Size</span><input type="number" data-k="glowR" value="${gl.rad}" style="width:60px"> pt</div>` : ''}</details>
        <details open><summary>Soft Edges</summary><div class="frow"><span>Size</span><input type="number" data-k="soft" value="${el.effects?.softEdge || 0}" style="width:60px"> pt</div></details>`;
    } else if (sec === 'size') {
      html += `<details open><summary>Size</summary><div class="frow"><span>Height</span><input data-k="h" value="${cm(el.h)} cm" style="width:90px"></div><div class="frow"><span>Width</span><input data-k="w" value="${cm(el.w)} cm" style="width:90px"></div><div class="frow"><span>Rotation</span><input type="number" data-k="rot" value="${Math.round(el.rot || 0)}" style="width:70px">°</div><label class="chk"><input type="checkbox" data-k="lockAR" ${el.lockAR ? 'checked' : ''}> Lock aspect ratio</label></details>
        <details open><summary>Position</summary><div class="frow"><span>Horizontal</span><input data-k="x" value="${cm(el.x)} cm" style="width:90px"></div><div class="frow"><span>Vertical</span><input data-k="y" value="${cm(el.y)} cm" style="width:90px"></div><p class="muted">From Top Left Corner</p></details>
        <details open><summary>Alt Text</summary><textarea data-k="alt" rows="3" style="width:100%">${esc(el.alt || '')}</textarea></details>`;
    } else if (sec === 'text' && el.text) {
      const t = el.text; const ins = t.insets || {};
      html += `<details open><summary>Text Box</summary><div class="frow"><span>Vertical alignment</span><select data-k="anchor">${[['t', 'Top'], ['ctr', 'Middle'], ['b', 'Bottom']].map(([v, l]) => `<option value="${v}" ${t.anchor === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="frow"><span>Autofit</span><select data-k="autofit"><option value="none" ${!t.autofit ? 'selected' : ''}>Do not Autofit</option><option value="norm" ${t.autofit?.type === 'norm' ? 'selected' : ''}>Shrink text on overflow</option><option value="shape" ${t.autofit?.type === 'shape' ? 'selected' : ''}>Resize shape to fit text</option></select></div>
        ${['l', 'r', 't', 'b'].map((s) => `<div class="frow"><span>${{ l: 'Left', r: 'Right', t: 'Top', b: 'Bottom' }[s]} margin</span><input data-ins="${s}" value="${cm(ins[s] ?? (s === 'l' || s === 'r' ? 7.2 : 3.6))} cm" style="width:80px"></div>`).join('')}
        <label class="chk"><input type="checkbox" data-k="wrap" ${t.wrap !== false ? 'checked' : ''}> Wrap text in shape</label>
        <div class="frow"><span>Columns</span><input type="number" min="1" max="16" data-k="cols" value="${t.cols || 1}" style="width:60px"></div></details>`;
    } else if (sec === 'picture' && isImg) {
      const fx = el.imgFx || {};
      html += `<details open><summary>Picture Corrections</summary><div class="frow"><span>Brightness</span><input type="range" min="-100" max="100" value="${Math.round((fx.bright || 0) * 100)}" data-k="bright"></div><div class="frow"><span>Contrast</span><input type="range" min="-100" max="100" value="${Math.round((fx.contrast || 0) * 100)}" data-k="contrast"></div></details>
        <details open><summary>Picture Transparency</summary><div class="frow"><span>Transparency</span><input type="range" min="0" max="100" value="${Math.round((1 - (fx.alpha ?? 1)) * 100)}" data-k="ialpha"></div></details>
        <details open><summary>Crop</summary>${['l', 't', 'r', 'b'].map((s) => `<div class="frow"><span>${{ l: 'Left', t: 'Top', r: 'Right', b: 'Bottom' }[s]}</span><input type="number" data-crop="${s}" value="${Math.round((el.crop?.[s] || 0) * 100)}" style="width:60px">%</div>`).join('')}</details>`;
    }
    return {
      title: isImg ? 'Format Picture' : 'Format Shape', html, bind: (box) => {
        box.querySelectorAll('.ptabs button').forEach((b) => b.onclick = () => { A.paneSection = b.dataset.s; P.update(true); });
        const set = (label, fn) => GP.cmd.setProp(label, fn);
        box.querySelectorAll('input[name="fk"]').forEach((r) => r.onchange = () => set('Fill', (e) => {
          const cur = e.fill?.color || { s: 'accent1' };
          e.fill = r.value === 'none' ? null : r.value === 'solid' ? { type: 'solid', color: cur } : r.value === 'grad' ? { type: 'grad', angle: 90, stops: [{ pos: 0, color: { ...(typeof cur === 'string' ? { c: cur } : cur), mods: { lumMod: 0.6, lumOff: 0.4 } } }, { pos: 1, color: cur }] } : r.value === 'pattern' ? { type: 'pattern', fg: cur, bg: '#FFFFFF' } : e.fill;
          if (r.value === 'image') box.querySelector('[data-a="fillPic"]')?.click();
        }));
        box.querySelectorAll('input[name="lk"]').forEach((r) => r.onchange = () => set('Line', (e) => { e.line = r.value === 'none' ? null : { width: 0.75, color: { s: 'accent1' }, ...(e.line || {}) }; }));
        box.querySelectorAll('[data-pick]').forEach((b) => b.onclick = () => GP.colorPicker(b, (c) => {
          const k = b.dataset.pick;
          set('Color', (e) => {
            if (k === 'fill') e.fill = { type: 'solid', color: c || '#FFFFFF' };
            else if (k === 'line') { if (e.line) e.line.color = c; else e.line = { width: 0.75, color: c }; }
            else if (k === 'shadow') e.effects.shadow.color = c;
            else if (k === 'glow') e.effects.glow.color = c;
            else if (k.startsWith('stop')) e.fill.stops[+k.slice(4)].color = c;
          });
        }));
        const num = (inp) => parseFloat(String(inp.value).replace(',', '.'));
        box.querySelectorAll('[data-k]').forEach((inp) => {
          const k = inp.dataset.k;
          const ev = inp.type === 'range' ? 'change' : 'change';
          inp.addEventListener(ev, () => set('Format', (e) => {
            const v = inp.type === 'checkbox' ? inp.checked : inp.value;
            switch (k) {
              case 'fillAlpha': { const c = e.fill.color; const base = typeof c === 'string' ? { c } : { ...c }; base.mods = { ...(base.mods || {}), alpha: 1 - num(inp) / 100 }; if (base.mods.alpha >= 1) delete base.mods.alpha; e.fill.color = base; break; }
              case 'gradType': e.fill.path = v === 'path' ? 'circle' : null; break;
              case 'gradAngle': e.fill.angle = num(inp) || 0; break;
              case 'lineW': e.line.width = Math.max(0, num(inp) || 0); break;
              case 'dash': e.line.dash = v || null; break;
              case 'head': e.line.head = v || null; break;
              case 'tail': e.line.tail = v || null; break;
              case 'shadowOn': e.effects = e.effects || {}; e.effects.shadow = v ? { blur: 4, dist: 3, dir: 45, color: { c: '#000000', mods: { alpha: 0.4 } } } : undefined; break;
              case 'shBlur': e.effects.shadow.blur = num(inp); break;
              case 'shDist': e.effects.shadow.dist = num(inp); break;
              case 'shDir': e.effects.shadow.dir = num(inp); break;
              case 'glowOn': e.effects = e.effects || {}; e.effects.glow = v ? { rad: 8, color: { s: 'accent1', mods: { alpha: 0.6 } } } : undefined; break;
              case 'glowR': e.effects.glow.rad = num(inp); break;
              case 'soft': e.effects = e.effects || {}; e.effects.softEdge = num(inp) || undefined; break;
              case 'h': { const n = fromCm(v); if (n > 0) { if (e.lockAR) e.w *= n / e.h; e.h = n; } break; }
              case 'w': { const n = fromCm(v); if (n > 0) { if (e.lockAR) e.h *= n / e.w; e.w = n; } break; }
              case 'x': e.x = fromCm(v) || 0; break;
              case 'y': e.y = fromCm(v) || 0; break;
              case 'rot': e.rot = ((num(inp) % 360) + 360) % 360; break;
              case 'lockAR': e.lockAR = v; break;
              case 'alt': e.alt = v; break;
              case 'anchor': e.text.anchor = v; break;
              case 'autofit': e.text.autofit = v === 'none' ? null : { type: v }; break;
              case 'wrap': e.text.wrap = v; break;
              case 'cols': e.text.cols = Math.max(1, num(inp) || 1); break;
              case 'bright': e.imgFx = { ...(e.imgFx || {}), bright: num(inp) / 100 }; break;
              case 'contrast': e.imgFx = { ...(e.imgFx || {}), contrast: num(inp) / 100 }; break;
              case 'ialpha': e.imgFx = { ...(e.imgFx || {}), alpha: 1 - num(inp) / 100 }; break;
              default: break;
            }
          }));
        });
        box.querySelectorAll('[data-ins]').forEach((inp) => inp.onchange = () => set('Margins', (e) => { e.text.insets = { ...(e.text.insets || {}), [inp.dataset.ins]: Math.max(0, fromCm(inp.value) || 0) }; }));
        box.querySelectorAll('[data-crop]').forEach((inp) => inp.onchange = () => set('Crop', (e) => { e.crop = { l: 0, t: 0, r: 0, b: 0, ...(e.crop || {}), [inp.dataset.crop]: GP.clamp(num(inp) / 100, 0, 0.95) }; }));
        box.querySelectorAll('[data-stop]').forEach((inp) => inp.onchange = () => set('Gradient', (e) => { e.fill.stops[+inp.dataset.stop].pos = GP.clamp(num(inp) / 100, 0, 1); e.fill.stops.sort((a, b) => a.pos - b.pos); }));
        box.querySelector('[data-a="addStop"]')?.addEventListener('click', () => set('Gradient', (e) => { const s = e.fill.stops; s.push({ pos: 0.5, color: s[0].color }); s.sort((a, b) => a.pos - b.pos); }));
        box.querySelector('[data-a="rmStop"]')?.addEventListener('click', () => set('Gradient', (e) => { if (e.fill.stops.length > 2) e.fill.stops.pop(); }));
        box.querySelector('[data-a="fillPic"]')?.addEventListener('click', async () => { const url = await pickImage(); if (url) set('Picture Fill', (e) => { e.fill = { type: 'image', mediaId: GP.addMedia(A.pres, url) }; }); });
      },
    };
  };
  async function pickImage() {
    if (window.host?.pickMedia) { const f = (await window.host.pickMedia('image'))[0]; return f ? GP.bufToDataUrl(f.data, GP.MIME[f.ext] || 'image/png') : null; }
    return new Promise((res) => { const i = $('#mediaInput'); i.accept = 'image/*'; i.onchange = async () => { res(i.files[0] ? await GP.readAsDataUrl(i.files[0]) : null); i.value = ''; }; i.click(); });
  }

  // ---------------------------------------------------------------- Format Background
  RENDER.background = () => {
    const s = A.slide(); const bg = s.bg || GP.bgFor(A.pres, s); const theme = A.pres.theme;
    const k = bg.type;
    return {
      title: 'Format Background',
      html: `<details open><summary>Fill</summary>${[['solid', 'Solid fill'], ['grad', 'Gradient fill'], ['image', 'Picture or texture fill'], ['pattern', 'Pattern fill']].map(([v, l]) => `<label class="rad"><input type="radio" name="bk" value="${v}" ${k === v ? 'checked' : ''}> ${l}</label>`).join('')}
        <label class="chk"><input type="checkbox" id="hideBg" ${s.hideMaster ? 'checked' : ''}> Hide background graphics</label>
        ${k === 'solid' ? `<div class="frow"><span>Color</span><button class="cbtn" id="bgColor" style="background:${GP.css(bg.color, theme)}">${ic('arrow_drop_down')}</button></div>` : ''}
        ${k === 'grad' ? `<div class="frow"><span>Angle</span><input type="number" id="bgAng" value="${Math.round(bg.angle || 0)}" style="width:70px">°</div>${bg.stops.map((st, i) => `<div class="frow"><span>Stop ${i + 1}</span><button class="cbtn" data-stop="${i}" style="background:${GP.css(st.color, theme)}">${ic('arrow_drop_down')}</button></div>`).join('')}` : ''}
        ${k === 'image' ? '<div class="frow"><button class="btn sm" id="bgPic">Insert picture...</button></div>' : ''}
        </details><div class="pfoot"><button class="btn" id="bgAll">Apply to All</button><button class="btn" id="bgReset">Reset Background</button></div>`,
      bind: (box) => {
        const apply = (fill) => GP.cmd.background(fill, false);
        box.querySelectorAll('input[name="bk"]').forEach((r) => r.onchange = async () => {
          const base = bg.color || bg.stops?.[0]?.color || { s: 'bg1' };
          if (r.value === 'solid') apply({ type: 'solid', color: base });
          else if (r.value === 'grad') apply({ type: 'grad', angle: 90, stops: [{ pos: 0, color: base }, { pos: 1, color: { s: 'accent1', mods: { lumMod: 0.4, lumOff: 0.6 } } }] });
          else if (r.value === 'pattern') apply({ type: 'pattern', fg: base });
          else { const url = await pickImage(); if (url) apply({ type: 'image', mediaId: GP.addMedia(A.pres, url) }); }
        });
        box.querySelector('#hideBg').onchange = (e) => GP.cmd.hideBgGraphics(e.target.checked);
        box.querySelector('#bgColor')?.addEventListener('click', (e) => GP.colorPicker(e.currentTarget, (c) => apply({ type: 'solid', color: c || { s: 'bg1' } })));
        box.querySelector('#bgAng')?.addEventListener('change', (e) => apply({ ...bg, angle: +e.target.value }));
        box.querySelectorAll('[data-stop]').forEach((b) => b.onclick = () => GP.colorPicker(b, (c) => { const nb = GP.clone(bg); nb.stops[+b.dataset.stop].color = c || { s: 'bg1' }; apply(nb); }));
        box.querySelector('#bgPic')?.addEventListener('click', async () => { const url = await pickImage(); if (url) apply({ type: 'image', mediaId: GP.addMedia(A.pres, url) }); });
        box.querySelector('#bgAll').onclick = () => GP.cmd.background(s.bg, true);
        box.querySelector('#bgReset').onclick = () => GP.cmd.background(null, false);
      },
    };
  };

  // ---------------------------------------------------------------- Animation Pane
  RENDER.animation = () => {
    const s = A.slide(); const list = s.animations || [];
    let step = 0;
    const items = list.map((a, i) => {
      if (a.trigger === 'click' || i === 0) step++;
      const el = s.elements.find((e) => e.id === a.elId);
      const cls = { entr: 'a-entr', exit: 'a-exit', emph: 'a-emph', path: 'a-path' }[a.cls];
      const total = list.reduce((m, x) => Math.max(m, (x.delay || 0) + (x.duration || 0)), 1);
      return `<div class="an-item${a.id === A.selAnim ? ' on' : ''}" data-id="${a.id}" draggable="true"><span class="an-num">${a.trigger === 'click' || i === 0 ? step : ''}</span><span class="an-trig">${ic(a.trigger === 'click' ? 'mouse' : a.trigger === 'with' ? 'drag_handle' : 'schedule')}</span><span class="ms an-ico ${cls}">star</span><span class="an-name">${esc(el?.name || 'Object')}: ${esc(GP.animLabel(a))}</span><span class="an-bar" style="margin-left:${((a.delay || 0) / total) * 50}px;width:${Math.max(6, ((a.duration || 0.1) / total) * 50)}px"></span></div>`;
    }).join('');
    return {
      title: 'Animation Pane',
      html: `<div class="pfoot top"><button class="btn sm" id="anPlay">${ic('play_arrow')} ${A.selAnim ? 'Play From' : 'Play All'}</button><span class="grow"></span><button class="ibtn" id="anUp" title="Move Earlier">${ic('keyboard_arrow_up')}</button><button class="ibtn" id="anDown" title="Move Later">${ic('keyboard_arrow_down')}</button></div><div class="an-list">${items || '<p class="muted">Select an object on the slide, then add an animation from the Animations tab.</p>'}</div>`,
      bind: (box) => {
        box.querySelector('#anPlay').onclick = () => GP.cmd.previewAnim(false);
        box.querySelector('#anUp').onclick = () => GP.cmd.animMove(-1);
        box.querySelector('#anDown').onclick = () => GP.cmd.animMove(1);
        box.querySelectorAll('.an-item').forEach((it) => {
          it.onclick = () => { const a = list.find((x) => x.id === it.dataset.id); A.selAnim = a.id; A.sel = new Set([a.elId]); GP.editor.drawSelection(); GP.ribbon.update(); P.update(true); };
          it.oncontextmenu = (e) => {
            e.preventDefault(); it.click();
            const at = { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }), classList: { add() {}, remove() {} }, contains: () => false };
            GP.menu(at, [{ label: 'Start On Click', run: () => GP.cmd.animSet({ trigger: 'click' }) }, { label: 'Start With Previous', run: () => GP.cmd.animSet({ trigger: 'with' }) }, { label: 'Start After Previous', run: () => GP.cmd.animSet({ trigger: 'after' }) }, '-', { label: 'Effect Options...', run: () => P.effectOptions() }, { label: 'Timing...', run: () => P.effectOptions() }, '-', { label: 'Remove', icon: 'delete', run: GP.cmd.animRemove }]);
          };
          it.ondblclick = () => P.effectOptions();
        });
      },
    };
  };
  P.effectOptions = async function () {
    const s = A.slide(); const a = (s.animations || []).find((x) => x.id === A.selAnim); if (!a) return;
    const dirs = GP.ANIM_DIRS[a.effect.replace(/Out$/, '')] || [];
    const r = await GP.dialog(GP.animLabel(a), `${dirs.length ? `<label class="fl">Direction:<select id="eoDir">${dirs.map(([v, l]) => `<option value="${v}" ${a.dir === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
      <label class="fl">Start:<select id="eoStart">${[['click', 'On Click'], ['with', 'With Previous'], ['after', 'After Previous']].map(([v, l]) => `<option value="${v}" ${a.trigger === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="fl">Delay (seconds):<input type="number" step="0.25" id="eoDelay" value="${a.delay || 0}"></label><label class="fl">Duration (seconds):<input type="number" step="0.25" id="eoDur" value="${a.duration ?? 0.5}"></label>
      <label class="fl">Repeat:<select id="eoRep">${[[1, '(none)'], [2, '2'], [3, '3'], [5, '5'], [10, '10']].map(([v, l]) => `<option value="${v}" ${(a.repeat || 1) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${a.cls === 'emph' && (a.effect === 'spin' || a.effect === 'growShrink') ? `<label class="fl">Amount:<input type="number" id="eoAmt" value="${a.amount ?? (a.effect === 'spin' ? 360 : 1.5)}" step="${a.effect === 'spin' ? 45 : 0.1}"></label>` : ''}`,
    [{ label: 'OK', primary: true, run: (sc) => ({ dir: $('#eoDir', sc)?.value, trigger: $('#eoStart', sc).value, delay: +$('#eoDelay', sc).value, duration: +$('#eoDur', sc).value, repeat: +$('#eoRep', sc).value, amount: $('#eoAmt', sc) ? +$('#eoAmt', sc).value : undefined }) }, { label: 'Cancel', value: null }]);
    if (r) { Object.keys(r).forEach((k) => r[k] === undefined && delete r[k]); if (r.repeat === 1) r.repeat = undefined; GP.cmd.animSet(r); }
  };

  // ---------------------------------------------------------------- Selection Pane
  RENDER.selection = () => {
    const els = [...A.slide().elements].reverse();
    return {
      title: 'Selection',
      html: `<div class="pfoot top"><button class="btn sm" id="selShow">Show All</button><button class="btn sm" id="selHide">Hide All</button><span class="grow"></span><button class="ibtn" id="selUp" title="Bring Forward">${ic('keyboard_arrow_up')}</button><button class="ibtn" id="selDown" title="Send Backward">${ic('keyboard_arrow_down')}</button></div>
        <div class="sel-list">${els.map((e) => `<div class="sel-item${A.sel.has(e.id) ? ' on' : ''}" data-id="${e.id}"><span class="sel-name">${esc(e.name || e.type)}</span><button class="ibtn eye" title="${e.hidden ? 'Show' : 'Hide'}">${ic(e.hidden ? 'visibility_off' : 'visibility')}</button></div>`).join('')}</div>`,
      bind: (box) => {
        box.querySelectorAll('.sel-item').forEach((it) => {
          it.onclick = (e) => { if (e.target.closest('.eye')) return; GP.editor.select([it.dataset.id], e.ctrlKey || e.shiftKey); P.update(true); };
          it.querySelector('.eye').onclick = () => A.mutate('Visibility', () => { const el = A.el(it.dataset.id); el.hidden = !el.hidden; });
          it.ondblclick = async () => { const el = A.el(it.dataset.id); const n = await GP.prompt('Rename', 'Name:', el.name || ''); if (n != null) A.mutate('Rename', () => { el.name = n; }); };
        });
        box.querySelector('#selShow').onclick = () => A.mutate('Show All', () => A.slide().elements.forEach((e) => { e.hidden = false; }));
        box.querySelector('#selHide').onclick = () => A.mutate('Hide All', () => A.slide().elements.forEach((e) => { e.hidden = true; }));
        box.querySelector('#selUp').onclick = () => GP.cmd.order('forward');
        box.querySelector('#selDown').onclick = () => GP.cmd.order('backward');
      },
    };
  };

  // ---------------------------------------------------------------- Comments
  RENDER.comments = () => {
    const s = A.slide(); const list = s.comments || [];
    const fmtD = (t) => new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    return {
      title: 'Comments',
      html: `<div class="pfoot top"><button class="btn sm primary" id="cmNew">${ic('add_comment')} New</button></div>${list.map((c, i) => `<div class="cm-card${c.done ? ' done' : ''}"><div class="cm-h"><span class="cm-av">${esc((c.author || 'You')[0])}</span><b>${esc(c.author || 'You')}</b><small>${fmtD(c.time)}</small><button class="ibtn" data-del="${i}" title="Delete">${ic('delete')}</button></div><div class="cm-t">${esc(c.text)}</div>${(c.replies || []).map((r) => `<div class="cm-r"><b>${esc(r.author || 'You')}</b> ${esc(r.text)}</div>`).join('')}<div class="cm-f"><input placeholder="Reply" data-rep="${i}"><button class="ibtn" data-res="${i}" title="${c.done ? 'Reopen' : 'Resolve'}">${ic(c.done ? 'undo' : 'check_circle')}</button></div></div>`).join('') || '<p class="muted">There are no comments on this slide.</p>'}`,
      bind: (box) => {
        box.querySelector('#cmNew').onclick = () => P.newComment();
        box.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => A.mutate('Delete Comment', () => s.comments.splice(+b.dataset.del, 1)));
        box.querySelectorAll('[data-res]').forEach((b) => b.onclick = () => A.mutate('Resolve', () => { const c = s.comments[+b.dataset.res]; c.done = !c.done; }));
        box.querySelectorAll('[data-rep]').forEach((inp) => inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && inp.value.trim()) A.mutate('Reply', () => { const c = s.comments[+inp.dataset.rep]; c.replies = c.replies || []; c.replies.push({ text: inp.value.trim(), author: A.pres.props.author || 'You', time: Date.now() }); }); });
      },
    };
  };
  P.newComment = async function () {
    const t = await GP.dialog('New Comment', '<textarea id="cmTxt" rows="4" style="width:100%" placeholder="Start a conversation"></textarea>', [{ label: 'Post', primary: true, run: (sc) => $('#cmTxt', sc).value.trim() || false }, { label: 'Cancel', value: null }]);
    if (!t) return;
    A.mutate('New Comment', () => { const s = A.slide(); s.comments = s.comments || []; s.comments.push({ text: t, author: A.pres.props.author || 'You', time: Date.now(), elId: [...A.sel][0] }); });
    if (A.sidePane !== 'comments') P.open('comments');
  };
  P.deleteComments = () => A.mutate('Delete Comments', () => { A.slide().comments = []; });
  P.nextComment = (d) => { const n = A.pres.slides.length; for (let k = 1; k <= n; k++) { const i = (A.cur + d * k + n * 2) % n; if (A.pres.slides[i].comments?.length) { GP.goSlide(i); P.open('comments'); return; } } GP.toast('There are no other comments.'); };

  // ---------------------------------------------------------------- Designer (design ideas)
  RENDER.designer = () => ({
    title: 'Designer',
    html: `<p class="muted">Design ideas for this slide. Click one to apply it to the whole presentation.</p><div class="ideas"></div>`,
    bind: (box) => {
      const g = box.querySelector('.ideas');
      GP.THEMES.forEach((t) => {
        const th = GP.makeTheme(t);
        const pres = { ...A.pres, theme: th, themeId: t.id };
        const s = GP.clone(A.slide()); s.layoutEls = null; s.layoutBg = null; s.bg = null;
        const d = document.createElement('div'); d.className = 'idea'; d.title = t.name;
        d.appendChild(GP.thumb(pres, s, 250));
        d.onclick = () => GP.cmd.applyTheme(t.id);
        g.appendChild(d);
      });
    },
  });

  // ---------------------------------------------------------------- Accessibility
  RENDER.a11y = () => {
    const issues = [];
    A.pres.slides.forEach((s, i) => {
      s.elements.forEach((e) => { if ((e.type === 'image' || e.type === 'chart' || e.type === 'media') && !e.alt) issues.push({ i, id: e.id, t: 'Missing alternative text', d: e.name || e.type }); });
      if (!s.elements.some((e) => e.ph && ['title', 'ctrTitle'].includes(e.ph.type) && GP.plainText(e.text).trim())) issues.push({ i, t: 'Missing slide title', d: `Slide ${i + 1}` });
    });
    return {
      title: 'Accessibility',
      html: issues.length ? `<div class="cph">Errors</div>${issues.map((x, k) => `<div class="a11y-item" data-k="${k}">${ic('error', 'c-red')}<div><b>${esc(x.t)}</b><br><small>${esc(x.d)} — Slide ${x.i + 1}</small></div></div>`).join('')}` : `<p>${ic('check_circle', 'c-green')} No accessibility issues found. People with disabilities should not have difficulty reading this presentation.</p>`,
      bind: (box) => box.querySelectorAll('.a11y-item').forEach((it) => it.onclick = () => { const x = issues[+it.dataset.k]; GP.goSlide(x.i); if (x.id) GP.editor.select([x.id]); if (x.id) P.altText(); }),
    };
  };
  P.altText = async function () {
    const el = one(); if (!el) return;
    const v = await GP.dialog('Alt Text', `<p class="muted">How would you describe this object and its context to someone who is blind or low vision?</p><textarea id="altT" rows="4" style="width:100%">${esc(el.alt || '')}</textarea><label class="chk"><input type="checkbox" id="altDec" ${el.decorative ? 'checked' : ''}> Mark as decorative</label>`, [{ label: 'OK', primary: true, run: (sc) => ({ alt: $('#altT', sc).value, dec: $('#altDec', sc).checked }) }, { label: 'Cancel', value: null }]);
    if (v) A.mutate('Alt Text', () => { el.alt = v.alt; el.decorative = v.dec; });
  };

  // ---------------------------------------------------------------- Chart data
  RENDER.chartData = () => {
    const el = A.selected().find((e) => e.type === 'chart');
    if (!el) return { title: 'Chart Data', html: '<p class="muted">Select a chart.</p>' };
    const c = el.chart;
    return {
      title: 'Chart Data',
      html: `<div class="frow"><span>Type</span><select id="chKind">${[['col', 'Column'], ['bar', 'Bar'], ['line', 'Line'], ['pie', 'Pie'], ['doughnut', 'Doughnut']].map(([v, l]) => `<option value="${v}" ${c.kind === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div class="frow"><span>Title</span><input id="chTitle" value="${esc(c.title || '')}"></div>
        <table class="chart-grid"><tr><th></th>${c.series.map((s, j) => `<th><input data-sn="${j}" value="${esc(s.name)}"></th>`).join('')}</tr>${c.cats.map((k, i) => `<tr><th><input data-cat="${i}" value="${esc(k)}"></th>${c.series.map((s, j) => `<td><input data-v="${i},${j}" value="${s.vals[i] ?? ''}"></td>`).join('')}</tr>`).join('')}</table>
        <div class="pfoot"><button class="btn sm" id="chAddCat">Add category</button><button class="btn sm" id="chAddSer">Add series</button><button class="btn sm" id="chRm">Remove last row</button></div>`,
      bind: (box) => {
        const set = (fn) => A.mutate('Chart Data', () => fn(el.chart), { scope: 'slide' });
        box.querySelector('#chKind').onchange = (e) => set((ch) => { ch.kind = e.target.value; });
        box.querySelector('#chTitle').onchange = (e) => set((ch) => { ch.title = e.target.value; });
        box.querySelectorAll('[data-sn]').forEach((i) => i.onchange = () => set((ch) => { ch.series[+i.dataset.sn].name = i.value; }));
        box.querySelectorAll('[data-cat]').forEach((i) => i.onchange = () => set((ch) => { ch.cats[+i.dataset.cat] = i.value; }));
        box.querySelectorAll('[data-v]').forEach((i) => { i.onkeydown = (e) => e.stopPropagation(); i.onchange = () => set((ch) => { const [r, s] = i.dataset.v.split(',').map(Number); ch.series[s].vals[r] = parseFloat(i.value.replace(',', '.')) || 0; }); });
        box.querySelector('#chAddCat').onclick = () => set((ch) => { ch.cats.push(`Category ${ch.cats.length + 1}`); ch.series.forEach((s) => s.vals.push(0)); });
        box.querySelector('#chAddSer').onclick = () => set((ch) => { ch.series.push({ name: `Series ${ch.series.length + 1}`, vals: ch.cats.map(() => 1) }); });
        box.querySelector('#chRm').onclick = () => set((ch) => { if (ch.cats.length > 1) { ch.cats.pop(); ch.series.forEach((s) => s.vals.pop()); } });
      },
    };
  };

  // ---------------------------------------------------------------- dialogs
  P.fontDialog = async function () {
    if (!A.selected().some((e) => e.text) && !A.editing) return;
    const st = GP.editor.textState();
    const r = await GP.dialog('Font', `<label class="fl">Latin text font:<select id="fdF">${GP.FONT_LIST.map((f) => `<option ${f === st.font ? 'selected' : ''}>${f}</option>`).join('')}</select></label><label class="fl">Size:<input type="number" id="fdS" value="${st.size || 18}" step="0.5"></label>
      <label class="chk"><input type="checkbox" id="fdStrike"> Strikethrough</label><label class="chk"><input type="checkbox" id="fdSup"> Superscript</label><label class="chk"><input type="checkbox" id="fdSub"> Subscript</label><label class="chk"><input type="checkbox" id="fdCaps"> All Caps</label>
      <label class="fl">Character spacing (pt):<input type="number" id="fdSp" value="0" step="0.5"></label>`, [{ label: 'OK', primary: true, run: (sc) => ({ f: $('#fdF', sc).value, s: +$('#fdS', sc).value, strike: $('#fdStrike', sc).checked, sup: $('#fdSup', sc).checked, sub: $('#fdSub', sc).checked, caps: $('#fdCaps', sc).checked, sp: +$('#fdSp', sc).value }) }, { label: 'Cancel', value: null }]);
    if (!r) return;
    const T = GP.editor.textCmd;
    T('font', r.f); T('size', r.s); if (r.strike) T('strike'); if (r.sup) T('super'); if (r.sub) T('sub'); if (r.caps) T('caps', 'upper'); if (r.sp) T('spacing', r.sp);
  };
  P.paragraphDialog = async function () {
    const r = await GP.dialog('Paragraph', `<label class="fl">Alignment:<select id="pdA"><option value="l">Left</option><option value="ctr">Centered</option><option value="r">Right</option><option value="just">Justified</option></select></label>
      <label class="fl">Spacing before (pt):<input type="number" id="pdB" value="0"></label><label class="fl">Spacing after (pt):<input type="number" id="pdAf" value="0"></label>
      <label class="fl">Line spacing:<select id="pdL"><option value="1">Single</option><option value="1.5">1.5 lines</option><option value="2">Double</option><option value="0.9">Multiple 0.9</option><option value="1.2">Multiple 1.2</option></select></label>`, [{ label: 'OK', primary: true, run: (sc) => ({ a: $('#pdA', sc).value, b: +$('#pdB', sc).value, af: +$('#pdAf', sc).value, l: +$('#pdL', sc).value }) }, { label: 'Cancel', value: null }]);
    if (!r) return;
    GP.editor.paraCmd('align', r.a); GP.editor.paraCmd('spcBef', r.b); GP.editor.paraCmd('spcAft', r.af); GP.editor.paraCmd('lineSpacing', r.l);
  };
  P.findDialog = async function (replace) {
    if (A.editing) GP.editor.commitText();
    const r = await GP.dialog(replace ? 'Replace' : 'Find', `<label class="fl">Find what:<input id="fdW"></label>${replace ? '<label class="fl">Replace with:<input id="fdR"></label>' : ''}<label class="chk"><input type="checkbox" id="fdC"> Match case</label><label class="chk"><input type="checkbox" id="fdWw"> Find whole words only</label>`,
      [{ label: replace ? 'Replace All' : 'Find Next', primary: true, run: (sc) => ({ w: $('#fdW', sc).value, r: $('#fdR', sc)?.value, c: $('#fdC', sc).checked, ww: $('#fdWw', sc).checked }) }, { label: 'Close', value: null }]);
    if (!r || !r.w) return;
    const esc2 = r.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(r.ww ? `\\b${esc2}\\b` : esc2, r.c ? 'g' : 'gi');
    const texts = (s) => s.elements.flatMap((e) => (e.type === 'table' ? e.table.rows.flatMap((rw) => rw.cells.map((c) => ({ e, t: c.text }))) : e.text ? [{ e, t: e.text }] : []));
    if (replace) {
      let n = 0;
      A.mutate('Replace', () => A.pres.slides.forEach((s) => texts(s).forEach(({ t }) => t.paras.forEach((p) => p.runs.forEach((run) => { run.text = run.text.replace(re, () => { n++; return r.r; }); })))));
      GP.toast(n ? `geePresent replaced ${n} occurrence${n > 1 ? 's' : ''}.` : 'The search text was not found.');
    } else {
      const n = A.pres.slides.length;
      for (let k = 0; k < n; k++) {
        const i = (A.cur + (k === 0 ? 0 : k)) % n; const s = A.pres.slides[i];
        const hit = texts(s).find(({ e, t }) => (i !== A.cur || !A.sel.has(e.id) || k > 0) && re.test(GP.plainText(t)));
        re.lastIndex = 0;
        if (hit) { GP.goSlide(i); GP.editor.select([hit.e.id]); return; }
      }
      GP.toast('geePresent has finished searching the presentation. The search item wasn\'t found.');
    }
  };
  P.replaceFonts = async function () {
    const used = new Set(); A.pres.slides.forEach((s) => s.elements.forEach((e) => { e.text?.lvls?.forEach((l) => l?.font && used.add(GP.fontName(l.font, A.pres.theme))); e.text?.paras.forEach((p) => p.runs.forEach((r) => r.font && used.add(GP.fontName(r.font, A.pres.theme)))); }));
    const r = await GP.dialog('Replace Font', `<label class="fl">Replace:<select id="rfA">${[...used].map((f) => `<option>${esc(f)}</option>`).join('')}</select></label><label class="fl">With:<select id="rfB">${GP.FONT_LIST.map((f) => `<option>${f}</option>`).join('')}</select></label>`, [{ label: 'Replace', primary: true, run: (sc) => [$('#rfA', sc).value, $('#rfB', sc).value] }, { label: 'Close', value: null }]);
    if (!r) return;
    A.mutate('Replace Fonts', () => A.pres.slides.forEach((s) => s.elements.forEach((e) => { const fix = (o) => { if (o && GP.fontName(o.font, A.pres.theme) === r[0] && o.font) o.font = r[1]; }; e.text?.lvls?.forEach(fix); e.text?.paras.forEach((p) => p.runs.forEach(fix)); })));
  };
  const ICONS = ['home', 'star', 'favorite', 'person', 'group', 'mail', 'call', 'chat', 'calendar_month', 'schedule', 'search', 'settings', 'lightbulb', 'rocket_launch', 'trending_up', 'bar_chart', 'pie_chart', 'savings', 'payments', 'shopping_cart', 'store', 'work', 'school', 'science', 'biotech', 'psychology', 'eco', 'public', 'language', 'flight', 'directions_car', 'train', 'local_shipping', 'restaurant', 'local_cafe', 'sports_soccer', 'fitness_center', 'medical_services', 'health_and_safety', 'pets', 'music_note', 'movie', 'photo_camera', 'brush', 'palette', 'code', 'terminal', 'cloud', 'database', 'security', 'lock', 'key', 'verified', 'thumb_up', 'check_circle', 'cancel', 'warning', 'info', 'help', 'flag', 'emoji_events', 'military_tech', 'handshake', 'campaign', 'forum', 'share', 'link', 'attach_file', 'description', 'folder', 'inventory_2', 'build', 'construction', 'engineering', 'precision_manufacturing', 'factory', 'apartment', 'location_on', 'map', 'explore', 'wb_sunny', 'water_drop', 'bolt', 'local_fire_department', 'recycling', 'solar_power', 'wind_power', 'battery_charging_full', 'smartphone', 'laptop', 'desktop_windows', 'headphones', 'mic', 'videocam', 'wifi', 'bluetooth', 'router', 'memory', 'smart_toy', 'auto_awesome', 'diamond', 'workspace_premium', 'target', 'timeline', 'account_tree', 'hub', 'groups', 'diversity_3', 'accessibility_new', 'child_care', 'elderly', 'spa', 'self_improvement', 'nightlight', 'celebration', 'cake', 'redeem', 'volunteer_activism'];
  P.iconsDialog = async function () {
    let pick = null;
    await GP.dialog('Insert Icons', `<input id="icSearch" placeholder="Search icons" style="width:100%;margin-bottom:8px"><div class="icon-grid">${ICONS.map((n) => `<button class="icb" data-n="${n}" title="${n.replace(/_/g, ' ')}">${ic(n)}</button>`).join('')}</div>`, [{ label: 'Insert', primary: true, run: () => pick || false }, { label: 'Cancel', value: null }], {
      width: 640, onOpen: (sc) => {
        sc.querySelectorAll('.icb').forEach((b) => { b.onclick = () => { sc.querySelectorAll('.icb').forEach((x) => x.classList.remove('on')); b.classList.add('on'); pick = b.dataset.n; }; b.ondblclick = () => { pick = b.dataset.n; sc.querySelector('.mf .btn.primary').click(); }; });
        sc.querySelector('#icSearch').oninput = (e) => { const q = e.target.value.toLowerCase().replace(/ /g, '_'); sc.querySelectorAll('.icb').forEach((b) => { b.style.display = b.dataset.n.includes(q) ? '' : 'none'; }); };
      },
    });
    if (pick) GP.cmd.insertIcon(pick);
  };
  P.symbolDialog = async function () {
    const chars = '©®™°±×÷≈≠≤≥∞√∑∏∫∂πΩαβγδεθλμσφψω€£¥¢§¶†‡•…‰′″←↑→↓↔⇒⇔★☆♠♣♥♦✓✗☐☑☎✉☀☁☂☺♪♫¼½¾¹²³ÇçĞğİıÖöŞşÜüÄäÅåÆæØøßÉéÈèÊêÑñ';
    let pick = null;
    await GP.dialog('Symbol', `<div class="sym-grid">${[...chars].map((c) => `<button class="symb" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>`, [{ label: 'Insert', primary: true, run: () => pick || false }, { label: 'Cancel', value: null }], { width: 560, onOpen: (sc) => sc.querySelectorAll('.symb').forEach((b) => { b.onclick = () => { sc.querySelectorAll('.symb').forEach((x) => x.classList.remove('on')); b.classList.add('on'); pick = b.dataset.c; }; b.ondblclick = () => { pick = b.dataset.c; sc.querySelector('.mf .btn.primary').click(); }; }) });
    if (pick) GP.cmd.insertSymbol(pick);
  };
  P.equationDialog = async function () {
    const r = await GP.dialog('Equation', '<p class="muted">Type an equation using linear format, e.g. <code>x = (-b ± √(b²-4ac)) / 2a</code>.</p><input id="eqT" style="width:100%;font-family:Cambria Math, serif;font-size:18px" value="a² + b² = c²">', [{ label: 'Insert', primary: true, run: (sc) => $('#eqT', sc).value }, { label: 'Cancel', value: null }]);
    if (!r) return;
    const W = A.pres.width, H = A.pres.height; const el = GP.makeTextBox(W * 0.3, H * 0.42, W * 0.4, r);
    el.text.lvls[0] = { ...el.text.lvls[0], font: 'Cambria Math', size: 28, align: 'ctr', italic: true }; el.name = 'Equation';
    GP.addElement(el, 'Insert Equation');
  };
  P.slideSizeDialog = async function () {
    const r = await GP.dialog('Slide Size', `<label class="fl">Slides sized for:<select id="ssK"><option value="16:9">Widescreen</option><option value="4:3">On-screen Show (4:3)</option><option value="a4">A4 Paper</option><option value="custom">Custom</option></select></label><label class="fl">Width (cm):<input id="ssW" value="${cm(A.pres.width)}"></label><label class="fl">Height (cm):<input id="ssH" value="${cm(A.pres.height)}"></label>`, [{ label: 'OK', primary: true, run: (sc) => ({ k: $('#ssK', sc).value, w: fromCm($('#ssW', sc).value), h: fromCm($('#ssH', sc).value) }) }, { label: 'Cancel', value: null }]);
    if (!r) return;
    if (r.k !== 'custom') GP.cmd.slideSize(r.k);
    else if (r.w > 50 && r.h > 50) A.mutate('Slide Size', () => { const sx = r.w / A.pres.width, sy = r.h / A.pres.height; A.pres.slides.forEach((s) => [...s.elements, ...(s.layoutEls || [])].forEach((e) => { e.x *= sx; e.w *= sx; e.y *= sy; e.h *= sy; })); A.pres.width = r.w; A.pres.height = r.h; });
    requestAnimationFrame(() => GP.editor.fit());
  };
  P.setupShowDialog = async function () {
    const r = await GP.dialog('Set Up Show', `<div class="cph">Show type</div><label class="rad"><input type="radio" name="st" value="speaker" checked> Presented by a speaker (full screen)</label><label class="rad"><input type="radio" name="st" value="kiosk" ${A.pres.showLoop ? 'checked' : ''}> Browsed at a kiosk (full screen)</label>
      <div class="cph">Show options</div><label class="chk"><input type="checkbox" id="suLoop" ${A.pres.showLoop ? 'checked' : ''}> Loop continuously until 'Esc'</label><label class="chk"><input type="checkbox" id="suNoAnim" ${A.pres.noAnim ? 'checked' : ''}> Show without animation</label>
      <div class="cph">Advance slides</div><label class="rad"><input type="radio" name="adv" value="manual" ${A.pres.useTimings === false ? 'checked' : ''}> Manually</label><label class="rad"><input type="radio" name="adv" value="timings" ${A.pres.useTimings !== false ? 'checked' : ''}> Using timings, if present</label>`,
    [{ label: 'OK', primary: true, run: (sc) => ({ loop: $('#suLoop', sc).checked || sc.querySelector('input[name="st"]:checked').value === 'kiosk', noAnim: $('#suNoAnim', sc).checked, timings: sc.querySelector('input[name="adv"]:checked').value === 'timings' }) }, { label: 'Cancel', value: null }]);
    if (r) { A.pres.showLoop = r.loop; A.pres.noAnim = r.noAnim; A.pres.useTimings = r.timings; A.setDirty(); }
  };
  P.customShowsDialog = async function () {
    const r = await GP.dialog('Define Custom Show', `<label class="fl">Slide show name:<input id="csN" value="Custom Show ${(A.pres.customShows || []).length + 1}"></label><div class="cs-list">${A.pres.slides.map((s, i) => `<label class="chk"><input type="checkbox" data-i="${i}" ${A.selSlides.has(i) ? 'checked' : ''}> ${i + 1}. ${esc(GP.plainText(s.elements.find((e) => e.ph && ['title', 'ctrTitle'].includes(e.ph.type))?.text).slice(0, 50) || 'Slide ' + (i + 1))}</label>`).join('')}</div>`,
      [{ label: 'OK', primary: true, run: (sc) => ({ name: $('#csN', sc).value, slides: [...sc.querySelectorAll('[data-i]:checked')].map((c) => +c.dataset.i) }) }, { label: 'Cancel', value: null }]);
    if (r && r.slides.length) { A.pres.customShows = [...(A.pres.customShows || []), r]; A.setDirty(); GP.ribbon.render(); }
  };
  P.zoomDialog = async function () {
    const r = await GP.dialog('Zoom', `${[400, 200, 100, 66, 50, 33].map((z) => `<label class="rad"><input type="radio" name="zz" value="${z}"> ${z}%</label>`).join('')}<label class="rad"><input type="radio" name="zz" value="fit" checked> Fit</label><label class="fl">Percent:<input type="number" id="zP" value="${Math.round(A.zoomVal * 100)}"></label>`, [{ label: 'OK', primary: true, run: (sc) => { const c = sc.querySelector('input[name="zz"]:checked').value; return c === 'fit' && +$('#zP', sc).value === Math.round(A.zoomVal * 100) ? 'fit' : c === 'fit' ? +$('#zP', sc).value / 100 : +c / 100; } }, { label: 'Cancel', value: null }]);
    if (r === 'fit') GP.editor.fit(); else if (r) GP.cmd.zoom(GP.clamp(r, 0.1, 4));
  };
  P.helpDialog = function (topic) {
    GP.dialog('geePresent Help', `<div class="help"><h4>Keyboard shortcuts</h4><table class="keys">${[['Ctrl+N', 'New presentation'], ['Ctrl+O', 'Open'], ['Ctrl+S', 'Save'], ['F12', 'Save As'], ['Ctrl+P', 'Print'], ['Ctrl+M', 'New slide'], ['Ctrl+D', 'Duplicate'], ['Ctrl+Z / Ctrl+Y', 'Undo / Redo'], ['Ctrl+C / X / V', 'Copy / Cut / Paste'], ['Ctrl+A', 'Select all'], ['Ctrl+G / Ctrl+Shift+G', 'Group / Ungroup'], ['Ctrl+B / I / U', 'Bold / Italic / Underline'], ['Ctrl+E / L / R / J', 'Center / Left / Right / Justify'], ['Ctrl+Shift+> / <', 'Grow / shrink font'], ['Tab / Shift+Tab', 'Increase / decrease list level'], ['F5', 'Start slide show'], ['Shift+F5', 'Start from current slide'], ['Arrow keys', 'Nudge (Ctrl for fine)'], ['Shift+drag', 'Constrain / keep proportions'], ['Ctrl+drag', 'Duplicate while dragging'], ['Ctrl+mouse wheel', 'Zoom']].map(([k, d]) => `<tr><td><kbd>${k}</kbd></td><td>${d}</td></tr>`).join('')}</table>
      <h4>During a slide show</h4><table class="keys">${[['N, Space, →, Enter', 'Next animation or slide'], ['P, Backspace, ←', 'Previous'], ['Number + Enter', 'Go to slide'], ['B / W', 'Black / white screen'], ['Ctrl+P / Ctrl+L', 'Pen / laser pointer'], ['E', 'Erase ink'], ['G', 'See all slides'], ['Esc', 'End show']].map(([k, d]) => `<tr><td><kbd>${k}</kbd></td><td>${d}</td></tr>`).join('')}</table>${topic === 'draw' ? '<p>Choose a pen on the Draw tab and drag on the slide. Click the active pen again to change its color and thickness. Ink is saved as freeform shapes so it opens in PowerPoint.</p>' : ''}</div>`, [{ label: 'Close', primary: true }], { width: 620 });
  };
  P.aboutDialog = () => GP.dialog('About geePresent', `<div style="display:flex;gap:16px;align-items:center"><img src="logo.png" width="64"><div><b style="font-size:18px">geePresent 1.0</b><p class="muted">A presentation editor that opens, edits, presents and saves PowerPoint (.pptx) files.</p></div></div>`);
  P.spelling = function () {
    const words = new Set();
    A.pres.slides.forEach((s) => s.elements.forEach((e) => GP.plainText(e.text).split(/\s+/).forEach((w) => words.add(w))));
    GP.toast('Spelling is checked as you type. Right-click a word underlined in red to see suggestions.', 5000);
  };
  P.ruler = function () {
    let r = $('#ruler');
    if (!A.ruler) { r?.remove(); $('#vruler')?.remove(); return; }
    if (!r) { r = document.createElement('div'); r.id = 'ruler'; $('#canvasWrap').prepend(r); }
    const W = A.pres.width; const cms = Math.floor(W / 72 * 2.54);
    r.innerHTML = Array.from({ length: cms + 1 }, (_, i) => `<i style="left:${(i / 2.54) * 72 * A.zoomVal * 4 / 3}px">${Math.abs(i - Math.floor(cms / 2))}</i>`).join('');
    r.style.width = `${W * A.zoomVal * 4 / 3}px`;
    r.style.marginLeft = `${$('#canvas').offsetLeft}px`;
  };

  // ---------------------------------------------------------------- misc commands
  GP.cmd.insertLink = async (action) => {
    const el = one();
    const cur = el?.link || '';
    const html = `${action ? '<div class="cph">Action on click</div>' : ''}<label class="fl">Address:<input id="lkU" value="${esc(cur)}" placeholder="https://"></label><label class="fl">Or link to a slide:<select id="lkS"><option value="">—</option>${A.pres.slides.map((s, i) => `<option value="#slide${i + 1}">Slide ${i + 1}</option>`).join('')}</select></label>`;
    const r = await GP.dialog(action ? 'Action Settings' : 'Insert Hyperlink', html, [{ label: 'OK', primary: true, run: (sc) => $('#lkS', sc).value || $('#lkU', sc).value.trim() }, { label: 'Remove Link', value: '' }, { label: 'Cancel', value: null }]);
    if (r == null) return;
    const url = r && !/^(https?:|mailto:|#)/.test(r) ? `https://${r}` : r;
    if (A.editing) { GP.editor.textCmd('link', url); return; }
    GP.cmd.setProp('Link', (e) => { e.link = url || undefined; });
  };
  GP.cmd.formatPainter = () => {
    const el = one(); if (!el) return;
    const fp = { fill: GP.clone(el.fill), line: GP.clone(el.line), effects: GP.clone(el.effects), lvls: el.text ? GP.clone(el.text.lvls) : null, run: el.text?.paras[0]?.runs[0] ? (({ text, ...r }) => r)(el.text.paras[0].runs[0]) : null };
    A.painter = fp; GP.toast('Click an object to apply the formatting.'); GP.ribbon.update();
    const h = (e) => {
      const n = e.target.closest('#canvas .el:not(.decor)'); document.removeEventListener('mouseup', h, true); A.painter = null;
      if (!n) { GP.ribbon.update(); return; }
      setTimeout(() => A.mutate('Format Painter', () => { const t = A.el(n.dataset.id); if (!t) return; if (t.type === 'shape') { t.fill = GP.clone(fp.fill); t.line = GP.clone(fp.line); } t.effects = GP.clone(fp.effects); if (t.text && fp.lvls) { t.text.lvls = GP.clone(fp.lvls); t.text.paras.forEach((p) => { p.runs = p.runs.map((r) => ({ text: r.text, ...(fp.run || {}) })); }); } }), 10);
    };
    setTimeout(() => document.addEventListener('mouseup', h, true), 0);
  };
  GP.cmd.animPainter = () => {
    const s = A.slide(); const a = (s.animations || []).find((x) => x.id === A.selAnim) || (s.animations || []).find((x) => A.sel.has(x.elId)); if (!a) return;
    A.animPainter = a; GP.toast('Click an object to copy the animation to it.');
    const h = (e) => {
      document.removeEventListener('mouseup', h, true); const n = e.target.closest('#canvas .el:not(.decor)'); A.animPainter = null;
      if (n) setTimeout(() => A.mutate('Animation Painter', () => { A.slide().animations.push({ ...GP.clone(a), id: GP.uid('a'), elId: n.dataset.id }); }), 10);
    };
    setTimeout(() => document.addEventListener('mouseup', h, true), 0);
  };
  GP.cmd.changePicture = async () => {
    const el = one(); if (!el || el.type !== 'image') return;
    const url = await pickImage(); if (!url) return;
    A.mutate('Change Picture', () => { el.mediaId = GP.addMedia(A.pres, url); delete el.crop; });
  };
  GP.cmd.savePicture = () => {
    const el = one(); if (!el?.mediaId) return;
    const m = A.pres.media[el.mediaId]; const a = document.createElement('a'); a.href = m.url; a.download = `${el.name || 'Picture'}.${(m.mime.split('/')[1] || 'png').replace('jpeg', 'jpg').replace('svg+xml', 'svg')}`; a.click();
  };
  GP.cmd.cropMode = () => { const el = one(); if (!el || el.type !== 'image') return; A.paneSection = 'picture'; P.open('format', 'picture'); GP.toast('Adjust the crop values in the Format Picture pane.'); };
  GP.cmd.cropAspect = (ratio) => GP.cmd.setProp('Crop', (el) => {
    if (el.type !== 'image') return;
    const img = new Image(); img.src = GP.mediaUrl(A.pres, el.mediaId);
    const iw = img.naturalWidth || el.w, ih = img.naturalHeight || el.h; const ir = iw / ih;
    el.crop = ir > ratio ? { l: (1 - ratio / ir) / 2, r: (1 - ratio / ir) / 2, t: 0, b: 0 } : { t: (1 - ir / ratio) / 2, b: (1 - ir / ratio) / 2, l: 0, r: 0 };
    el.h = el.w / ratio;
  });
  // tables
  const curCell = () => { const s = getSelection(); const td = s.anchorNode?.parentElement?.closest?.('td'); return td ? { r: +td.dataset.r, c: +td.dataset.c } : { r: 0, c: 0 }; };
  GP.cmd.tableOp = (op) => {
    const el = one(); if (!el?.table) return;
    const pos = curCell(); if (A.editing) GP.editor.commitText();
    A.mutate('Table', () => {
      const t = el.table; const mk = () => ({ text: { lvls: [], paras: [{ runs: [] }] } });
      if (op === 'rowAbove' || op === 'rowBelow') { const at = pos.r + (op === 'rowBelow' ? 1 : 0); t.rows.splice(at, 0, { h: t.rows[pos.r].h, cells: t.cols.map(mk) }); el.h += t.rows[pos.r].h; }
      if (op === 'colLeft' || op === 'colRight') { const at = pos.c + (op === 'colRight' ? 1 : 0); const w = t.cols[pos.c]; t.cols.splice(at, 0, w); t.rows.forEach((r) => r.cells.splice(at, 0, mk())); el.w += w; }
      if (op === 'delRow' && t.rows.length > 1) { el.h -= t.rows[pos.r].h; t.rows.splice(pos.r, 1); }
      if (op === 'delCol' && t.cols.length > 1) { el.w -= t.cols[pos.c]; t.cols.splice(pos.c, 1); t.rows.forEach((r) => r.cells.splice(pos.c, 1)); }
      if (op === 'distRows') { const h = el.h / t.rows.length; t.rows.forEach((r) => { r.h = h; }); }
      if (op === 'distCols') { const w = el.w / t.cols.length; t.cols = t.cols.map(() => w); }
    });
  };
  GP.cmd.tableShade = (c) => GP.cmd.setProp('Shading', (el) => { if (!el.table) return; const pos = curCell(); const cells = A.editing ? [el.table.rows[pos.r].cells[pos.c]] : el.table.rows.flatMap((r) => r.cells); cells.forEach((cell) => { cell.fill = c ? { type: 'solid', color: c } : null; }); });
  GP.cmd.tableBorders = (how) => GP.cmd.setProp('Borders', (el) => {
    if (!el.table) return; const t = el.table; const ln = how === 'none' ? null : { width: 1, color: { s: 'tx1' } };
    t.rows.forEach((r, ri) => r.cells.forEach((c, ci) => {
      c.borders = c.borders || {};
      const outer = { t: ri === 0, b: ri === t.rows.length - 1, l: ci === 0, r: ci === r.cells.length - 1 };
      ['t', 'b', 'l', 'r'].forEach((s) => {
        if (how === 'none' || how === 'all') c.borders[s] = ln;
        else if (how === 'out' && outer[s]) c.borders[s] = ln;
        else if (how === 'in' && !outer[s]) c.borders[s] = ln;
        else if (how === s && outer[s]) c.borders[s] = ln;
      });
    }));
  });
  GP.cmd.tableAnchor = (v) => GP.cmd.setProp('Cell Alignment', (el) => { el.table?.rows.forEach((r) => r.cells.forEach((c) => { c.anchor = v; })); });
  // smart art: builds editable shapes
  GP.cmd.smartArt = (kind) => {
    const W = A.pres.width, H = A.pres.height; const g = GP.uid('g'); const els = [];
    const box = (x, y, w, h, text, geom = 'roundRect', acc = 'accent1') => { const e = GP.makeShape(geom, x, y, w, h); e.text = GP.textFromString(text, 'shape'); e.text.anchor = 'ctr'; e.text.lvls[0].size = 20; e.fill = { type: 'solid', color: { s: acc } }; e.line = { width: 1.5, color: { s: 'bg1' } }; e.group = g; els.push(e); return e; };
    if (kind === 'process') { [0, 1, 2].forEach((i) => { box(W * 0.08 + i * W * 0.3, H * 0.4, W * 0.22, H * 0.2, 'Text'); if (i < 2) { const a = GP.makeShape('rightArrow', W * 0.31 + i * W * 0.3, H * 0.46, W * 0.06, H * 0.08); a.fill = { type: 'solid', color: { s: 'accent1', mods: { lumMod: 0.6, lumOff: 0.4 } } }; a.line = null; delete a.text; a.group = g; els.push(a); } }); }
    else if (kind === 'cycle') { [0, 1, 2, 3, 4].forEach((i) => { const ang = -Math.PI / 2 + i * 2 * Math.PI / 5; box(W / 2 + Math.cos(ang) * H * 0.3 - 55, H / 2 + Math.sin(ang) * H * 0.3 - 35, 110, 70, 'Text', 'ellipse'); }); }
    else if (kind === 'hierarchy') { box(W * 0.4, H * 0.18, W * 0.2, H * 0.14, 'Text'); [0, 1, 2].forEach((i) => box(W * 0.12 + i * W * 0.28, H * 0.5, W * 0.2, H * 0.14, 'Text', 'roundRect', 'accent2')); }
    else if (kind === 'venn') { [0, 1, 2].forEach((i) => { const e = box(W * 0.32 + (i % 2) * W * 0.14 - (i === 2 ? W * 0.07 : 0), H * 0.18 + (i === 2 ? H * 0.28 : 0), W * 0.24, W * 0.24, 'Text', 'ellipse', `accent${i + 1}`); e.fill.color.mods = { alpha: 0.55 }; }); }
    else if (kind === 'list') { [0, 1, 2].forEach((i) => box(W * 0.15, H * 0.2 + i * H * 0.22, W * 0.7, H * 0.16, 'Text', 'rect')); }
    else if (kind === 'pyramid') { [0, 1, 2].forEach((i) => { const e = box(W * 0.5 - (i + 1) * W * 0.1, H * 0.15 + i * H * 0.24, (i + 1) * W * 0.2, H * 0.22, 'Text', 'trapezoid', `accent${i + 1}`); if (i === 0) e.geom = 'triangle'; }); }
    A.mutate('Insert SmartArt', () => { A.slide().elements.push(...els); A.sel = new Set(els.map((e) => e.id)); });
  };
  GP.cmd.summaryZoom = () => {
    const W = A.pres.width, H = A.pres.height; const n = Math.min(A.pres.slides.length, 6);
    GP.cmd.newSlide('titleOnly');
    A.mutate('Summary Zoom', () => {
      const s = A.slide(); const tt = s.elements.find((e) => e.ph); if (tt) tt.text.paras = [{ runs: [{ text: 'Summary' }] }];
      for (let i = 0; i < n; i++) {
        const src = A.pres.slides[i === A.cur ? i + 1 : i]; if (!src || src === s) continue;
        const cols = 3, w = W * 0.26, h = w * H / W;
        s.elements.push({ id: GP.uid(), type: 'shape', geom: 'rect', name: `Slide Zoom ${i + 1}`, x: W * 0.08 + (i % cols) * (w + W * 0.03), y: H * 0.3 + Math.floor(i / cols) * (h + H * 0.04), w, h, rot: 0, fill: { type: 'solid', color: { s: 'bg2' } }, line: { width: 1, color: { s: 'tx1', mods: { tint: 0.5 } } }, link: `#slide${i + 1}`, text: GP.textFromString(GP.plainText(src.elements.find((e) => e.ph)?.text).slice(0, 40) || `Slide ${i + 1}`, 'other') });
      }
    });
  };
  GP.cmd.slideZoom = GP.cmd.summaryZoom;
  GP.cmd.reuseSlides = async () => {
    const f = window.host?.openDialog ? await window.host.openDialog() : await new Promise((res) => { const i = $('#fileInput'); i.onchange = async () => { const file = i.files[0]; i.value = ''; i.onchange = null; res(file ? { data: await file.arrayBuffer(), name: file.name } : null); }; i.click(); });
    if (!f) return;
    GP.busy('Reading slides...');
    try {
      const other = await GP.importPptx(f.data, f.name);
      A.mutate('Reuse Slides', () => { Object.assign(A.pres.media, other.media); A.pres.slides.splice(A.cur + 1, 0, ...other.slides); });
      GP.toast(`Inserted ${other.slides.length} slides from ${f.name}`);
    } catch (e) { GP.toast(`Couldn't read ${f.name}: ${e.message}`); } finally { GP.busy(false); }
  };
  GP.cmd.browseTheme = async () => {
    const f = window.host?.openDialog ? await window.host.openDialog() : null; if (!f) return;
    const other = await GP.importPptx(f.data, f.name);
    A.mutate('Apply Theme', () => { A.pres.theme = other.theme; A.pres.themeId = 'imported'; const ref = other.slides[0]; A.pres.slides.forEach((s) => { s.layoutEls = ref?.layoutEls || []; s.layoutBg = ref?.layoutBg; }); Object.assign(A.pres.media, other.media); });
  };
  GP.cmd.photoAlbum = async () => {
    const files = window.host?.pickMedia ? await window.host.pickMedia('image') : [];
    if (!files.length) return;
    A.mutate('Photo Album', () => {
      const W = A.pres.width, H = A.pres.height;
      const title = GP.newSlide(A.pres, 'title'); title.elements[0].text.paras = [{ runs: [{ text: 'Photo Album' }] }]; A.pres.slides.push(title);
      files.forEach((f) => {
        const s = GP.newSlide(A.pres, 'blank'); s.bg = { type: 'solid', color: '#000000' };
        const id = GP.addMedia(A.pres, GP.bufToDataUrl(f.data, GP.MIME[f.ext] || 'image/png'));
        s.elements.push({ id: GP.uid(), type: 'image', name: f.name, x: W * 0.1, y: H * 0.08, w: W * 0.8, h: H * 0.84, rot: 0, mediaId: id });
        A.pres.slides.push(s);
      });
      A.cur = A.pres.slides.length - files.length - 1;
    });
  };
  GP.cmd.pasteImageFromClipboard = async () => {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) { const type = it.types.find((t) => t.startsWith('image/')); if (type) { const blob = await it.getType(type); await GP.insertImageData(await GP.readAsDataUrl(blob), type, 'Picture'); return; } }
      GP.toast('There is no picture on the clipboard.');
    } catch { GP.toast('There is no picture on the clipboard.'); }
  };
  GP.cmd.screenshot = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const v = document.createElement('video'); v.srcObject = stream; await v.play();
      const cv = document.createElement('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight; cv.getContext('2d').drawImage(v, 0, 0);
      stream.getTracks().forEach((t) => t.stop());
      await GP.insertImageData(cv.toDataURL('image/png'), 'image/png', 'Screenshot');
    } catch { GP.toast('Screen capture was cancelled or is not available.'); }
  };
  GP.cmd.screenRecording = async () => {
    let stream;
    try { stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }); } catch { GP.toast('Screen recording was cancelled or is not available.'); return; }
    const rec = new MediaRecorder(stream, { mimeType: 'video/webm' }); const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = async () => { const blob = new Blob(chunks, { type: 'video/webm' }); const url = await GP.readAsDataUrl(blob); const W = A.pres.width, H = A.pres.height; GP.addElement({ id: GP.uid(), type: 'media', kind: 'video', name: 'Screen Recording', x: W * 0.15, y: H * 0.15, w: W * 0.7, h: H * 0.7, rot: 0, mediaId: GP.addMedia(A.pres, url, 'video/webm') }, 'Screen Recording'); };
    stream.getVideoTracks()[0].onended = () => rec.stop();
    rec.start();
    GP.toast('Recording... stop sharing to finish.', 4000);
  };
  GP.cmd.dictate = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { GP.toast('Dictation needs speech recognition, which is not available on this system.'); return; }
    if (GP.dictating) { GP.dictating.stop(); GP.dictating = null; GP.ribbon.update(); return; }
    const r = new SR(); r.lang = navigator.language; r.continuous = true; r.interimResults = false;
    r.onresult = (e) => { const t = [...e.results].slice(e.resultIndex).map((x) => x[0].transcript).join(' '); if (A.editing) document.execCommand('insertText', false, t + ' '); };
    r.onerror = () => { GP.toast('Dictation is not available right now.'); GP.dictating = null; GP.ribbon.update(); };
    r.onend = () => { GP.dictating = null; GP.ribbon.update(); };
    try { r.start(); GP.dictating = r; GP.ribbon.update(); GP.toast('Listening... click inside a text box and speak.'); } catch { GP.toast('Dictation could not start.'); }
  };
  GP.cmd.inkToShape = () => {
    const inks = A.selected().filter((e) => e.ink).length ? A.selected().filter((e) => e.ink) : A.slide().elements.filter((e) => e.ink);
    if (!inks.length) { GP.toast('Draw something with a pen first, then use Ink to Shape.'); return; }
    A.mutate('Ink to Shape', () => inks.forEach((e) => {
      const pts = e.cust[0].cmds.flatMap((c) => c.pts || []);
      const w = e.cust[0].w || 1, h = e.cust[0].h || 1;
      const first = pts[0], last = pts[pts.length - 1];
      const closed = Math.hypot((first[0] - last[0]) / w, (first[1] - last[1]) / h) < 0.25;
      const ar = e.w / Math.max(e.h, 1);
      let geom = 'line';
      if (closed) {
        const area = pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + (p[0] * q[1] - q[0] * p[1]); }, 0) / 2 / (w * h);
        const ratio = Math.abs(area);
        geom = ratio > 0.72 ? 'rect' : ratio > 0.62 ? 'ellipse' : 'triangle';
      }
      const color = e.line.color;
      Object.assign(e, { geom: geom === 'line' ? 'line' : geom, cust: undefined, ink: false, fill: geom === 'line' ? null : null, line: { width: Math.max(e.line.width, 1.5), color }, name: GP.shapeName(geom) });
      delete e.cust;
      if (geom === 'line') { e.flipV = (last[1] < first[1]) !== (last[0] < first[0]); if (Math.abs(ar) > 6) { e.h = 0; } }
    }));
  };
  GP.cmd.inkReplay = async () => {
    const nodes = [...$$('#canvas .el')].filter((n) => n._model?.ink);
    if (!nodes.length) { GP.toast('There is no ink on this slide.'); return; }
    nodes.forEach((n) => { n.style.visibility = 'hidden'; });
    for (const n of nodes) {
      n.style.visibility = 'visible';
      const p = n.querySelector('path'); const L = p.getTotalLength();
      p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
      await p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: Math.min(1500, 200 + L * 2), fill: 'forwards' }).finished;
      p.style.strokeDasharray = ''; p.style.strokeDashoffset = '';
    }
  };
})(window.GP);
