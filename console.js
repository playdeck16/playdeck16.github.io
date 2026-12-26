// SPDX-License-Identifier: GPL-3.0-only

// The console of the games, for everybody whose finger goes there by itself.

const by = (id) => document.getElementById(id);
const panel = by("console");
const log = panel.querySelector(".log");
const typed = by("typed");
const PLACES = { drop: "drop", consoles: "consoles", runs: "runs", discover: "discover", look: "look", expert: "expert", download: "download", thanks: "thanks", games: "top" };
const before = [];
let back = 0;

function print(text, kind = "") {
  const line = document.createElement("p");
  line.className = kind;
  line.textContent = text;
  log.append(line);
  log.scrollTop = log.scrollHeight;
}

// The pictures a second of this page, counted, not made up.
const meter = by("fps");
let counting = 0;
function count() {
  let frames = 0;
  let since = performance.now();
  const next = (now) => {
    frames++;
    if (now - since >= 500) {
      meter.textContent = ((frames * 1000) / (now - since)).toFixed(1);
      frames = 0;
      since = now;
    }
    counting = requestAnimationFrame(next);
  };
  counting = requestAnimationFrame(next);
}
function stat() {
  meter.hidden = !meter.hidden;
  cancelAnimationFrame(counting);
  if (!meter.hidden) count();
}

function mood(name) {
  shut();
  by("top").scrollIntoView();
  setTimeout(() => document.querySelector(`[data-mood="${name}"]`).click(), 700);
}

const COMMANDS = {
  help: () => print(`open ${Object.keys(PLACES).join(" | ")}\nstat fps\nshake, spin, poke\ngod, ghost, fly\nexit`),
  open: (place) => {
    if (!PLACES[place]) return print(place ? `Can't find '${place}'. Try: ${Object.keys(PLACES).join(", ")}` : "Open what?");
    shut();
    by(PLACES[place]).scrollIntoView();
  },
  stat: (what) => (what === "fps" ? stat() : print("Only 'stat fps' in here.")),
  shake: () => mood("shake"),
  spin: () => mood("spin"),
  poke: () => mood("poke"),
  god: () => print("God mode on. macOS will still ask for your password."),
  ghost: () => print("You feel ethereal."),
  fly: () => print("You feel much lighter."),
  exit: () => shut(),
};
COMMANDS.quit = COMMANDS.disconnect = COMMANDS.exit;

function show() {
  if (!log.childElementCount) print("Deck16 console. Type help.");
  panel.show();
  typed.focus();
}
function shut() {
  panel.close();
}

panel.querySelector("form").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = typed.value.trim();
  typed.value = "";
  if (!text) return;
  before.push(text);
  back = before.length;
  print(`> ${text}`, "typed");
  const [name, ...rest] = text.toLowerCase().split(/\s+/);
  if (Object.hasOwn(COMMANDS, name)) COMMANDS[name](rest.join(" "));
  else print("Unrecognized command");
});
typed.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  event.preventDefault();
  back = Math.max(0, Math.min(before.length, back + (event.key === "ArrowUp" ? -1 : 1)));
  typed.value = before[back] ?? "";
});
panel.querySelector(".shut").addEventListener("click", shut);
by("open-console").addEventListener("click", show);
// The key left of the 1: ~ over there, ^ in Germany, where it waits for a letter.
const isKey = ({ key, code }) => "`~^°".includes(key) || (key === "Dead" && (code === "Backquote" || code === "IntlBackslash"));
document.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === "Escape" && panel.open) shut();
  else if (isKey(event)) {
    event.preventDefault();
    if (panel.open) shut();
    else show();
  }
});
