"use strict";
// Only on the business domain. Never send form values or the URL of a shared plan.
(() => {
    if (location.origin !== 'https://bapperlabs.com')
        return;
    const w = window;
    w.dataLayer ??= [];
    function gtag(..._args) { w.dataLayer.push(arguments); }
    w.gtag = gtag;
    const id = 'G-FCJD9TQ3E5';
    const tag = document.createElement('script');
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    tag.async = true;
    const path = location.pathname;
    gtag('js', new Date());
    gtag('config', id, { page_location: location.origin + path, allow_google_signals: false, allow_ad_personalization_signals: false });
    document.head.append(tag);
})();
