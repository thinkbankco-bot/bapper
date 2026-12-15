// At the end of an activity, include <script src="/upnorth/card.js"></script>.
(() => {
  "use strict";
  const hook = document.currentScript;
  if (!hook || !hook.parentElement || hook.parentElement === document.head) return;
  const link = document.createElement("a");
  link.href = new URL("./", hook.src).href;
  link.style.cssText = "display:flex;align-items:center;gap:12px;box-sizing:border-box;min-height:60px;max-width:32rem;padding:10px 15px;background:#fff5db;border:2px solid #143f37;border-radius:12px;color:#143f37;font:bold 18px/1.2 system-ui,sans-serif;text-decoration:underline;text-underline-offset:4px";
  const emblem = document.createElementNS("http://www.w3.org/2000/svg","svg");
  emblem.setAttribute("viewBox","0 0 38 44");
  emblem.setAttribute("aria-hidden","true");
  emblem.style.cssText="width:34px;height:40px;flex:none";
  const hand = document.createElementNS(emblem.namespaceURI,"path");
  hand.setAttribute("d","M8 39Q11 33 7 24L6 17 9 11 10 14 12 8 16 5 17 2 23 5 27 7 28 12 24 19 27 20 31 15 34 17 36 24 33 31 30 34 29 38Z");
  hand.setAttribute("fill","#c44329");
  emblem.append(hand);
  link.append(emblem,document.createTextNode("Where does Up North start?"));
  hook.before(link);
})();
