/* Bapper Local home page: the moving parts. Everything here is decoration on top of a page that
   already reads without it, and all of it stands still when the visitor asks for reduced motion. */
(function () {
  var RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var D = JSON.parse(document.getElementById('lc-data').textContent);
  var $ = function (id) { return document.getElementById(id); };
  var selC = $('lc-c'), selT = $('lc-t'), chip = $('lc-chip'), tilt = $('lc-tilt');
  var dots = [].slice.call(document.querySelectorAll('.lc-dot'));
  var label = function (sel) { return sel.options[sel.selectedIndex].text; };
  var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };

  /* the map: one town lights up at a time and the chip says who Google showed first there */
  var at = 0, timer = null;
  function show(i, fromUser) {
    at = i;
    dots.forEach(function (d, k) { d.classList.toggle('is-on', k === i); });
    var d = dots[i], id = d.getAttribute('data-t'), names = (D[id + '/' + selC.value] || {}).g || [];
    chip.innerHTML = '<span>' + cap(label(selC)) + ' in ' + d.getAttribute('aria-label') + '</span><b></b>';
    chip.lastChild.textContent = names[0] || '';
    chip.classList.remove('is-in'); void chip.offsetWidth; chip.classList.add('is-in');
    if (fromUser) {
      selT.value = id; selT.dispatchEvent(new Event('change', { bubbles: true }));
      clearInterval(timer); timer = null;
    }
  }
  dots.forEach(function (d, i) {
    d.addEventListener('click', function () { show(i, true); });
    d.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); show(i, true); } });
  });
  selC.addEventListener('change', function () { show(at); });
  selT.addEventListener('change', function () {
    var i = dots.map(function (d) { return d.getAttribute('data-t'); }).indexOf(selT.value);
    if (i >= 0 && i !== at) show(i);
  });
  /* open on a random town and kind, so no two visits start the same */
  var r0 = Math.floor(Math.random() * dots.length);
  selC.selectedIndex = Math.floor(Math.random() * selC.options.length); selT.value = dots[r0].getAttribute('data-t');
  selC.dispatchEvent(new Event('change', { bubbles: true }));
  show(r0);
  if (!RM) timer = setInterval(function () { if (!document.hidden) show((at + 1) % dots.length); }, 2600);

  /* the map card leans toward the pointer */
  if (!RM && window.matchMedia('(hover:hover)').matches && tilt) {
    var fig = tilt.parentNode;
    fig.addEventListener('pointermove', function (ev) {
      var r = fig.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
      tilt.style.transform = 'perspective(900px) rotateY(' + (x * 7).toFixed(2) + 'deg) rotateX(' + (-y * 7).toFixed(2) + 'deg) rotate(-1.2deg)';
    });
    fig.addEventListener('pointerleave', function () { tilt.style.transform = ''; });
  }

  /* the numbers count up once, when they come into view */
  var nums = [].slice.call(document.querySelectorAll('[data-count]'));
  if (!RM && 'IntersectionObserver' in window && nums.length) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target, to = +el.getAttribute('data-count'), t0 = null; io.unobserve(el);
        (function step(ts) {
          if (t0 === null) t0 = ts;
          var p = Math.min(1, (ts - t0) / 900), v = Math.round(to * (1 - Math.pow(1 - p, 3)));
          el.textContent = v; if (p < 1) requestAnimationFrame(step);
        })(performance.now());
      });
    }, { threshold: 0.6 });
    nums.forEach(function (n) { io.observe(n); });
  }

  /* the three names slide in again each time the question changes */
  var rows = $('lc-rows');
  if (rows && 'MutationObserver' in window) new MutationObserver(function () { rows.classList.remove('is-in'); void rows.offsetWidth; rows.classList.add('is-in'); }).observe(rows, { childList: true });
})();
