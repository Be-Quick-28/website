(function () {
  'use strict';

  var STICK_START = 0.94;
  var STICK_RANGE = 0.46;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var stickers = Array.prototype.map.call(document.querySelectorAll('[data-stick]'), function (el, i) {
    var side = i % 2 === 0 ? 1 : -1;
    return { el: el, stuck: false, rot: 11 * side, dx: 34 * side, dy: -46 };
  });
  var preStuck = document.querySelectorAll('[data-pre-stuck]').length;
  var total = stickers.length + preStuck + 1;
  var stuckCount = preStuck;

  function setAll(selector, value) {
    Array.prototype.forEach.call(document.querySelectorAll(selector), function (n) { n.textContent = value; });
  }
  setAll('[data-album-total]', total);
  setAll('[data-album-next]', total);
  setAll('[data-album-count]', stuckCount);

  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function stick(s) {
    s.stuck = true;
    s.el.classList.add('is-stuck');
    s.el.style.transform = '';
    s.el.style.setProperty('--lift', '0');
    stuckCount += 1;
    setAll('[data-album-count]', stuckCount);
  }

  function updateStickers(vh) {
    stickers.forEach(function (s) {
      if (s.stuck) return;
      var top = s.el.getBoundingClientRect().top;
      var t = clamp01((vh * STICK_START - top) / (vh * STICK_RANGE));
      if (t >= 1) { stick(s); return; }
      var lift = 1 - easeOut(t);
      s.el.style.setProperty('--lift', lift.toFixed(3));
      s.el.style.transform = 'translate3d(' + (s.dx * lift).toFixed(1) + 'px,' + (s.dy * lift).toFixed(1) + 'px,0) rotate(' +
        (s.rot * lift).toFixed(2) + 'deg) scale(' + (1 + 0.07 * lift).toFixed(3) + ')';
    });
  }

  var years = Array.prototype.slice.call(document.querySelectorAll('[data-year]'));
  var yearEl = document.querySelector('[data-year-display]');
  var shownYear = '';

  function updateYear(vw) {
    years = Array.prototype.slice.call(document.querySelectorAll('[data-year]'));
    if (!yearEl || !years.length) return;
    var centre = vw * 0.5;
    var best = years[0];
    var bestDist = Infinity;
    years.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var d = Math.abs(r.left + r.width / 2 - centre);
      if (r.right > 0 && d < bestDist) { bestDist = d; best = el; }
    });
    var y = best.getAttribute('data-year');
    if (y !== shownYear) { shownYear = y; yearEl.textContent = y; }
  }

  var bar = document.querySelector('.top');
  var queued = false;
  function frame() {
    queued = false;
    if (bar) bar.classList.toggle('is-solid', window.scrollY > window.innerHeight * 0.85);
    updateStickers(window.innerHeight);
    updateYear(window.innerWidth);
  }
  function request() { if (!queued) { queued = true; requestAnimationFrame(frame); } }

  if (reduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var s = stickers.find(function (x) { return x.el === e.target; });
        if (s && !s.stuck) stick(s);
        io.unobserve(e.target);
      });
    }, { threshold: 0.5 });
    stickers.forEach(function (s) { io.observe(s.el); });
  } else {
    stickers.forEach(function (s) { s.el.style.setProperty('--lift', '1'); });
  }

  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  request();

  var tabs = Array.prototype.slice.call(document.querySelectorAll('[data-tab]'));
  var tabIo = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      tabs.forEach(function (t) {
        t.setAttribute('aria-current', t.getAttribute('data-tab') === e.target.id ? 'true' : 'false');
      });
    });
  }, { rootMargin: '-45% 0px -45% 0px' });
  tabs.forEach(function (t) {
    var sec = document.getElementById(t.getAttribute('data-tab'));
    if (sec) tabIo.observe(sec);
  });
})();
