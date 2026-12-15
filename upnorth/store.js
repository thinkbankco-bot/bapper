/* The game has its own tally. Local play and saved HTML never post to it. */
(() => {
  "use strict";
  const deployment = "https://bapper-up-north.dudemanski.chatgpt.site/api/lock";
  const local = ["localhost","127.0.0.1"].includes(location.hostname);
  const endpoint = local ? "/__upnorth/lock" :
    (["https://bapperlabs.com","https://www.bapperlabs.com"].includes(location.origin) ? deployment : "");
  async function save(answer) {
    const aborter=new AbortController();
    const timer=setTimeout(()=>aborter.abort(),8200);
    try {
      const submit=()=>fetch(endpoint,{
        method:"POST",
        headers:{"Content-Type":"text/plain;charset=UTF-8"},
        body: JSON.stringify(answer),
        credentials:"omit", referrerPolicy:"no-referrer",
        cache:"no-store", redirect:"error", signal:aborter.signal
      });
      let r=await submit();
      if (!local && [502,503,504].includes(r.status)) {
        await new Promise(resolve=>setTimeout(resolve,350));
        r=await submit();
      }
      if(!r.ok) throw Error("store");
      const data=await r.json();
      if(!data || data.error) throw Error("unavailable");
      return data;
    } finally {
      clearTimeout(timer);
    }
  }
  window.UpNorthStore=Object.freeze({save,local,active:!!endpoint});
})();
