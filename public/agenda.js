const SANITY_QUERY_URL = "https://19o0pdrn.apicdn.sanity.io/v2025-02-19/data/query/production";
const QUERY = `*[_type == "activiteit" && datum >= $vandaag] | order(datum asc){titel, datum, details, link}`;
const SAFE_LINK = /^(https?:\/\/|mailto:|pagina\.html|wedstrijden\.html|team\.html|index\.html)/;

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const format = (date, options) => new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", ...options }).format(date);

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
}

async function fetchActivities() {
  const search = new URLSearchParams({ query: QUERY, $vandaag: JSON.stringify(startOfToday()) });
  const response = await fetch(`${SANITY_QUERY_URL}?${search}`);
  if (!response.ok) throw new Error(`Sanity antwoordde met ${response.status}`);
  const { result } = await response.json();
  return Array.isArray(result) ? result : [];
}

function groupByMonth(items) {
  return items.reduce((groups, item) => {
    const month = format(new Date(item.datum), { month: "long", year: "numeric" });
    const last = groups[groups.length - 1];
    return last?.month === month ? [...groups.slice(0, -1), { month, items: [...last.items, item] }] : [...groups, { month, items: [item] }];
  }, []);
}

function renderItem(item) {
  const date = new Date(item.datum);
  const title = SAFE_LINK.test(item.link ?? "") ? `<a href="${esc(item.link)}">${esc(item.titel)}</a>` : esc(item.titel);
  const day = format(date, { weekday: "long" });
  const info = item.details || `${format(date, { hour: "2-digit", minute: "2-digit" })} uur`;
  return `<li><time datetime="${esc(item.datum)}"><b>${format(date, { day: "numeric" })}</b><span>${format(date, { month: "short" })}</span></time><div><strong>${title}</strong><small>${esc(day)} · ${esc(info)}</small></div></li>`;
}

function render(items) {
  const target = document.querySelector("[data-agenda-page]");
  if (!target) return;
  target.innerHTML = items.length
    ? groupByMonth(items)
        .map((g) => `<section class="info-part agenda-month"><h2 class="sc-display sc-display--md">${esc(g.month)}</h2><ol class="agenda-list">${g.items.map(renderItem).join("")}</ol></section>`)
        .join("")
    : `<p class="sl-empty">Er staan geen activiteiten gepland. Kijk binnenkort nog eens.</p>`;
}

fetchActivities()
  .then(render)
  .catch((error) => {
    console.error("Agenda niet geladen:", error);
    const target = document.querySelector("[data-agenda-page]");
    if (target) target.innerHTML = `<p class="sl-empty">De agenda kon niet geladen worden. Probeer het later opnieuw.</p>`;
  });
