const QUERY_URL = "https://19o0pdrn.apicdn.sanity.io/v2025-02-19/data/query/production";
const QUERY = `*[_id == "voorpagina"][0].lancering{open, kop, tekst, moment, programmaTitel, programma[]{tijd, titel, toelichting}}`;
const POLL_MS = 20000;
const HIGHLIGHT = /onthulling|toespraak/i;

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

async function load() {
  const response = await fetch(`${QUERY_URL}?${new URLSearchParams({ query: QUERY, perspective: "published" })}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Sanity: ${response.status}`);
  return (await response.json()).result ?? {};
}

function render(data) {
  if (data.kop) document.querySelector("[data-kop]").textContent = data.kop;
  if (data.tekst) document.querySelector("[data-tekst]").textContent = data.tekst;
  const items = (data.programma ?? []).filter((p) => p.titel);
  const block = document.querySelector("[data-programma-blok]");
  block.hidden = !items.length;
  if (data.programmaTitel) document.querySelector("[data-programma-titel]").textContent = data.programmaTitel;
  document.querySelector("[data-programma]").innerHTML = items
    .map((p) => `<li${HIGHLIGHT.test(p.titel) ? ' class="is-highlight"' : ""}><time>${esc(p.tijd)}</time><div><strong>${esc(p.titel)}</strong>${p.toelichting ? `<p>${esc(p.toelichting)}</p>` : ""}</div></li>`)
    .join("");
}

function startCountdown(iso) {
  const target = Date.parse(iso ?? "");
  const box = document.querySelector("[data-aftellen]");
  if (!target) return;
  const parts = { d: 86400000, h: 3600000, m: 60000, s: 1000 };
  const tick = () => {
    let left = target - Date.now();
    if (left <= 0) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    for (const [key, size] of Object.entries(parts)) {
      box.querySelector(`[data-${key}]`).textContent = String(Math.floor(left / size));
      left %= size;
    }
  };
  tick();
  setInterval(tick, 1000);
}

function watchForOpening() {
  setInterval(async () => {
    try {
      if ((await load()).open) location.reload();
    } catch (error) {
      console.error("Status lancering niet opgehaald:", error);
    }
  }, POLL_MS);
}

load()
  .then((data) => {
    render(data);
    startCountdown(data.moment);
  })
  .catch((error) => console.error("Tussenpagina niet geladen:", error))
  .finally(watchForOpening);
