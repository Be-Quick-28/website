const FOUNDED = new Date("1928-11-22T00:00:00+01:00");
const PIN_FACTOR = 1.5;
const IMAGE_WIDTH = 900;

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const section = document.getElementById("historie");

function clubAge(now = new Date()) {
  const birthday = new Date(now.getFullYear(), FOUNDED.getMonth(), FOUNDED.getDate());
  return now.getFullYear() - FOUNDED.getFullYear() - (now < birthday ? 1 : 0);
}

function renderAge() {
  const title = section?.querySelector(".rail__lead h2");
  if (title) title.textContent = `${clubAge()} jaar Be Quick`;
}

function moment(item, index, items) {
  const year = String(item.jaar);
  const caption = `<figcaption><b>${esc(year)}</b> ${esc(item.tekst)}</figcaption>`;
  const url = item.foto?.asset?.url;
  if (!url) return `<figure class="era era--text" data-year="${esc(year)}"><p class="era__big">${esc(year)}</p><figcaption>${esc(item.tekst)}</figcaption></figure>`;
  const isLast = index === items.length - 1;
  const photoIndex = items.slice(0, index).filter((i) => i.foto?.asset?.url).length;
  const kind = isLast ? " era--now" : photoIndex % 2 === 1 ? " era--tall" : "";
  const img = `<img src="${esc(`${url}?w=${IMAGE_WIDTH}&auto=format`)}" alt="${esc(item.foto.alt || item.tekst)}" loading="lazy">`;
  return `<figure class="era${kind}" data-year="${esc(year)}"><span class="era__sticker${isLast ? " era__sticker--shine" : ""}">${img}</span>${caption}</figure>`;
}

export function renderTimeline(items) {
  const rail = section?.querySelector(".rail");
  const valid = (items ?? []).filter((i) => Number.isInteger(i?.jaar) && i.tekst).sort((a, b) => a.jaar - b.jaar);
  if (!rail || !valid.length) return;
  rail.querySelectorAll(".era").forEach((el) => el.remove());
  rail.insertAdjacentHTML("beforeend", valid.map(moment).join(""));
  const display = section.querySelector("[data-year-display]");
  if (display) display.textContent = String(valid[0].jaar);
  window.ScrollCraft?.instances?.forEach((instance) => instance.layout());
}

function skipWhenScrollingUp() {
  if (!section) return;
  let lastY = scrollY;
  addEventListener(
    "scroll",
    () => {
      const y = scrollY;
      const top = section.getBoundingClientRect().top + y;
      const end = top + section.offsetHeight - innerHeight;
      const isPinned = section.offsetHeight > innerHeight * PIN_FACTOR;
      if (isPinned && y < lastY && lastY >= end && y < end && y > top) {
        window.scrollTo({ top, behavior: "instant" });
        lastY = top;
        return;
      }
      lastY = y;
    },
    { passive: true },
  );
}

renderAge();
skipWhenScrollingUp();
