const PHOTO_WIDTH = 1600;
const BLOCK_WIDTH = 900;

const photoUrl = (image, width) => (image?.asset?.url ? `${image.asset.url}?w=${width}&fit=max&auto=format` : "");
const focus = (image) => (image?.hotspot ? `${(image.hotspot.x * 100).toFixed(1)}% ${(image.hotspot.y * 100).toFixed(1)}%` : "50% 50%");
const usable = (photos) => (photos ?? []).filter((p) => p?.asset?.url);

function setPhoto(img, image, width, alt) {
  img.src = photoUrl(image, width);
  img.removeAttribute("width");
  img.removeAttribute("height");
  img.style.objectPosition = focus(image);
  if (alt !== null) img.alt = image.alt || alt;
}

function fillRotator(rotator, photos, width, decorative) {
  const list = usable(photos);
  if (!rotator || !list.length) return;
  const template = rotator.querySelector("img");
  const className = template?.className.replace("is-active", "").trim() ?? "";
  rotator.querySelectorAll("img").forEach((img) => img.remove());
  list.forEach((photo, i) => {
    const img = document.createElement("img");
    if (className) img.className = className;
    if (i === 0) img.classList.add("is-active");
    else img.loading = "lazy";
    setPhoto(img, photo, width, decorative ? null : "");
    if (decorative) img.alt = "";
    rotator.append(img);
  });
}

export function renderHomePhotos(page) {
  if (!page) return;
  fillRotator(document.querySelector(".hero-rotator"), page.openingFotos, PHOTO_WIDTH, true);
  fillRotator(document.querySelector(".action__photo"), page.clubFotos, BLOCK_WIDTH, false);
  const blocks = { jeugd: "04", senioren: "05", recreatief: "06" };
  Object.entries(blocks).forEach(([key, slot]) => {
    const image = page.blokFotos?.[key];
    const img = document.querySelector(`[data-slot="${slot}"] img`);
    if (img && image?.asset?.url) setPhoto(img, image, BLOCK_WIDTH, img.alt);
  });
}
