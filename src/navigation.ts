import { preference, read } from "./storage";
const mast = document.querySelector<HTMLElement>(".mast")!;
const mobile = mast.querySelector<HTMLDetailsElement>(".mobile-switch")!;
const groups = Array.from(
  mast.querySelectorAll<HTMLDetailsElement>(".navgroup"),
);
const desktop = matchMedia(
  "(min-width: 861px) and (hover:hover) and (pointer:fine)",
);
let timer: ReturnType<typeof setTimeout>;
function close(except?: HTMLDetailsElement) {
  clearTimeout(timer);
  for (const d of groups) if (d !== except) d.open = false;
}
function open(d: HTMLDetailsElement) {
  close(d);
  d.open = true;
}
for (const d of groups) {
  const trigger = d.querySelector("summary")!;
  d.addEventListener("pointerenter", () => {
    if (desktop.matches) open(d);
  });
  d.addEventListener("pointerleave", () => {
    if (desktop.matches && !d.querySelector(":focus-visible"))
      timer = setTimeout(() => (d.open = false), 160);
  });
  trigger.addEventListener("click", (e) => {
    if (desktop.matches && e.detail > 0) {
      e.preventDefault();
      open(d);
    } else close(d);
  });
  d.addEventListener("focusout", (e) => {
    if (!d.contains(e.relatedTarget as Node)) d.open = false;
  });
  trigger.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      open(d);
      d.querySelector("a")?.focus();
    }
  });
}
mast.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const opened = groups.find((d) => d.open);
  if (opened) {
    close();
    opened.querySelector("summary")?.focus();
  } else if (mobile.open) {
    mobile.open = false;
    mobile.querySelector("summary")?.focus();
  }
});
document.addEventListener("pointerdown", (e) => {
  if (!mast.contains(e.target as Node)) {
    close();
    mobile.open = false;
  }
});
mast.querySelectorAll("nav a").forEach((a) =>
  a.addEventListener("click", () => {
    close();
    mobile.open = false;
  }),
);
mobile.addEventListener("toggle", () => {
  if (!mobile.open) close();
});
function syncHeader() {
  mast.classList.toggle("is-compact", scrollY > 24);
}
syncHeader();
window.addEventListener("scroll", syncHeader, { passive: true });
window.addEventListener("pageshow", syncHeader);
const theme = mast.querySelector<HTMLButtonElement>("[data-theme-toggle]")!;
function syncTheme() {
  const prefs = read().prefs;
  const root = document.documentElement;
  root.dataset.theme = prefs.light ? "light" : "dark";
  root.toggleAttribute("data-reduce-motion", prefs.motion);
  theme.setAttribute("aria-pressed", String(!prefs.light));
  theme.title = prefs.light ? "Switch to dark mode" : "Switch to light mode";
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute(
      "content",
      getComputedStyle(root).getPropertyValue("--bg").trim(),
    );
}
theme.onclick = () => preference("light", !read().prefs.light);
window.addEventListener("preferences", syncTheme);
window.addEventListener("storage", syncTheme);
window.addEventListener("pageshow", syncTheme);
syncTheme();
theme.disabled = false;
