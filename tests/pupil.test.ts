import { describe, expect, it } from "vitest";
import { buildDraft, buildNotification, validateForm, MIN_FILL_MS, NOTIFY_FORM } from "../netlify/lib/pupil";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.set(key, value));
  return data;
};
const now = 1_000_000;
const geldig = {
  naam: "Andreas Chinoque",
  team: "O10-1",
  leeftijd: "9",
  uitslag: "2-1",
  toestemming: "ja",
  gestart: String(now - MIN_FILL_MS - 1),
};

describe("pupil van de week: controle", () => {
  it("accepteert een volledig formulier", () => {
    const result = validateForm(form(geldig), now);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.answers.naam).toBe("Andreas Chinoque");
  });

  it("weigert zonder naam, team of toestemming", () => {
    expect(validateForm(form({ ...geldig, naam: " " }), now).ok).toBe(false);
    expect(validateForm(form({ ...geldig, team: "" }), now).ok).toBe(false);
    const { toestemming, ...zonder } = geldig;
    expect(validateForm(form(zonder), now).ok).toBe(false);
  });

  it("weigert spam: ingevuld lokveld of te snel verstuurd", () => {
    expect(validateForm(form({ ...geldig, website: "http://spam" }), now).ok).toBe(false);
    expect(validateForm(form({ ...geldig, gestart: String(now - 500) }), now).ok).toBe(false);
  });

  it("knipt te lange antwoorden af en negeert onbekende velden", () => {
    const result = validateForm(form({ ...geldig, hobbys: "x".repeat(500), onbekend: "hack" }), now);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.answers.hobbys.length).toBe(200);
      expect("onbekend" in result.answers).toBe(false);
    }
  });
});

describe("pupil van de week: concept", () => {
  it("maakt een concept-bericht met titel, samenvatting en vaste vragen", () => {
    const result = validateForm(form(geldig), now);
    if (!result.ok) throw new Error("ongeldig");
    const doc = buildDraft(result.answers, "abc", "image-123-800x600-jpg", new Date("2026-12-11T10:00:00Z"));
    expect(doc._id).toBe("drafts.pupil-abc");
    expect(doc.titel).toBe("Andreas Chinoque is pupil van de week");
    expect(doc.categorie).toBe("Jeugd");
    expect(doc.samenvatting).toBe("Pupil voorspelt 2-1");
    expect(doc.foto?.asset._ref).toBe("image-123-800x600-jpg");
    const regels = doc.tekst.map((b) => b.children.map((c) => c.text).join(""));
    expect(regels).toContain("Speelt in team: O10-1");
    expect(regels.some((r) => r.startsWith("Hobby's"))).toBe(false);
  });

  it("werkt zonder foto en zonder voorspelling", () => {
    const { uitslag, ...rest } = geldig;
    const result = validateForm(form(rest), now);
    if (!result.ok) throw new Error("ongeldig");
    const doc = buildDraft(result.answers, "x", null, new Date());
    expect(doc.foto).toBeUndefined();
    expect(doc.samenvatting).toBe("Andreas uit O10-1 is deze week pupil van de week.");
  });
});

describe("pupil van de week: melding", () => {
  it("maakt een Netlify-formulierbericht met naam, team en Studio-link", () => {
    const result = validateForm(form(geldig), now);
    if (!result.ok) throw new Error("ongeldig");
    const body = new URLSearchParams(buildNotification(result.answers, "abc", true));
    expect(body.get("form-name")).toBe(NOTIFY_FORM);
    expect(body.get("naam")).toBe("Andreas Chinoque");
    expect(body.get("team")).toBe("O10-1");
    expect(body.get("foto")).toBe("ja");
    expect(body.get("studio")).toBe("https://bequick28.sanity.studio/intent/edit/id=pupil-abc;type=nieuwsbericht");
  });

  it("meldt het als er geen foto is", () => {
    const result = validateForm(form(geldig), now);
    if (!result.ok) throw new Error("ongeldig");
    expect(new URLSearchParams(buildNotification(result.answers, "x", false)).get("foto")).toBe("nee, nog opvragen");
  });
});
