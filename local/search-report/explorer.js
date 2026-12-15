/* West Michigan Search Report, version 4. No libraries. The view lives in the URL hash so it can be shared.
   Rule: only ever say where a business DID show up. Never print a miss next to a name. */
(function () {
  var D = JSON.parse(document.getElementById('wx-data').textContent);
  var NS = 'http://www.w3.org/2000/svg';
  var FILL = ['#ffffff', '#f8d99b', '#f2b24c', '#d9861a'];
  var S = { t: 'grand-rapids', c: 'pizza' };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); };
  var town = function (id) { return D.towns.filter(function (t) { return t.id === id; })[0]; };
  var cat = function (id) { return D.cats.filter(function (c) { return c.id === id; })[0]; };
  var cell = function (t, c) { return D.cells[t + '/' + c]; };
  var DATE = new Date(D.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  var WORDS = ['none', 'one', 'two', 'three'];
  var ord = function (k) { return ['', '1st', '2nd', '3rd'][k] || k + 'th'; };
  var jump = '', tapped = false, VIEW = 'g';
  var store = function (v) { try { if (v) localStorage.setItem('wx', v); else return localStorage.getItem('wx') || ''; } catch (e) { return ''; } };

  function read() {
    var o = {};
    var from = location.hash.replace(/^#/, '') || store();
    if (!from) {                              // a first visit with no link: open on a random town and kind
      S.t = D.towns[Math.floor(Math.random() * D.towns.length)].id; S.c = D.cats[Math.floor(Math.random() * D.cats.length)].id;
    }
    from.split('&').forEach(function (kv) { var p = kv.split('='); if (p[1]) o[p[0]] = decodeURIComponent(p[1]); });
    if (town(o.t)) S.t = o.t;
    if (cat(o.c)) S.c = o.c;
    jump = o.at === 'town' ? 'town' : '';
  }
  function set(patch, toCard) {
    for (var k in patch) S[k] = patch[k];
    var h = '#t=' + S.t + '&c=' + S.c;
    if (location.hash !== h) history.replaceState(null, '', h);
    store(h.slice(1));
    track('report_pick', { town: S.t, kind: S.c });
    draw(true);
    if (toCard) $('wx-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function track(name, data) { try { if (window.gtag) window.gtag('event', name, data); } catch (e) {} }   // which towns and kinds get looked at; nothing about the visitor
  function send(btn, text, url) {
    track('report_share', { town: S.t, kind: S.c });
    var label = btn.textContent;
    var done = function (m) { btn.textContent = m; setTimeout(function () { btn.textContent = label; }, 2200); };
    if (navigator.share) navigator.share({ title: document.title, text: text, url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + url).then(function () { done('Copied. Paste it in a text.'); }, function () { done('Copy the address above'); });
    else done('Copy the address above');
  }
  function here(extra) { return location.href.split('#')[0] + '#t=' + S.t + '&c=' + S.c + (extra || ''); }

  /* ---------- the answer card ---------- */
  function card(animate) {
    var t = town(S.t), c = cat(S.c), x = cell(S.t, S.c), q = 'best ' + c.term + ' in ' + t.name.toLowerCase() + ' mi';
    var h = '<p class="wx-asked">We asked Google and ChatGPT <q>' + esc(q) + '</q> on ' + DATE + '.</p>' +
      '<div class="wx-switch" role="group" aria-label="Whose answer to show"><button type="button" data-v="g" aria-pressed="' + (VIEW === 'g') + '">Google</button><button type="button" data-v="c" aria-pressed="' + (VIEW === 'c') + '">ChatGPT</button></div>';
    var chat = x.rows.concat(x.also).filter(function (r) { return r.gpt; }).sort(function (p, q2) { return p.gpt - q2.gpt; });
    if (VIEW === 'c') {
      h += '<p class="wx-h"><span>ChatGPT named these, in this order</span></p><ol class="wx-rows">' + chat.map(function (r, i) {
        return '<li><span class="wx-num">' + (i + 1) + '</span><div><span class="wx-name">' + esc(r.n) + '</span>' +
          (r.rank ? '<span class="wx-tag wx-tag--g">' + (r.rank === 1 && r.gpt === 1 ? 'Google&rsquo;s first too' : 'Google showed it too') + '</span>' : r.gai ? '<span class="wx-tag wx-tag--g">In Google&rsquo;s AI answer too</span>' : '') + '</div></li>';
      }).join('') + '</ol>';
    } else h += '<p class="wx-h"><span>' + (x.src === 'map' ? 'Google showed these first' : 'Google&rsquo;s AI answer named these first') + '</span></p><ol class="wx-rows">';
    if (VIEW === 'g') x.rows.forEach(function (r) {
      var facts = [];
      if (r.r != null) facts.push('<b>' + r.r.toFixed(1) + ' stars</b> from ' + esc(r.cs) + ' Google reviews');
      if (r.loc) facts.push('listed in ' + esc(r.loc));
      h += '<li><span class="wx-num">' + r.rank + '</span><div><span class="wx-name">' + esc(r.n) + '</span>' +
        (facts.length ? '<span class="wx-facts">' + facts.join(' &middot; ') + '</span>' : '') +
        (r['new'] ? '<span class="wx-tag wx-tag--new">New since last time</span> ' : '') + (r.gpt ? '<span class="wx-tag">' + (r.gpt === 1 ? 'ChatGPT&rsquo;s first pick too' : 'ChatGPT named it too') + '</span>' : '') + '</div></li>';
    });
    if (VIEW === 'g') h += '</ol>';
    var a = x.agree, n = x.nf, first = x.rows.some(function (r) { return r.gpt === 1; });
    h += '<p class="wx-verdict">' + (a === n && n > 1 ? '<b>Google&rsquo;s ' + WORDS[n] + ' are all on ChatGPT&rsquo;s list.</b>' :
      a === 0 ? '<b>The two gave different lists.</b>' :
      '<b>' + WORDS[a].charAt(0).toUpperCase() + WORDS[a].slice(1) + ' of Google&rsquo;s ' + WORDS[n] + ' ' + (a === 1 ? 'is' : 'are') + ' on ChatGPT&rsquo;s list too.</b>') +
      (VIEW === 'g' && !first && x.g1 ? ' ChatGPT&rsquo;s first pick was <b>' + esc(x.g1) + '</b>.' : '') +
      ' <button type="button" class="wx-flip" data-v="' + (VIEW === 'g' ? 'c' : 'g') + '">See ' + (VIEW === 'g' ? 'ChatGPT&rsquo;s' : 'Google&rsquo;s') + ' list</button></p>';
    if (VIEW === 'c') h += '<p class="wx-fine">Names are printed as ChatGPT wrote them. We have not checked each one against a listing.</p>';
    if (VIEW === 'g' && x.also.length) {
      h += '<details class="wx-more"><summary>See ' + x.also.length + ' more ' + (x.also.length === 1 ? 'name' : 'names') + ' that came up</summary><ul class="wx-also">' + x.also.map(function (r) {
        var w = [];
        if (r.gpt) w.push(r.gpt === 1 ? 'ChatGPT&rsquo;s first pick' : 'ChatGPT named it');
        if (r.gai) w.push('in Google&rsquo;s AI answer');
        return '<li><span>' + esc(r.n) + '</span><em>' + w.join(' &middot; ') + '</em></li>';
      }).join('') + '</ul><p class="wx-fine">Names only ChatGPT gave are printed as it wrote them. We have not checked each one against a listing.</p></details>';
    }
    h += '<div class="wx-acts"><button type="button" class="btn btn--pri" id="wx-share">Send this to someone</button>' +
      '<a class="btn btn--ghost" href="#town" id="wx-all">See all 12 for ' + esc(t.name) + '</a></div>' +
      '<p class="wx-fine">One search and one question, asked from Kent County. Answers change from day to day and place to place. This shows who showed up, not who is best. Nobody pays to appear.</p>';
    var el = $('wx-card'); el.innerHTML = h;
    if (animate) { el.classList.remove('is-in'); void el.offsetWidth; el.classList.add('is-in'); }
  }
  $('wx-card').addEventListener('click', function (ev) {
    var sw = ev.target.closest('[data-v]'); if (sw) { VIEW = sw.getAttribute('data-v'); card(true); return; }
    if (ev.target.closest('#wx-all')) { ev.preventDefault(); $('town').scrollIntoView({ behavior: 'smooth' }); return; }
    var b = ev.target.closest('#wx-share'); if (!b) return;
    var t = town(S.t), c = cat(S.c), x = cell(S.t, S.c), first = x.rows.some(function (r) { return r.gpt === 1; });
    var text = 'Who shows up first for ' + c.label.toLowerCase() + ' in ' + t.name + '? Google: ' + x.rows.map(function (r) { return r.rank + '. ' + r.n; }).join(', ') + '.' +
      (x.g1 ? (first && x.same1 ? ' ChatGPT had the same first pick.' : ' ChatGPT’s first pick: ' + x.g1 + '.') : '');
    send(b, text, here());
  });

  /* ---------- beside the card on wide screens: the same question in every town ---------- */
  function side() {
    var c = cat(S.c);
    $('wx-side').innerHTML = '<p class="wx-side__k">Same question, ' + D.towns.length + ' towns</p><p class="wx-side__t">Google&rsquo;s first pick for ' + esc(c.label.toLowerCase()) + '</p><ol>' + D.towns.map(function (t) {
      var x = cell(t.id, S.c), n = x.rows[0] ? x.rows[0].n : '';
      return '<li><button type="button" data-t="' + t.id + '" aria-pressed="' + (S.t === t.id) + '"><span>' + esc(t.name) + '</span><b>' + esc(n) + '</b>' + (x.same1 ? '<em>ChatGPT&rsquo;s first too</em>' : '') + '</button></li>';
    }).join('') + '</ol>';
  }
  $('wx-side').addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (b) set({ t: b.getAttribute('data-t') }); });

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
    if (t.side === 'r') lx = t.x + R + 6; else if (t.side === 'l') { lx = t.x - R - 6; anchor = 'end'; } else if (t.side === 'tc') { lx = t.x - 8; ly = t.y - R - 11; anchor = 'middle'; } else { lx = t.x - 4; ly = t.y - R - 8; }
    g.innerHTML = '<circle class="wx-hit" cx="' + t.x + '" cy="' + t.y + '" r="26"/><circle class="wx-ring" cx="' + t.x + '" cy="' + t.y + '" r="' + (R + 4) + '"/>' +
      '<circle class="wx-dot" cx="' + t.x + '" cy="' + t.y + '" r="' + R + '"/><text class="wx-n" x="' + t.x + '" y="' + (t.y + 5) + '"></text>' +
      '<text class="wx-lab" x="' + lx + '" y="' + ly + '" text-anchor="' + anchor + '">' + esc(t.name) + '</text>' + (t.id === 'sparta' ? '<text class="wx-star" x="' + t.x + '" y="' + (t.y + R + 15) + '" text-anchor="middle">★</text>' : '');
    var go = function () { tapped = true; set({ t: t.id }); };
    g.addEventListener('click', go);
    g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } });
    $('wx-nodes').appendChild(g); nodes[t.id] = g;
  });
  function chips(id, list, on, attr) {
    var box = $(id);
    box.innerHTML = list.map(function (k) { return '<button type="button" data-' + attr + '="' + k.id + '" aria-pressed="' + (on === k.id) + '">' + esc(k.label || k.name) + '</button>'; }).join('');
    var b = box.querySelector('[aria-pressed=true]');
    if (b && (b.offsetLeft < box.scrollLeft || b.offsetLeft + b.clientWidth > box.scrollLeft + box.clientWidth)) box.scrollLeft = Math.max(0, b.offsetLeft - 16);
  }
  function map(animate) {
    var c = cat(S.c), used = {};
    D.towns.forEach(function (t) {
      var x = cell(t.id, S.c), g = nodes[t.id], shade = x.agree;
      used[shade] = 1;
      g.querySelector('.wx-dot').style.fill = FILL[shade];
      g.querySelector('.wx-n').textContent = x.agree;
      g.setAttribute('aria-pressed', S.t === t.id);
      g.setAttribute('aria-label', t.name + ': ChatGPT named ' + x.agree + ' of the ' + x.nf + ' ' + c.label.toLowerCase() + ' Google showed first. Show the names.');
    });
    [].forEach.call($('wx-legend').children, function (s) { s.hidden = !used[s.getAttribute('data-n')]; });
    $('wx-what').textContent = c.label.toLowerCase();
    chips('wx-cats', D.cats, S.c, 'c');
    /* the town panel beside the map */
    var t = town(S.t), x = cell(S.t, S.c), a = x.agree, n = x.nf;
    var h = '<p class="wx-tp__k">' + esc(c.label) + ' in</p><p class="wx-tp__t">' + esc(t.name) + '</p><ol>' + x.rows.map(function (r) {
      return '<li><span class="wx-num">' + r.rank + '</span><span><b>' + esc(r.n) + '</b>' + (r.gpt ? '<em>ChatGPT named it too</em>' : '') + '</span></li>';
    }).join('') + '</ol><p class="wx-tp__v">' + (a === n && n > 1 ? 'Google and ChatGPT gave the same ' + WORDS[n] + '.' : a === 0 ? 'ChatGPT gave different names.' : 'ChatGPT named ' + WORDS[a] + ' of Google&rsquo;s ' + WORDS[n] + '.') + '</p>' +
      '<button type="button" class="btn btn--ghost" id="wx-tp-go">See the full answer</button>';
    if (!tapped) {
      var same = D.towns.filter(function (k) { return cell(k.id, S.c).same1; }).length;
      h = '<p class="wx-tp__k">' + esc(c.label) + ', ' + D.towns.length + ' towns</p><p class="wx-tp__t">Same first pick in ' + same + ' of ' + D.towns.length + '.</p>' +
        '<p class="wx-tp__p">That is how often Google and ChatGPT started with the same business when we asked about ' + esc(c.label.toLowerCase()) + '.</p><p class="wx-tp__v">Tap a town on the map to see its names.</p>';
    }
    var el = $('wx-tp'); el.innerHTML = h;
    if (animate) { el.classList.remove('is-in'); void el.offsetWidth; el.classList.add('is-in'); }
  }
  $('wx-cats').addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (b) set({ c: b.getAttribute('data-c') }); });
  $('wx-tp').addEventListener('click', function (ev) { if (ev.target.closest('#wx-tp-go')) $('wx-card').scrollIntoView({ behavior: 'smooth', block: 'start' }); });

  /* ---------- one town, twelve answers ---------- */
  function sheet() {
    var t = town(S.t);
    $('wx-sheet-t').textContent = t.name;
    chips('wx-towns', D.towns, S.t, 't');
    $('wx-sheet').innerHTML = D.cats.map(function (c) {
      var x = cell(S.t, c.id), g = x.rows[0] ? x.rows[0].n : '';
      var inner = x.same1 ? '<span class="wx-sh__v"><em>Google and ChatGPT</em><b>' + esc(g) + '</b></span>' :
        '<span class="wx-sh__v"><em>Google</em><b>' + esc(g) + '</b></span>' + (x.g1 ? '<span class="wx-sh__v"><em>ChatGPT</em><b>' + esc(x.g1) + '</b></span>' : '');
      return '<button type="button" data-c="' + c.id + '"' + (x.same1 ? ' class="is-same"' : '') + '><span class="wx-sh__k">' + esc(c.label) + '</span>' + inner + '</button>';
    }).join('');
  }
  $('wx-towns').addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (b) set({ t: b.getAttribute('data-t') }); });
  $('wx-sheet').addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (b) set({ c: b.getAttribute('data-c') }, true); });
  $('wx-sheet-more').addEventListener('click', function () { $('wx-sheet').classList.add('is-all'); this.hidden = true; });
  $('wx-share-t').addEventListener('click', function () {
    var t = town(S.t), same = D.cats.filter(function (c) { return cell(S.t, c.id).same1; }).length;
    send(this, 'Who shows up first in ' + t.name + '? Twelve kinds of business, asked of Google and ChatGPT. They had the same first pick for ' + same + ' of 12.', here('&at=town'));
  });

  /* ---------- find a business by name: everywhere it showed up ---------- */
  var q = $('wx-q'), hits = $('wx-hits');
  var place = function (key) { var p = key.split('/'); return cat(p[1]).label + ' in ' + town(p[0]).name; };
  function open(i) {
    var b = D.names[i];
    hits.innerHTML = '<li class="wx-hits__h"><b>' + esc(b.n) + '</b> showed up in ' + b.w.length + ' of our searches on ' + DATE + ':</li>' + b.w.map(function (w) {
      return '<li><button type="button" data-k="' + w[0] + '"><span>' + esc(place(w[0])) + '</span><em>' + esc(w[1]) + '</em></button></li>';
    }).join('');
  }
  q.addEventListener('input', function () {
    var s = q.value.trim().toLowerCase();
    if (s.length < 2) { hits.hidden = true; return; }
    var words = s.split(/\s+/), res = [];
    D.names.forEach(function (b, i) { var k = b.n.toLowerCase(); if (res.length < 8 && words.every(function (w) { return k.indexOf(w) >= 0; })) res.push(i); });
    hits.innerHTML = res.length ? res.map(function (i) { var b = D.names[i]; return '<li><button type="button" data-i="' + i + '"><span>' + esc(b.n) + '</span><em>' + (b.w.length === 1 ? esc(place(b.w[0][0])) : b.w.length + ' searches') + '</em></button></li>'; }).join('')
      : '<li class="wx-nohit">That name isn&rsquo;t in these ' + Object.keys(D.cells).length + ' searches. They cover nine towns and twelve kinds of business so far. <a href="/ai-search-grand-rapids.html#start">Ask us to run one for you, free.</a></li>';
    hits.hidden = false;
  });
  q.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') hits.hidden = true;
    if (ev.key === 'Enter') { var b = hits.querySelector('button'); if (b) b.click(); }
  });
  hits.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    var k = b.getAttribute('data-k'), i = b.getAttribute('data-i');
    if (!k && D.names[+i].w.length > 1) { ev.stopPropagation(); open(+i); hits.hidden = false; return; }
    if (!k) k = D.names[+i].w[0][0];
    var p = k.split('/'); q.value = ''; hits.hidden = true; set({ t: p[0], c: p[1] }, true);
  });
  document.addEventListener('click', function (ev) { if (!ev.target.closest('.wx-find')) hits.hidden = true; });

  function draw(animate) {
    selC.value = S.c; selT.value = S.t; fit(selC); fit(selT);
    card(animate); map(animate); sheet(); side();
  }
  window.addEventListener('hashchange', function () { read(); draw(true); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fit(selC); fit(selT); });
  if (location.hash === '#gemini') { var gd = $('gemini'); if (gd) { gd.open = true; setTimeout(function () { gd.scrollIntoView(); }, 60); } }
  document.addEventListener('click', function (ev) { var a = ev.target.closest('a[href="#gemini"]'); if (!a) return; ev.preventDefault(); $('gemini').open = true; $('gemini').scrollIntoView({ behavior: 'smooth' }); });
  read(); draw(false);
  if (jump) setTimeout(function () { $('town').scrollIntoView(); }, 60);
})();
