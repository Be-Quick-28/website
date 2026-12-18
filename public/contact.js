const FORM_NAME = "bequick-contact";
const SUBJECTS = ["Algemene vraag", "Lid worden of proeftraining", "Jeugd", "Sponsoring", "Kantine en verhuur", "Website"];

const encode = (data) => new URLSearchParams(data).toString();

export function contactFormHtml() {
  const options = SUBJECTS.map((s) => `<option>${s}</option>`).join("");
  return `<section class="info-part contact-part" id="contactformulier"><div class="info-text">
    <h2>Stuur ons een bericht</h2>
    <p>Weet je niet bij wie je moet zijn? Stuur je vraag hieronder in, dan zorgen wij dat hij bij de juiste persoon komt.</p>
    <form class="pupil-form contact-form" name="${FORM_NAME}" data-contact-form novalidate>
      <div class="pupil-form__grid">
        <label class="pupil-form__field"><span>Naam <em>*</em></span><input name="naam" type="text" maxlength="200" required autocomplete="name"></label>
        <label class="pupil-form__field"><span>E-mailadres <em>*</em></span><input name="email" type="email" maxlength="200" required autocomplete="email" spellcheck="false"></label>
        <label class="pupil-form__field"><span>Telefoon</span><input name="telefoon" type="tel" maxlength="40" autocomplete="tel"></label>
        <label class="pupil-form__field"><span>Onderwerp</span><select name="onderwerp">${options}</select></label>
      </div>
      <label class="pupil-form__field"><span>Bericht <em>*</em></span><textarea name="bericht" rows="6" maxlength="4000" required></textarea></label>
      <label class="pupil-form__trap" aria-hidden="true">Laat leeg <input name="bot-field" tabindex="-1" autocomplete="off"></label>
      <p class="pupil-form__status" data-contact-status role="status" aria-live="polite"></p>
      <button class="btn btn--accent" type="submit">Versturen</button>
    </form>
  </div></section>`;
}

export function setupContactForm() {
  const form = document.querySelector("[data-contact-form]");
  if (!form) return;
  const status = form.querySelector("[data-contact-status]");
  const button = form.querySelector("button[type=submit]");
  const show = (text, kind = "") => {
    status.textContent = text;
    status.dataset.kind = kind;
  };
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const missing = [...form.querySelectorAll("[required]")].find((input) => !input.value.trim());
    if (missing) {
      missing.focus();
      return show("Vul de verplichte velden in.", "error");
    }
    if (!form.elements.email.checkValidity()) {
      form.elements.email.focus();
      return show("Vul een geldig e-mailadres in.", "error");
    }
    button.disabled = true;
    show("Bezig met versturen…");
    try {
      const response = await fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: encode({ "form-name": FORM_NAME, ...Object.fromEntries(new FormData(form)) }),
      });
      if (!response.ok) throw new Error(`status ${response.status}`);
      form.reset();
      form.hidden = true;
      form.insertAdjacentHTML("afterend", '<p class="contact-thanks"><strong>Bedankt voor je bericht!</strong> We nemen zo snel mogelijk contact met je op.</p>');
    } catch (error) {
      console.error("Contactformulier niet verstuurd:", error);
      show("Versturen is niet gelukt. Probeer het later opnieuw of mail naar webmaster@bequick28.nl.", "error");
      button.disabled = false;
    }
  });
}
