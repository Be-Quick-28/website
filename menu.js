const header = document.querySelector(".top");
const links = header?.querySelector(".nav__links");
const end = header?.querySelector(".nav__end");

if (header && links && end) {
  links.id ||= "hoofdmenu";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "nav__toggle";
  button.setAttribute("aria-controls", links.id);
  button.setAttribute("aria-expanded", "false");
  button.innerHTML = `<svg class="is-open" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg><svg class="is-close" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>Menu`;
  end.append(button);

  const socials = document.querySelector(".socials--foot") ?? end.querySelector("[data-socials]");
  for (const social of socials?.querySelectorAll("a[href]") ?? []) {
    const link = document.createElement("a");
    link.href = social.href;
    link.className = "nav__social";
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = (social.getAttribute("aria-label") ?? "").replace(/^Be Quick op /, "");
    links.append(link);
  }

  const setOpen = (open) => {
    header.classList.toggle("is-menu-open", open);
    button.setAttribute("aria-expanded", String(open));
  };
  button.addEventListener("click", () => setOpen(!header.classList.contains("is-menu-open")));
  links.addEventListener("click", (event) => { if (event.target.closest("a")) setOpen(false); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") setOpen(false); });
}
