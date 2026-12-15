const $ = (id) => document.getElementById(id);
const allTowns = "All areas";
const everything = "Everything";
const pageSize = 24;
// License records remain searchable. Prefer visitor-facing names for examples.
const canFeature = (p) =>
  p &&
  !p.operatingNotice &&
  !/\b(?:LLC|Inc\.?|Corp\.?|holdings|management|corporation|enterprises|ventures|food service|catering|investments|partners)\b/i.test(
    p.name,
  );
const params = new URLSearchParams(location.search);
const clean = (text) =>
  text
    .normalize("NFKD")
    .replace(/\p{Mark}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
// Keep the typed value usable with or without a pointer. Only render the
// short, ranked list currently on screen, even as the directory grows.
function attachTownSearch(names) {
  const field = $("town"),
    panel = $("town-list"),
    status = $("town-help");
  const sorted = [
    allTowns,
    ...names
      .filter((n) => !/not defined/i.test(n))
      .sort((a, b) => a.localeCompare(b, "en")),
  ];
  const entries = sorted.map((name) => ({ name, key: clean(name) }));
  let index = -1,
    shown = [];
  function move(next) {
    if (!shown.length) return;
    index = (next + shown.length) % shown.length;
    [...panel.children].forEach((opt, j) =>
      opt.setAttribute("aria-selected", String(j === index)),
    );
    const item = panel.children[index];
    item.scrollIntoView({ block: "nearest" });
    field.setAttribute("aria-activedescendant", item.id);
  }
  function close() {
    panel.hidden = true;
    field.setAttribute("aria-expanded", "false");
    field.removeAttribute("aria-activedescendant");
    status.textContent = "";
    index = -1;
  }
  function show(filter) {
    const term = clean(filter);
    index = -1;
    field.removeAttribute("aria-activedescendant");
    const sorted = term
      ? entries
          .filter((x) => x.key.includes(term))
          .sort(
            (a, b) =>
              Number(b.key === term) - Number(a.key === term) ||
              a.key.indexOf(term) - b.key.indexOf(term),
          )
      : [
          "All areas",
          "Grand Rapids",
          "Rockford",
          "Sparta",
          "Holland",
          "Grand Haven",
          "Muskegon",
          "Kentwood",
        ]
          .map((n) => entries.find((x) => x.name === n))
          .filter(Boolean);
    shown = sorted.slice(0, 12);
    panel.replaceChildren(
      ...shown.map((x, i) => {
        const node = el("div", x.name);
        node.id = "town-pick-" + i;
        node.setAttribute("role", "option");
        node.setAttribute("aria-selected", "false");
        node.addEventListener("mousedown", (e) => e.preventDefault());
        node.onclick = () => select(x.name);
        return node;
      }),
    );
    panel.hidden = !shown.length;
    field.setAttribute("aria-expanded", String(!panel.hidden));
    status.textContent = shown.length
      ? ""
      : "Try a shorter name or choose All areas.";
  }
  function select(name) {
    field.value = name;
    field.setCustomValidity("");
    close();
  }
  field.addEventListener("focus", () => {
    field.select();
    show("");
  });
  field.addEventListener("click", () => {
    if (panel.hidden) {
      field.select();
      show("");
    }
  });
  field.addEventListener("input", () => show(field.value));
  field.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) {
      e.preventDefault();
      close();
    }
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      if (panel.hidden) show(field.value);
      move(
        index < 0
          ? e.key === "ArrowDown"
            ? 0
            : shown.length - 1
          : index + (e.key === "ArrowDown" ? 1 : -1),
      );
    }
    if (
      e.key === "Enter" &&
      !panel.hidden &&
      (index >= 0 ||
        (shown.length === 1 && clean(shown[0].name) !== clean(field.value)))
    ) {
      e.preventDefault();
      select(shown[Math.max(0, index)].name);
    }
    if (e.key === "Tab" && !panel.hidden && index >= 0)
      select(shown[index].name);
  });
  field.addEventListener("blur", () =>
    setTimeout(() => {
      if (!field.matches(":focus")) close();
    }, 180),
  );
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".dir-town")) close();
  });
}
function distance(a, b) {
  const rad = Math.PI / 180;
  const halfLat = ((b.lat - a.lat) * rad) / 2;
  const halfLon = ((b.lon - a.lon) * rad) / 2;
  const h =
    Math.sin(halfLat) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(halfLon) ** 2;
  return 7917.52 * Math.asin(Math.min(1, Math.sqrt(h)));
}
function el(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}
function link(text, href) {
  const a = el("a", text);
  a.href = href;
  return a;
}
function http(value) {
  try {
    const u = new URL(value);
    return ["https:", "http:"].includes(u.protocol) &&
      !u.username &&
      !u.password
      ? u.href
      : "";
  } catch {
    return "";
  }
}
function url(state) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(state))
    if (value) next.set(key, value);
  return "?" + next.toString();
}
function mapLink(p) {
  const id = /^([nw])(\d+)$/.exec(p.id);
  if (id)
    return (
      "https://www.openstreetmap.org/" +
      (id[1] === "n" ? "node/" : "way/") +
      id[2]
    );
  return (
    "https://www.openstreetmap.org/?mlat=" +
    p.lat +
    "&mlon=" +
    p.lon +
    "#map=17/" +
    p.lat +
    "/" +
    p.lon
  );
}
// The full download is reserved for distance searches and All areas. A failed
// or mismatched town bundle falls back to that same canonical inventory.
async function directoryData(index) {
  if (index && !params.has("near")) {
    const wanted = params.get("town") || "Grand Rapids";
    const key = Object.hasOwn(index.towns, wanted)
      ? wanted
      : Object.keys(index.towns).findLast(
          (k) => clean(index.towns[k]) === clean(wanted),
        );
    const files = index.files[key];
    if (files?.length) {
      try {
        const parts = await Promise.all(
          files.map(async (file) => {
            const r = await fetch("./towns/" + file + ".json?v=" + index.rev);
            if (!r.ok) throw Error("Try complete inventory");
            const data = await r.json();
            if (
              data.rev !== index.rev ||
              !Array.isArray(data.places) ||
              !Array.isArray(data.clusters)
            )
              throw Error("Mixed versions");
            return data;
          }),
        );
        return {
          meta: index.meta,
          towns: index.towns,
          places: parts.flatMap((d) => d.places),
          clusters: parts.flatMap((d) => d.clusters),
        };
      } catch {}
    }
  }
  const response = await fetch("./inventory.json");
  if (!response.ok) throw Error("Inventory unavailable");
  return response.json();
}
const nearbyUrl = (p,r) => url({near: p.officialId||p.id, radius: r});
function prepareFilters({ towns, meta }, near) {
  const byName = new Map(
    Object.entries(towns).map(([key, name]) => [clean(name), key]),
  );
  const families = [...new Set(Object.values(meta.categoryFamilies))].sort();
  const options = [
    ...families,
    ...Object.keys(meta.categoryFamilies)
      .filter((k) => !families.includes(k))
      .sort(),
  ];
  attachTownSearch([...byName.values()].map(key=>towns[key]));
  for (const name of options) $("kind").add(new Option(name, name));
  const requested = params.get("town") || "Grand Rapids";
  const key =
    near?.town ||
    byName.get(clean(requested)) ||
    (Object.hasOwn(towns, requested) ? requested : null);
  const regional = !near && requested === allTowns;
  const townName = towns[key] || (regional ? allTowns : requested);
  const kind = options.includes(params.get("kind"))
    ? params.get("kind")
    : everything;
  const q = (params.get("q") || "").trim().slice(0, 120);
  const radius = ["0.5", "2", "5"].includes(params.get("radius"))
    ? params.get("radius")
    : "2";
  $("filters").hidden = false;
  $("town").value = townName;
  $("kind").value = kind;
  $("query").value = q;
  $("radius").value = radius;
  function applyFilters(event) {
    event?.preventDefault();
    const typed = $("town").value.trim();
    const selected =
      clean(typed) === clean(allTowns)
        ? allTowns
        : towns[byName.get(clean(typed))];
    if (!selected) {
      $("town").setCustomValidity(
        "Choose a town or township from the list, or choose All areas.",
      );
      $("town").reportValidity();
      return;
    }
    const state =
      near && selected === townName
        ? { near: near.officialId || near.id, radius: $("radius").value }
        : { town: selected };
    location.search = url({
      ...state,
      kind: $("kind").value === everything ? "" : $("kind").value,
      q: $("query").value.trim(),
    });
  }
  $("town").oninput = () => $("town").setCustomValidity("");
  $("filters").onsubmit = applyFilters;
  $("radius").onchange = applyFilters;
  return { key, townName, regional, kind, q, radius };
}
async function init() {
  let index = null;
  try {
    index = JSON.parse($("place-index")?.textContent || "null");
  } catch {}
  // Interactive before a single card arrives. Do not reset a typed query on response.
  const example = $("clusters").hasAttribute("data-starter") && !location.search;
  if (!example) {
    $("clusters").hidden = true;
    $("pair").hidden = true;
    $("pair-text").replaceChildren();
  }
  const early = index && !params.has("near") ? prepareFilters(index) : null;
  const [data, reviews] = await Promise.all([
    directoryData(index),
    fetch("./reviews.json")
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);
  const { meta, towns, places, clusters } = data;
  for (const p of places) {
    const review = reviews?.[p.id];
    if (review?.operatingNotice) p.operatingNotice = review.operatingNotice;
    if (review?.website) p.website = review.website;
    if (review?.facts)
      p.kinds = [
        ...new Set([...p.kinds, ...review.facts.flatMap((f) => f.kinds || [])]),
      ];
  }
  const byId = new Map(places.map((p) => [p.id, p]));
  const aliases = new Map(
    places.flatMap((p) =>
      [p.officialId, ...(p.also || [])].filter(Boolean).map((id) => [id, p]),
    ),
  );
  const near = byId.get(params.get("near")) || aliases.get(params.get("near"));
  const { key, townName, regional, kind, q, radius } =
    early || prepareFilters(data, near);
  if (key && (!params.has("near") || near)) {
    const areas=index?.areas;
    const setPlanner=(areas) => {
        const planner = $("planner-link");
        if (!Object.hasOwn(areas, townName)) {
          planner.href = "../?town=" + encodeURIComponent(key) + "#preferences";
          planner.textContent = "Find ideas in " + townName;
          return;
        }
        planner.href =
          "../?area=" + encodeURIComponent(areas[townName]) + "#preferences";
        planner.textContent = "Plan in " + townName;
    };
    if (areas) setPlanner(areas);
    else fetch("./planner-areas.json")
      .then((r) => r.ok ? r.json() : {})
      .then(setPlanner)
      .catch(() => setPlanner({}));
  }
  if ((!key && !regional) || (params.has("near") && !near)) {
    $("status").textContent =
      "This area or place was not found. Choose a town above to search again.";
    return;
  }
  const sizeOf = (c) => c.size ?? c.members.length;
  function sourceLine(parent, p) {
    if (p.operatingNotice) {
      const notice = el("p", p.operatingNotice.message + " ");
      notice.append(
        link(
          p.operatingNotice.replacementId ? "Relocation source" : "Source",
          http(p.operatingNotice.source),
        ),
      );
      const replacement = p.operatingNotice.replacementId;
      if (replacement)
        notice.append(
          " · ",
          link(
            "Current location",
            nearbyUrl(byId.get(replacement) || { id: replacement }, "2"),
          ),
        );
      parent.append(notice);
      return;
    }
    const review = reviews?.[p.id];
    const line = el("p");
    if (review?.offers?.length) {
      const offer = review.offers[0];
      line.append(
        offer.allowance ? "Bar hours checked · drink price unlisted · " : "Planner-reviewed offering · ",
        http(offer.url) ? link(offer.service, http(offer.url)) : offer.service,
        " · checked " + offer.checked,
      );
    } else if (review?.facts?.length) {
      line.textContent = "Business details checked";
    } else {
      line.textContent = reviews
        ? "Directory listing · check hours and prices"
        : "Review details unavailable · check with the venue";
    }
    parent.append(line);
    for (const fact of review?.facts || []) {
      const entry = el("p", fact.text + " ");
      if (http(fact.source))
        entry.append(link("Source · " + fact.checked, http(fact.source)));
      parent.append(entry);
    }
    if (http(p.directorySource) && p.directorySource !== p.offerSource) {
      const source = el("p");
      source.append(link("Local listing", http(p.directorySource)));
      parent.append(source);
    }
    if (review?.offers?.length || p.reviewedArea) {
      const action = el("p");
      action.append(
        link(
          "Open this area in the planner",
          "../?area=" +
            encodeURIComponent(review?.offers?.[0].area || p.reviewedArea),
        ),
      );
      const bar = review?.offers?.find(o=>o.bar);
      if (bar) action.append(" · ",link("Plan a bar hop nearby (21+)",
        "../?area=" + encodeURIComponent(bar.area) + "&mood=bar-hop#preferences"));
      parent.append(action);
    }
    if (p.offer && http(p.offerSource)) {
      const line = el("p", p.offer + " ");
      line.append(link("Source", http(p.offerSource)));
      parent.append(line);
    }
  }
  if (near) {
    const search = el("details");
    search.id = "change-search";
    const toggle = el(
      "summary",
      ["Change town or filters", kind === everything ? "" : kind, q]
        .filter(Boolean)
        .join(" · "),
    );
    toggle.id = "search-toggle";
    $("filters").before(search);
    search.append(toggle, $("filters"));
    document.querySelector(".skip").href = "#search-toggle";
    document.querySelector(".lead").hidden = true;
    $("near-panel").hidden = false;
    $("center").textContent = "Near " + near.name;
    $("center-info").textContent =
      [near.address, townName].filter(Boolean).join(" · ") +
      ". Distances are straight-line miles.";
    sourceLine($("center-info"), near);
    const actions = el("div");
    actions.className = "actions";
    actions.append(link("Map", mapLink(near)));
    if (http(near.website))
      actions.append(link("Venue info", http(near.website)));
    $("center-info").append(actions);
    $("back-town").href = url({ town: townName });
    const back = link("← Back", url({ town: townName }));
    back.id = "place-back";
    const ref = document.referrer ? new URL(document.referrer) : null;
    if (
      ref?.origin === location.origin &&
      ref.pathname.startsWith(new URL("../", location.href).pathname) &&
      history.length > 1
    )
      back.onclick = (e) => {
        e.preventDefault();
        history.back();
      };
    $("near-panel").prepend(back);
  } else if (!regional && kind === everything && !q) {
    const group = clusters
      .filter(
        (c) =>
          canFeature(byId.get(c.anchor)) &&
          (c.town === key || byId.get(c.anchor).townshipId === key) &&
          c.families.length > 1,
      )
      .sort(
        (a, b) =>
          b.families.length - a.families.length || sizeOf(b) - sizeOf(a),
      )
      .slice(0, 3);
    for (const c of group) {
      const p = byId.get(c.anchor);
      $("cluster-links").append(
        link(
          "Near " + p.name + " · " + sizeOf(c) + " places",
          nearbyUrl(p, "0.5"),
        ),
      );
    }
    $("clusters").hidden = group.length === 0;
  }
  const query = clean(q);
  const matches = [];
  for (const p of places) {
    if (
      p.id === near?.id ||
      (!near && !regional && p.town !== key && p.townshipId !== key)
    )
      continue;
    if (
      kind !== everything &&
      !p.kinds.some((k) => k === kind || meta.categoryFamilies[k] === kind)
    )
      continue;
    const words = [p.name, ...p.kinds];
    if (p.kinds.includes("Billiards")) words.push("pool hall", "shoot pool");
    if (query && !words.some((word) => clean(word).includes(query))) continue;
    const miles = near ? distance(near, p) : null;
    if (near && miles > Number(radius)) continue;
    matches.push({ p, miles });
  }
  matches.sort(
    (a, b) =>
      (a.miles ?? 0) - (b.miles ?? 0) ||
      a.p.name.localeCompare(b.p.name) ||
      a.p.id.localeCompare(b.p.id),
  );
  if (!regional && kind === everything && !q) {
    const pool = near
      ? [near, ...matches.map((row) => row.p)]
      : matches.map((row) => row.p);
    const available = pool.filter(canFeature);
    const dining = available.filter((p) => p.kinds.includes("Restaurant"));
    const activities = available.filter((p) =>
      p.kinds.some(
        (k) =>
          meta.categoryFamilies[k] === "Entertainment" ||
          ["Museum", "Gallery", "Arts center"].includes(k),
      ),
    );
    const pairs = [];
    for (const activity of activities) {
      const choices = dining
        .filter(
          (food) =>
            food.id !== activity.id &&
            (!near || near.id === activity.id || near.id === food.id),
        )
        .map((food) => ({ food, activity, miles: distance(food, activity) }))
        .filter(
          (pair) => pair.miles <= (near ? Number(radius) : meta.radiusMiles),
        )
        .sort((a, b) => a.miles - b.miles);
      pairs.push(...choices.slice(0, 3));
    }
    if (pairs.length) {
      $("pair").hidden = false;
      $("clusters").hidden = false;
      $("next-pair").disabled = false;
      $("next-pair").hidden = pairs.length === 1 && !example;
      // Shuffle once so successive clicks cycle through distinct pairs.
      for (let i = pairs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
      }
      let pairIndex = 0;
      function showPair() {
        const { food, activity, miles } = pairs[pairIndex];
        $("pair-text").replaceChildren(
          link(food.name, nearbyUrl(food, "2")),
          " + ",
          link(activity.name, nearbyUrl(activity, "2")),
          " · " +
            miles.toFixed(2) +
            " mi apart in a straight line. Check hours and prices with each venue.",
        );
        pairIndex = (pairIndex + 1) % pairs.length;
      }
      $("next-pair").onclick = showPair;
      if (!example) showPair();
      else if (pairs.length > 1 && $("pair-text").textContent.startsWith(pairs[0].food.name + " + " + pairs[0].activity.name)) pairIndex = 1;
    }
  }
  $("heading").textContent = near
    ? "Nearby places"
    : regional
      ? "Across West Michigan"
      : "In " + townName;
  $("status").textContent = matches.length
    ? matches.length.toLocaleString() +
      (matches.length === 1 ? " place" : " places") +
      (near ? " within " + radius + " straight-line miles." : ".")
    : near
      ? "No matching places at this distance. Try a wider radius or another activity."
      : "No matching places in this selection. Try another activity or search All areas.";
  let visible = 0;
  function more() {
    const first = visible;
    for (const { p, miles } of matches.slice(first, first + pageSize)) {
      const card = el("li");
      card.dataset.id = p.id;
      const title = el("h3", p.name);
      title.tabIndex = -1;
      const bits = [p.kinds.join(" / "), towns[p.town], p.address];
      if (near) bits.unshift(miles.toFixed(2) + " mi");
      const detail = el("p", bits.filter(Boolean).join(" · "));
      detail.className = "details";
      card.append(title, detail);
      sourceLine(card, p);
      const actions = el("div");
      actions.className = "actions";
      actions.append(
        link("Explore nearby", nearbyUrl(p, "2")),
        link("Map", mapLink(p)),
      );
      if (http(p.website)) actions.append(link("Venue info", http(p.website)));
      card.append(actions);
      $("list").append(card);
      visible++;
    }
    $("more").hidden = visible >= matches.length;
    if (first && visible > first)
      $("list").children[first].querySelector("h3").focus();
  }
  $("more").onclick = more;
  more();
}
init()
  .catch(() => {
    $("status").replaceChildren(
      "The place list could not load. ",
      link("Reload this page", location.href),
    );
  })
  .finally(() => document.documentElement.classList.remove("places-loading"));
