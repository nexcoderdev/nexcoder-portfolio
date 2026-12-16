// NEXCODER live threat feed: slim glass ticker of world cyber-security headlines.
(function () {
  'use strict';
  var URL_ = 'https://nexcoder-news.rakeshautomp-cloudflare.workers.dev/';
  var KEY = 'nx-news-v1', MAX_AGE = 30 * 60 * 1000;
  var bar = document.getElementById('threat-feed');
  if (!bar) return;
  var track = bar.querySelector('.tf-track');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ago(iso) {
    if (!iso) return '';
    var m = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60000));
    return m < 60 ? m + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd';
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

  function render(items) {
    if (!items || !items.length) return;
    var group = el('div', 'tf-group');
    items.slice(0, 18).forEach(function (it) {
      var a = el('a', 'tf-item'); a.href = it.link; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.appendChild(el('span', 'tf-src', it.source));
      a.appendChild(el('span', 'tf-title', it.title));
      var t = ago(it.time); if (t) a.appendChild(el('span', 'tf-time', t));
      group.appendChild(a);
      group.appendChild(el('span', 'tf-sep', '\u25C6'));
    });
    track.innerHTML = '';
    track.appendChild(group);
    track.appendChild(group.cloneNode(true)); // seamless loop
    requestAnimationFrame(function () {
      var w = group.scrollWidth, pxps = window.innerWidth < 720 ? 42 : 60;
      track.style.setProperty('--tf-dur', Math.max(30, w / pxps) + 's');
      bar.classList.add('ready');
      document.body.classList.add('has-feed');
    });
  }

  var cached = null;
  try { cached = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  if (cached && cached.items) render(cached.items);
  if (!cached || Date.now() - cached.at > MAX_AGE) {
    fetch(URL_, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.items || !d.items.length) return;
      try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), items: d.items })); } catch (e) {}
      if (!cached) render(d.items);
    }).catch(function () {});
  }

  // Touch: tap the strip once to pause, again to resume (links still open on tap).
  var paused = false;
  bar.addEventListener('touchstart', function (e) {
    if (e.target.closest('.tf-item')) return;
    paused = !paused; bar.classList.toggle('paused', paused);
  }, { passive: true });
  if (reduce) bar.classList.add('paused');
})();
