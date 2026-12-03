/* West Michigan Search Report explorer. No libraries. State lives in the URL hash so any view can be shared. */
(function () {
  var D = JSON.parse(document.getElementById('wx-data').textContent);
  var NS = 'http://www.w3.org/2000/svg';
  var RAMP = ['#27468f', '#2f6be0', '#5a9bff', '#9cc7ff', '#eaf2ff'];
  var BAR_STEPS = [25, 100, 250, 500];               // <25, 25-99, 100-249, 250-499, 500+
  var BAR_LABELS = ['under 25', '25 to 99', '100 to 249', '250 to 499', '500 or more'];
  var OUT_RAMP = [RAMP[0], RAMP[1], RAMP[3], RAMP[4]];
  var S = { t: null, c: 'plumber', l: 'bar' };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); };
  var fmt = function (n) { return n == null ? 'n/a' : n.toLocaleString('en-US'); };
  var town = function (id) { return D.towns.filter(function (t) { return t.id === id; })[0]; };
  var cat = function (id) { return D.cats.filter(function (c) { return c.id === id; })[0]; };
  var cell = function (t, c) { return D.cells[t + '/' + c]; };
  var step = function (v) { var i = 0; while (i < BAR_STEPS.length && v >= BAR_STEPS[i]) i++; return i; };
  var radius = function (v) { return v == null ? 7 : 7 + 8 * Math.min(1, Math.log(1 + v) / Math.log(1 + 1500)); };

  function value(t) {            // the number a town's dot shows under the current view
    if (S.c === 'all') {
      if (S.l === 'bar') return t.med;
      return D.cats.reduce(function (a, c) { return a + cell(t.id, c.id).out; }, 0);
    }
    var x = cell(t.id, S.c);
    return S.l === 'bar' ? x.bar : x.out;
  }
  function fill(v) {
    if (v == null) return 'none';
    if (S.l === 'bar') return RAMP[step(v)];
    if (S.c === 'all') return RAMP[Math.min(4, Math.floor(v / 4))];
    return OUT_RAMP[Math.min(3, v)];
  }

  /* ---------- hash ---------- */
  function read() {
    var h = location.hash.replace(/^#/, ''), o = {};
    h.split('&').forEach(function (kv) { var p = kv.split('='); if (p[1]) o[p[0]] = decodeURIComponent(p[1]); });
    if (!('t' in o) && !('c' in o)) return false;
    S.t = town(o.t) ? o.t : null;
    S.c = o.c === 'all' || cat(o.c) ? o.c : 'plumber';
    S.l = o.l === 'out' ? 'out' : 'bar';
    return true;
  }
  function write() {
    var h = '#' + (S.t ? 't=' + S.t + '&' : '') + 'c=' + S.c + (S.l === 'out' ? '&l=out' : '');
    if (location.hash !== h) history.replaceState(null, '', h);
  }
  function set(patch, scroll) {
    for (var k in patch) S[k] = patch[k];
    if (S.c === 'all' && !S.t) S.c = 'plumber';
    write(); draw();
    if (scroll && window.matchMedia('(max-width:939px)').matches) $('wx-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- chips ---------- */
  function chips() {
    var list = (S.t ? [{ id: 'all', label: 'All 12' }] : []).concat(D.cats);
    $('wx-cats').innerHTML = list.map(function (c) {
      return '<button type="button" data-c="' + c.id + '" aria-pressed="' + (S.c === c.id) + '">' + esc(c.label) + '</button>';
    }).join('');
    var on = $('wx-cats').querySelector('[aria-pressed=true]');
    if (on && on.scrollIntoView) { var box = $('wx-cats'); box.scrollLeft = Math.max(0, on.offsetLeft - box.clientWidth / 2 + on.clientWidth / 2); }
  }
  $('wx-cats').addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (b) set({ c: b.getAttribute('data-c') }); });
  document.querySelectorAll('.wx-lens button').forEach(function (b) {
    b.addEventListener('click', function () { set({ l: b.getAttribute('data-lens') }); });
  });

  /* ---------- map ---------- */
  var nodes = {};
  D.towns.forEach(function (t) {
    var g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'wx-node'); g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
    var right = t.side === 'r';
    g.innerHTML = '<circle class="wx-hit" cx="' + t.x + '" cy="' + t.y + '" r="22"/><circle class="wx-ring" cx="' + t.x + '" cy="' + t.y + '" r="12"/>' +
      '<circle class="wx-dot" cx="' + t.x + '" cy="' + t.y + '" r="8"/>' +
      '<text class="wx-name" y="' + (t.y - 1) + '" text-anchor="' + (t.side === 'b' ? 'middle' : right ? 'start' : 'end') + '">' + esc(t.name) + '</text>' +
      '<text class="wx-val" y="' + (t.y + 10) + '" text-anchor="' + (t.side === 'b' ? 'middle' : right ? 'start' : 'end') + '"></text>';
    g.addEventListener('click', function () { set({ t: S.t === t.id ? null : t.id }, true); });
    g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); set({ t: S.t === t.id ? null : t.id }, true); } });
    $('wx-nodes').appendChild(g); nodes[t.id] = g;
  });
  function map() {
    D.towns.forEach(function (t) {
      var g = nodes[t.id], v = value(t), r = S.l === 'bar' ? radius(v) : 8 + (S.c === 'all' ? Math.min(7, v / 3) : v * 2.2);
      var dot = g.querySelector('.wx-dot'), right = t.side === 'r', dx = (right ? 1 : -1) * (r + 6);
      dot.setAttribute('r', r.toFixed(1)); dot.style.fill = fill(v);
      g.querySelector('.wx-ring').setAttribute('r', (r + 4).toFixed(1));
      g.classList.toggle('is-none', v == null);
      g.classList.toggle('is-dim', !!S.t && S.t !== t.id);
      g.setAttribute('aria-pressed', S.t === t.id);
      var nm = g.querySelector('.wx-name'), vl = g.querySelector('.wx-val');
      if (t.side === 'b') { nm.setAttribute('x', t.x); vl.setAttribute('x', t.x); nm.setAttribute('y', t.y - r - 16); vl.setAttribute('y', t.y - r - 6); }
      else { nm.setAttribute('x', t.x + dx); vl.setAttribute('x', t.x + dx); }
      var label = v == null ? 'no count' : S.l === 'bar' ? fmt(v) + ' reviews' : v + (S.c === 'all' ? ' of 36' : ' of 3');
      vl.textContent = label;
      g.setAttribute('aria-label', t.name + ': ' + label + (S.l === 'out' ? ' from another town' : ''));
    });
    var what = S.c === 'all' ? 'all 12 kinds of business' : cat(S.c).label.toLowerCase();
    if (S.l === 'bar') {
      $('wx-legend').innerHTML = '<b>Reviews to beat, ' + esc(what) + '</b>' + BAR_LABELS.map(function (l, i) {
        return '<span><i style="background:' + RAMP[i] + '"></i>' + l + '</span>'; }).join('');
    } else {
      var lab = S.c === 'all' ? ['0 to 3', '4 to 7', '8 to 11', '12 to 15', '16 or more'] : ['none', '1', '2', 'all 3'];
      var ramp = S.c === 'all' ? RAMP : OUT_RAMP;
      $('wx-legend').innerHTML = '<b>Front-row businesses from another town, ' + esc(what) + '</b>' + lab.map(function (l, i) {
        return '<span><i style="background:' + ramp[i] + '"></i>' + l + '</span>'; }).join('');
    }
    document.querySelectorAll('.wx-lens button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lens') === S.l); });
  }

  /* ---------- panel ---------- */
  function meter(v, max) {
    if (v == null) return '';
    var w = Math.max(3, Math.round(100 * Math.log(1 + v) / Math.log(1 + max)));
    return '<span class="wx-meter"><s style="width:' + w + '%;background:' + RAMP[step(v)] + '"></s></span>';
  }
  function share() {
    return '<div class="wx-acts"><a class="btn btn--pri" href="../ai-search-grand-rapids.html#start">Check my business <svg><use href="#arr"/></svg></a>' +
      '<button type="button" class="btn btn--ghost" id="wx-share">Copy link to this view</button></div>';
  }
  function panel() {
    var P = $('wx-panel'), h = '';
    if (!S.t) {                                   // one kind of business, every town
      var c = cat(S.c), rows = D.towns.map(function (t) { return { t: t, x: cell(t.id, c.id) }; });
      rows.sort(function (a, b) { return S.l === 'bar' ? (b.x.bar == null ? -1 : b.x.bar) - (a.x.bar == null ? -1 : a.x.bar) : b.x.out - a.x.out; });
      h = '<p class="wx-crumb">West Michigan &middot; ' + esc(c.label) + '</p>' +
        '<h2>' + (S.l === 'bar' ? 'How many reviews it takes, town by town.' : 'Where the front row comes from somewhere else.') + '</h2>' +
        '<p class="wx-sub">We searched <q>best ' + esc(c.term) + ' in [town] mi</q> for each town. ' +
        (S.l === 'bar' ? 'The number is the lowest review count among the three businesses Google showed first.' : 'The number is how many of the three businesses shown first are listed in a different town.') + '</p>' +
        '<p class="wx-h"><span>Town</span><span>' + (S.l === 'bar' ? 'Reviews to beat' : 'From elsewhere') + '</span></p><ol class="wx-rows">' +
        rows.map(function (r) {
          var top = r.x.front[0] ? r.x.front[0].n : (r.x.ai[0] || '');
          var v = S.l === 'bar' ? (r.x.bar == null ? '<i>no count</i>' : fmt(r.x.bar)) : r.x.out + ' <i>of ' + r.x.nf + '</i>';
          return '<li><button type="button" class="wx-row" data-t="' + r.t.id + '"><span><b>' + esc(r.t.name) + '</b><small>First shown: ' + esc(top) + '</small></span><em>' + v + '</em>' +
            (S.l === 'bar' ? meter(r.x.bar, 1500) : '') + '</button></li>';
        }).join('') + '</ol><p class="wx-fine">Tap a town for the three businesses and what Google&rsquo;s AI said.</p>';
    } else if (S.c === 'all') {                   // one town, every kind of business
      var t = town(S.t);
      h = '<p class="wx-crumb"><button type="button" data-t="">West Michigan</button> / ' + esc(t.name) + '</p>' +
        '<h2>' + esc(t.name) + ', all 12 searches.</h2>' +
        '<div class="wx-big"><b>' + fmt(t.med) + '</b><span>reviews to beat in a typical ' + esc(t.name) + ' search (the middle of the 12)</span></div>' +
        '<p class="wx-h"><span>Kind of business</span><span>Reviews to beat</span></p><ol class="wx-rows">' +
        D.cats.map(function (c) {
          var x = cell(t.id, c.id), top = x.front[0] ? x.front[0].n : (x.ai[0] || '');
          return '<li><button type="button" class="wx-row" data-c="' + c.id + '"><span><b>' + esc(c.label) + '</b><small>First shown: ' + esc(top) + '</small></span><em>' +
            (x.bar == null ? '<i>no count</i>' : fmt(x.bar)) + '</em>' + meter(x.bar, 1500) + '</button></li>';
        }).join('') + '</ol>' + share();
    } else {                                      // one town, one kind of business
      var t2 = town(S.t), c2 = cat(S.c), x = cell(t2.id, c2.id);
      var max = Math.max.apply(null, x.front.map(function (b) { return b.c || 0; }).concat([1]));
      h = '<p class="wx-crumb"><button type="button" data-t="">West Michigan</button> / <button type="button" data-c="all">' + esc(t2.name) + '</button> / ' + esc(c2.label) + '</p>' +
        '<h2>' + esc(c2.label) + ' in ' + esc(t2.name) + '.</h2>' +
        '<p class="wx-sub">We searched <q>best ' + esc(c2.term) + ' in ' + esc(t2.name.toLowerCase()) + ' mi</q>.</p>';
      if (x.bar != null) h += '<div class="wx-big"><b>' + fmt(x.bar) + '</b><span>reviews to beat: the lowest count among the businesses shown first</span></div>';
      if (x.front.length) {
        h += '<p class="wx-h"><span>' + (x.src === 'map' ? 'Shown first on the map' : 'Shown first by the AI answer') + '</span><span>Rating &middot; reviews</span></p><ol class="wx-rows">' +
          x.front.map(function (b) {
            return '<li><div class="wx-row"><span><b>' + esc(b.n) + '</b>' + (b.loc ? '<small>Listed in ' + esc(b.loc) + '</small>' : '') + '</span><em>' +
              (b.r == null ? '<i>not shown</i>' : b.r.toFixed(1) + ' <i>&middot;</i> ' + esc(b.cs)) + '</em>' + meter(b.c, Math.max(max, 30)) + '</div></li>';
          }).join('') + '</ol>';
      }
      h += '<p class="wx-h"><span>What Google&rsquo;s AI said</span></p><p class="wx-ai">';
      if (x.src === 'map') {
        var named = x.front.filter(function (b) { return x.ai.indexOf(b.n) >= 0; }).length;
        h += named === x.front.length ? 'It named the same ' + (named === 2 ? 'two' : 'three') + ' businesses.' : 'It named ' + named + ' of the ' + x.front.length + ' map businesses.';
        if (x.more.length) h += '<small>It also named: ' + x.more.map(function (b) { return esc(b.n); }).join(', ') + '.</small>';
      } else if (x.src === 'ai') {
        h += 'Google showed no map block for this search, only its AI answer.' + (x.more.length ? '<small>It also named: ' + x.more.map(function (b) { return esc(b.n); }).join(', ') + '.</small>' : '');
      } else {
        h += 'Google showed no map block. Its AI answer named: ' + x.ai.map(esc).join(', ') + '.';
      }
      h += '</p>' + share() + '<p class="wx-fine">One search, run ' + esc(new Date(D.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })) +
        ' from Kent County. Google personalizes results, so yours may differ. Nobody pays to appear here.</p>';
    }
    P.innerHTML = h;
  }
  $('wx-panel').addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.id === 'wx-share') {
      var done = function () { b.textContent = 'Link copied'; setTimeout(function () { b.textContent = 'Copy link to this view'; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done, function () { b.textContent = location.href; }); else b.textContent = location.href;
      return;
    }
    if (b.hasAttribute('data-t')) set({ t: b.getAttribute('data-t') || null });
    else if (b.hasAttribute('data-c')) set({ c: b.getAttribute('data-c') });
  });

  /* ---------- search ---------- */
  var INDEX = [];
  D.towns.forEach(function (t) { INDEX.push({ k: t.name.toLowerCase(), label: t.name, kind: 'Town', go: { t: t.id, c: 'all' } }); });
  D.cats.forEach(function (c) { INDEX.push({ k: (c.label + ' ' + c.term).toLowerCase(), label: c.label, kind: 'Kind of business', go: { t: null, c: c.id } }); });
  var seen = {};
  Object.keys(D.cells).forEach(function (key) {
    var p = key.split('/'), x = D.cells[key];
    x.front.concat(x.more).forEach(function (b) {
      var id = b.n + '|' + key; if (seen[id]) return; seen[id] = 1;
      INDEX.push({ k: b.n.toLowerCase(), label: b.n, kind: cat(p[1]).label + ', ' + town(p[0]).name, go: { t: p[0], c: p[1] } });
    });
  });
  var q = $('wx-q'), hits = $('wx-hits');
  function search() {
    var s = q.value.trim().toLowerCase();
    if (s.length < 2) { hits.hidden = true; return; }
    var words = s.split(/\s+/), res = INDEX.filter(function (i) { return words.every(function (w) { return i.k.indexOf(w) >= 0; }); }).slice(0, 8);
    hits.innerHTML = res.length ? res.map(function (r, i) { return '<li><button type="button" data-i="' + INDEX.indexOf(r) + '"><span>' + esc(r.label) + '</span><em>' + esc(r.kind) + '</em></button></li>'; }).join('')
      : '<li class="wx-nohit">Nothing counted under that name yet. We add towns and kinds of business as we go.</li>';
    hits.hidden = false;
  }
  q.addEventListener('input', search);
  q.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') { hits.hidden = true; }
    if (ev.key === 'Enter') { var b = hits.querySelector('button'); if (b) b.click(); }
  });
  hits.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    var r = INDEX[+b.getAttribute('data-i')]; q.value = ''; hits.hidden = true; set(r.go, true);
  });
  document.addEventListener('click', function (ev) { if (!ev.target.closest('.wx-bar')) hits.hidden = true; });

  function draw() { chips(); map(); panel(); }
  window.addEventListener('hashchange', function () { if (read()) draw(); });
  read(); draw();
})();
