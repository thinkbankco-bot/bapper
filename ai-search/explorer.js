/* West Michigan Search Report, version 3. No libraries. The view lives in the URL hash so it can be shared.
   Rule: only ever say where a business DID show up. Never print a miss next to a name. */
(function () {
  var D = JSON.parse(document.getElementById('wx-data').textContent);
  var NS = 'http://www.w3.org/2000/svg';
  var FILL = ['#ffffff', '#f8d99b', '#f2b24c', '#d9861a'];
  var S = { t: 'grand-rapids', c: 'plumber' };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); };
  var town = function (id) { return D.towns.filter(function (t) { return t.id === id; })[0]; };
  var cat = function (id) { return D.cats.filter(function (c) { return c.id === id; })[0]; };
  var cell = function (t, c) { return D.cells[t + '/' + c]; };
  var DATE = new Date(D.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  var WORDS = ['none', 'one', 'two', 'three'];

  function read() {
    var o = {};
    location.hash.replace(/^#/, '').split('&').forEach(function (kv) { var p = kv.split('='); if (p[1]) o[p[0]] = decodeURIComponent(p[1]); });
    if (town(o.t)) S.t = o.t;
    if (cat(o.c)) S.c = o.c;
  }
  function set(patch, toCard) {
    for (var k in patch) S[k] = patch[k];
    var h = '#t=' + S.t + '&c=' + S.c;
    if (location.hash !== h) history.replaceState(null, '', h);
    draw(true);
    if (toCard) $('wx-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ---------- the answer card ---------- */
  function tags(r, front) {
    var h = '';
    if (front && r.map) h += '<span class="wx-tag">Google&rsquo;s map' + (r.gai ? ' and AI answer' : '') + '</span>';
    else if (r.gai) h += '<span class="wx-tag wx-tag--ai">Google&rsquo;s AI answer</span>';
    if (r.gpt) h += '<span class="wx-tag wx-tag--gpt">ChatGPT' + (r.gpt === 1 ? '&rsquo;s first pick' : ', pick ' + r.gpt) + '</span>';
    return h;
  }
  function card(animate) {
    var t = town(S.t), c = cat(S.c), x = cell(S.t, S.c), q = 'best ' + c.term + ' in ' + t.name.toLowerCase() + ' mi';
    var h = '<p class="wx-asked">We asked Google and ChatGPT <q>' + esc(q) + '</q> on ' + DATE + '.</p>' +
      '<p class="wx-h"><span>' + (x.rows[0] && x.rows[0].map ? 'Google showed these first' : 'Google&rsquo;s AI answer named these first') + '</span></p><ol class="wx-rows">';
    x.rows.forEach(function (r) {
      var facts = [];
      if (r.r != null) facts.push('<b>' + r.r.toFixed(1) + ' stars</b> from ' + esc(r.cs) + ' Google reviews');
      if (r.loc) facts.push('listed in ' + esc(r.loc));
      h += '<li><span class="wx-num">' + r.rank + '</span><div><span class="wx-name">' + esc(r.n) + '</span>' +
        (facts.length ? '<span class="wx-facts">' + facts.join(' &middot; ') + '</span>' : '') + '<div class="wx-tags">' + tags(r, true) + '</div></div></li>';
    });
    h += '</ol>';
    var a = x.agree, n = x.nf;
    h += '<p class="wx-verdict">' + (a === n && n > 1 ? '<b>ChatGPT named all ' + WORDS[n] + ' of them too.</b>' :
      a === 0 ? '<b>ChatGPT gave a different list.</b> Its picks are below.' :
      '<b>ChatGPT also named ' + WORDS[a] + ' of the ' + WORDS[n] + '</b>, plus some of its own.') + '</p>';
    if (x.also.length) {
      h += '<p class="wx-h"><span>Also showing up</span></p><ul class="wx-also">' + x.also.map(function (r) {
        return '<li><span>' + esc(r.n) + '</span><span class="wx-tags">' + tags(r, false) + '</span></li>';
      }).join('') + '</ul>';
    }
    h += '<div class="wx-acts"><a class="btn btn--pri" href="../ai-search-grand-rapids.html#start">Is my business showing up? <svg><use href="#arr"/></svg></a>' +
      '<button type="button" class="btn btn--ghost" id="wx-share">Send this to someone</button></div>' +
      '<p class="wx-fine">One search and one question, asked from Kent County. Answers change from day to day and place to place. This shows who showed up, not who is best. Nobody pays to appear.</p>';
    var el = $('wx-card'); el.innerHTML = h;
    if (animate) { el.classList.remove('is-in'); void el.offsetWidth; el.classList.add('is-in'); }
  }
  $('wx-card').addEventListener('click', function (ev) {
    var b = ev.target.closest('#wx-share'); if (!b) return;
    var t = town(S.t), c = cat(S.c), x = cell(S.t, S.c);
    var text = 'Who shows up first for ' + c.label.toLowerCase() + ' in ' + t.name + ': ' + x.rows.map(function (r) { return r.rank + '. ' + r.n; }).join(', ') + '.';
    var done = function (m) { b.textContent = m; setTimeout(function () { b.textContent = 'Send this to someone'; }, 2000); };
    if (navigator.share) navigator.share({ title: document.title, text: text, url: location.href }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + location.href).then(function () { done('Copied. Paste it in a text.'); }, function () { done(location.href); });
    else done(location.href);
  });

  /* ---------- pickers ---------- */
  var selC = $('wx-c'), selT = $('wx-t');
  selC.addEventListener('change', function () { set({ c: selC.value }); });
  selT.addEventListener('change', function () { set({ t: selT.value }); });
  function fit(sel) {                       // size each picker to the word it shows
    var probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:inherit;letter-spacing:inherit';
    probe.textContent = sel.options[sel.selectedIndex].text;
    sel.parentNode.appendChild(probe);
    sel.style.width = 'calc(' + Math.ceil(probe.getBoundingClientRect().width) + 'px + 1.6em)';
    sel.parentNode.removeChild(probe);
  }

  /* ---------- map ---------- */
  var nodes = {};
  D.towns.forEach(function (t) {
    var g = document.createElementNS(NS, 'g'), R = 13;
    g.setAttribute('class', 'wx-node'); g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
    var lx = t.x, ly = t.y + 5, anchor = 'start';
    if (t.side === 'r') lx = t.x + R + 6; else if (t.side === 'l') { lx = t.x - R - 6; anchor = 'end'; } else if (t.side === 'tc') { ly = t.y - R - 8; anchor = 'middle'; } else { lx = t.x - 4; ly = t.y - R - 8; }
    g.innerHTML = '<circle class="wx-hit" cx="' + t.x + '" cy="' + t.y + '" r="26"/><circle class="wx-ring" cx="' + t.x + '" cy="' + t.y + '" r="' + (R + 4) + '"/>' +
      '<circle class="wx-dot" cx="' + t.x + '" cy="' + t.y + '" r="' + R + '"/><text class="wx-n" x="' + t.x + '" y="' + (t.y + 5) + '"></text>' +
      '<text class="wx-lab" x="' + lx + '" y="' + ly + '" text-anchor="' + anchor + '">' + esc(t.name) + '</text>' + (t.id === 'sparta' ? '<text class="wx-star" x="' + t.x + '" y="' + (t.y + R + 15) + '" text-anchor="middle">★</text>' : '');
    var go = function () { set({ t: t.id }, true); };
    g.addEventListener('click', go);
    g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } });
    $('wx-nodes').appendChild(g); nodes[t.id] = g;
  });
  function map() {
    var c = cat(S.c);
    D.towns.forEach(function (t) {
      var x = cell(t.id, S.c), g = nodes[t.id], shade = x.nf ? Math.round(3 * x.agree / x.nf) : 0;
      g.querySelector('.wx-dot').style.fill = FILL[shade];
      g.querySelector('.wx-n').textContent = x.agree;
      g.setAttribute('aria-pressed', S.t === t.id);
      g.setAttribute('aria-label', t.name + ': ChatGPT also named ' + x.agree + ' of the ' + x.nf + ' ' + c.label.toLowerCase() + ' Google showed first. Show the names.');
    });
    $('wx-what').textContent = c.label.toLowerCase();
    $('wx-cats').innerHTML = D.cats.map(function (k) { return '<button type="button" data-c="' + k.id + '" aria-pressed="' + (S.c === k.id) + '">' + esc(k.label) + '</button>'; }).join('');
    var on = $('wx-cats').querySelector('[aria-pressed=true]'), box = $('wx-cats');
    if (on) box.scrollLeft = Math.max(0, on.offsetLeft - box.clientWidth / 2 + on.clientWidth / 2);
  }
  $('wx-cats').addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (b) set({ c: b.getAttribute('data-c') }); });

  /* ---------- find a business by name ---------- */
  var INDEX = [], seen = {};
  Object.keys(D.cells).forEach(function (key) {
    var p = key.split('/'), x = D.cells[key];
    x.rows.concat(x.also).forEach(function (b) {
      var id = b.n + '|' + key; if (seen[id]) return; seen[id] = 1;
      INDEX.push({ k: b.n.toLowerCase(), label: b.n, kind: cat(p[1]).label + ', ' + town(p[0]).name, go: { t: p[0], c: p[1] } });
    });
  });
  var q = $('wx-q'), hits = $('wx-hits');
  q.addEventListener('input', function () {
    var s = q.value.trim().toLowerCase();
    if (s.length < 2) { hits.hidden = true; return; }
    var words = s.split(/\s+/), res = INDEX.filter(function (i) { return words.every(function (w) { return i.k.indexOf(w) >= 0; }); }).slice(0, 8);
    hits.innerHTML = res.length ? res.map(function (r) { return '<li><button type="button" data-i="' + INDEX.indexOf(r) + '"><span>' + esc(r.label) + '</span><em>' + esc(r.kind) + '</em></button></li>'; }).join('')
      : '<li class="wx-nohit">We haven&rsquo;t run a search that covers that one yet. <a href="../ai-search-grand-rapids.html#start">Ask us to check it, free.</a></li>';
    hits.hidden = false;
  });
  q.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') hits.hidden = true;
    if (ev.key === 'Enter') { var b = hits.querySelector('button'); if (b) b.click(); }
  });
  hits.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    q.value = ''; hits.hidden = true; set(INDEX[+b.getAttribute('data-i')].go, true);
  });
  document.addEventListener('click', function (ev) { if (!ev.target.closest('.wx-find')) hits.hidden = true; });

  function draw(animate) {
    selC.value = S.c; selT.value = S.t; fit(selC); fit(selT);
    card(animate); map();
  }
  window.addEventListener('hashchange', function () { read(); draw(true); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fit(selC); fit(selT); });
  read(); draw(false);
})();
