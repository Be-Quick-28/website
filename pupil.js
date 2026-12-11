const ENDPOINT = "/.netlify/functions/pupil-van-de-week";
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const MIN_PHOTO_PX = 800;

const form = document.querySelector("[data-pupil-form]");
const status = document.querySelector("[data-pupil-status]");
const button = form.querySelector("button[type=submit]");
form.querySelector("[data-gestart]").value = String(Date.now());

const show = (text, kind = "") => {
  status.textContent = text;
  status.dataset.kind = kind;
};

async function photoSize(file) {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return null;
  }
}

async function checkPhoto(photo) {
  if (!photo) return "";
  if (photo.size > MAX_PHOTO_BYTES) return "De foto is groter dan 10 MB. Kies een kleinere foto.";
  const size = await photoSize(photo);
  if (size && Math.min(size.width, size.height) < MIN_PHOTO_PX) {
    return `De foto is te klein (${size.width} x ${size.height} pixels). Kies een foto van minimaal ${MIN_PHOTO_PX} pixels breed en hoog, bijvoorbeeld het origineel van je telefoon.`;
  }
  return "";
}

function checkForm() {
  const missing = [...form.querySelectorAll("[required]")].find((input) => (input.type === "checkbox" ? !input.checked : !input.value.trim()));
  if (missing) {
    missing.focus();
    return missing.type === "checkbox" ? "Zet het vinkje voor toestemming." : "Vul de verplichte velden in.";
  }
  return "";
}

form.elements.foto.addEventListener("change", async () => show(await checkPhoto(form.elements.foto.files[0]), "error"));

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const problem = checkForm() || (await checkPhoto(form.elements.foto.files[0]));
  if (problem) return show(problem, "error");
  button.disabled = true;
  show("Bezig met versturen...");
  try {
    const response = await fetch(ENDPOINT, { method: "POST", body: new FormData(form) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Versturen is niet gelukt. Probeer het later opnieuw.");
    form.reset();
    form.hidden = true;
    document.querySelector(".pupil__intro").textContent = "Bedankt! Je antwoorden zijn verstuurd. De redactie zet je binnenkort op de site.";
  } catch (error) {
    console.error("Pupil van de week niet verstuurd:", error);
    show(error.message, "error");
    button.disabled = false;
  }
});
