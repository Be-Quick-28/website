const ENDPOINT = "/.netlify/functions/pupil-van-de-week";
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

const form = document.querySelector("[data-pupil-form]");
const status = document.querySelector("[data-pupil-status]");
const button = form.querySelector("button[type=submit]");
form.querySelector("[data-gestart]").value = String(Date.now());

const show = (text, kind = "") => {
  status.textContent = text;
  status.dataset.kind = kind;
};

function checkForm() {
  const missing = [...form.querySelectorAll("[required]")].find((input) => (input.type === "checkbox" ? !input.checked : !input.value.trim()));
  if (missing) {
    missing.focus();
    return missing.type === "checkbox" ? "Zet het vinkje voor toestemming." : "Vul de verplichte velden in.";
  }
  const photo = form.elements.foto.files[0];
  if (photo && photo.size > MAX_PHOTO_BYTES) return "De foto is groter dan 10 MB. Kies een kleinere foto.";
  return "";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const problem = checkForm();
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
