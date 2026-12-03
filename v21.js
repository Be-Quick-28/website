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

  function initRotators() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.querySelectorAll("[data-rotator]").forEach((rotator) => {
      const images = [...rotator.querySelectorAll("img")];
      if (images.length < 2) return;
      const interval = Number(rotator.dataset.interval) || ROTATE_INTERVAL_MS;
      let current = 0;
      setInterval(() => {
        images[current].classList.remove("is-active");
        current = (current + 1) % images.length;
        images[current].classList.add("is-active");
      }, interval);
    });
  }

  initNotice();
  initRotators();
})();
