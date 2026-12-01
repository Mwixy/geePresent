'use strict';
/* geePresent — document model, themes, layouts, colors, history */
window.GP = window.GP || {};
(function (GP) {
  // ---------------------------------------------------------------- utils
  let seq = 1;
  GP.uid = (p = 'e') => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;
  GP.clone = (o) => JSON.parse(JSON.stringify(o));
  GP.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  GP.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  GP.EMU = 12700; // EMU per point
  GP.$ = (s, r = document) => r.querySelector(s);
  GP.$$ = (s, r = document) => [...r.querySelectorAll(s)];

  // ---------------------------------------------------------------- colors
  const hex2rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map((v) => GP.clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b); let h = 0, s = 0; const l = (max + min) / 2;
    if (max !== min) { const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    return [h, s, l];
  }
  function hsl2rgb(h, s, l) {
    if (s === 0) return [l * 255, l * 255, l * 255];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
  }
  GP.hex2rgb = hex2rgb; GP.rgb2hex = rgb2hex;
  const SCHEME_ALIAS = { tx1: 'dk1', bg1: 'lt1', tx2: 'dk2', bg2: 'lt2', phClr: 'accent1' };

  // A color is '#RRGGBB' or { s: 'accent1', mods: { lumMod, lumOff, tint, shade, alpha, satMod } } or { c:'#..', mods }
  GP.colorHex = function (c, theme, phClr) {
    if (!c) return null;
    if (typeof c === 'string') return c;
    let base;
    if (c.s) {
      let key = theme?.clrMap?.[c.s] || SCHEME_ALIAS[c.s] || c.s;
      if (c.s === 'phClr' && phClr) base = GP.colorHex(phClr, theme);
      else base = (theme?.colors || GP.THEMES[0].colors)[key] || '#000000';
    } else base = c.c || '#000000';
    const m = c.mods; if (!m) return base;
    let [r, g, b] = hex2rgb(base);
    // tint/shade are applied in linear RGB like PowerPoint does
    const toLin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const toS = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
    if (m.tint != null) { const t = m.tint; [r, g, b] = [r, g, b].map((v) => toS(1 - (1 - toLin(v)) * t)); }
    if (m.shade != null) { const s = m.shade; [r, g, b] = [r, g, b].map((v) => toS(toLin(v) * s)); }
    if (m.lumMod != null || m.lumOff != null || m.satMod != null) {
      let [h, s, l] = rgb2hsl(r, g, b);
      if (m.satMod != null) s = GP.clamp(s * m.satMod, 0, 1);
      if (m.lumMod != null) l *= m.lumMod;
      if (m.lumOff != null) l += m.lumOff;
      [r, g, b] = hsl2rgb(h, s, GP.clamp(l, 0, 1));
    }
    return rgb2hex(r, g, b);
  };
  GP.colorAlpha = (c) => (c && typeof c === 'object' && c.mods?.alpha != null ? c.mods.alpha : 1);
  GP.css = function (c, theme, phClr) {
    if (!c) return 'transparent';
    const h = GP.colorHex(c, theme, phClr); const a = GP.colorAlpha(c);
    if (a >= 1) return h;
    const [r, g, b] = hex2rgb(h); return `rgba(${r},${g},${b},${a})`;
  };
  GP.isDark = (hex) => { const [r, g, b] = hex2rgb(hex); return (r * 299 + g * 587 + b * 114) / 1000 < 128; };

  // ---------------------------------------------------------------- themes
  const OFFICE = { dk1: '#000000', lt1: '#FFFFFF', dk2: '#0E2841', lt2: '#E8E8E8', accent1: '#156082', accent2: '#E97132', accent3: '#196B24', accent4: '#0F9ED5', accent5: '#A02B93', accent6: '#4EA72E', hlink: '#467886', folHlink: '#96607D' };
  const pal = (o) => ({ ...OFFICE, ...o });
  // decor: master shapes drawn behind slide content; use scheme colors so variants recolor them
  const R = (x, y, w, h, fill, extra = {}) => ({ type: 'shape', geom: 'rect', x, y, w, h, fill: { type: 'solid', color: fill }, line: null, ...extra });
  GP.THEMES = [
    { id: 'office', name: 'Office Theme', colors: pal({}), fonts: { major: 'Aptos Display', minor: 'Aptos' }, bg: { type: 'solid', color: { s: 'bg1' } }, decor: () => [] },
    { id: 'classic', name: 'Classic', colors: pal({ dk2: '#44546A', lt2: '#E7E6E6', accent1: '#4472C4', accent2: '#ED7D31', accent3: '#A5A5A5', accent4: '#FFC000', accent5: '#5B9BD5', accent6: '#70AD47', hlink: '#0563C1', folHlink: '#954F72' }), fonts: { major: 'Calibri Light', minor: 'Calibri' }, bg: { type: 'solid', color: { s: 'bg1' } }, decor: () => [] },
    { id: 'sidebar', name: 'Sidebar', colors: pal({ dk2: '#1F3B4D', lt2: '#EEECE1', accent1: '#2E8B9A', accent2: '#F0A33B', accent3: '#8DB33A', accent4: '#D94F2B', accent5: '#6E5A9B', accent6: '#3A7DC9' }), fonts: { major: 'Century Gothic', minor: 'Century Gothic' }, bg: { type: 'solid', color: { s: 'bg1' } },
      decor: (W, H, title) => title ? [R(0, 0, W * 0.035, H, { s: 'accent1' }), R(W * 0.035, H * 0.64, W * 0.965, 4, { s: 'accent2' })] : [R(0, 0, W * 0.018, H, { s: 'accent1' })] },
    { id: 'band', name: 'Band', colors: pal({ dk2: '#323232', lt2: '#DDDDDD', accent1: '#C0504D', accent2: '#F79646', accent3: '#9BBB59', accent4: '#8064A2', accent5: '#4BACC6', accent6: '#1F497D' }), fonts: { major: 'Georgia', minor: 'Georgia' }, bg: { type: 'solid', color: { s: 'bg1' } },
      decor: (W, H, title) => title ? [R(0, H * 0.3, W, H * 0.32, { s: 'accent1' })] : [R(0, 0, W, H * 0.04, { s: 'accent1' }), R(0, H - 6, W, 6, { s: 'accent1', mods: { lumMod: 0.75 } })] },
    { id: 'midnight', name: 'Midnight', colors: pal({ dk1: '#FFFFFF', lt1: '#111827', dk2: '#E5E7EB', lt2: '#1F2937', accent1: '#60A5FA', accent2: '#F472B6', accent3: '#34D399', accent4: '#FBBF24', accent5: '#A78BFA', accent6: '#F87171', hlink: '#93C5FD', folHlink: '#C4B5FD' }), fonts: { major: 'Segoe UI Light', minor: 'Segoe UI' },
      bg: { type: 'grad', angle: 135, stops: [{ pos: 0, color: { s: 'bg1' } }, { pos: 1, color: { s: 'bg2' } }] }, decor: (W, H) => [R(W * 0.06, H * 0.9, W * 0.12, 3, { s: 'accent1' })] },
    { id: 'aurora', name: 'Aurora', colors: pal({ dk1: '#FFFFFF', lt1: '#2B0A3D', dk2: '#FCE7F3', lt2: '#4C1D95', accent1: '#F472B6', accent2: '#A78BFA', accent3: '#22D3EE', accent4: '#FB923C', accent5: '#4ADE80', accent6: '#FACC15', hlink: '#F9A8D4', folHlink: '#C4B5FD' }), fonts: { major: 'Trebuchet MS', minor: 'Trebuchet MS' },
      bg: { type: 'grad', angle: 120, stops: [{ pos: 0, color: { s: 'bg1' } }, { pos: 0.6, color: { s: 'bg2' } }, { pos: 1, color: { s: 'accent1', mods: { lumMod: 0.5 } } }] },
      decor: (W, H) => [{ type: 'shape', geom: 'ellipse', x: W * 0.68, y: -H * 0.25, w: W * 0.5, h: W * 0.5, fill: { type: 'solid', color: { s: 'accent1', mods: { alpha: 0.18 } } }, line: null }, { type: 'shape', geom: 'ellipse', x: -W * 0.12, y: H * 0.6, w: W * 0.35, h: W * 0.35, fill: { type: 'solid', color: { s: 'accent3', mods: { alpha: 0.14 } } }, line: null }] },
    { id: 'coral', name: 'Coral', colors: pal({ dk2: '#5C2A1E', lt2: '#FBEEE6', accent1: '#E2583E', accent2: '#F2A541', accent3: '#3D7EA6', accent4: '#7FB069', accent5: '#9E579D', accent6: '#5B5F97' }), fonts: { major: 'Franklin Gothic Medium', minor: 'Franklin Gothic Book' }, bg: { type: 'solid', color: { s: 'bg1' } },
      decor: (W, H, title) => title ? [R(0, 0, W * 0.42, H, { s: 'accent1' })] : [R(0, H * 0.18, W * 0.012, H * 0.14, { s: 'accent1' })] },
    { id: 'slate', name: 'Slate', colors: pal({ dk1: '#F8FAFC', lt1: '#334155', dk2: '#E2E8F0', lt2: '#475569', accent1: '#38BDF8', accent2: '#FB7185', accent3: '#A3E635', accent4: '#FBBF24', accent5: '#C084FC', accent6: '#2DD4BF', hlink: '#7DD3FC', folHlink: '#D8B4FE' }), fonts: { major: 'Tahoma', minor: 'Tahoma' }, bg: { type: 'solid', color: { s: 'bg1' } },
      decor: (W, H) => [R(0, H - H * 0.06, W, H * 0.06, { s: 'bg2' }), R(0, H - H * 0.06, W * 0.25, H * 0.06, { s: 'accent1' })] },
    { id: 'paper', name: 'Paper', colors: pal({ dk1: '#3B3024', lt1: '#FBF7EE', dk2: '#5B4636', lt2: '#EFE6D5', accent1: '#B5651D', accent2: '#6B8E23', accent3: '#4682B4', accent4: '#CD853F', accent5: '#8B4513', accent6: '#708090' }), fonts: { major: 'Palatino Linotype', minor: 'Palatino Linotype' }, bg: { type: 'solid', color: { s: 'bg1' } },
      decor: (W, H) => [{ type: 'shape', geom: 'rect', x: W * 0.03, y: H * 0.05, w: W * 0.94, h: H * 0.9, fill: null, line: { color: { s: 'accent1' }, width: 1.25 } }] },
    { id: 'mint', name: 'Mint', colors: pal({ dk2: '#134E4A', lt2: '#E6F4F1', accent1: '#0D9488', accent2: '#F59E0B', accent3: '#6366F1', accent4: '#EC4899', accent5: '#84CC16', accent6: '#0EA5E9' }), fonts: { major: 'Verdana', minor: 'Verdana' },
      bg: { type: 'grad', angle: 90, stops: [{ pos: 0, color: { s: 'bg1' } }, { pos: 1, color: { s: 'bg2' } }] },
      decor: (W, H) => [{ type: 'shape', geom: 'rtTriangle', x: W * 0.8, y: H * 0.62, w: W * 0.2, h: H * 0.38, flipH: true, fill: { type: 'solid', color: { s: 'accent1', mods: { alpha: 0.85 } } }, line: null }] },
    { id: 'gallery', name: 'Gallery', colors: pal({ dk1: '#1A1A1A', dk2: '#262626', lt2: '#F2F2F2', accent1: '#D4AF37', accent2: '#8C7853', accent3: '#4F6D7A', accent4: '#C06C84', accent5: '#6C5B7B', accent6: '#355C7D' }), fonts: { major: 'Times New Roman', minor: 'Arial' }, bg: { type: 'solid', color: { s: 'bg1' } },
      decor: (W, H) => [R(W * 0.06, H * 0.14, W * 0.88, 1.5, { s: 'accent1' }), R(W * 0.06, H * 0.88, W * 0.88, 1.5, { s: 'accent1' })] },
    { id: 'circuit', name: 'Circuit', colors: pal({ dk1: '#FFFFFF', lt1: '#04293A', dk2: '#ECB365', lt2: '#064663', accent1: '#ECB365', accent2: '#4FD3C4', accent3: '#F55C47', accent4: '#9FE6A0', accent5: '#C3AED6', accent6: '#FFE194', hlink: '#4FD3C4', folHlink: '#ECB365' }), fonts: { major: 'Consolas', minor: 'Segoe UI' },
      bg: { type: 'grad', angle: 160, stops: [{ pos: 0, color: { s: 'bg2' } }, { pos: 1, color: { s: 'bg1' } }] },
      decor: (W, H) => [R(W * 0.92, 0, 2, H * 0.4, { s: 'accent2', mods: { alpha: 0.6 } }), R(W * 0.88, H * 0.4, W * 0.04 + 2, 2, { s: 'accent2', mods: { alpha: 0.6 } }), { type: 'shape', geom: 'ellipse', x: W * 0.875, y: H * 0.4 - 4, w: 9, h: 9, fill: { type: 'solid', color: { s: 'accent2' } }, line: null }] },
  ];
  GP.VARIANTS = {
    default: null,
    blue: { accent1: '#1F6FEB', accent2: '#2EA043', accent3: '#D29922', accent4: '#8957E5', accent5: '#DB61A2', accent6: '#0EA5E9' },
    warm: { accent1: '#C2410C', accent2: '#B45309', accent3: '#A16207', accent4: '#BE123C', accent5: '#9D174D', accent6: '#7C2D12' },
    green: { accent1: '#15803D', accent2: '#4D7C0F', accent3: '#0F766E', accent4: '#65A30D', accent5: '#047857', accent6: '#166534' },
    violet: { accent1: '#7C3AED', accent2: '#C026D3', accent3: '#DB2777', accent4: '#4F46E5', accent5: '#9333EA', accent6: '#6D28D9' },
    gray: { accent1: '#475569', accent2: '#64748B', accent3: '#94A3B8', accent4: '#334155', accent5: '#1E293B', accent6: '#0F172A' },
  };
  GP.COLOR_SETS = [
    { name: 'Office', colors: OFFICE },
    { name: 'Office 2013 - 2022', colors: GP.THEMES[1].colors },
    { name: 'Grayscale', colors: pal({ dk2: '#000000', lt2: '#F8F8F8', accent1: '#DDDDDD', accent2: '#B2B2B2', accent3: '#969696', accent4: '#808080', accent5: '#5F5F5F', accent6: '#4D4D4D', hlink: '#5F5F5F', folHlink: '#919191' }) },
    { name: 'Blue Warm', colors: pal({ dk2: '#242852', lt2: '#ACCBF9', accent1: '#4A66AC', accent2: '#629DD1', accent3: '#297FD5', accent4: '#7F8FA9', accent5: '#5AA2AE', accent6: '#9D90A0' }) },
    { name: 'Blue', colors: pal({ dk2: '#17406D', lt2: '#DBEFF9', accent1: '#0F6FC6', accent2: '#009DD9', accent3: '#0BD0D9', accent4: '#10CF9B', accent5: '#7CCA62', accent6: '#A5C249' }) },
    { name: 'Green', colors: pal({ dk2: '#455F51', lt2: '#E3DED1', accent1: '#549E39', accent2: '#8AB833', accent3: '#C0CF3A', accent4: '#029676', accent5: '#4AB5C4', accent6: '#0989B1' }) },
    { name: 'Yellow Orange', colors: pal({ dk2: '#4E3B30', lt2: '#FBEEC9', accent1: '#F0A22E', accent2: '#A5644E', accent3: '#B58B80', accent4: '#C3986D', accent5: '#A19574', accent6: '#C17529' }) },
    { name: 'Orange Red', colors: pal({ dk2: '#696464', lt2: '#E9E5DC', accent1: '#D34817', accent2: '#9B2D1F', accent3: '#A28E6A', accent4: '#956251', accent5: '#918485', accent6: '#855D5D' }) },
    { name: 'Red Violet', colors: pal({ dk2: '#454551', lt2: '#D8D9DC', accent1: '#E32D91', accent2: '#C830CC', accent3: '#4EA6DC', accent4: '#4775E7', accent5: '#8971E1', accent6: '#D54773' }) },
    { name: 'Violet', colors: pal({ dk2: '#373545', lt2: '#DCD8DC', accent1: '#AD84C6', accent2: '#8784C7', accent3: '#5D739A', accent4: '#6997AF', accent5: '#84ACB6', accent6: '#6F8183' }) },
    { name: 'Paper', colors: GP.THEMES[8].colors },
    { name: 'Marquee', colors: pal({ dk2: '#5E5E5E', lt2: '#DDDDDD', accent1: '#418AB3', accent2: '#A6B727', accent3: '#F69200', accent4: '#838383', accent5: '#FEC306', accent6: '#DF5327' }) },
  ];
  GP.FONT_SETS = [
    ['Aptos Display', 'Aptos'], ['Calibri Light', 'Calibri'], ['Arial', 'Arial'], ['Segoe UI Light', 'Segoe UI'], ['Georgia', 'Georgia'], ['Times New Roman', 'Times New Roman'],
    ['Century Gothic', 'Century Gothic'], ['Trebuchet MS', 'Trebuchet MS'], ['Verdana', 'Verdana'], ['Franklin Gothic Medium', 'Franklin Gothic Book'], ['Garamond', 'Garamond'], ['Consolas', 'Segoe UI'],
  ];
  GP.FONT_LIST = ['Aptos', 'Aptos Display', 'Arial', 'Arial Black', 'Bahnschrift', 'Calibri', 'Calibri Light', 'Cambria', 'Candara', 'Century Gothic', 'Comic Sans MS', 'Consolas', 'Constantia', 'Corbel',
    'Courier New', 'DejaVu Sans', 'Franklin Gothic Book', 'Franklin Gothic Medium', 'Garamond', 'Georgia', 'Impact', 'Liberation Sans', 'Liberation Serif', 'Lucida Console', 'Noto Sans', 'Noto Serif', 'Palatino Linotype',
    'Roboto', 'Segoe Print', 'Segoe Script', 'Segoe UI', 'Segoe UI Light', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Ubuntu', 'Verdana'];
  // Linux-friendly fallbacks for common Office fonts
  GP.FONT_FALLBACK = { Aptos: "'Aptos','Segoe UI','Carlito','Calibri','Noto Sans','DejaVu Sans',sans-serif", 'Aptos Display': "'Aptos Display','Aptos','Segoe UI','Carlito','Noto Sans',sans-serif", Calibri: "'Calibri','Carlito','Noto Sans',sans-serif",
    'Calibri Light': "'Calibri Light','Calibri','Carlito','Noto Sans',sans-serif", Cambria: "'Cambria','Caladea','Noto Serif',serif", Arial: "'Arial','Liberation Sans','Arimo',sans-serif", 'Times New Roman': "'Times New Roman','Liberation Serif','Tinos',serif", 'Courier New': "'Courier New','Liberation Mono',monospace" };
  GP.fontCss = function (name, theme) {
    if (!name) name = '+mn';
    if (name.startsWith('+mj')) name = theme?.fonts?.major || 'Aptos Display';
    else if (name.startsWith('+mn')) name = theme?.fonts?.minor || 'Aptos';
    return GP.FONT_FALLBACK[name] || `'${name.replace(/'/g, '')}',sans-serif`;
  };
  GP.fontName = (name, theme) => (!name || name.startsWith('+mn') ? theme?.fonts?.minor || 'Aptos' : name.startsWith('+mj') ? theme?.fonts?.major || 'Aptos Display' : name);

  GP.makeTheme = function (base, overrides = {}) {
    const t = GP.clone({ ...base, decor: undefined });
    t.decor = base.decor;
    Object.assign(t, overrides);
    return t;
  };

  // ---------------------------------------------------------------- text level styles (master defaults)
  const lvlBody = (i, size) => ({ size, color: { s: 'tx1' }, font: '+mn-lt', marL: 18 + i * 36, indent: -18, bullet: { type: 'char', char: '•', font: 'Arial' }, lnSpc: 0.9, spcBef: 10 - (i ? 5 : 0), align: 'l' });
  GP.LEVELS = {
    title: [{ size: 44, color: { s: 'tx1' }, font: '+mj-lt', lnSpc: 0.9, align: 'l', bullet: null, marL: 0, indent: 0 }],
    ctrTitle: [{ size: 60, color: { s: 'tx1' }, font: '+mj-lt', lnSpc: 0.9, align: 'ctr', bullet: null, marL: 0, indent: 0, anchor: 'b' }],
    subTitle: [{ size: 24, color: { s: 'tx1' }, font: '+mn-lt', align: 'ctr', bullet: null, marL: 0, indent: 0, lnSpc: 0.9, spcBef: 10 }],
    body: [lvlBody(0, 28), lvlBody(1, 24), lvlBody(2, 20), lvlBody(3, 18), lvlBody(4, 18), lvlBody(5, 18), lvlBody(6, 18), lvlBody(7, 18), lvlBody(8, 18)],
    sectionTitle: [{ size: 60, color: { s: 'tx1' }, font: '+mj-lt', lnSpc: 0.9, align: 'l', bullet: null, marL: 0, indent: 0 }],
    sectionBody: [{ size: 24, color: { s: 'tx1', mods: { tint: 0.75 } }, font: '+mn-lt', bullet: null, marL: 0, indent: 0, align: 'l' }],
    caption: [{ size: 16, color: { s: 'tx1' }, font: '+mn-lt', bullet: null, marL: 0, indent: 0, align: 'l' }],
    other: [{ size: 18, color: { s: 'tx1' }, font: '+mn-lt', bullet: null, marL: 0, indent: 0, align: 'l' }],
    shape: [{ size: 18, color: { s: 'lt1' }, font: '+mn-lt', bullet: null, marL: 0, indent: 0, align: 'ctr' }],
  };
  GP.PROMPTS = { title: 'Click to add title', ctrTitle: 'Click to add title', subTitle: 'Click to add subtitle', body: 'Click to add text', obj: 'Click to add text', pic: 'Click icon to add picture', sectionBody: 'Click to add text' };

  GP.emptyText = function (style = 'other', opts = {}) {
    return { anchor: opts.anchor || 't', wrap: true, autofit: opts.autofit || null, insets: { l: 7.2, t: 3.6, r: 7.2, b: 3.6 }, lvls: GP.clone(GP.LEVELS[style] || GP.LEVELS.other), paras: [{ runs: [] }] };
  };
  GP.textFromString = function (str, style) {
    const t = GP.emptyText(style);
    t.paras = String(str).split('\n').map((line) => ({ runs: line ? [{ text: line }] : [] }));
    return t;
  };
  GP.plainText = (t) => (t?.paras || []).map((p) => p.runs.map((r) => r.text).join('')).join('\n');

  // ---------------------------------------------------------------- layouts
  // positions expressed as fractions of the slide so they work for 16:9 and 4:3
  const ph = (type, x, y, w, h, style, extra = {}) => ({ ph: type, x, y, w, h, style, ...extra });
  GP.LAYOUTS = [
    { id: 'title', name: 'Title Slide', phs: [ph('ctrTitle', 0.125, 0.1636, 0.75, 0.3481, 'ctrTitle', { anchor: 'b' }), ph('subTitle', 0.125, 0.5251, 0.75, 0.2414, 'subTitle')] },
    { id: 'obj', name: 'Title and Content', phs: [ph('title', 0.0688, 0.0532, 0.8625, 0.1933, 'title', { anchor: 'ctr' }), ph('body', 0.0688, 0.2662, 0.8625, 0.6343, 'body')] },
    { id: 'secHead', name: 'Section Header', phs: [ph('title', 0.0682, 0.2492, 0.8625, 0.4152, 'sectionTitle', { anchor: 'b' }), ph('body', 0.0682, 0.668, 0.8625, 0.2185, 'sectionBody')] },
    { id: 'twoObj', name: 'Two Content', phs: [ph('title', 0.0688, 0.0532, 0.8625, 0.1933, 'title', { anchor: 'ctr' }), ph('body', 0.0688, 0.2662, 0.425, 0.6343, 'body'), ph('body', 0.5063, 0.2662, 0.425, 0.6343, 'body')] },
    { id: 'twoTxTwoObj', name: 'Comparison', phs: [ph('title', 0.0688, 0.0532, 0.8625, 0.1933, 'title', { anchor: 'ctr' }), ph('body', 0.0688, 0.245, 0.4231, 0.12, 'caption', { anchor: 'b', bold: true }), ph('body', 0.0688, 0.365, 0.4231, 0.5354, 'body'), ph('body', 0.5063, 0.245, 0.425, 0.12, 'caption', { anchor: 'b', bold: true }), ph('body', 0.5063, 0.365, 0.425, 0.5354, 'body')] },
    { id: 'titleOnly', name: 'Title Only', phs: [ph('title', 0.0688, 0.0532, 0.8625, 0.1933, 'title', { anchor: 'ctr' })] },
    { id: 'blank', name: 'Blank', phs: [] },
    { id: 'objTx', name: 'Content with Caption', phs: [ph('title', 0.0688, 0.0667, 0.3229, 0.2333, 'title', { anchor: 'b', size: 32 }), ph('body', 0.425, 0.144, 0.5063, 0.7106, 'body'), ph('body', 0.0688, 0.3, 0.3229, 0.5556, 'caption')] },
    { id: 'picTx', name: 'Picture with Caption', phs: [ph('title', 0.0688, 0.0667, 0.3229, 0.2333, 'title', { anchor: 'b', size: 32 }), ph('pic', 0.425, 0.144, 0.5063, 0.7106, 'other'), ph('body', 0.0688, 0.3, 0.3229, 0.5556, 'caption')] },
  ];

  GP.makePlaceholder = function (p, W, H) {
    const el = { id: GP.uid(), type: 'shape', geom: 'rect', name: '', x: p.x * W, y: p.y * H, w: p.w * W, h: p.h * H, rot: 0, fill: null, line: null, ph: { type: p.ph }, text: GP.emptyText(p.style, { anchor: p.anchor }) };
    if (p.size) el.text.lvls[0].size = p.size;
    if (p.bold) el.text.lvls[0].bold = true;
    if (p.style === 'body' || p.style === 'subTitle') el.text.autofit = { type: 'norm' };
    const nm = { ctrTitle: 'Title', title: 'Title', subTitle: 'Subtitle', body: 'Content Placeholder', pic: 'Picture Placeholder' };
    el.name = `${nm[p.ph] || 'Placeholder'} ${Math.floor(Math.random() * 90) + 1}`;
    return el;
  };

  GP.newSlide = function (pres, layoutId = 'obj') {
    const lay = GP.LAYOUTS.find((l) => l.id === layoutId) || GP.LAYOUTS[1];
    return { id: GP.uid('s'), layout: lay.id, bg: null, elements: lay.phs.map((p) => GP.makePlaceholder(p, pres.width, pres.height)), transition: null, animations: [], notes: '', hidden: false, comments: [] };
  };

  GP.newPresentation = function (themeId = 'office', variant = 'default') {
    const base = GP.THEMES.find((t) => t.id === themeId) || GP.THEMES[0];
    const theme = GP.makeTheme(base);
    if (variant && GP.VARIANTS[variant]) Object.assign(theme.colors, GP.VARIANTS[variant]);
    const pres = { width: 960, height: 540, theme, themeId: base.id, media: {}, slides: [], sections: [], props: { title: '', author: '' }, masterEls: null };
    pres.slides.push(GP.newSlide(pres, 'title'));
    return pres;
  };

  // master decorations: imported files carry explicit master/layout shapes; built-in themes compute them
  GP.decorFor = function (pres, slide) {
    if (slide.layoutEls) return slide.layoutEls; // imported layout + master shapes
    const base = GP.THEMES.find((t) => t.id === pres.themeId);
    const fn = pres.theme.decor || base?.decor;
    if (!fn) return [];
    const isTitle = slide.layout === 'title' || slide.layout === 'secHead';
    return fn(pres.width, pres.height, isTitle).map((e, i) => ({ id: `decor${i}`, rot: 0, ...e }));
  };
  GP.bgFor = (pres, slide) => slide.bg || slide.layoutBg || pres.theme.bg || { type: 'solid', color: { s: 'bg1' } };

  // ---------------------------------------------------------------- history (undo / redo)
  GP.History = class {
    constructor() { this.undoStack = []; this.redoStack = []; }
    snap(pres) { const { media, ...rest } = pres; return JSON.stringify(rest, (k, v) => (k === 'decor' ? undefined : v)); }
    push(pres, label) {
      this.undoStack.push({ label, state: this.snap(pres) });
      if (this.undoStack.length > 100) this.undoStack.shift();
      this.redoStack = [];
    }
    restore(pres, state) {
      const media = pres.media; const decor = pres.theme.decor;
      const o = JSON.parse(state);
      Object.keys(pres).forEach((k) => delete pres[k]);
      Object.assign(pres, o, { media });
      pres.theme.decor = decor;
    }
    undo(pres) { const s = this.undoStack.pop(); if (!s) return null; this.redoStack.push({ label: s.label, state: this.snap(pres) }); this.restore(pres, s.state); return s.label; }
    redo(pres) { const s = this.redoStack.pop(); if (!s) return null; this.undoStack.push({ label: s.label, state: this.snap(pres) }); this.restore(pres, s.state); return s.label; }
  };

  // ---------------------------------------------------------------- media
  GP.addMedia = function (pres, dataUrl, mime) {
    const id = GP.uid('m');
    pres.media[id] = { url: dataUrl, mime: mime || (dataUrl.match(/^data:([^;]+)/) || [])[1] || 'image/png' };
    return id;
  };
  GP.mediaUrl = (pres, id) => pres.media?.[id]?.url || '';
  GP.bufToDataUrl = function (buf, mime) {
    const bytes = new Uint8Array(buf); let bin = ''; const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return `data:${mime};base64,${btoa(bin)}`;
  };
  GP.dataUrlToBytes = function (url) {
    const b64 = url.split(',')[1] || ''; const bin = atob(b64); const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };
  GP.MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', webp: 'image/webp', tif: 'image/tiff', tiff: 'image/tiff', emf: 'image/x-emf', wmf: 'image/x-wmf',
    mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg', wma: 'audio/x-ms-wma', wmv: 'video/x-ms-wmv' };
})(window.GP);
