import { preference, read } from "./storage";
import { sound, unlock } from "./audio";
const muteButtons = document.querySelectorAll<HTMLButtonElement>("[data-mute]");

function update() {
  const profile = read();
  document.body.classList.toggle("muted", profile.prefs.mute);
  for (const el of document.querySelectorAll("[data-sound-label]"))
    el.textContent = profile.prefs.mute ? "Sound off" : "Sound on";
  for (const button of muteButtons)
    button.setAttribute("aria-pressed", String(profile.prefs.mute));
}
for (const button of muteButtons) {
  button.addEventListener("click", () => {
    unlock();
    preference("mute", !read().prefs.mute);
    sound("ui");
  });
}
window.addEventListener("preferences", update);
window.addEventListener("pageshow", update);
window.addEventListener("storage", update);
update();
for (const button of muteButtons) button.disabled = false;
