// NEXCODER AI: live news box with Global (cyber intel) and India (tech + cyber) tabs.
// Briefs come from the nexcoder-news Worker, where Workers AI writes them in its own words.
// The list is a plain native scroller: a finger always scrolls it. Auto-advance is a gentle
// scrollTo that only runs while nobody is touching, and steps aside the moment they do.
(function () {
  'use strict';
  var API = 'https://nexcoder-news.rakeshautomp-cloudflare.workers.dev/';
  var CATS = {
    global: { url: API, scan: 'scanning 6 global threat feeds' },
    india: { url: API + '?cat=india', scan: 'scanning 8 Indian tech & cyber feeds' }
  };
  var KEY = 'nx-intel-v3-', TABKEY = 'nx-intel-tab', MAX_AGE = 20 * 60 * 1000, MINKEY = 'nx-intel-min';
  
  var box = document.getElementById('ai-intel');
  if (!box) return;
  var view = box.querySelector('.ai-view'), track = box.querySelector('.ai-track');
  var statusT = box.querySelector('.ai-status-t'), minBtn = box.querySelector('.ai-min');
  var tabs = [].slice.call(box.querySelectorAll('.ai-tab'));
  var phone = window.matchMedia('(max-width: 720px)').matches;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var store = {}, cur = 'global', shown = false;
  try { if (localStorage.getItem(TABKEY) === 'india') cur = 'india'; } catch (e) {}

  function ago(iso) {
    var t = Date.parse(iso || '');
    if (!t) return '';
    var m = Math.max(1, Math.round((Date.now() - t) / 60000));
    return m < 60 ? m + 'm ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago';
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function safe(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }

  // Typewriter status line
  var li = 0, ci = 0, typing = true;
  function lines() { return [CATS[cur].scan, 'correlating signals', 'writing briefs', 'monitoring live']; }
  function typeTick() {
    var d = store[cur], L = lines();
    var target = d ? L[li] : 'connecting to intel network';
    if (d && li === 3) target = 'live · ' + d.items.length + ' briefs · updated ' + ago(d.updated);
    if (typing) { ci++; if (ci >= target.length) { typing = false; setTimeout(typeTick, 2600); statusT.textContent = target; return; } }
    else { ci = Math.max(0, ci - 3); if (ci === 0) { typing = true; li = (li + 1) % L.length; } }
    statusT.textContent = target.slice(0, ci);
    setTimeout(typeTick, typing ? 38 : 14);
  }

  function render() {
    var d = store[cur];
    track.innerHTML = '';
    if (!d) { track.appendChild(el('p', 'ai-empty', 'Loading ' + (cur === 'india' ? 'India' : 'global') + ' briefs…')); return; }
    d.items.slice(0, 12).forEach(function (it) {
      var link = safe(it.link);
      var c = el(link ? 'a' : 'article', 'ai-card sev-' + (it.sev || 'med'));
      if (link) { c.href = link; c.target = '_blank'; c.rel = 'noopener noreferrer'; }
      var meta = el('div', 'ai-meta');
      meta.appendChild(el('span', 'ai-tag', it.tag || 'INTEL'));
      meta.appendChild(el('span', 'ai-ago', ago(it.time)));
      c.appendChild(meta);
      c.appendChild(el('h4', 'ai-h', it.headline));
      if (it.brief) c.appendChild(el('p', 'ai-b', it.brief));
      if (it.source) c.appendChild(el('div', 'ai-via', (link ? 'read at ' : 'source · ') + it.source + (link ? ' ↗' : '')));
      track.appendChild(c);
    });
    view.scrollTop = 0;
  }

  // ---------- data, cached per tab ----------
  function readCache(cat) {
    try { var c = JSON.parse(localStorage.getItem(KEY + cat) || 'null'); if (c && c.d && c.d.items && c.d.items.length) return c; } catch (e) {}
    return null;
  }
  var loading = {};
  function load(cat) {
    var c = readCache(cat);
    if (c && !store[cat]) store[cat] = c.d;
    if (c && Date.now() - c.at < MAX_AGE) return;
    if (loading[cat]) return;
    loading[cat] = true;
    fetch(CATS[cat].url, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      loading[cat] = false;
      if (!d || !d.items || !d.items.length) return;
      try { localStorage.setItem(KEY + cat, JSON.stringify({ at: Date.now(), d: d })); } catch (e) {}
      store[cat] = d;
      if (cat === cur) { render(); show(); }
    }).catch(function () { loading[cat] = false; });
  }
  function setTab(cat) {
    if (!CATS[cat]) return;
    cur = cat;
    try { localStorage.setItem(TABKEY, cat); } catch (e) {}
    tabs.forEach(function (t) { var on = t.getAttribute('data-cat') === cat; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.classList.toggle('on', on); t.tabIndex = on ? 0 : -1; });
    li = 0; ci = 0; typing = true; statusT.textContent = '';
    render(); load(cat);
    lastTouch = Date.now();
  }
  tabs.forEach(function (t) {
    t.addEventListener('click', function (e) { e.stopPropagation(); setTab(t.getAttribute('data-cat')); });
  });

  // ---------- continuous auto-scroll: pauses under the finger, resumes right after release ----------
  var lastTouch = 0, holding = false, hovering = false, autoAt = 0, acc = 0, lastT = 0, endWait = 0;
  var SPEED = 24, RESUME = 1200;
  function poke() { lastTouch = Date.now(); }
  view.addEventListener('touchstart', function () { holding = true; poke(); }, { passive: true });
  view.addEventListener('touchend', function () { holding = false; poke(); }, { passive: true });
  view.addEventListener('touchcancel', function () { holding = false; poke(); }, { passive: true });
  view.addEventListener('wheel', poke, { passive: true });
  view.addEventListener('pointerdown', poke, { passive: true });
  view.addEventListener('scroll', function () { if (Date.now() - autoAt > 120) { poke(); acc = view.scrollTop; } }, { passive: true });
  view.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hovering = true; });
  view.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hovering = false; });
  function tick(t) {
    var dt = lastT ? Math.min(t - lastT, 100) : 0; lastT = t;
    var now = Date.now();
    var idle = !holding && !hovering && !document.hidden && shown && !box.classList.contains('min') && now - lastTouch > RESUME;
    if (idle && view.scrollHeight > view.clientHeight + 2) {
      var max = view.scrollHeight - view.clientHeight;
      if (view.scrollTop >= max - 1) {
        if (!endWait) endWait = now + 1800;
        else if (now > endWait) { endWait = 0; acc = 0; autoAt = now + 900; view.scrollTo({ top: 0, behavior: 'smooth' }); lastTouch = now; }
      } else {
        if (Math.abs(acc - view.scrollTop) > 2) acc = view.scrollTop;
        acc += SPEED * dt / 1000; autoAt = now; view.scrollTop = acc;
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ---------- open / minimise ----------
  function show() {
    if (shown) return;
    shown = true;
    box.classList.add('ready');
    document.body.classList.add('has-ai');
    if (phone) { phoneAuto(); window.addEventListener('scroll', phoneAuto, { passive: true }); }
    else setMin(localStorage.getItem(MINKEY) === '1');
  }
  // Phone: stay a small pill over the hero so the CTAs stay clear, then open
  // once the visitor scrolls on, unless they chose to minimise it.
  var userMin = localStorage.getItem(MINKEY) === '1', autoState = null, userOpened = false;
  function phoneAuto() {
    var want = userMin || (!userOpened && (window.scrollY || 0) < window.innerHeight * 0.7);
    if (want !== autoState) { autoState = want; setMin(want, true); }
  }
  function setMin(m, auto) {
    if (!auto) { userMin = m; userOpened = !m; }
    box.classList.toggle('min', m);
    document.body.classList.toggle('ai-open', !m);
    minBtn.setAttribute('aria-label', m ? 'Open NEXCODER AI' : 'Minimise NEXCODER AI');
    if (!auto) { try { localStorage.setItem(MINKEY, m ? '1' : '0'); } catch (e) {} }
    poke();
  }
  minBtn.addEventListener('click', function (e) { e.stopPropagation(); var m = !box.classList.contains('min'); setMin(m); autoState = m; });
  box.addEventListener('click', function () {
    if (box.classList.contains('min')) { setMin(false); autoState = false; }
  });

  setTab(cur);
  if (store[cur]) show();
  // warm the other tab quietly so switching is instant
  setTimeout(function () { load(cur === 'india' ? 'global' : 'india'); }, 2500);
  typeTick();
})();
