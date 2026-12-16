// NEXCODER AI: live cyber-intel box. Briefs come from the nexcoder-news
// Worker, where Workers AI writes them in its own words. Everything stays on this site.
(function () {
  'use strict';
  var API = 'https://nexcoder-news.rakeshautomp-cloudflare.workers.dev/';
  var KEY = 'nx-intel-v2', MAX_AGE = 20 * 60 * 1000, MINKEY = 'nx-intel-min';
  var box = document.getElementById('ai-intel');
  if (!box) return;
  var track = box.querySelector('.ai-track'), statusT = box.querySelector('.ai-status-t'), minBtn = box.querySelector('.ai-min');
  var phone = window.matchMedia('(max-width: 720px)').matches;
  var data = null;

  function ago(iso) {
    if (!iso) return '';
    var m = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60000));
    return m < 60 ? m + 'm ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago';
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // Typewriter status line
  var lines = ['scanning 6 global threat feeds', 'correlating exploits & breaches', 'writing briefs', 'monitoring live'];
  var li = 0, ci = 0, typing = true;
  function typeTick() {
    var target = data ? lines[li] : 'connecting to intel network';
    if (data && li === 3) target = 'live · ' + data.items.length + ' briefs · updated ' + ago(data.updated);
    if (typing) { ci++; if (ci >= target.length) { typing = false; setTimeout(typeTick, 2600); statusT.textContent = target; return; } }
    else { ci = Math.max(0, ci - 3); if (ci === 0) { typing = true; li = (li + 1) % lines.length; } }
    statusT.textContent = target.slice(0, ci);
    setTimeout(typeTick, typing ? 38 : 14);
  }

  function render(d) {
    data = d;
    var group = el('div', 'ai-group');
    d.items.slice(0, 12).forEach(function (it) {
      var c = el('article', 'ai-card sev-' + (it.sev || 'med'));
      var meta = el('div', 'ai-meta');
      meta.appendChild(el('span', 'ai-tag', it.tag || 'INTEL'));
      meta.appendChild(el('span', 'ai-ago', ago(it.time)));
      c.appendChild(meta);
      c.appendChild(el('h4', 'ai-h', it.headline));
      if (it.brief) c.appendChild(el('p', 'ai-b', it.brief));
      if (!phone && it.source) c.appendChild(el('div', 'ai-via', 'source signal · ' + it.source));
      group.appendChild(c);
    });
    track.innerHTML = '';
    track.appendChild(group);
    var clone = group.cloneNode(true); clone.setAttribute('aria-hidden', 'true'); track.appendChild(clone);
    requestAnimationFrame(function () {
      var h = group.scrollHeight;
      track.style.setProperty('--ai-dur', Math.max(40, h / (phone ? 16 : 20)) + 's');
    });
  }

  function show() {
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
  }
  minBtn.addEventListener('click', function (e) { e.stopPropagation(); var m = !box.classList.contains('min'); setMin(m); autoState = m; });
  box.addEventListener('click', function () {
    if (box.classList.contains('min')) { setMin(false); autoState = false; return; }
  });
  // Touch: tap the feed to pause or resume it.
  box.querySelector('.ai-view').addEventListener('click', function () { box.classList.toggle('paused'); });

  var cached = null;
  try { cached = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (cached && cached.d && cached.d.items && cached.d.items.length) { render(cached.d); show(); }
  if (!cached || Date.now() - cached.at > MAX_AGE) {
    fetch(API, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.items || !d.items.length) return;
      try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), d: d })); } catch (e) {}
      render(d); show();
    }).catch(function () {});
  }
  typeTick();
})();
