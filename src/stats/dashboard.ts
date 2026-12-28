import { games, gamePath, type GameId } from "../config";
import { blank, defaults, save, storageKey } from "../storage";
import { flightLogKey } from "../categories/numpad/altitude/storage";
import { sound, unlock } from "../audio";
import {
  chartCeiling,
  keyAccuracy,
  progressPoints,
  statsSnapshot,
  type Metric,
} from "./model";

const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const text = (id: string, value: string) => {
  get(id).textContent = value;
};
const numbers = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const shortNumbers = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 1,
});
const day = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});
const showValue = (n: number | undefined, suffix = "") =>
  n === undefined ? "—" : numbers.format(n) + suffix;
const modeName = (mode: string) =>
  mode === "arcade"
    ? "Arcade"
    : mode === "practice"
      ? "Practice"
      : mode === "daily"
        ? "Daily"
        : "—";
const selectGame = get<HTMLSelectElement>("stats-game"),
  selectMetric = get<HTMLSelectElement>("stats-metric");
const historyLimit = 6;
const sliders = ["effects", "ui", "intensity"] as const;
const medals = new Map(
  Array.from(
    get<HTMLTemplateElement>(
      "stats-medals",
    ).content.querySelectorAll<HTMLElement>("[data-medal]"),
    (medal) => [medal.dataset.medal!, medal] as const,
  ),
);
let snapshot: ReturnType<typeof statsSnapshot>;
let expanded = false;
let previousRaw: string | undefined | null;
let previousBlocked: boolean | undefined;

function profileSource() {
  try {
    return { raw: localStorage.getItem(storageKey), blocked: false };
  } catch {
    return { raw: null, blocked: true };
  }
}

function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  label?: string,
  className?: string,
) {
  const el = document.createElement(tag);
  if (label !== undefined) el.textContent = label;
  if (className) el.className = className;
  return el;
}

function time(value: number, formatter = day) {
  const date = new Date(value);
  const el = node("time", formatter.format(date));
  el.dateTime = date.toISOString();
  return el;
}

function renderChart() {
  const game = games.find((g) => g.id === selectGame.value) ?? games[0];
  const metric: Metric =
    selectMetric.value === "accuracy" ? "accuracy" : "score";
  const metricLabel = metric === "accuracy" ? "Accuracy" : "Score";
  const points = progressPoints(snapshot, game.id, metric);
  const unavailable =
    snapshot.status === "unreadable" || snapshot.status === "blocked";
  const canPlot = points.length > 0;
  const empty = get("progress-empty");
  const contents = get("progress-content");
  empty.hidden = canPlot;
  contents.hidden = !canPlot;
  const play = get<HTMLAnchorElement>("progress-play");
  play.href = gamePath(game);
  play.textContent = "Play " + game.name + " →";
  play.hidden = unavailable;
  if (!canPlot) {
    const hasHistory = snapshot.history.some((round) => round.game === game.id);
    text(
      "progress-note",
      unavailable
        ? "Saved history is unavailable."
        : hasHistory
          ? "These saved rounds have no recorded key attempts."
          : "No saved rounds for " + game.name + " yet.",
    );
    return;
  }

  contents.dataset.statsTint = game.id;
  const first = points[0],
    last = points[points.length - 1];
  const unit = metric === "accuracy" ? "%" : " pts";
  text(
    "chart-caption",
    game.name +
      " · " +
      metricLabel +
      " · " +
      points.length +
      (points.length === 1 ? " saved round" : " saved rounds") +
      (points.length === 1 ? " · " + showValue(first.value, unit) : ""),
  );
  text("chart-first", day.format(first.round.date));
  text(
    "chart-last",
    points.length > 1 && first.round.date !== last.round.date
      ? day.format(last.round.date)
      : "",
  );
  text(
    "chart-table-title",
    game.name + " recorded " + metricLabel.toLowerCase(),
  );
  text("chart-value-title", metricLabel);

  const ceiling = chartCeiling(
    Math.max(...points.map((point) => point.value)),
    metric,
  );
  get("chart-axis").replaceChildren(
    ...[1, 0.75, 0.5, 0.25, 0].map((fraction) => {
      const value = ceiling * fraction;
      return node(
        "span",
        metric === "accuracy"
          ? showValue(value, "%")
          : shortNumbers.format(value),
      );
    }),
  );
  const positions = points.map((point, i) => ({
    x: points.length === 1 ? 50 : 2 + (96 * i) / (points.length - 1),
    y: 4 + 92 * (1 - point.value / ceiling),
  }));
  const start = positions[0],
    end = positions[positions.length - 1];
  const curve = positions.slice(1).reduce((path, point, index) => {
    const previous = positions[index];
    const middle = (previous.x + point.x) / 2;
    return (
      path +
      ` C ${middle} ${previous.y} ${middle} ${point.y} ${point.x} ${point.y}`
    );
  }, `M ${start.x} ${start.y}`);
  document.getElementById("chart-line")!.setAttribute("d", curve);
  document
    .getElementById("chart-area")!
    .setAttribute(
      "d",
      positions.length > 1 ? `${curve} L ${end.x} 96 L ${start.x} 96 Z` : "",
    );
  get("chart-dots").replaceChildren(
    ...positions.map(({ x, y }, i) => {
      const marker = node("span", undefined, "chart-dot");
      marker.style.left = x + "%";
      marker.style.top = y + "%";
      marker.title =
        day.format(points[i].round.date) +
        " · " +
        showValue(points[i].value, unit);
      return marker;
    }),
  );
  get("chart-rows").replaceChildren(
    ...points.map(({ round, value }) => {
      const tr = node("tr"),
        date = node("td");
      date.append(time(round.date, dateTime));
      tr.append(
        date,
        node("td", modeName(round.mode)),
        node("td", showValue(value, unit)),
      );
      return tr;
    }),
  );
}

function renderActivity() {
  const list = get("history");
  const more = get<HTMLButtonElement>("history-more");
  const history = snapshot.history;
  const unavailable =
    snapshot.status === "unreadable" || snapshot.status === "blocked";
  get("history-empty").hidden = history.length > 0;
  if (!history.length)
    text(
      "history-note",
      unavailable
        ? "Saved history is unavailable."
        : "No recent rounds saved yet.",
    );
  list.hidden = !history.length;
  list.replaceChildren(
    ...history.map((round, index) => {
      const game = games.find((g) => g.id === round.game)!;
      const item = node("li", undefined, "stats-activity-row");
      item.dataset.statsTint = game.id;
      item.hidden = !expanded && index >= historyLimit;
      const label = node("div"),
        result = node("div", undefined, "activity-result");
      const name = node("strong", game.name);
      const metadata = node("span", undefined, "activity-meta");
      metadata.append(time(round.date, dateTime), " · " + modeName(round.mode));
      label.append(name, metadata);
      result.append(node("strong", showValue(round.score, " pts")));
      const pct = keyAccuracy(round.correct, round.wrong);
      result.append(
        node(
          "span",
          pct === undefined ? "—" : showValue(pct, "%") + " accuracy",
          "activity-meta",
        ),
      );
      item.append(label, result);
      return item;
    }),
  );
  more.hidden = history.length <= historyLimit;
  more.setAttribute("aria-expanded", String(expanded));
  more.textContent = expanded
    ? "Show fewer rounds"
    : "Show all " + history.length + " rounds";
}

function renderGames() {
  const unavailable =
    snapshot.status === "unreadable" || snapshot.status === "blocked";
  for (const card of document.querySelectorAll<HTMLElement>(
    "[data-stats-game]",
  )) {
    const id = card.dataset.statsGame as GameId;
    const entries = snapshot.history.filter((r) => r.game === id);
    const recent = entries[0],
      best = snapshot.profile.best[id];
    const put = (key: string, value: string) => {
      card.querySelector(`[data-stat="${key}"]`)!.textContent = value;
    };
    put("best", showValue(best));
    put(
      "rounds",
      showValue(snapshot.knownHistory ? entries.length : undefined),
    );
    put(
      "latest",
      id === "number-rush"
        ? showValue(snapshot.profile.raceTime || undefined, " s")
        : showValue(recent?.score, " pts"),
    );
    const note = card.querySelector<HTMLElement>('[data-stat="note"]')!;
    note.hidden = !!recent;
    note.textContent = unavailable
      ? "Saved results unavailable."
      : !snapshot.knownHistory
        ? "Recent history unavailable."
        : best === undefined
          ? "No rounds saved yet."
          : "No recent rounds in history.";
    let date = card.querySelector<HTMLElement>(".stats-last-played");
    if (recent) {
      if (!date) {
        date = node("p", undefined, "stats-last-played");
        note.after(date);
      }
      date.replaceChildren("Last played ", time(recent.date));
    } else date?.remove();
  }
}

function showPreference(input: HTMLInputElement) {
  const percentage = Math.round(Number(input.value) * 100) + "%";
  input.style.setProperty("--pref-progress", percentage);
  document.querySelector(`[data-pref-output="${input.id}"]`)!.textContent =
    percentage;
}

function renderPreferences() {
  const prefs = snapshot.profile.prefs;
  for (const key of sliders) {
    const input = get<HTMLInputElement>(key);
    input.value = String(prefs[key]);
    showPreference(input);
  }
  get<HTMLInputElement>("motion").checked = prefs.motion;
}

function refresh() {
  const { raw, blocked } = profileSource();
  if (raw === previousRaw && blocked === previousBlocked) return;
  const initial = previousBlocked === undefined;
  previousRaw = raw;
  previousBlocked = blocked;
  snapshot = statsSnapshot(raw, blocked);
  text("stats-rounds", showValue(snapshot.rounds));
  text("stats-correct", showValue(snapshot.correct));
  text("stats-accuracy", showValue(snapshot.accuracy, "%"));
  const messages = {
    blocked:
      "Browser storage is unavailable. Stats and settings can’t be read in this window.",
    unreadable:
      "This browser’s saved profile couldn’t be read. Its data is still in place.",
    partial:
      "Some saved statistics are missing. Available results are shown below.",
    fresh: "",
    ready: "",
  };
  text("stats-storage", messages[snapshot.status]);
  get("stats-storage").hidden = !messages[snapshot.status];
  get<HTMLFieldSetElement>("stats-preferences").disabled =
    blocked || snapshot.status === "unreadable";
  get<HTMLButtonElement>("reset").disabled = blocked;
  if (initial) {
    const latest =
      snapshot.history[0]?.game ??
      games.find((g) => snapshot.profile.best[g.id] !== undefined)?.id;
    if (latest) selectGame.value = latest;
  }
  const achievements = [...new Set(snapshot.profile.achievements)].filter(
    (label) => label.trim(),
  );
  get("achievements").replaceChildren(
    ...achievements.map((label) => {
      const item = node("li");
      const medal = medals.get(label) ?? medals.get("First round")!;
      item.append(
        medal.cloneNode(true),
        node("span", label, "stats-milestone-label"),
      );
      return item;
    }),
  );
  get("achievements").hidden = !achievements.length;
  get("achievement-empty").hidden =
    achievements.length > 0 || blocked || snapshot.status === "unreadable";
  renderPreferences();
  renderChart();
  renderGames();
  renderActivity();
}

function updatePreference<K extends keyof typeof defaults>(
  key: K,
  value: (typeof defaults)[K],
) {
  try {
    const raw = localStorage.getItem(storageKey);
    const profile = raw === null ? blank() : JSON.parse(raw);
    if (profile?.version !== 1) throw Error();
    // Preserve incomplete or unfamiliar result fields when changing a setting.
    localStorage.setItem(
      storageKey,
      JSON.stringify({ ...profile, prefs: { ...profile.prefs, [key]: value } }),
    );
    window.dispatchEvent(new Event("preferences"));
    text("settings-status", "Settings saved.");
    return true;
  } catch {
    text("settings-status", "This browser couldn’t save the setting.");
    return false;
  }
}

selectGame.onchange = renderChart;
selectMetric.onchange = renderChart;
get<HTMLButtonElement>("history-more").onclick = () => {
  expanded = !expanded;
  renderActivity();
  get("history").scrollTop = 0;
};
for (const key of sliders) {
  const input = get<HTMLInputElement>(key);
  input.oninput = () => showPreference(input);
  input.onchange = () => {
    if (updatePreference(key, Number(input.value))) {
      unlock();
      sound(key === "effects" ? "hit" : "ui");
    }
  };
}
const motion = get<HTMLInputElement>("motion");
motion.onchange = () => updatePreference("motion", motion.checked);
get<HTMLButtonElement>("reset").onclick = () => {
  if (
    !confirm(
      "Erase all arcade scores, achievements and shared settings on this browser?",
    )
  )
    return;
  if (!save(blank())) {
    text("settings-status", "This browser couldn’t reset the profile.");
    return;
  }
  try {
    localStorage.removeItem(flightLogKey);
  } catch {
    window.dispatchEvent(new Event("preferences"));
    text(
      "settings-status",
      "Arcade profile reset. This browser couldn’t clear the Altitude Rush flight log.",
    );
    return;
  }
  expanded = false;
  window.dispatchEvent(new Event("preferences"));
  text("settings-status", "Local stats and settings reset.");
};
window.addEventListener("preferences", refresh);
window.addEventListener("pageshow", refresh);
window.addEventListener("storage", (event) => {
  if (event.key === storageKey || event.key === null) refresh();
});
refresh();
