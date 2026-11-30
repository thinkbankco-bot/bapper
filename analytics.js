/* Google Analytics 4 for bapperlabs.com.
   Page views, plus two lead events: phone_tap (a tap on a call or text link)
   and generate_lead (a form send). No names, numbers, or form contents are sent. */
(function () {
  var ID = 'G-FCJD9TQ3E5';
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;
  window.gtag('js', new Date());
  window.gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false });

  function closestLink(el) {
    while (el && el !== document) {
      if (el.tagName === 'A' && el.getAttribute('href')) return el;
      el = el.parentNode;
    }
    return null;
  }

  document.addEventListener('click', function (ev) {
    var a = closestLink(ev.target); if (!a) return;
    var href = a.getAttribute('href') || '';
    var kind = href.indexOf('tel:') === 0 ? 'call' : (href.indexOf('sms:') === 0 ? 'text' : '');
    if (!kind) return;
    window.gtag('event', 'phone_tap', { link_type: kind, page_path: location.pathname });
  }, true);

  /* Fires once the browser accepts the form (required fields filled). */
  document.addEventListener('submit', function (ev) {
    var form = ev.target;
    if (!form || (form.id !== 'start-form' && form.id !== 'home-form')) return;
    window.gtag('event', 'generate_lead', { form_id: form.id, page_path: location.pathname });
  }, true);
})();

/* Microsoft Clarity: heatmaps and session replays, with strict masking set in the Clarity project. */
(function (c, l, a, r, i, t, y) {
  c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
  t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
  y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
})(window, document, 'clarity', 'script', 'zly2r45b8h');
