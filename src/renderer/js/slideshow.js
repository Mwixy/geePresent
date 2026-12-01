'use strict';
/* geePresent — Slide Show mode */
(function (GP) {
  GP.SlideShow = class {
    constructor(pres, opts = {}) {
      this.pres = pres; this.opts = opts;
      this.order = pres.slides.map((s, i) => i).filter((i) => !pres.slides[i].hidden || i === opts.start);
      if (opts.custom) this.order = opts.custom;
      this.pos = Math.max(0, this.order.indexOf(opts.start ?? this.order[0]));
      if (this.pos < 0) this.pos = 0;
      this.step = 0; this.busy = false; this.ended = false; this.timings = opts.rehearse ? [] : null;
      this.build();
    }
    build() {
      const o = document.createElement('div');
      o.className = 'show-overlay';
      o.innerHTML = `<div class="show-stage"></div><canvas class="show-ink"></canvas>
        <div class="show-bar"><button data-a="prev" title="Previous"><span class="ms">arrow_back</span></button><button data-a="next" title="Next"><span class="ms">arrow_forward</span></button>
        <button data-a="pen" title="Pen"><span class="ms">edit</span></button><button data-a="laser" title="Laser pointer"><span class="ms">radio_button_checked</span></button><button data-a="all" title="See all slides"><span class="ms">grid_view</span></button><button data-a="end" title="End show"><span class="ms">close</span></button></div>
        ${this.timings ? '<div class="rehearse"><span class="t1">0:00</span><span class="t2">0:00:00</span><button data-a="pause"><span class="ms">pause</span></button></div>' : ''}
        <div class="show-num"></div><div class="laser hidden"></div>`;
      document.body.appendChild(o);
      this.root = o; this.stage = o.querySelector('.show-stage');
      this.ink = o.querySelector('.show-ink'); this.inkCtx = this.ink.getContext('2d');
      this.resize = () => this.layout(); window.addEventListener('resize', this.resize);
      this.key = (e) => this.onKey(e); document.addEventListener('keydown', this.key, true);
      o.addEventListener('click', (e) => {
        const b = e.target.closest('[data-a]');
        if (b) { e.stopPropagation(); this.action(b.dataset.a); return; }
        if (this.tool) return;
        const ln = e.target.closest('[data-link]');
        if (ln) { const url = ln.dataset.link; if (/^https?:/.test(url)) window.host?.openExternal ? window.host.openExternal(url) : window.open(url); return; }
        if (e.target.closest('video,audio')) return;
        if (this.ended) { this.end(); return; }
        if (this.overview) return;
        const tr = this.cur()?.transition;
        if (tr?.advanceOnClick === false && this.step >= this.steps.length) return;
        this.next();
      });
      o.addEventListener('contextmenu', (e) => { e.preventDefault(); this.prev(); });
      o.addEventListener('mousemove', (e) => {
        o.classList.add('show-cursor'); clearTimeout(this.cursorT); this.cursorT = setTimeout(() => o.classList.remove('show-cursor'), 2500);
        if (this.tool === 'laser') { const l = o.querySelector('.laser'); l.style.left = e.clientX + 'px'; l.style.top = e.clientY + 'px'; }
        if (this.tool === 'pen' && this.drawing) { this.inkCtx.lineTo(e.clientX * devicePixelRatio, e.clientY * devicePixelRatio); this.inkCtx.stroke(); }
      });
      o.addEventListener('mousedown', (e) => { if (this.tool === 'pen' && !e.target.closest('.show-bar')) { this.drawing = true; this.inkCtx.beginPath(); this.inkCtx.moveTo(e.clientX * devicePixelRatio, e.clientY * devicePixelRatio); } });
      o.addEventListener('mouseup', () => { this.drawing = false; });
      if (window.host?.fullscreen) window.host.fullscreen(true); else o.requestFullscreen?.().catch(() => {});
      this.layout();
      this.show(this.pos, null);
      if (this.timings) { this.t0 = performance.now(); this.slideT0 = this.t0; this.timer = setInterval(() => this.tick(), 250); }
    }
    layout() {
      const W = window.innerWidth, H = window.innerHeight;
      this.scale = Math.min(W / (this.pres.width * 4 / 3), H / (this.pres.height * 4 / 3));
      const w = this.pres.width * 4 / 3 * this.scale, h = this.pres.height * 4 / 3 * this.scale;
      Object.assign(this.stage.style, { width: `${w}px`, height: `${h}px`, left: `${(W - w) / 2}px`, top: `${(H - h) / 2}px` });
      this.stage.querySelectorAll('.slide').forEach((s) => { s.style.transform = `scale(${this.scale})`; });
      this.ink.width = W * devicePixelRatio; this.ink.height = H * devicePixelRatio;
      Object.assign(this.inkCtx, { strokeStyle: '#e81123', lineWidth: 3 * devicePixelRatio, lineCap: 'round', lineJoin: 'round' });
    }
    cur() { return this.pres.slides[this.order[this.pos]]; }
    render(i) {
      const slide = this.pres.slides[this.order[i]];
      const n = GP.renderSlide(this.pres, slide, { mode: 'show', slideNum: this.order[i] + 1 });
      n.style.transform = `scale(${this.scale})`; n.style.transformOrigin = '0 0'; n.style.position = 'absolute'; n.style.left = '0'; n.style.top = '0';
      n.querySelectorAll('.el').forEach((node) => { node._model = slide.elements.find((e) => e.id === node.dataset.id); });
      const layer = document.createElement('div'); layer.className = 'tr-layer'; layer.appendChild(n);
      return layer;
    }
    async show(i, dirFwd, skipTransition) {
      if (this.timings && this.slideT0 && this.node) this.timings[this.order[this.pos]] = (performance.now() - this.slideT0) / 1000;
      clearTimeout(this.autoT);
      const prevNode = this.node; const prevSlide = prevNode ? this.cur() : null;
      this.pos = i; const slide = this.cur();
      const n = this.render(i);
      GP.prepareAnimations(n, slide);
      this.stage.appendChild(n);
      GP.fitText(n);
      this.node = n; this.steps = GP.animSteps(slide.animations); this.step = 0;
      this.root.querySelector('.show-num').textContent = `${this.order[i] + 1} / ${this.pres.slides.length}`;
      this.inkCtx.clearRect(0, 0, this.ink.width, this.ink.height);
      this.busy = true;
      try {
        if (prevNode && !skipTransition) await GP.playTransition(this.stage, prevNode, n, dirFwd === false ? null : slide.transition, { pres: this.pres, fromSlide: prevSlide, toSlide: slide });
        else if (!prevNode && slide.transition && slide.transition.type !== 'none' && !skipTransition) await GP.playTransition(this.stage, null, n, slide.transition, {});
      } catch (e) { console.warn(e); }
      prevNode?.remove();
      this.busy = false;
      if (this.timings) this.slideT0 = performance.now();
      n.querySelectorAll('video[autoplay], video').forEach((v) => { if (v.closest('.el')?._model?.autoplay) v.play().catch(() => {}); });
      // auto-play steps that start "with/after previous" on the first animation
      if (this.steps[0]?.auto) this.runStep();
      this.scheduleAuto();
    }
    scheduleAuto() {
      const tr = this.cur()?.transition;
      if (this.opts.loop || tr?.advanceAfter != null) {
        const t = tr?.advanceAfter ?? 5;
        if (this.step >= this.steps.length && this.opts.useTimings !== false && tr?.advanceAfter != null) this.autoT = setTimeout(() => this.next(), t * 1000);
      }
    }
    async runStep() {
      const st = this.steps[this.step++]; if (!st) return;
      this.busy = true;
      await GP.playStep(this.node, this.cur(), st, this.pres);
      this.busy = false;
      if (this.steps[this.step]?.auto) this.runStep();
      else this.scheduleAuto();
    }
    next() {
      if (this.busy) { this.stage.getAnimations({ subtree: true }).forEach((a) => { try { a.finish(); } catch { /* */ } }); return; }
      if (this.ended) { this.end(); return; }
      if (this.step < this.steps.length) { this.runStep(); return; }
      if (this.pos < this.order.length - 1) this.show(this.pos + 1, true);
      else if (this.opts.loop) this.show(0, true);
      else this.showEnd();
    }
    prev() {
      if (this.ended) { this.ended = false; this.root.querySelector('.show-end')?.remove(); return; }
      if (this.pos > 0) this.show(this.pos - 1, false, true);
    }
    showEnd() {
      if (this.timings) { this.timings[this.order[this.pos]] = (performance.now() - this.slideT0) / 1000; this.finishRehearsal(); return; }
      this.ended = true;
      const e = document.createElement('div'); e.className = 'show-end'; e.textContent = 'End of slide show, click to exit.';
      this.root.appendChild(e);
    }
    finishRehearsal() {
      const total = (performance.now() - this.t0) / 1000;
      const keep = confirm(`The total time for the slide show was ${fmt(total)}. Do you want to save the new slide timings to use them when you view the slide show?`);
      if (keep) { this.opts.onTimings?.(this.timings); }
      this.end();
    }
    tick() {
      const now = performance.now();
      const r = this.root.querySelector('.rehearse'); if (!r) return;
      r.querySelector('.t1').textContent = fmt((now - this.slideT0) / 1000).slice(-4);
      r.querySelector('.t2').textContent = fmt((now - this.t0) / 1000);
    }
    goto(i) { const p = this.order.indexOf(i); if (p >= 0) this.show(p, true, true); }
    action(a) {
      if (a === 'prev') this.prev();
      else if (a === 'next') this.next();
      else if (a === 'end') this.end();
      else if (a === 'pen') this.setTool(this.tool === 'pen' ? null : 'pen');
      else if (a === 'laser') this.setTool(this.tool === 'laser' ? null : 'laser');
      else if (a === 'all') this.toggleOverview();
    }
    setTool(t) {
      this.tool = t;
      this.root.classList.toggle('tool-pen', t === 'pen');
      this.root.querySelector('.laser').classList.toggle('hidden', t !== 'laser');
      this.root.classList.toggle('tool-laser', t === 'laser');
    }
    toggleOverview() {
      if (this.overview) { this.overview.remove(); this.overview = null; return; }
      const ov = document.createElement('div'); ov.className = 'show-overview';
      this.pres.slides.forEach((s, i) => {
        const t = GP.thumb(this.pres, s, 260); t.dataset.i = i; t.title = `Slide ${i + 1}`;
        const wrap = document.createElement('div'); wrap.className = 'ov-item'; wrap.appendChild(t); wrap.insertAdjacentHTML('beforeend', `<div>${i + 1}</div>`);
        wrap.onclick = (e) => { e.stopPropagation(); this.toggleOverview(); this.goto(i); };
        ov.appendChild(wrap);
      });
      this.root.appendChild(ov); this.overview = ov;
    }
    onKey(e) {
      e.stopPropagation();
      const k = e.key;
      if (this.numBuf != null && /^\d$/.test(k)) { this.numBuf += k; return; }
      if (/^\d$/.test(k)) { this.numBuf = k; clearTimeout(this.numT); this.numT = setTimeout(() => { this.numBuf = null; }, 1500); return; }
      if (k === 'Enter' && this.numBuf) { const n = Number(this.numBuf) - 1; this.numBuf = null; this.goto(n); e.preventDefault(); return; }
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n', 'N'].includes(k)) { e.preventDefault(); this.next(); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p', 'P'].includes(k)) { e.preventDefault(); this.prev(); }
      else if (k === 'Escape' || k === '-') { e.preventDefault(); if (this.overview) this.toggleOverview(); else if (this.tool) this.setTool(null); else this.end(); }
      else if (k === 'Home') this.show(0, true, true);
      else if (k === 'End') this.show(this.order.length - 1, true, true);
      else if (k === 'b' || k === 'B' || k === '.') this.blank('#000');
      else if (k === 'w' || k === 'W' || k === ',') this.blank('#fff');
      else if ((k === 'p' || k === 'P') && e.ctrlKey) this.setTool('pen');
      else if ((k === 'l' || k === 'L') && e.ctrlKey) this.setTool('laser');
      else if (k === 'e' || k === 'E') this.inkCtx.clearRect(0, 0, this.ink.width, this.ink.height);
      else if (k === 'g' || k === 'G') this.toggleOverview();
    }
    blank(c) {
      const b = this.root.querySelector('.show-blank');
      if (b) { b.remove(); return; }
      const d = document.createElement('div'); d.className = 'show-blank'; d.style.background = c; d.onclick = (e) => { e.stopPropagation(); d.remove(); };
      this.root.appendChild(d);
    }
    end() {
      clearTimeout(this.autoT); clearInterval(this.timer);
      document.removeEventListener('keydown', this.key, true);
      window.removeEventListener('resize', this.resize);
      this.root.querySelectorAll('video,audio').forEach((m) => m.pause());
      this.root.remove();
      if (window.host?.fullscreen) window.host.fullscreen(false); else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      this.opts.onEnd?.(this.order[this.pos]);
    }
  };
  function fmt(s) { s = Math.round(s); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }

  // preview a transition in a given container (Transitions > Preview)
  GP.previewTransition = async function (container, pres, idx) {
    const slide = pres.slides[idx]; const prev = pres.slides[idx - 1];
    const box = container.getBoundingClientRect();
    const stage = document.createElement('div'); stage.className = 'preview-stage';
    Object.assign(stage.style, { position: 'fixed', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, zIndex: 50, overflow: 'hidden', background: '#000' });
    document.body.appendChild(stage);
    const scale = box.width / (pres.width * 4 / 3);
    const mk = (s) => {
      const n = GP.renderSlide(pres, s, { mode: 'show' }); Object.assign(n.style, { position: 'absolute', left: 0, top: 0, transform: `scale(${scale})`, transformOrigin: '0 0' });
      n.querySelectorAll('.el').forEach((node) => { node._model = s.elements.find((e) => e.id === node.dataset.id); });
      const layer = document.createElement('div'); layer.className = 'tr-layer'; layer.appendChild(n); stage.appendChild(layer); GP.fitText(n); return layer;
    };
    const a = prev ? mk(prev) : null; const b = mk(slide);
    GP.prepareAnimations(b, slide);
    try { await GP.playTransition(stage, a, b, slide.transition || { type: 'fade' }, { pres, fromSlide: prev, toSlide: slide }); } catch { /* */ }
    a?.remove();
    for (const st of GP.animSteps(slide.animations)) await GP.playStep(b, slide, st, pres);
    setTimeout(() => stage.remove(), 400);
  };
})(window.GP);
