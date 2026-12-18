/* analyse-page.js — à coller dans la console DevTools (ou exécuter via un outil navigateur)
 * sur la page à analyser, APRÈS chargement complet. Renvoie un objet JSON (copié aussi
 * dans le presse-papier si possible) qui sert de base au prompt Claude Code.
 * Usage : (await analysePage())  — options : { scrollProbe: true, mouseProbe: true }
 */
async function analysePage(opts = {}) {
  const { scrollProbe = true, mouseProbe = true } = opts;
  const W = window, D = document, R = {};
  const sel = (el) => {
    if (!el || !el.tagName) return String(el);
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const c = (typeof el.className === 'string' ? el.className : el.className?.baseVal || '')
      .trim().split(/\s+/).filter(Boolean).slice(0, 3);
    if (c.length) s += '.' + c.join('.');
    return s;
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const frames = (n = 2) => new Promise((r) => { const f = () => (--n ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); });

  /* 1. Librairies : globals + URLs de scripts + marqueurs DOM */
  const scripts = [...D.scripts].map((s) => s.src).filter(Boolean);
  const html = D.documentElement;
  const has = (re) => scripts.some((u) => re.test(u));
  const libs = {
    gsap: W.gsap?.version || (has(/gsap/i) ? 'script' : null),
    ScrollTrigger: !!(W.ScrollTrigger || W.gsap?.core?.globals?.()?.ScrollTrigger),
    gsapPlugins: W.gsap?.core?.globals ? Object.keys(W.gsap.core.globals()).filter((k) => /^[A-Z]/.test(k)) : [],
    lenis: !!(W.lenis || W.Lenis || html.classList.contains('lenis') || has(/lenis/i)),
    locomotive: !!(html.classList.contains('has-scroll-smooth') || D.querySelector('[data-scroll-container]') || has(/locomotive/i)),
    framerMotion: !!(D.querySelector('[data-framer-appear-id],[data-framer-component-type],[data-projection-id]') || has(/framer|motion/i)),
    framerSite: !!D.querySelector('meta[name="generator"][content*="Framer"]'),
    webflowIX: !!(D.querySelector('[data-w-id]') || W.Webflow),
    three: !!(W.THREE || W.__THREE__ || has(/three/i)),
    canvas: [...D.querySelectorAll('canvas')].map((c) => ({ sel: sel(c), w: c.width, h: c.height, fixed: getComputedStyle(c).position })),
    splitText: !!(D.querySelector('.char,.word,.line,[data-split],[aria-label] > div > div') && D.querySelectorAll('.char,[class*="char"]').length > 10),
    aos: !!D.querySelector('[data-aos]'),
    swiper: !!(W.Swiper || D.querySelector('.swiper')),
    barba: !!(W.barba || D.querySelector('[data-barba]')),
    anime: !!W.anime, motionOne: !!W.Motion, lottie: !!(W.lottie || W.bodymovin || D.querySelector('lottie-player,dotlottie-player')),
    nextjs: !!(W.__NEXT_DATA__ || W.next || D.querySelector('#__next,script[src*="/_next/"]')),
    nuxt: !!W.__NUXT__, astro: !!D.querySelector('astro-island'),
  };
  R.libs = Object.fromEntries(Object.entries(libs).filter(([, v]) => v && (!Array.isArray(v) || v.length)));
  R.scripts = scripts.slice(0, 60);

  /* 2. ScrollTrigger + timelines GSAP */
  const ST = W.ScrollTrigger || W.gsap?.core?.globals?.()?.ScrollTrigger;
  if (ST?.getAll) {
    R.scrollTriggers = ST.getAll().map((t) => ({
      trigger: sel(t.trigger), pin: t.pin ? sel(t.pin) : null,
      start: t.vars.start, end: t.vars.end, scrub: t.vars.scrub, snap: !!t.vars.snap,
      toggleActions: t.vars.toggleActions, horizontal: t.vars.horizontal,
      animTargets: t.animation?.targets?.().slice(0, 5).map(sel),
      animVars: t.animation?.vars ? JSON.stringify(t.animation.vars, (k, v) => (typeof v === 'function' ? 'fn' : v instanceof Element ? sel(v) : v)).slice(0, 300) : null,
    }));
  }
  if (W.gsap?.globalTimeline) {
    const out = [];
    const walk = (tl, depth) => tl.getChildren(false, true, true).forEach((c) => {
      if (out.length > 80) return;
      if (c.getChildren) walk(c, depth + 1);
      else out.push({ depth, targets: (c.targets?.() || []).slice(0, 4).map(sel), dur: c.duration(), delay: c.delay(),
        vars: JSON.stringify(c.vars, (k, v) => (typeof v === 'function' ? 'fn' : v instanceof Element ? sel(v) : k === 'scrollTrigger' ? '[ST]' : v)).slice(0, 250) });
    });
    try { walk(W.gsap.globalTimeline, 0); } catch (e) {}
    R.gsapTweens = out;
  }

  /* 3. Animations CSS / WAAPI, keyframes, transitions */
  const keyframes = {}, transitions = new Set(), mediaQ = new Set(), cssVars = {};
  for (const sh of D.styleSheets) {
    let rules; try { rules = sh.cssRules; } catch (e) { continue; }
    const scan = (rs) => { for (const r of rs) {
      if (r.type === 7) keyframes[r.name] = r.cssText.slice(0, 400);
      else if (r.type === 4) { mediaQ.add(r.conditionText || r.media.mediaText); scan(r.cssRules); }
      else if (r.style) {
        if (r.style.transition && !/^all 0s/.test(r.style.transition)) transitions.add(r.selectorText + ' { transition: ' + r.style.transition + ' }');
        if (r.selectorText === ':root' || r.selectorText === 'html') for (const p of r.style) if (p.startsWith('--')) cssVars[p] = r.style.getPropertyValue(p).trim();
      }
    } };
    scan(rules);
  }
  R.cssKeyframes = keyframes;
  R.cssTransitions = [...transitions].slice(0, 40);
  R.mediaQueries = [...mediaQ].slice(0, 20);
  R.cssVariables = Object.fromEntries(Object.entries(cssVars).slice(0, 80));
  R.runningAnimations = D.getAnimations().slice(0, 40).map((a) => ({
    type: a.constructor.name, name: a.animationName || a.transitionProperty || a.id,
    target: sel(a.effect?.target), duration: a.effect?.getTiming?.().duration, easing: a.effect?.getTiming?.().easing,
    iterations: a.effect?.getTiming?.().iterations,
  }));
  R.scrollDrivenCSS = !!Object.values(keyframes).length && [...D.querySelectorAll('*')].some((e) => { const s = getComputedStyle(e); return s.animationTimeline && s.animationTimeline !== 'auto'; });

  /* 4. Design tokens : typo, couleurs, layout */
  const count = (arr) => Object.entries(arr.reduce((m, v) => ((m[v] = (m[v] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  const vis = [...D.body.querySelectorAll('*')].filter((e) => e.offsetWidth && e.offsetHeight).slice(0, 4000);
  const cs = vis.map((e) => [e, getComputedStyle(e)]);
  R.typography = ['h1', 'h2', 'h3', 'p', 'a', 'button', 'body'].map((t) => {
    const e = t === 'body' ? D.body : D.querySelector(t); if (!e) return null;
    const s = getComputedStyle(e);
    return { tag: t, font: s.fontFamily, size: s.fontSize, weight: s.fontWeight, lh: s.lineHeight, ls: s.letterSpacing, transform: s.textTransform, color: s.color };
  }).filter(Boolean);
  R.fontsLoaded = [...new Set([...D.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.style}`))];
  R.colors = { text: count(cs.map(([, s]) => s.color)).slice(0, 8), backgrounds: count(cs.map(([, s]) => s.backgroundColor).filter((c) => c !== 'rgba(0, 0, 0, 0)')).slice(0, 8) };
  R.radii = count(cs.map(([, s]) => s.borderRadius).filter((v) => v !== '0px')).slice(0, 6);
  R.blendModes = count(cs.map(([, s]) => s.mixBlendMode).filter((v) => v !== 'normal')).slice(0, 4);
  R.viewport = { w: innerWidth, h: innerHeight, docH: D.documentElement.scrollHeight };

  /* 5. Structure : sections principales */
  const main = D.querySelector('main') || D.body;
  R.structure = [...main.children].filter((e) => e.offsetHeight > 40).slice(0, 30).map((e) => {
    const s = getComputedStyle(e);
    return { sel: sel(e), h: e.offsetHeight, display: s.display, position: s.position,
      grid: s.display.includes('grid') ? s.gridTemplateColumns : undefined,
      heading: e.querySelector('h1,h2,h3')?.textContent.trim().slice(0, 40),
      imgs: e.querySelectorAll('img,picture,video,canvas').length, children: e.children.length };
  });
  R.fixedOrSticky = cs.filter(([, s]) => s.position === 'fixed' || s.position === 'sticky').slice(0, 15).map(([e, s]) => ({ sel: sel(e), pos: s.position, z: s.zIndex, pe: s.pointerEvents, w: e.offsetWidth, h: e.offsetHeight }));

  /* 6. Curseur : curseur natif masqué, curseur custom, éléments qui réagissent à la souris */
  const cursorNone = cs.filter(([, s]) => s.cursor === 'none').map(([e]) => sel(e));
  const customCursor = cs.filter(([e, s]) => (s.position === 'fixed' || s.position === 'absolute') && s.pointerEvents === 'none' && e.offsetWidth < 200 && e.offsetHeight < 200 && /cursor|pointer|follower|ball|dot|blob/i.test(sel(e) + (e.dataset ? Object.keys(e.dataset).join() : '')));
  R.cursor = { cursorNoneOn: cursorNone.slice(0, 5), customCursorCandidates: customCursor.map(([e, s]) => ({ sel: sel(e), w: e.offsetWidth, h: e.offsetHeight, blend: s.mixBlendMode, radius: s.borderRadius, bg: s.backgroundColor })) };
  R.cursor.dataAttrs = [...new Set([...D.querySelectorAll('*')].flatMap((e) => [...e.attributes].map((a) => a.name)).filter((n) => /cursor|magnet|hover|parallax|tilt|data-speed|data-lag|data-scroll/i.test(n)))];

  // Recherche de mots-clés dans le code JS (scripts same-origin / CORS ok)
  const kw = { mousemove: /mousemove/g, pointermove: /pointermove/g, clientX: /clientX/g, quickTo: /quickTo/g, quickSetter: /quickSetter/g, magnetic: /magnet/gi, lerp: /lerp/g, mouseenter: /mouseenter/g, deviceorientation: /deviceorientation/g, requestAnimationFrame: /requestAnimationFrame/g };
  const kwHits = {};
  for (const u of scripts.slice(0, 25)) {
    try { const t = await (await fetch(u)).text(); for (const [k, re] of Object.entries(kw)) { const n = (t.match(re) || []).length; if (n) kwHits[k] = (kwHits[k] || 0) + n; } } catch (e) {}
  }
  for (const s of D.querySelectorAll('script:not([src])')) for (const [k, re] of Object.entries(kw)) { const n = (s.textContent.match(re) || []).length; if (n) kwHits[k] = (kwHits[k] || 0) + n; }
  R.jsKeywordHits = kwHits;

  // Sonde dynamique : on simule la souris et on regarde quels éléments changent
  const snap = () => new Map(vis.slice(0, 2500).map((e) => { const s = getComputedStyle(e); return [e, s.transform + '|' + s.translate + '|' + s.opacity + '|' + s.left + '|' + s.top + '|' + s.clipPath]; }));
  const diff = (a, b) => [...a].filter(([e, v]) => b.get(e) !== v).map(([e]) => e);
  if (mouseProbe) {
    const fire = (x, y, target = D.elementFromPoint(x, y) || D.body) => {
      for (const type of ['pointermove', 'mousemove']) {
        const Ev = type.startsWith('pointer') ? PointerEvent : MouseEvent;
        const ev = new Ev(type, { clientX: x, clientY: y, pageX: x, pageY: y + scrollY, bubbles: true, cancelable: true, view: W });
        target.dispatchEvent(ev);
      }
    };
    fire(innerWidth * 0.2, innerHeight * 0.2); await sleep(400); await frames();
    const a = snap();
    fire(innerWidth * 0.8, innerHeight * 0.8); await sleep(150); await frames();
    const b = snap();
    await sleep(700); const c = snap();
    const moved = diff(a, c);
    const lagging = moved.filter((e) => b.get(e) !== c.get(e)); // continue de bouger après l'event => lerp / inertie
    R.mouseReactive = moved.slice(0, 25).map((e) => ({ sel: sel(e), before: a.get(e).slice(0, 120), after: c.get(e).slice(0, 120), smoothed: lagging.includes(e) }));
    // Sonde hover / aimant sur les liens & boutons
    const btns = [...D.querySelectorAll('a,button,[class*="magnet"],[data-magnetic]')].filter((e) => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight && r.width > 0; }).slice(0, 6);
    R.hoverProbe = [];
    for (const btn of btns) {
      const r = btn.getBoundingClientRect(); const s0 = snap();
      btn.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false })); btn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      fire(r.left + r.width * 0.9, r.top + r.height * 0.9, btn); await sleep(350);
      const ch = diff(s0, snap()); if (ch.length) R.hoverProbe.push({ on: sel(btn), changed: ch.slice(0, 6).map(sel) });
      btn.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false })); btn.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })); await sleep(150);
    }
  }

  // Sonde scroll : éléments dont le style change avec le scroll (parallax, reveal, pin)
  if (scrollProbe) {
    const y0 = scrollY, steps = [0, 0.25, 0.5, 0.75].map((p) => Math.round(p * (D.documentElement.scrollHeight - innerHeight)));
    const changed = new Map();
    let prev = null;
    for (const y of steps) {
      if (W.lenis?.scrollTo) W.lenis.scrollTo(y, { immediate: true }); else W.scrollTo(0, y);
      await sleep(600); await frames(3);
      const s = snap();
      if (prev) diff(prev, s).forEach((e) => changed.set(e, (changed.get(e) || 0) + 1));
      prev = s;
    }
    if (W.lenis?.scrollTo) W.lenis.scrollTo(y0, { immediate: true }); else W.scrollTo(0, y0);
    R.scrollReactive = [...changed].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([e, n]) => ({ sel: sel(e), changes: n, transform: getComputedStyle(e).transform.slice(0, 80) }));
    R.smoothScroll = { htmlClasses: html.className, scrollBehavior: getComputedStyle(html).scrollBehavior };
  }

  try { await navigator.clipboard.writeText(JSON.stringify(R, null, 2)); } catch (e) {}
  return R;
}

/* analyseParticles() — sonde dédiée aux effets canvas / WebGL / particules.
 * Usage : (await analyseParticles())
 * - liste les canvas (contexte 2d / webgl / webgl2, taille, position, parent)
 * - repère les libs de particules (three, tsParticles, particles.js, pixi, ogl, regl, p5)
 * - fouille le JS chargé : shaders (gl_PointSize), écouteurs souris, et surtout les panneaux de
 *   réglages internes du type {key, label, min, max, def} qui donnent les vraies valeurs par défaut
 * - extrait des extraits autour des formules de falloff (Math.exp(-d²/…)) et des tailles de buffers
 */
async function analyseParticles() {
  const W = window, D = document, R = {};
  R.canvases = [...D.querySelectorAll('canvas')].map((c) => {
    let ctx = 'inconnu';
    // ne pas créer de contexte : on lit celui qui existe déjà si possible
    for (const t of ['webgl2', 'webgl', '2d']) { try { if (c.getContext(t)) { ctx = t; break; } } catch (e) {} }
    const s = getComputedStyle(c), r = c.getBoundingClientRect();
    return { ctx, px: `${c.width}x${c.height}`, css: `${Math.round(r.width)}x${Math.round(r.height)}`, position: s.position,
      pe: s.pointerEvents, z: s.zIndex, cls: (c.className || '').toString().slice(0, 80), parent: (c.parentElement?.className || '').toString().slice(0, 80) };
  });
  R.libs = Object.keys(W).filter((k) => /^(THREE|__THREE__|tsParticles|particlesJS|pJSDom|PIXI|OGL|createREGL|p5)$/.test(k));
  const urls = [...new Set([...D.scripts].map((s) => s.src).filter(Boolean).concat(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /\.m?js(\?|$)/.test(n))))];
  const kw = ['gl_PointSize', 'drawArrays', 'drawArraysInstanced', 'Float32Array', 'getImageData', 'pointermove', 'mousemove', 'requestAnimationFrame', 'Math.exp(-', 'spring', 'damping', 'stiffness', 'lerp'];
  R.chunks = []; R.tunables = []; R.snippets = [];
  for (const u of urls.slice(0, 60)) {
    let t; try { t = await (await fetch(u)).text(); } catch (e) { continue; }
    const hits = Object.fromEntries(kw.map((k) => [k, t.split(k).length - 1]).filter(([, n]) => n));
    if (!hits.gl_PointSize && !(hits.Float32Array && (hits.pointermove || hits.mousemove))) continue;
    const name = u.split('/').pop();
    R.chunks.push({ name, len: t.length, hits });
    const re = /\{key:"(\w+)",(?:group:"([^"]*)",)?label:"([^"]*)",min:([^,]*),max:([^,]*),step:([^,]*),def:([^,}]*)(?:[^}]*?hint:"((?:[^"\\]|\\.)*)")?/g;
    let m; while ((m = re.exec(t)) && R.tunables.length < 200) R.tunables.push({ chunk: name, group: m[2], key: m[1], label: m[3], def: m[7], range: `${m[4]}..${m[5]}`, hint: (m[8] || '').slice(0, 160) });
    for (const pat of [/Math\.exp\(-[^)]{0,40}\/[^)]{0,30}\)/g, /new Float32Array\(\d*\*?\w+\)/g, /\d{3,5}\s*:\s*\d{3,5}|\?\s*\d{3,5}\s*:\s*\w\s*\?\s*\d{3,5}\s*:\s*\d[\de]*/g]) {
      let k = 0; while ((m = pat.exec(t)) && k++ < 15) R.snippets.push({ chunk: name, at: m.index, code: t.slice(Math.max(0, m.index - 160), m.index + 200).replace(/\s+/g, ' ') });
    }
  }
  try { await navigator.clipboard.writeText(JSON.stringify(R, null, 2)); } catch (e) {}
  return R;
}
