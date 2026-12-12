(() => {
  const NOTICE_KEY = "bq-notice-dismissed";
  const NOTICE_HIDE_DAYS = 30;
  const ROTATE_INTERVAL_MS = 10000;
  const DAY_MS = 24 * 60 * 60 * 1000;

  function readDismissedAt() {
    try {
      return Number(localStorage.getItem(NOTICE_KEY)) || 0;
    } catch {
      return 0;
    }
  }

  function setNoticeOffset(notice) {
    const height = notice.hidden ? 0 : notice.offsetHeight;
    document.documentElement.style.setProperty("--notice-h", `${height}px`);
  }

  function initNotice() {
    const notice = document.querySelector("[data-notice]");
    if (!notice) return;
    notice.hidden = Date.now() - readDismissedAt() < NOTICE_HIDE_DAYS * DAY_MS;
    setNoticeOffset(notice);
    addEventListener("resize", () => setNoticeOffset(notice));
    notice.querySelector("[data-notice-close]").addEventListener("click", () => {
      notice.hidden = true;
      setNoticeOffset(notice);
      try {
        localStorage.setItem(NOTICE_KEY, String(Date.now()));
      } catch {
        /* opslag geblokkeerd: melding komt bij volgend bezoek terug */
      }
    });
  }

  function rotateItems(rotator) {
    const marked = rotator.querySelectorAll("[data-rotate-item]");
    return [...(marked.length ? marked : rotator.querySelectorAll("img"))];
  }

  function advance(rotator) {
    const items = rotateItems(rotator);
    if (items.length < 2) return;
    const current = Math.max(0, items.findIndex((item) => item.classList.contains("is-active")));
    items.forEach((item) => item.classList.remove("is-active"));
    items[(current + 1) % items.length].classList.add("is-active");
  }

  function isMotionPaused(element) {
    return document.hidden || document.documentElement.dataset.motion === "paused" || element.matches(":hover, :focus-within");
  }

  function initMotionToggle() {
    for (const button of document.querySelectorAll("[data-motion-toggle]")) {
      button.addEventListener("click", () => {
        const paused = document.documentElement.dataset.motion !== "paused";
        document.documentElement.dataset.motion = paused ? "paused" : "";
        for (const b of document.querySelectorAll("[data-motion-toggle]")) {
          b.setAttribute("aria-pressed", String(paused));
          b.textContent = paused ? "Afspelen" : "Pauzeer";
          b.setAttribute("aria-label", paused ? "Bewegende beelden afspelen" : "Bewegende beelden pauzeren");
        }
      });
    }
  }

  function initRotators() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.querySelectorAll("[data-rotator]").forEach((rotator) => {
      const interval = Number(rotator.dataset.interval) || ROTATE_INTERVAL_MS;
      setInterval(() => {
        if (!isMotionPaused(rotator)) advance(rotator);
      }, interval);
    });
  }

  initNotice();
  initMotionToggle();
  initRotators();
})();
