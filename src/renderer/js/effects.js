'use strict';
/* geePresent — slide transitions & object animations (Web Animations API) */
(function (GP) {
  const ease = 'cubic-bezier(.4,0,.2,1)';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const done = (anims) => Promise.all(anims.map((a) => a.finished.catch(() => {})));

  // ---------------------------------------------------------------- catalogue (for the ribbon galleries)
  GP.TRANSITIONS = {
    Subtle: [['none', 'None'], ['morph', 'Morph'], ['fade', 'Fade'], ['push', 'Push'], ['wipe', 'Wipe'], ['split', 'Split'], ['reveal', 'Reveal'], ['cut', 'Cut'], ['randomBars', 'Random Bars'], ['shape', 'Shape'], ['uncover', 'Uncover'], ['cover', 'Cover'], ['flash', 'Flash']],
    Exciting: [['fallOver', 'Fall Over'], ['drape', 'Drape'], ['curtains', 'Curtains'], ['wind', 'Wind'], ['prestige', 'Prestige'], ['fracture', 'Fracture'], ['crush', 'Crush'], ['peelOff', 'Peel Off'], ['pageCurl', 'Page Curl'], ['airplane', 'Airplane'], ['origami', 'Origami'], ['dissolve', 'Dissolve'], ['checkerboard', 'Checkerboard'], ['blinds', 'Blinds'], ['clock', 'Clock'], ['ripple', 'Ripple'], ['honeycomb', 'Honeycomb'],
      ['glitter', 'Glitter'], ['vortex', 'Vortex'], ['shred', 'Shred'], ['switch', 'Switch'], ['flip', 'Flip'], ['gallery', 'Gallery'], ['cube', 'Cube'], ['doors', 'Doors'], ['box', 'Box'], ['comb', 'Comb'], ['zoom', 'Zoom'], ['random', 'Random']],
    'Dynamic Content': [['pan', 'Pan'], ['ferris', 'Ferris Wheel'], ['conveyor', 'Conveyor'], ['rotate', 'Rotate'], ['window', 'Window'], ['orbit', 'Orbit'], ['flythrough', 'Fly Through']],
  };
  GP.TRANSITION_OPTIONS = {
    push: [['u', 'From Bottom'], ['l', 'From Right'], ['d', 'From Top'], ['r', 'From Left']], wipe: [['l', 'From Right'], ['u', 'From Bottom'], ['r', 'From Left'], ['d', 'From Top']], cover: [['l', 'From Right'], ['u', 'From Bottom'], ['r', 'From Left'], ['d', 'From Top']], uncover: [['l', 'From Right'], ['u', 'From Bottom'], ['r', 'From Left'], ['d', 'From Top']], pan: [['u', 'From Bottom'], ['d', 'From Top'], ['l', 'From Right'], ['r', 'From Left']],
    split: [['vout', 'Vertical Out'], ['vin', 'Vertical In'], ['hout', 'Horizontal Out'], ['hin', 'Horizontal In']], shape: [['circle', 'Circle'], ['diamond', 'Diamond'], ['plus', 'Plus']], fade: [['smooth', 'Smoothly'], ['black', 'Through Black']], randomBars: [['vert', 'Vertical'], ['horz', 'Horizontal']], blinds: [['vert', 'Vertical'], ['horz', 'Horizontal']], comb: [['horz', 'Horizontal'], ['vert', 'Vertical']],
    vortex: [['l', 'From Right'], ['r', 'From Left'], ['u', 'From Bottom'], ['d', 'From Top']], switch: [['l', 'Left'], ['r', 'Right']], flip: [['l', 'Left'], ['r', 'Right']], gallery: [['l', 'From Right'], ['r', 'From Left']], cube: [['l', 'From Right'], ['r', 'From Left'], ['u', 'From Bottom'], ['d', 'From Top']], box: [['l', 'From Right'], ['r', 'From Left']], ferris: [['l', 'From Right'], ['r', 'From Left']], conveyor: [['l', 'From Right'], ['r', 'From Left']], rotate: [['l', 'From Right'], ['r', 'From Left']], orbit: [['l', 'From Right'], ['r', 'From Left']],
    fallOver: [['l', 'Left'], ['r', 'Right']], drape: [['l', 'Left'], ['r', 'Right']], wind: [['r', 'Right'], ['l', 'Left']], peelOff: [['l', 'Left'], ['r', 'Right']], pageCurl: [['l', 'Double Left'], ['r', 'Double Right']], airplane: [['r', 'Right'], ['l', 'Left']], origami: [['r', 'Right'], ['l', 'Left']], reveal: [['l', 'Smoothly From Right'], ['r', 'Smoothly From Left']],
  };
  GP.ANIMATIONS = {
    entr: [['appear', 'Appear', 'star'], ['fade', 'Fade', 'blur_on'], ['flyIn', 'Fly In', 'flight_land'], ['floatIn', 'Float In', 'north'], ['split', 'Split', 'vertical_split'], ['wipe', 'Wipe', 'swipe_up'], ['shape', 'Shape', 'radio_button_checked'], ['wheel', 'Wheel', 'donut_large'], ['randomBars', 'Random Bars', 'view_week'], ['growTurn', 'Grow & Turn', 'rotate_right'], ['zoom', 'Zoom', 'zoom_in'], ['swivel', 'Swivel', '360'], ['bounce', 'Bounce', 'sports_basketball']],
    emph: [['pulse', 'Pulse', 'favorite'], ['colorPulse', 'Color Pulse', 'palette'], ['teeter', 'Teeter', 'swap_horiz'], ['spin', 'Spin', 'autorenew'], ['growShrink', 'Grow/Shrink', 'open_in_full'], ['desaturate', 'Desaturate', 'invert_colors_off'], ['darken', 'Darken', 'brightness_4'], ['lighten', 'Lighten', 'brightness_7'], ['transparency', 'Transparency', 'opacity'], ['fillColor', 'Fill Color', 'format_color_fill'], ['complementary', 'Complementary Color', 'contrast'], ['lineColor', 'Line Color', 'border_color'], ['fontColor', 'Font Color', 'format_color_text'], ['underline', 'Underline', 'format_underlined'], ['boldFlash', 'Bold Flash', 'format_bold'], ['boldReveal', 'Bold Reveal', 'format_bold'], ['wave', 'Wave', 'waves']],
    exit: [['disappear', 'Disappear', 'star'], ['fadeOut', 'Fade', 'blur_on'], ['flyInOut', 'Fly Out', 'flight_takeoff'], ['floatInOut', 'Float Out', 'south'], ['splitOut', 'Split', 'vertical_split'], ['wipeOut', 'Wipe', 'swipe_down'], ['shapeOut', 'Shape', 'radio_button_unchecked'], ['wheelOut', 'Wheel', 'donut_large'], ['randomBarsOut', 'Random Bars', 'view_week'], ['growTurnOut', 'Shrink & Turn', 'rotate_left'], ['zoomOut', 'Zoom', 'zoom_out'], ['swivelOut', 'Swivel', '360'], ['bounceOut', 'Bounce', 'sports_basketball']],
    path: [['path:down', 'Lines', 'trending_down'], ['path:arcDown', 'Arcs', 'turn_slight_right'], ['path:turnDown', 'Turns', 'turn_right'], ['path:circle', 'Shapes', 'circle'], ['path:loop', 'Loops', 'all_inclusive'], ['path:right', 'Line Right', 'east'], ['path:left', 'Line Left', 'west'], ['path:up', 'Line Up', 'north']],
  };
  GP.PATH_PRESETS = { down: 'M 0 0 L 0 0.25 E', up: 'M 0 0 L 0 -0.25 E', right: 'M 0 0 L 0.25 0 E', left: 'M 0 0 L -0.25 0 E', arcDown: 'M 0 0 C 0.069 0 0.125 0.07 0.125 0.15 E', turnDown: 'M 0 0 L 0.125 0 C 0.15 0 0.17 0.03 0.17 0.06 L 0.17 0.25 E', circle: 'M 0 0 C 0.069 0 0.125 0.056 0.125 0.125 C 0.125 0.194 0.069 0.25 0 0.25 C -0.069 0.25 -0.125 0.194 -0.125 0.125 C -0.125 0.056 -0.069 0 0 0 Z', loop: 'M 0 0 C 0.1 0 0.15 0.08 0.1 0.15 C 0.05 0.22 -0.05 0.15 0 0.08 C 0.05 0 0.15 0.05 0.2 0 E' };
  GP.ANIM_DIRS = { flyIn: [['bottom', 'From Bottom'], ['left', 'From Left'], ['right', 'From Right'], ['top', 'From Top'], ['bottomLeft', 'From Bottom-Left'], ['bottomRight', 'From Bottom-Right'], ['topLeft', 'From Top-Left'], ['topRight', 'From Top-Right']], wipe: [['bottom', 'From Bottom'], ['left', 'From Left'], ['right', 'From Right'], ['top', 'From Top']], split: [['hin', 'Horizontal In'], ['hout', 'Horizontal Out'], ['vin', 'Vertical In'], ['vout', 'Vertical Out']], floatIn: [['bottom', 'Float Up'], ['top', 'Float Down']], shape: [['in', 'In'], ['out', 'Out']] };
  GP.animLabel = (a) => { const all = Object.values(GP.ANIMATIONS).flat(); const k = a.cls === 'path' ? `path:${a.preset || 'down'}` : a.effect; return (all.find((x) => x[0] === k) || [0, a.effect])[1]; };

  // ---------------------------------------------------------------- helpers
  function tiles(node, cols, rows, stage) {
    const list = [];
    const W = node.offsetWidth, H = node.offsetHeight;
    const holder = document.createElement('div');
    holder.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cl = node.cloneNode(true);
      const l = (c / cols) * 100, t = (r / rows) * 100, rr = 100 - ((c + 1) / cols) * 100, b = 100 - ((r + 1) / rows) * 100;
      cl.style.clipPath = `inset(${t}% ${rr}% ${b}% ${l}%)`;
      cl.style.transformOrigin = `${(c + 0.5) / cols * 100}% ${(r + 0.5) / rows * 100}%`;
      cl.style.visibility = 'visible';
      holder.appendChild(cl);
      list.push({ el: cl, c, r, cx: (c + 0.5) / cols - 0.5, cy: (r + 0.5) / rows - 0.5, W, H });
    }
    stage.appendChild(holder);
    return { list, remove: () => holder.remove() };
  }
  const dirVec = (d) => ({ l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] }[d] || [-1, 0]);

  // ---------------------------------------------------------------- transitions
  GP.playTransition = async function (stage, outN, inN, tr, opts = {}) {
    let type = tr?.type || 'none';
    const dur = Math.max(0.05, (tr?.duration ?? 0.7)) * 1000;
    if (type === 'random') { const all = Object.values(GP.TRANSITIONS).flat().map((t) => t[0]).filter((t) => !['none', 'random', 'morph', 'cut'].includes(t)); type = all[Math.floor(Math.random() * all.length)]; }
    const d = tr?.dir;
    stage.style.perspective = '1600px';
    const base = { duration: dur, easing: ease, fill: 'both' };
    const A = (n, kf, o = {}) => n.animate(kf, { ...base, ...o });
    const reset = () => { [outN, inN].forEach((n) => { if (n) { n.getAnimations().forEach((a) => a.cancel()); n.style.clipPath = ''; n.style.webkitMaskImage = ''; n.style.visibility = ''; } }); };
    const out = outN || document.createElement('div');
    if (!outN) { out.style.cssText = `position:absolute;inset:0;background:#000;`; stage.insertBefore(out, inN); }
    out.style.zIndex = 1; inN.style.zIndex = 2;
    const finish = (p) => p.then(() => { reset(); if (!outN) out.remove(); });
    const [vx, vy] = dirVec(d);
    switch (type) {
      case 'none': case 'cut': return finish(Promise.resolve());
      case 'fade':
        if (d === 'black') { return finish(done([A(out, [{ opacity: 1 }, { opacity: 0 }], { duration: dur / 2 }), A(inN, [{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }])])); }
        return finish(done([A(inN, [{ opacity: 0 }, { opacity: 1 }])]));
      case 'push': { const [dx, dy] = { u: [0, 1], d: [0, -1], l: [1, 0], r: [-1, 0] }[d || 'u']; return finish(done([A(inN, [{ transform: `translate(${dx * 100}%,${dy * 100}%)` }, { transform: 'none' }]), A(out, [{ transform: 'none' }, { transform: `translate(${-dx * 100}%,${-dy * 100}%)` }])])); }
      case 'pan': { const [dx, dy] = { u: [0, 1], d: [0, -1], l: [1, 0], r: [-1, 0] }[d || 'u']; return finish(done([A(inN, [{ transform: `translate(${dx * 100}%,${dy * 100}%) scale(.92)` }, { transform: 'scale(.92)', offset: 0.85 }, { transform: 'none' }]), A(out, [{ transform: 'none' }, { transform: `translate(${-dx * 100}%,${-dy * 100}%) scale(.92)` }])])); }
      case 'wipe': { const from = { l: 'inset(0 0 0 100%)', r: 'inset(0 100% 0 0)', u: 'inset(100% 0 0 0)', d: 'inset(0 0 100% 0)' }[d || 'l']; return finish(done([A(inN, [{ clipPath: from }, { clipPath: 'inset(0 0 0 0)' }])])); }
      case 'split': {
        const v = String(d || 'vout').startsWith('v'); const isIn = String(d || '').endsWith('in');
        if (!isIn) return finish(done([A(inN, [{ clipPath: v ? 'inset(0 50% 0 50%)' : 'inset(50% 0 50% 0)' }, { clipPath: 'inset(0 0 0 0)' }])]));
        out.style.zIndex = 3;
        return finish(done([A(out, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: v ? 'inset(0 50% 0 50%)' : 'inset(50% 0 50% 0)' }])]));
      }
      case 'reveal': return finish(done([A(out, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${d === 'r' ? 15 : -15}%)` }], { duration: dur * 0.6 }), A(inN, [{ opacity: 0, transform: `translateX(${d === 'r' ? -8 : 8}%)` }, { opacity: 0, offset: 0.4 }, { opacity: 1, transform: 'none' }])]));
      case 'randomBars': {
        const t = tiles(inN, d === 'vert' ? 40 : 1, d === 'vert' ? 1 : 30, stage); inN.style.visibility = 'hidden';
        const anims = t.list.map((x) => x.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: rnd(0, dur), fill: 'both' }));
        return finish(done(anims).then(t.remove));
      }
      case 'shape': {
        const kf = d === 'diamond' ? [{ clipPath: 'polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%)' }, { clipPath: 'polygon(50% -50%, 150% 50%, 50% 150%, -50% 50%)' }]
          : d === 'plus' ? [{ clipPath: 'polygon(50% 50%,50% 50%,50% 50%,50% 50%,50% 50%,50% 50%,50% 50%,50% 50%,50% 50%,50% 50%,50% 50%,50% 50%)' }, { clipPath: 'polygon(0% -100%,100% -100%,100% 0%,200% 0%,200% 100%,100% 100%,100% 200%,0% 200%,0% 100%,-100% 100%,-100% 0%,0% 0%)' }]
            : [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)' }];
        return finish(done([A(inN, kf)]));
      }
      case 'uncover': { out.style.zIndex = 3; return finish(done([A(out, [{ transform: 'none' }, { transform: `translate(${vx * 100}%,${vy * 100}%)` }])])); }
      case 'cover': return finish(done([A(inN, [{ transform: `translate(${-vx * 100}%,${-vy * 100}%)` }, { transform: 'none' }])]));
      case 'flash': { const f = document.createElement('div'); f.style.cssText = 'position:absolute;inset:0;background:#fff;z-index:5;pointer-events:none'; stage.appendChild(f); const a = f.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: dur }); A(inN, [{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1, offset: 0.5 }]); return finish(a.finished.then(() => f.remove())); }
      case 'zoom': return finish(done([A(inN, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }]), A(out, [{ opacity: 1 }, { opacity: 0 }])]));
      case 'flythrough': return finish(done([A(out, [{ transform: 'none', opacity: 1 }, { transform: 'scale(2.5)', opacity: 0 }]), A(inN, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(.4)', opacity: 0, offset: 0.3 }, { transform: 'none', opacity: 1 }])]));
      case 'fallOver': { out.style.zIndex = 3; out.style.transformOrigin = '50% 100%'; return finish(done([A(out, [{ transform: 'none' }, { transform: `rotateX(80deg) rotateZ(${d === 'r' ? 8 : -8}deg) translateY(30%)`, opacity: 0 }], { easing: 'cubic-bezier(.55,0,.9,.4)' })])); }
      case 'drape': { out.style.zIndex = 3; out.style.transformOrigin = d === 'r' ? '100% 0' : '0 0'; return finish(done([A(out, [{ transform: 'none' }, { transform: `rotate(${d === 'r' ? -25 : 25}deg) translateY(130%) skewX(${d === 'r' ? -10 : 10}deg)` }], { easing: 'cubic-bezier(.6,0,.9,.5)' })])); }
      case 'curtains': {
        out.style.visibility = 'hidden'; const t = tiles(out, 2, 1, stage); t.list.forEach((x) => { x.el.style.zIndex = 3; });
        const anims = t.list.map((x) => x.el.animate([{ transform: 'none' }, { transform: `translateX(${x.c ? 60 : -60}%) scaleX(.2)`, opacity: 0.6 }], { ...base, easing: 'cubic-bezier(.5,0,.7,.4)' }));
        t.list.forEach((x) => { x.el.style.transformOrigin = x.c ? '100% 50%' : '0% 50%'; });
        return finish(done(anims).then(t.remove));
      }
      case 'wind': case 'vortex': case 'fracture': case 'shred': case 'crush': case 'glitter': {
        out.style.visibility = 'hidden';
        const grid = { wind: [12, 8], vortex: [14, 9], fracture: [7, 5], shred: [24, 1], crush: [8, 5], glitter: [16, 9] }[type];
        const t = tiles(out, grid[0], grid[1], stage); t.list.forEach((x) => { x.el.style.zIndex = 3; });
        if (type === 'glitter') { out.style.visibility = 'visible'; out.style.zIndex = 1; t.remove(); inN.style.visibility = 'hidden'; const ti = tiles(inN, 16, 9, stage); const an = ti.list.map((x) => x.el.animate([{ transform: 'rotateY(90deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: dur * 0.4, delay: rnd(0, dur * 0.6), fill: 'both', easing: ease })); return finish(done(an).then(ti.remove)); }
        const anims = t.list.map((x) => {
          const k = Math.random();
          let to;
          if (type === 'wind') to = `translate(${(d === 'l' ? 1 : -1) * rnd(110, 180)}%, ${rnd(-30, 30)}%) rotate(${rnd(-90, 90)}deg)`;
          else if (type === 'vortex') { const ang = Math.atan2(x.cy, x.cx) + 2; to = `translate(${Math.cos(ang) * 160}%, ${Math.sin(ang) * 160}%) rotate(${rnd(180, 540)}deg) scale(.3)`; }
          else if (type === 'fracture') to = `translate(${x.cx * 120}%, ${rnd(80, 160)}%) rotate(${rnd(-120, 120)}deg)`;
          else if (type === 'shred') to = `translateY(${x.c % 2 ? 110 : -110}%)`;
          else to = `translate(${-x.cx * 100}%, ${-x.cy * 100}%) scale(0) rotate(${rnd(-180, 180)}deg)`;
          return x.el.animate([{ transform: 'none', opacity: 1 }, { transform: to, opacity: type === 'shred' ? 1 : 0 }], { duration: dur * (0.6 + k * 0.4), delay: type === 'shred' ? 0 : k * dur * 0.25, fill: 'both', easing: 'cubic-bezier(.5,0,.75,.5)' });
        });
        const inA = type === 'crush' ? A(inN, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(.6)', opacity: 0, offset: 0.5 }, { transform: 'none', opacity: 1 }]) : null;
        return finish(done(inA ? [...anims, inA] : anims).then(t.remove));
      }
      case 'prestige': return finish(done([A(out, [{ transform: 'none', opacity: 1 }, { transform: 'rotateY(-70deg) scale(.6) translateZ(-300px)', opacity: 0 }], { duration: dur * 0.6 }), A(inN, [{ transform: 'rotateY(70deg) scale(.6) translateZ(-300px)', opacity: 0 }, { opacity: 0, offset: 0.35 }, { transform: 'none', opacity: 1 }])]));
      case 'peelOff': { out.style.zIndex = 3; out.style.transformOrigin = d === 'r' ? '0 0' : '100% 0'; return finish(done([A(out, [{ transform: 'none' }, { transform: `rotate3d(1,${d === 'r' ? 1 : -1},0,110deg) translateY(-20%)`, opacity: 0 }], { easing: 'cubic-bezier(.4,0,.8,.6)' })])); }
      case 'pageCurl': { out.style.zIndex = 3; out.style.transformOrigin = d === 'r' ? '100% 50%' : '0 50%'; return finish(done([A(out, [{ transform: 'none', filter: 'brightness(1)' }, { transform: `rotateY(${d === 'r' ? 110 : -110}deg)`, filter: 'brightness(.6)' }])])); }
      case 'airplane': { out.style.zIndex = 3; return finish(done([A(out, [{ transform: 'none' }, { transform: 'scale(.5,.25) rotateX(60deg)', offset: 0.35 }, { transform: `translate(${d === 'l' ? -140 : 140}%,-120%) scale(.1) rotate(${d === 'l' ? -40 : 40}deg)`, opacity: 0.4 }])])); }
      case 'origami': { out.style.zIndex = 3; return finish(done([A(out, [{ transform: 'none' }, { transform: 'scaleY(.3) rotateX(70deg)', offset: 0.4 }, { transform: 'scale(.1) rotate(180deg) translateY(-400%)', opacity: 0 }])])); }
      case 'dissolve': case 'checkerboard': case 'honeycomb': case 'blinds': case 'comb': {
        inN.style.visibility = 'hidden';
        const g = { dissolve: [32, 18], checkerboard: [12, 7], honeycomb: [12, 7], blinds: d === 'vert' ? [10, 1] : [1, 10], comb: d === 'vert' ? [12, 1] : [1, 12] }[type];
        const t = tiles(inN, g[0], g[1], stage); t.list.forEach((x) => { x.el.style.zIndex = 3; });
        const anims = t.list.map((x) => {
          if (type === 'dissolve') return x.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: rnd(0, dur), fill: 'both' });
          if (type === 'checkerboard') return x.el.animate([{ clipPath: x.el.style.clipPath.replace(/inset\(([^ ]+) ([^ ]+) ([^ ]+) ([^ ]+)\)/, (m, a, b, c2, e) => `inset(${a} ${b} ${c2} ${100 - parseFloat(b)}%)`) }, { clipPath: x.el.style.clipPath }], { duration: dur / 2, delay: (x.c / g[0]) * dur / 2 + (x.r % 2) * dur / g[0] / 2, fill: 'both' });
          if (type === 'honeycomb') { const dd = Math.hypot(x.cx, x.cy); return x.el.animate([{ transform: 'scale(0) rotate(30deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: dur * 0.45, delay: dd * dur * 0.9, fill: 'both', easing: ease }); }
          if (type === 'blinds') return x.el.animate([{ transform: d === 'vert' ? 'scaleX(0)' : 'scaleY(0)' }, { transform: 'none' }], { ...base });
          return x.el.animate([{ transform: `translate${d === 'vert' ? 'Y' : 'X'}(${(d === 'vert' ? x.c : x.r) % 2 ? 100 : -100}%)` }, { transform: 'none' }], { ...base });
        });
        return finish(done(anims).then(t.remove));
      }
      case 'clock': case 'ripple': {
        const start = performance.now();
        await new Promise((res) => {
          const step = (now) => {
            const p = Math.min(1, (now - start) / dur);
            if (type === 'clock') inN.style.webkitMaskImage = `conic-gradient(from 0deg, #000 ${p * 360}deg, transparent ${p * 360}deg)`;
            else { const r = p * 120; inN.style.webkitMaskImage = `radial-gradient(circle at 50% 50%, #000 ${r - 6}%, rgba(0,0,0,.4) ${r}%, transparent ${r + 6}%)`; inN.style.transform = `scale(${1 + Math.sin(p * Math.PI * 4) * 0.01 * (1 - p)})`; }
            if (p < 1) requestAnimationFrame(step); else res();
          };
          requestAnimationFrame(step);
        });
        inN.style.transform = '';
        return finish(Promise.resolve());
      }
      case 'switch': return finish(done([A(out, [{ transform: 'none' }, { transform: `translateX(${d === 'r' ? 40 : -40}%) rotateY(${d === 'r' ? -50 : 50}deg) translateZ(-400px)`, opacity: 0 }]), A(inN, [{ transform: `translateX(${d === 'r' ? -40 : 40}%) rotateY(${d === 'r' ? 50 : -50}deg) translateZ(-400px)`, opacity: 0 }, { transform: 'none', opacity: 1 }])]));
      case 'flip': return finish(done([A(out, [{ transform: 'none' }, { transform: `rotateY(${d === 'r' ? -90 : 90}deg) scale(.85)` }], { duration: dur / 2, fill: 'forwards' }), A(inN, [{ transform: `rotateY(${d === 'r' ? 90 : -90}deg) scale(.85)` }, { transform: 'none' }], { duration: dur / 2, delay: dur / 2 })]));
      case 'gallery': case 'conveyor': { const s = d === 'r' ? -1 : 1; return finish(done([A(out, [{ transform: 'none' }, { transform: `translateX(${-s * 105}%) rotateY(${s * 35}deg) scale(.8)` }]), A(inN, [{ transform: `translateX(${s * 105}%) rotateY(${-s * 35}deg) scale(.8)` }, { transform: 'none' }])])); }
      case 'cube': case 'box': case 'rotate': case 'orbit': {
        const s = d === 'r' ? -1 : 1; const inv = type === 'box' || type === 'orbit' ? -1 : 1;
        out.style.transformOrigin = s > 0 ? '0% 50%' : '100% 50%'; inN.style.transformOrigin = s > 0 ? '100% 50%' : '0% 50%';
        return finish(done([A(out, [{ transform: 'none' }, { transform: `translateX(${-s * 100}%) rotateY(${-s * 90 * inv}deg)` }]), A(inN, [{ transform: `translateX(${s * 100}%) rotateY(${s * 90 * inv}deg)` }, { transform: 'none' }])]));
      }
      case 'doors': case 'window': {
        out.style.visibility = 'hidden'; const t = tiles(out, 2, 1, stage);
        const anims = t.list.map((x) => { x.el.style.zIndex = 3; x.el.style.transformOrigin = x.c ? '100% 50%' : '0% 50%'; return x.el.animate([{ transform: 'none' }, { transform: `rotateY(${x.c ? -100 : 100}deg)`, opacity: 0.3 }], { ...base, easing: 'cubic-bezier(.5,0,.8,.5)' }); });
        anims.push(A(inN, [{ transform: 'scale(.7) translateZ(-300px)', opacity: 0.4 }, { transform: 'none', opacity: 1 }]));
        return finish(done(anims).then(t.remove));
      }
      case 'ferris': { inN.style.transformOrigin = out.style.transformOrigin = '50% 200%'; const s = d === 'r' ? -1 : 1; return finish(done([A(out, [{ transform: 'none' }, { transform: `rotate(${-s * 30}deg)`, opacity: 0 }]), A(inN, [{ transform: `rotate(${s * 30}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }])])); }
      case 'morph': return finish(GP.morph(stage, outN, inN, dur, opts));
      default: return finish(done([A(inN, [{ opacity: 0 }, { opacity: 1 }])]));
    }
  };

  // Morph: match objects by name (or identical text/type) and tween their geometry
  GP.morph = async function (stage, outN, inN, dur, opts) {
    const { pres, fromSlide, toSlide } = opts || {};
    if (!outN || !fromSlide || !toSlide) return done([inN.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, fill: 'both' })]);
    const key = (e) => (e.name && !/^(Title|Subtitle|Content Placeholder|Text ?Box|Rectangle|Oval|Picture) \d+$/.test(e.name) ? `n:${e.name}` : `t:${e.type}:${e.geom || ''}:${GP.plainText(e.text).slice(0, 40)}:${e.mediaId || ''}`);
    const fromMap = new Map(); fromSlide.elements.forEach((e) => { const k = key(e); if (!fromMap.has(k)) fromMap.set(k, e); });
    const anims = []; const matched = new Set();
    outN.style.zIndex = 1; inN.style.zIndex = 2;
    toSlide.elements.forEach((e) => {
      const node = inN.querySelector(`.el[data-id="${e.id}"]`); if (!node) return;
      const f = fromMap.get(key(e)) || fromSlide.elements.find((x) => x.ph && e.ph && x.ph.type === e.ph.type && !matched.has(x.id));
      if (!f) { anims.push(node.animate([{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], { duration: dur, fill: 'both' })); return; }
      matched.add(f.id);
      const sx = f.w / Math.max(e.w, 0.01), sy = f.h / Math.max(e.h, 0.01);
      const dx = (f.x + f.w / 2) - (e.x + e.w / 2), dy = (f.y + f.h / 2) - (e.y + e.h / 2);
      node.style.transformOrigin = '50% 50%';
      anims.push(node.animate([{ translate: `${dx}pt ${dy}pt`, scale: `${sx} ${sy}`, rotate: `${(f.rot || 0) - (e.rot || 0)}deg` }, { translate: '0 0', scale: '1 1', rotate: '0deg' }], { duration: dur, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'both' }));
      const on = outN.querySelector(`.el[data-id="${f.id}"]`); if (on) on.style.visibility = 'hidden';
    });
    fromSlide.elements.forEach((f) => { if (matched.has(f.id)) return; const on = outN.querySelector(`.el[data-id="${f.id}"]`); if (on) anims.push(on.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur * 0.6, fill: 'both' })); });
    // background cross-fade
    const sl = inN.querySelector('.slide') || inN;
    const bg = sl.style.background; const bgc = sl.style.backgroundColor;
    const bgL = document.createElement('div'); bgL.style.cssText = `position:absolute;inset:0;z-index:0`; bgL.style.background = bg; if (bgc) bgL.style.backgroundColor = bgc;
    sl.style.background = 'transparent'; sl.prepend(bgL);
    anims.push(bgL.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, fill: 'both' }));
    await done(anims);
    sl.style.background = bg; if (bgc) sl.style.backgroundColor = bgc; bgL.remove();
    void pres; void stage;
  };

  // ---------------------------------------------------------------- object animations
  function flyFrom(dir, el, pres) {
    const W = pres.width, H = pres.height;
    const m = { bottom: [0, H - el.y + 10], top: [0, -(el.y + el.h) - 10], left: [-(el.x + el.w) - 10, 0], right: [W - el.x + 10, 0] };
    const parts = String(dir || 'bottom').replace(/([A-Z])/g, ' $1').toLowerCase().split(' ');
    let x = 0, y = 0; parts.forEach((p) => { const v = m[p] || [0, 0]; x += v[0]; y += v[1]; });
    if (!x && !y) y = m.bottom[1];
    return `${x}pt ${y}pt`;
  }
  function revealMask(node, kind, dur, out, dir) {
    const start = performance.now();
    const bars = kind === 'randomBars' ? [...Array(24)].map(() => Math.random()) : null;
    return new Promise((res) => {
      const step = (now) => {
        let p = Math.min(1, (now - start) / dur); if (out) p = 1 - p;
        if (kind === 'wheel') node.style.webkitMaskImage = `conic-gradient(from 0deg, #000 ${p * 360}deg, transparent ${p * 360}deg)`;
        else if (kind === 'randomBars') {
          const n = bars.length; const stops = [];
          bars.forEach((r, i) => { const on = r < p; const c = on ? '#000' : 'transparent'; stops.push(`${c} ${(i / n) * 100}%`, `${c} ${((i + 1) / n) * 100}%`); });
          node.style.webkitMaskImage = `linear-gradient(${dir === 'vert' ? 90 : 180}deg, ${stops.join(',')})`;
        }
        if ((!out && p < 1) || (out && p > 0)) requestAnimationFrame(step);
        else { node.style.webkitMaskImage = ''; if (out) node.style.visibility = 'hidden'; res(); }
      };
      requestAnimationFrame(step);
    });
  }
  function samplePath(d, W, H) {
    const toks = d.replace(/([MLCZE])/g, ' $1 ').trim().split(/[\s,]+/);
    const pts = []; let i = 0, cur = [0, 0], startP = [0, 0];
    while (i < toks.length) {
      const t = toks[i++];
      if (t === 'M' || t === 'L') { cur = [Number(toks[i++]), Number(toks[i++])]; if (t === 'M') startP = cur; pts.push(cur); }
      else if (t === 'C') {
        const p1 = [Number(toks[i++]), Number(toks[i++])], p2 = [Number(toks[i++]), Number(toks[i++])], p3 = [Number(toks[i++]), Number(toks[i++])];
        for (let k = 1; k <= 12; k++) { const s = k / 12, u = 1 - s; pts.push([u * u * u * cur[0] + 3 * u * u * s * p1[0] + 3 * u * s * s * p2[0] + s * s * s * p3[0], u * u * u * cur[1] + 3 * u * u * s * p1[1] + 3 * u * s * s * p2[1] + s * s * s * p3[1]]); }
        cur = p3;
      } else if (t === 'Z') { pts.push(startP); cur = startP; }
      else if (t === 'E') break;
      else if (!isNaN(Number(t))) { /* implicit lineto */ cur = [Number(t), Number(toks[i++])]; pts.push(cur); }
    }
    return pts.map(([x, y]) => ({ translate: `${x * W}pt ${y * H}pt` }));
  }

  // Runs one animation on its node; returns Promise. Sets end-state persistently.
  GP.runAnimation = function (node, a, el, pres, opts = {}) {
    const dur = Math.max(1, (a.duration ?? 0.5) * 1000);
    const o = { duration: dur, delay: opts.noDelay ? 0 : (a.delay || 0) * 1000, fill: 'both', easing: ease, iterations: a.repeat || 1 };
    const eff = a.effect;
    const exit = a.cls === 'exit';
    const base = exit ? eff.replace(/Out$/, '') : eff;
    const show = () => { node.style.visibility = 'visible'; };
    const hideAfter = (p) => p.then(() => { if (exit) node.style.visibility = 'hidden'; });
    const KF = (frames) => (exit ? [...frames].reverse() : frames);
    const run = (frames, extra = {}) => { const an = node.animate(KF(frames), { ...o, ...extra }); node._anims = [...(node._anims || []), an]; return hideAfter(an.finished.catch(() => {})); };
    if (a.cls === 'entr' || a.cls === 'exit') {
      return wait(o.delay).then(() => {
        o.delay = 0;
        if (!exit) show();
        switch (base) {
          case 'appear': case 'disappear': return run([{ opacity: 0 }, { opacity: 1 }], { duration: 1 });
          case 'fade': return run([{ opacity: 0 }, { opacity: 1 }]);
          case 'flyIn': return run([{ translate: flyFrom(a.dir, el, pres) }, { translate: '0 0' }], { easing: exit ? 'cubic-bezier(.5,0,1,1)' : 'cubic-bezier(0,0,.3,1)' });
          case 'floatIn': case 'rise': return run([{ opacity: 0, translate: `0 ${a.dir === 'top' ? -40 : 40}pt` }, { opacity: 1, translate: '0 0' }]);
          case 'split': { const v = String(a.dir || 'vin').startsWith('v'); return run([{ clipPath: v ? 'inset(-5% 50% -5% 50%)' : 'inset(50% -5% 50% -5%)' }, { clipPath: 'inset(-5% -5% -5% -5%)' }]); }
          case 'wipe': { const from = { bottom: 'inset(100% -5% -5% -5%)', top: 'inset(-5% -5% 100% -5%)', left: 'inset(-5% 100% -5% -5%)', right: 'inset(-5% -5% -5% 100%)' }[a.dir || 'bottom']; return run([{ clipPath: from }, { clipPath: 'inset(-5% -5% -5% -5%)' }]); }
          case 'shape': return run([{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)' }]);
          case 'wheel': case 'randomBars': if (!exit) node.style.webkitMaskImage = 'linear-gradient(transparent,transparent)'; return revealMask(node, base, dur, exit, a.dir);
          case 'growTurn': return run([{ opacity: 0, scale: '0', rotate: '-90deg' }, { opacity: 1, scale: '1', rotate: '0deg' }]);
          case 'zoom': case 'fadedZoom': case 'stretch': return run([{ opacity: 0, scale: '0.3' }, { opacity: 1, scale: '1' }]);
          case 'swivel': case 'flip': case 'spiral': return run([{ rotate: 'y 90deg', opacity: 0 }, { rotate: 'y -30deg', opacity: 1, offset: 0.5 }, { rotate: 'y 0deg' }]);
          case 'bounce': return run([{ translate: '0 -260pt', opacity: 0 }, { translate: '0 0', opacity: 1, offset: 0.45 }, { translate: '0 -60pt', offset: 0.62 }, { translate: '0 0', offset: 0.78 }, { translate: '0 -18pt', offset: 0.89 }, { translate: '0 0' }], { easing: 'linear' });
          case 'blinds': return run([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }]);
          case 'checkerboard': case 'dissolve': return run([{ opacity: 0, filter: 'blur(4px)' }, { opacity: 1, filter: 'blur(0)' }]);
          case 'box': return run([{ clipPath: 'inset(50% 50% 50% 50%)' }, { clipPath: 'inset(-5% -5% -5% -5%)' }]);
          case 'boomerang': return run([{ translate: '-200pt 0', rotate: '-60deg', opacity: 0 }, { translate: '0 0', rotate: '0deg', opacity: 1 }]);
          default: return run([{ opacity: 0 }, { opacity: 1 }]);
        }
      });
    }
    if (a.cls === 'emph') {
      const once = { ...o, fill: 'none' };
      const keep = { ...o, fill: 'forwards' };
      const R = (frames, opt) => { const an = node.animate(frames, opt); node._anims = [...(node._anims || []), an]; return an.finished.catch(() => {}); };
      const txt = node.querySelector('.txt') || node;
      switch (eff) {
        case 'pulse': return R([{ scale: '1' }, { scale: '1.1' }, { scale: '1' }], once);
        case 'colorPulse': return R([{ filter: 'none' }, { filter: 'brightness(1.4) saturate(1.6) hue-rotate(20deg)' }, { filter: 'none' }], once);
        case 'teeter': return R([{ rotate: '0deg' }, { rotate: '5deg' }, { rotate: '-5deg' }, { rotate: '5deg' }, { rotate: '-5deg' }, { rotate: '0deg' }], once);
        case 'spin': return R([{ rotate: '0deg' }, { rotate: `${a.amount ?? 360}deg` }], keep);
        case 'growShrink': return R([{ scale: '1' }, { scale: String(a.amount ?? 1.5) }], keep);
        case 'desaturate': return R([{ filter: 'grayscale(0)' }, { filter: 'grayscale(1)' }], keep);
        case 'darken': return R([{ filter: 'brightness(1)' }, { filter: 'brightness(.55)' }], keep);
        case 'lighten': return R([{ filter: 'brightness(1)' }, { filter: 'brightness(1.5)' }], keep);
        case 'transparency': return R([{ opacity: 1 }, { opacity: 0.5 }], keep);
        case 'fillColor': case 'lineColor': case 'brushColor': return R([{ filter: 'hue-rotate(0)' }, { filter: 'hue-rotate(120deg)' }], keep);
        case 'complementary': return R([{ filter: 'hue-rotate(0)' }, { filter: 'hue-rotate(180deg)' }], keep);
        case 'fontColor': { const an = txt.animate([{ filter: 'none' }, { filter: 'hue-rotate(160deg) saturate(3)' }], keep); return an.finished.catch(() => {}); }
        case 'underline': { txt.querySelectorAll('span').forEach((s) => { s.style.textDecoration = 'underline'; }); return wait(dur); }
        case 'boldFlash': { const sp = txt.querySelectorAll('p > span:not(.bul)'); sp.forEach((s) => { s.dataset.fw = s.style.fontWeight; s.style.fontWeight = 700; }); return wait(dur).then(() => sp.forEach((s) => { s.style.fontWeight = s.dataset.fw; })); }
        case 'boldReveal': { txt.querySelectorAll('p > span:not(.bul)').forEach((s) => { s.style.fontWeight = 700; }); return wait(dur); }
        case 'wave': return R([{ translate: '0 0' }, { translate: '0 -10pt' }, { translate: '0 8pt' }, { translate: '0 0' }], once);
        default: return R([{ scale: '1' }, { scale: '1.08' }, { scale: '1' }], once);
      }
    }
    if (a.cls === 'path') {
      const frames = samplePath(a.path || GP.PATH_PRESETS[a.preset] || GP.PATH_PRESETS.down, pres.width, pres.height);
      if (frames.length < 2) return Promise.resolve();
      const an = node.animate(frames, { ...o, fill: 'forwards', easing: 'ease-in-out' });
      node._anims = [...(node._anims || []), an];
      return an.finished.catch(() => {});
    }
    return Promise.resolve();
  };

  // Group animations into click steps: [[ [a,a](with-group), [a](after-group) ], ...]
  GP.animSteps = function (anims) {
    const steps = [];
    (anims || []).forEach((a, i) => {
      if (a.trigger === 'click' || !steps.length) steps.push({ auto: a.trigger !== 'click' && i === 0, groups: [[a]] });
      else if (a.trigger === 'after') steps[steps.length - 1].groups.push([a]);
      else steps[steps.length - 1].groups[steps[steps.length - 1].groups.length - 1].push(a);
    });
    return steps;
  };
  GP.prepareAnimations = function (slideNode, slide) {
    const firstIsEntrance = new Map();
    (slide.animations || []).forEach((a) => { if (!firstIsEntrance.has(a.elId)) firstIsEntrance.set(a.elId, a.cls === 'entr'); });
    firstIsEntrance.forEach((isEntr, id) => { const n = slideNode.querySelector(`.el[data-id="${id}"]`); if (n && isEntr) n.style.visibility = 'hidden'; });
  };
  GP.playStep = async function (slideNode, slide, step, pres) {
    for (const g of step.groups) {
      await Promise.all(g.map((a) => {
        const node = slideNode.querySelector(`.el[data-id="${a.elId}"]`);
        const el = slide.elements.find((e) => e.id === a.elId);
        return node && el ? GP.runAnimation(node, a, el, pres) : Promise.resolve();
      }));
    }
  };
})(window.GP);
