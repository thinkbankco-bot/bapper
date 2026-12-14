/* Adult-facing guide. Branch IDs stay on the device. The challenge shares
   only a public page and an optional count, independent of visit order. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const cards = /* all branches or guide entries */ [
    ...document.querySelectorAll("#places article"),
  ];
  const filters = [...document.querySelectorAll("[data-filter]")];
  const input = $("#find"),
    left = $("#left"),
    report = $("#matches");
  const words = (s) =>
    s
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/[’']/g, "");
  const searchable = new Map(
    cards.map((c) => [
      c,
      words(
        [
          c.querySelector(".row").innerText,
          c.querySelector(".place").innerText,
          c.querySelector(".tip").innerText,
        ].join(" "),
      ),
    ]),
  );
  const count = (event) => window.bapperMeasure?.("outing_passport_" + event);
  const places = $("#places"),
    key = "bapper-local.library.1";
  let topic = "",
    visited = new Set(),
    previous = "";
  const hours = $("#hours-data"),
    schedule = hours ? JSON.parse(hours.textContent) : null;
  const openOnly = $("#now"),
    near = $("#nearby");
  let reordered = false;
  const entry = $("#entry");
  const guideLinks = new Map(
    entry
      ? cards.map((c) => {
          const link = c.querySelector(".go a:last-child");
          const filtered = new URL(link.href);
          filtered.searchParams.set("entry", "1");
          return [c, {
            link, original: link.href, filtered: filtered.href,
            note: c.querySelector(".entry-note"),
          }];
        })
      : [],
  );
  const otherPlans = entry
    ? [...document.querySelectorAll('a[href*="?family=1"]:not([href*="stop="])')].map((link) => {
        const filtered = new URL(link.href);
        filtered.searchParams.set("entry", "1");
        return { link, original: link.href, filtered: filtered.href };
      })
    : [];
  function localTime() {
    const current = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Detroit",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(new Date());
    const { year, month, day, hour, minute } = Object.fromEntries(
      current.map(({ type, value }) => [type, value]),
    );
    const date = year + "-" + month + "-" + day,
      clock = hour + ":" + minute;
    return { date, clock };
  }
  function updateHours() {
    if (!schedule) return;
    const { date, clock } = localTime();
    const weekday = (new Date(date + "T12:00:00Z").getUTCDay() + 6) % 7;
    const active =
      date >= schedule.asof &&
      date <= schedule.through &&
      !schedule.blocked.includes(date);
    $("#now-label").hidden = $("#hours-note").hidden = !active;
    if (!active) openOnly.checked = false;
    const time = (stamp) => {
      const [h, m] = stamp.split(":").map(Number);
      return (
        (h % 12 || 12) +
        (m ? ":" + String(m).padStart(2, "0") : "") +
        (h < 12 ? " am" : " pm")
      );
    };
    for (const card of cards) {
      const line = card.querySelector(".hours");
      line.hidden = !active;
      const open =
        schedule.changes[card.id][date] ?? schedule.weekly[card.id][weekday];
      const live = active && open.some(([a, b]) => a <= clock && clock < b);
      card.dataset.open = live ? "yes" : "no";
      const message = !active
        ? ""
        : !open.length
          ? "Closed today"
          : "Today · " +
            open.map(([a, b]) => time(a) + " – " + time(b)).join(", ");
      if (line.textContent !== message) line.textContent = message;
    }
  }
  function show() {
    const q = words(input.value.trim()).replace(/\s+/g, " ");
    const required = entry?.checked;
    const today = required ? localTime().date : "";
    if (entry) $("#entry-intro").hidden = !required;
    for (const { link, original, filtered, note } of [...guideLinks.values(), ...otherPlans]) {
      const href = required ? filtered : original;
      if (link.href !== href) link.href = href;
      if (note) note.hidden = !required || today > note.dataset.through;
    }
    const selectable = (c) =>
      (!required || guideLinks.get(c).note?.hidden === false) &&
      (!topic || c.dataset.tags.split(" ").includes(topic)) &&
      !(left?.checked && visited.has(c.id)) &&
      (!openOnly?.checked || c.dataset.open === "yes");
    const candidates = cards.filter(selectable);
    let hits = candidates.filter((c) =>
      q.split(" ").every((word) => searchable.get(c).includes(word)),
    );
    const town = schedule?.near[q];
    // If the village has no matching branch, offer the three closest to its
    // mapped center. Exact branch searches always take priority.
    const fallback = !hits.length && Array.isArray(town);
    if (fallback) {
      hits = town[1]
        .map((id) => candidates.find((c) => c.id === id))
        .filter(Boolean)
        .slice(0, 3);
    }
    if (near) {
      const local = fallback && hits.length > 0;
      near.hidden = !local;
      if (local) {
        const order = hits.map((c) => c.id).join(",");
        near.textContent =
          "Nearby options for " +
          town[0] +
          ", starting closest to the town center.";
        if (reordered !== order) {
          for (const c of [...hits].reverse()) places.prepend(c);
          reordered = order;
        }
      } else if (reordered) {
        places.append(...cards);
        reordered = false;
      }
    }
    const n = hits.length;
    for (const card of cards) card.hidden = !hits.includes(card);
    for (const b of filters)
      b.setAttribute("aria-pressed", String(b.dataset.filter === topic));
    report.textContent = n + " of " + cards.length;
    $(".none").hidden = !!n;
    if (entry && !n)
      $(".none p").textContent = required
        ? "No current step-free entry notes match these filters. Try a different town or activity."
        : "Nothing matches both your search and filter.";
    if (left && !n)
      $(".none p").textContent =
        left.checked && visited.size === cards.length
          ? "You’ve visited all 20! Show all stops to revisit a favorite."
          : !candidates.length && openOnly.checked
            ? "No matching branches are scheduled to be open right now. Try another time."
            : "Nothing matches these filters.";
  }
  function all() {
    topic = "";
    if (entry) {
      entry.checked = false;
      clearEntryLink();
    }
    if (left) left.checked = false;
    if (openOnly) openOnly.checked = false;
    input.value = "";
    show();
  }
  function clearEntryLink() {
    if (location.hash === "#step-free")
      history.replaceState(history.state, "", "#browse");
  }
  if (entry) {
    if (location.hash === "#step-free") entry.checked = true;
    entry.addEventListener("change", () => {
      if (!entry.checked) clearEntryLink();
      show();
    });
    window.addEventListener("pageshow", show);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && entry.checked) show();
    });
  }
  $(".search").hidden = false;
  $(".switch, .filters").hidden = false;
  input.addEventListener("input", show);
  for (const btn of filters)
    btn.addEventListener("click", () => {
      topic = btn.dataset.filter;
      show();
    });
  $("#clear").addEventListener("click", () => {
    all();
    input.focus();
  });
  updateHours();
  show();
  if (!left) return;
  for (const card of cards)
    card.style.setProperty("--number", card.dataset.number);
  openOnly.addEventListener("change", () => {
    updateHours();
    show();
  });
  const tick = () => {
    if (!document.hidden) {
      updateHours();
      show();
    }
  };
  setInterval(tick, 60000);
  document.addEventListener("visibilitychange", tick);
  const stamps = [...document.querySelectorAll(".grid a")];
  const save = $("#save"),
    share = $("#share"),
    pick = $("#pick");
  if (/^#try=([1-9]|1[0-9]|20)$/.test(location.hash)) count("challenge");
  $(".handout a").addEventListener("click", () => count("pdf"));
  function stored() {
    try {
      const ids = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(ids))
        return new Set(cards.map((c) => c.id).filter((id) => ids.includes(id)));
    } catch {}
    return new Set();
  }
  function refresh() {
    const n = visited.size;
    cards.forEach((card, index) => {
      const on = visited.has(card.id),
        btn = card.querySelector(".stamp");
      card.classList.toggle("done", on);
      btn.hidden = false;
      btn.setAttribute("aria-pressed", String(on));
      btn.firstElementChild.textContent = on
        ? "Stamped · Undo"
        : "Stamp my visit";
      btn.setAttribute(
        "aria-label",
        btn.firstElementChild.textContent +
          " · " +
          card.querySelector(".place strong").textContent,
      );
      stamps[index].classList.toggle("done", on);
      stamps[index].title =
        stamps[index].getAttribute("aria-label") + (on ? " · Visited" : "");
      stamps[index].setAttribute(
        "aria-description",
        on ? "Visited" : "Unvisited",
      );
    });
    $("#score").textContent = n + " / " + cards.length;
    $("#cheer").textContent = !n
      ? "Tap a picture to explore."
      : n === 20
        ? "All 20! You did it."
        : n === 10
          ? "Halfway there!"
          : 20 - n + " left to explore.";
    share.textContent =
      n === 0
        ? "Share passport ↗"
        : "Share " + (n === 1 ? "my stamp" : "my score") + " ↗";
    pick.textContent =
      n === 20 ? "Revisit a favorite ↗" : "Pick our next stop ↗";
    $("#shared").textContent = "";
    $("#copy").hidden = true;
    const m = /^#try=([1-9]|1[0-9]|20)$/.exec(location.hash);
    $("#rival").hidden = !m;
    if (m) {
      const score = Number(m[1]);
      $("#rival").textContent =
        "Your challenge · " +
        score +
        (score === 1 ? " stamp" : " stamps") +
        (n < score
          ? " to match."
          : n === score
            ? " — you’re tied!"
            : " — you’re ahead!");
    }
    show();
  }
  function jump(card) {
    if (card.hidden) all();
    for (const other of cards) other.classList.toggle("chosen", card === other);
    card.focus({ preventScroll: true });
    card.scrollIntoView({
      block: matchMedia("(min-width:800px)").matches ? "center" : "start",
    });
  }
  function readHash() {
    const aim = cards.find((c) => "#" + c.id === location.hash);
    if (aim) jump(aim);
    else refresh();
  }
  left.addEventListener("change", show);
  places.addEventListener("click", (e) => {
    const btn = e.target.closest("button.stamp");
    if (!btn) return;
    const card = btn.closest("article"),
      id = card.id,
      adding = !visited.has(id);
    if (adding) visited.add(id);
    else visited.delete(id);
    try {
      localStorage.setItem(key, JSON.stringify([...visited]));
      save.textContent = "Stamps stay in this browser. No account needed.";
    } catch {
      save.textContent =
        "Storage is off. Your stamps will last only on this page.";
    }
    refresh();
    if (adding) count("stamp");
    let text =
      (adding ? "Stamped " : "Removed ") +
      card.querySelector("h3").textContent +
      " · " +
      visited.size +
      " of " +
      cards.length;
    if (visited.size === 20) text = "All 20! You completed your passport.";
    const toast = $("#toast");
    toast.textContent = text;
    clearTimeout(refresh.timer);
    refresh.timer = setTimeout(() => {
      toast.textContent = "";
    }, 3200);
    if (card.hidden) {
      const next =
        cards.slice(cards.indexOf(card) + 1).find((c) => !c.hidden) ||
        cards.find((c) => !c.hidden);
      if (next) jump(next);
      else $("#clear").focus();
    }
  });
  pick.addEventListener("click", () => {
    const available = cards.filter((c) => !visited.has(c.id));
    const filtered = available.filter((c) => !c.hidden);
    let pool = filtered.length
      ? filtered
      : available.length
        ? available
        : cards;
    const ready = pool.filter((c) => c.dataset.open === "yes");
    if (ready.length) pool = ready;
    if (pool.length > 1) pool = pool.filter((c) => c.id !== previous);
    const card = pool[Math.floor(Math.random() * pool.length)];
    previous = card.id;
    jump(card);
    count("pick");
  });
  for (let i = 0; i < stamps.length; i++)
    stamps[i].addEventListener("click", (e) => {
      e.preventDefault();
      jump(cards[i]);
    });
  $("#print").addEventListener("click", () => {
    count("print");
    window.print();
  });
  share.addEventListener("click", async () => {
    const n = visited.size;
    const text = n
      ? "We’ve visited " +
        n +
        " of 20 free library play spaces around Grand Rapids. Can you match us?"
      : "20 free library play spaces around Grand Rapids. Which one should we try first?";
    const url = $('link[rel="canonical"]').href + (n ? "#try=" + n : "");
    const fallback = text + "\n" + url;
    const shared = $("#shared"),
      copy = $("#copy");
    shared.textContent = "";
    copy.hidden = true;
    if (navigator.share) {
      try {
        await navigator.share({ title: "The library passport", text, url });
        count("invite");
        return;
      } catch (e) {
        if (e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(fallback);
      shared.textContent = n
        ? "Score and link copied."
        : "Passport link copied.";
      count("invite");
    } catch {
      shared.textContent = "Copy this invitation.";
      copy.value = fallback;
      copy.hidden = false;
      copy.focus();
      copy.select();
    }
  });
  window.addEventListener("storage", (e) => {
    if (e.key === key || e.key === null) {
      visited = stored();
      refresh();
    }
  });
  window.addEventListener("hashchange", readHash);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      visited = stored();
      refresh();
    }
  });
  visited = stored();
  save.hidden = share.hidden = $(".actions").hidden = false;
  refresh();
  if (location.hash) readHash();
})();
