// Filter the crawlable town guides and topics locally. Never forward search text.
(() => {
  const $ = (id) => document.getElementById(id),
    input = $("search-guide");
  if (!input) return;
  const rows = [...document.querySelectorAll("[data-find]")];
  const details = document.querySelector(".other-towns");
  const norm = (s) =>
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]/g, "");
  let previous;
  function update() {
    const q = norm(input.value);
    const needle = q === "gr" ? "grandrapids" : q;
    const visible = rows.filter((a) => {
      a.hidden = !norm(a.dataset.find).includes(needle);
      return !a.hidden;
    });
    $("towns").hidden = !$("towns").querySelector("[data-find]:not([hidden])");
    $("activities").hidden = !$("activities").querySelector(
      "[data-find]:not([hidden])",
    );
    details.hidden = !details.querySelector("[data-find]:not([hidden])");
    if (q) {
      if (previous === undefined) previous = details.open;
      details.open = !details.hidden;
    } else if (previous !== undefined) {
      details.open = previous;
      previous = undefined;
    }
    $("match-note").textContent = q
      ? visible.length
        ? visible.length +
          " matching " +
          (visible.length === 1 ? "guide" : "guides")
        : "Try a different spelling or the planner map."
      : "";
    $("other-places").hidden = !!visible.length;
  }
  input.closest("label").hidden = false;
  input.addEventListener("input", update);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      document.querySelector("[data-find]:not([hidden])")?.click();
    }
  });
  update();
})();
