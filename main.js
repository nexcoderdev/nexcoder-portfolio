(function () {
  'use strict';
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  document.getElementById('year').textContent = new Date().getFullYear();

  // Nav: scrolled state + mobile toggle
  var nav = document.querySelector('.nav');
  var toggle = document.querySelector('.nav-toggle');
  var links = document.querySelector('.nav-links');
  function onScroll() { nav.classList.toggle('scrolled', window.scrollY > 30); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  toggle.addEventListener('click', function () {
    var open = links.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  links.addEventListener('click', function (e) {
    if (e.target.closest('a')) { links.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); }
  });

  // Typed role
  var typed = document.getElementById('typed');
  var words = ['AI Automation Developer', 'Workflow Builder', 'Problem Solver', 'AI Automation Developer'];
  if (typed && !reduce) {
    var wi = 0, ci = words[0].length, deleting = true, pause = 1600;
    setTimeout(function tick() {
      var w = words[wi];
      if (deleting) { ci--; if (ci <= 0) { deleting = false; wi = (wi + 1) % words.length; } }
      else { ci++; if (ci >= words[wi].length) { deleting = true; typed.textContent = words[wi]; return setTimeout(tick, pause); } }
      typed.textContent = (deleting ? w : words[wi]).slice(0, Math.max(ci, 0));
      setTimeout(tick, deleting ? 45 : 90);
    }, pause);
  }

  // Scroll reveals + skill bars + counters
  var reveals = document.querySelectorAll('.reveal');
  function activate(el) {
    el.classList.add('in');
    if (el.classList.contains('skill')) {
      var bar = el.querySelector('.bar i');
      if (bar) bar.style.width = el.getAttribute('data-level') + '%';
    }
    el.querySelectorAll('[data-count]').forEach(function (n) {
      var target = +n.getAttribute('data-count');
      if (reduce) { n.textContent = target; return; }
      var start = performance.now();
      (function step(t) {
        var p = Math.min((t - start) / 1200, 1);
        n.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      })(start);
    });
  }
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          var delay = (Array.prototype.indexOf.call(en.target.parentNode.children, en.target) % 4) * 90;
          setTimeout(function () { activate(en.target); }, delay);
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(activate);
  }

  // Holo sheen follows pointer (all devices), 3D tilt on desktop only
  document.querySelectorAll('.holo-card').forEach(function (card) {
    card.addEventListener('pointermove', function (e) {
      var r = card.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      card.style.setProperty('--mx', x + 'px');
      card.style.setProperty('--my', y + 'px');
      if (finePointer && !reduce && card.classList.contains('tilt')) {
        var rx = ((y / r.height) - 0.5) * -10, ry = ((x / r.width) - 0.5) * 12;
        card.style.transform = 'perspective(900px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) translateZ(0)';
      }
    });
    card.addEventListener('pointerleave', function () { card.style.transform = ''; });
  });

  // Custom cursor (desktop only)
  if (finePointer && !reduce) {
    document.body.classList.add('has-cursor');
    var dot = document.querySelector('.cursor-dot'), ring = document.querySelector('.cursor-ring');
    var mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    window.addEventListener('mousemove', function (e) { mx = e.clientX; my = e.clientY; document.body.classList.add('cursor-live'); }, { passive: true });
    document.addEventListener('mouseleave', function () { document.body.classList.remove('cursor-live'); });
    (function loop() {
      rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
      dot.style.transform = 'translate(' + (mx - 3) + 'px,' + (my - 3) + 'px)';
      var s = ring.offsetWidth / 2;
      ring.style.transform = 'translate(' + (rx - s) + 'px,' + (ry - s) + 'px)';
      requestAnimationFrame(loop);
    })();
    document.querySelectorAll('a, button, .holo-card').forEach(function (el) {
      el.addEventListener('mouseenter', function () { ring.classList.add('hover'); });
      el.addEventListener('mouseleave', function () { ring.classList.remove('hover'); });
    });
    // Magnetic buttons
    document.querySelectorAll('.magnetic').forEach(function (b) {
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect();
        b.style.transform = 'translate(' + (e.clientX - r.left - r.width / 2) * 0.25 + 'px,' + (e.clientY - r.top - r.height / 2) * 0.35 + 'px)';
      });
      b.addEventListener('mouseleave', function () { b.style.transform = ''; });
    });
  }
})();

(function(){
  var f=document.getElementById('contact-form'); if(!f) return;
  var st=document.getElementById('cf-status');
  f.addEventListener('submit',function(e){
    e.preventDefault(); st.className='cf-status mono'; st.textContent='Sending...';
    fetch(f.action,{method:'POST',headers:{'Accept':'application/json'},body:new FormData(f)})
      .then(function(r){return r.json();})
      .then(function(d){ if(d.success===true||d.success==='true'){st.textContent='Message sent. Thanks!'; f.reset();} else {st.className='cf-status mono err'; st.textContent='Could not send. Please try again.';} })
      .catch(function(){st.className='cf-status mono err'; st.textContent='Could not send. Please try again.';});
  });
})();
