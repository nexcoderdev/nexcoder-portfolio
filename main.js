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
  var backdrop = document.createElement('div');
  backdrop.className = 'nav-backdrop';
  document.body.appendChild(backdrop);
  function setMenu(open) {
    links.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  toggle.addEventListener('click', function () { setMenu(!links.classList.contains('open')); });
  links.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  backdrop.addEventListener('click', function () { setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  window.addEventListener('resize', function () { if (innerWidth > 720) setMenu(false); });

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

/* ===== v2 upgrade ===== */
(function(){
  'use strict';
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CHARS='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&@<>/\\_';

  // Scroll progress bar
  var bar=document.querySelector('.scroll-progress');
  if(bar){var tick=false;window.addEventListener('scroll',function(){if(tick)return;tick=true;requestAnimationFrame(function(){var h=document.documentElement.scrollHeight-innerHeight;bar.style.transform='scaleX('+(h>0?scrollY/h:0)+')';tick=false;});},{passive:true});}

  // Decrypted text (React Bits style)
  function decrypt(el,dur){
    if(reduce||!el)return;var final=el.getAttribute('data-text')||el.textContent;var start=performance.now();
    el.classList.add('scrambling');
    (function f(t){var p=Math.min((t-start)/dur,1),n=Math.floor(p*final.length),out='';
      for(var i=0;i<final.length;i++){out+= i<n||final[i]===' '?final[i]:CHARS[(Math.random()*CHARS.length)|0];}
      el.textContent=out;if(p<1)requestAnimationFrame(f);else{el.textContent=final;el.classList.remove('scrambling');}
    })(start);
  }
  decrypt(document.querySelector('.decrypt'),1400);
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){decrypt(e.target,700);io.unobserve(e.target);}});},{threshold:.6});
    document.querySelectorAll('.glitch-sm').forEach(function(h){h.setAttribute('data-text',h.textContent);io.observe(h);});
  }

  // Click spark (React Bits ClickSpark)
  var cv=document.querySelector('.spark-layer');
  if(false&&cv&&!reduce){
    var ctx=cv.getContext('2d'),sparks=[],dpr=Math.min(devicePixelRatio||1,2),running=false;
    function size(){cv.width=innerWidth*dpr;cv.height=innerHeight*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);}
    size();addEventListener('resize',size);
    function loop(){ctx.clearRect(0,0,innerWidth,innerHeight);var now=performance.now();
      sparks=sparks.filter(function(s){var p=(now-s.t)/450;if(p>=1)return false;var e=p*(2-p),d=e*28,len=10*(1-e);
        ctx.strokeStyle=s.c;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(s.x+Math.cos(s.a)*d,s.y+Math.sin(s.a)*d);ctx.lineTo(s.x+Math.cos(s.a)*(d+len),s.y+Math.sin(s.a)*(d+len));ctx.stroke();return true;});
      if(sparks.length)requestAnimationFrame(loop);else running=false;}
    addEventListener('pointerdown',function(e){for(var i=0;i<8;i++)sparks.push({x:e.clientX,y:e.clientY,a:i*Math.PI/4,t:performance.now(),c:i%2?'#ff2bd6':'#00f0ff'});
      if(!running){running=true;requestAnimationFrame(loop);}},{passive:true});
  }
})();
