// Local products use a clean measurement document. No third-party tags on the form,
// history changes, map, saved links or results. Only an approved event name crosses.
(() => {
  "use strict";
  const home = "https://bapperlabs.com";
  if (
    location.origin !== home ||
    window !== window.top ||
    window["ga-disable-G-FCJD9TQ3E5"] ||
    window.bapperMeasure
  )
    return;
  const path = location.pathname.replace(/index\.html$/, "");
  if (
    !/^\/(?:upnorth\/|local\/|things-to-do\/(?:[a-z-]+\/)?|tonight-in-grand-rapids\/(?:places\/(?:sources\.html)?)?)$/.test(
      path,
    )
  )
    return;
  const safeURL = home + path;
  let source = "";
  try {
    const ref = new URL(document.referrer);
    if (/^https?:$/.test(ref.protocol))
      source = ref.origin + (ref.origin === home ? ref.pathname : "/");
  } catch {}
  const titles = {
    "/upnorth/": "Where does Up North start? | Bapper Local",
    "/local/": "Bapper Local | West Michigan",
    "/tonight-in-grand-rapids/":
      "Outings in Grand Rapids | Day & Night Planner | Bapper Local",
    "/tonight-in-grand-rapids/places/":
      "West Michigan place directory | Bapper Local",
    "/tonight-in-grand-rapids/places/sources.html":
      "Place sources | Bapper Local",
  };
  const frame = document.createElement("iframe");
  frame.title = "Site measurement";
  frame.referrerPolicy = "no-referrer";
  // A display:none frame has zero scroll height, which triggers false GA scrolls.
  frame.inert = true;
  frame.style.cssText =
    "position:absolute;top:0;left:0;height:2px;width:2px;opacity:0;pointer-events:none;overflow:hidden;border:0";
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.src = "/local/count.html";
  const queue = [];
  let ready = false;
  function send(name) {
    if (!ready) {
      if (queue.length < 40) queue.push(name);
      return;
    }
    frame.contentWindow?.postMessage({ kind: "count", name }, home);
  }
  window.bapperMeasure = send;
  function start(e) {
    if (
      e.origin !== home ||
      e.source !== frame.contentWindow ||
      e.data !== "local-ready"
    )
      return;
    window.removeEventListener("message", start);
    frame.contentWindow.postMessage(
      {
        kind: "page",
        url: safeURL,
        title: titles[path] || document.title,
        ref: source,
      },
      home,
    );
    ready = true;
    queue.splice(0).forEach(send);
  }
  window.addEventListener("message", start);
  document.body.append(frame);
  document.addEventListener(
    "click",
    (e) => {
      const anchor = e.target.closest?.("a[href]");
      if (!anchor) return;
      const u = new URL(anchor.href, location.href);
      if (
        anchor.dataset.directions ||
        (/^(?:www\.google\.com|maps\.apple\.com)$/.test(u.hostname) &&
          u.pathname.includes("map"))
      ) {
        send(
          u.hostname === "maps.apple.com"
            ? "outing_apple_maps"
            : "outing_google_maps",
        );
      } else if (
        u.origin === home &&
        u.pathname === "/tonight-in-grand-rapids/" &&
        path !== u.pathname
      )
        send("local_open_planner");
      else if (
        u.origin === home &&
        u.pathname.startsWith("/things-to-do/") &&
        path !== u.pathname
      )
        send("local_open_guide");
      else if (u.origin !== home && /^https?:$/.test(u.protocol))
        send("local_source_click");
    },
    true,
  );
})();
