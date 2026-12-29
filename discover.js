// SPDX-License-Identifier: GPL-3.0-only

// Discover the app: the real interface of Deck16 runs in a frame, with
// nothing behind it. This plays the beginning, a folder dropped into the
// window, and then puts speech bubbles next to what they are about.

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const by = (id) => document.getElementById(id);
const root = by("disc");
const stage = by("disc-stage");
const over = by("disc-over");
const pages = by("disc-pages");
const tools = by("disc-tools");
const onOff = by("disc-switch");
const narrow = () => innerWidth <= 720;
const wait = (time) => new Promise((done) => setTimeout(done, time));

const BOX = ".item.on .sway, .scene .float";
/** What each page has to say. `at`: what it is about, the first that shows. */
const TOUR = {
  carousel: { name: "Start", says: [
    { at: [BOX], title: "Grab the box", text: "Drag it and it turns: front, back, spine. Shake it hard enough and it gets angry." },
    { at: [".carousel-arrow.right"], title: "The whole series", text: "The arrows take you along the shelf. PC, Dreamcast, PlayStation, Xbox, it's all here." },
    { at: [".btn.primary"], title: "Found yours?", text: "Then step inside.", next: ["play", "Enter"] },
  ] },
  play: { name: "Play", says: [
    { at: [".card .actions .btn.primary", ".info .btn.primary"], title: "Press Play", text: "That's the whole manual. In the real app the game starts now. Here, not so much." },
    { at: [".scene .float"], title: "Still a box", text: "It turns in here, too. And yes, it still gets angry." },
    { at: [".game .ways .way:nth-child(2)", ".game .ways .way"], title: "Pick your version", text: "Many games came out more than once. The rating tells you how well each one runs." },
    { at: [".card-tabs button:last-child", ".levels-row"], title: "Your demos", text: "Matches you recorded are kept in here. Watch them, rename them, hide the evidence." },
    { at: [".levels-row", ".info"], title: "Old or new?", text: "Original leaves the game as it was. The others set it up for today's screens.", next: ["servers", "On to Servers"] },
  ] },
  servers: { name: "Servers", says: [
    { at: [".server-list"], title: "Who's playing", text: "The real app shows who's online right now. This list is made up, so please don't wait for Xan." },
    { at: [".server-row:nth-child(2) .server .name", ".server-row"], title: "Pick a server", text: "Click one, and you see who is on it, what they play and how far away it is." },
    { at: [".server-details"], title: "Join or watch", text: "Missing maps and mods? For UT99 and UT2004, Deck16 fetches them before you join." },
    { at: [".quick-slot"], title: "No patience?", text: "Quick join looks for a good server and takes you there.", next: ["mods", "On to Mods"] },
  ] },
  mods: { name: "Mods", says: [
    { at: [".mod-find .search", ".mod-find"], title: "Over 62,000", text: "Maps, mutators, skins, characters and more. This dummy only carries a handful, the real app finds them all." },
    { at: [".mod-room .chips", ".chips"], title: "Sorted by kind", text: "Only want maps? Click Maps." },
    { at: [".mod-card"], title: "One click in", text: "And one click out again. Your game stays the way it was." },
    { at: [".mod-sides"], title: "Yours", text: "Everything you've installed is over here. Switch it on and off as you like.", next: ["music", "On to Music"] },
  ] },
  music: { name: "Music", game: "ut99", says: [
    { at: [".playlist-head"], title: "The soundtracks", text: "Every game you install brings its soundtrack along. Deck16 finds it all by itself." },
    { at: [".tracks .track:first-child .track-title", ".tracks .track"], title: "Go on, press play", text: "Click it and have a listen. In this dummy only Foregone Destruction plays. Good choice, though.", music: true },
    { at: [".top .music", ".music"], title: "It stays with you", text: "The music keeps playing on every page. Pause it or turn it down up here.", next: ["vault", "On to The Vault"] },
  ] },
  vault: { name: "The Vault", game: "ut99", says: [
    { at: [".showcase"], title: "The treasure room", text: "Rare boxes, discs and magazines. Click through them and look closer." },
    { at: [".booklets .booklet", ".booklets"], title: "Old manuals", text: "Open one and leaf through it. Remember when games came with something to read?" },
    { at: [".stories", ".saga"], title: "The stories", text: "Who made it, what went wrong, and what came of it.", next: ["settings", "On to Settings"] },
  ] },
  settings: { name: "Settings", says: [
    { at: [".page .block:nth-of-type(1) .row", ".page .row"], title: "Before you start", text: "Graphics, mouse, field of view, sound. You set it here, and the game does as it's told." },
    { at: [".controller", ".pad-place"], title: "Got a controller?", text: "Plug it in. Every button can do something else." },
    { at: [".language-button"], title: "Six languages", text: "Try one. The whole app changes at once." },
    { at: [".thanks-button"], title: "The people behind it", text: "The games run thanks to others. They're all in here.", next: ["end", "Done"] },
  ] },
};
const ORDER = Object.keys(TOUR);

let frame = null;
let state = { page: "carousel", game: "ut99" };
let ready = false;
let bubblesOn = true;
let talk = null;       // What is being said: { page, step } or a scene of the beginning.
let held = null;       // The same, kept while the bubbles are off.
let place = null;      // Where the thing is in the app, or null.
let behind = false;    // A dialog of the app is open.
let scale = 1;
const seen = new Set();
const heard = new Map(); // Waiting for a word of the app, by name.

const tell = (what) => frame?.contentWindow?.postMessage({ to: "deck16", ...what }, "*");
/** Until the app says `name`, at most `most` ms. */
const until = (name, most) => new Promise((done) => {
  const timer = setTimeout(done, most);
  heard.set(name, () => (clearTimeout(timer), heard.delete(name), done()));
});

// ---------------------------------------------------------------- the frame

function fit() {
  if (!frame) return;
  const { width, height } = stage.getBoundingClientRect();
  const own = narrow() ? 430 : Math.max(innerWidth <= 1000 ? 980 : 1240, width); // a tablet held upright gets bigger type
  scale = width / own;
  Object.assign(frame.style, { width: `${own}px`, height: `${height / scale}px`, transform: scale === 1 ? "" : `scale(${scale})` });
  draw();
}
new ResizeObserver(fit).observe(stage);

function open(full) {
  frame?.remove();
  ready = false;
  frame = document.createElement("iframe");
  frame.title = "Deck16, a dummy to click through";
  frame.allow = "autoplay";
  frame.src = `app/index.html${full ? "#full" : ""}`;
  stage.insertBefore(frame, over);
  fit();
}

addEventListener("message", ({ source, data }) => {
  if (!frame || source !== frame.contentWindow || data?.from !== "deck16") return;
  if (data.kind === "ready") ready = true;
  if (data.kind === "place") {
    place = data.place;
    behind = data.dialog;
    draw();
  }
  if (data.kind === "where") {
    const moved = data.page !== state.page;
    state = data;
    draw();
    if (root.dataset.state === "app" && !scene) {
      mark();
      if (moved) arrive(wanted === state.page);
      wanted = "";
    }
  }
  if (data.kind === "note") note(data.name);
  if (data.kind === "music" && data.playing && now()?.music) setTimeout(() => now()?.music && step(1), 2600);
  // Who follows the hint is past it: what was clicked is next.
  if (data.kind === "click" && data.name === "server" && talk?.page === "servers" && talk.step < 2) setTimeout(() => bubblesOn && say({ page: "servers", step: 2 }), 500);
  if (data.kind === "escape") dismiss();
  heard.get(data.kind)?.(data);
  if (data.kind === "note") heard.get(data.name)?.(data);
  if (data.kind === "line" && data.left === 0) heard.get("filled")?.(data);
});

// -------------------------------------------------------------- the bubbles

const bubble = document.createElement("div");
bubble.className = "bubble";
bubble.hidden = true;
const dot = document.createElement("i");
dot.className = "disc-dot";
dot.hidden = true;
over.append(dot, bubble);

const now = () => (talk?.page ? TOUR[talk.page].says[talk.step] : talk);

function button(text, click, kind = "") {
  const one = document.createElement("button");
  one.type = "button";
  one.className = kind;
  one.textContent = text;
  one.addEventListener("click", click);
  return one;
}
function closer() {
  const one = button("", () => bubbles(false), "bubble-x");
  one.setAttribute("aria-label", "Turn off the speech bubbles");
  one.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2 2 14"/></svg>';
  return one;
}
/** The words come one after the other, as if somebody said them. */
function words(text) {
  const p = document.createElement("p");
  p.setAttribute("aria-label", text);
  text.split(" ").forEach((word, n) => {
    const one = document.createElement("span");
    one.style.setProperty("--n", n);
    one.setAttribute("aria-hidden", "true");
    one.textContent = word;
    p.append(one, " ");
  });
  return p;
}

/** Fills the bubble with what is to be said now and points it there. */
function say(what) {
  held = what;
  talk = bubblesOn ? what : null;
  const one = now();
  if (!one) {
    bubble.hidden = dot.hidden = true;
    tell({ do: "watch", what: [] });
    return;
  }
  place = null;
  const title = document.createElement("h3");
  title.textContent = one.title;
  const foot = document.createElement("div");
  foot.className = "bubble-foot";
  bubble.replaceChildren(title, words(one.text));
  if (talk.page) {
    const { says } = TOUR[talk.page];
    const count = document.createElement("small");
    count.textContent = `${talk.step + 1} of ${says.length}`;
    const ways = document.createElement("div");
    if (talk.step) ways.append(button("Back", () => step(-1)));
    ways.append(one.next ? button(one.next[1], () => onward(one.next[0]), "go") : button("Next", () => step(1), "go"));
    foot.append(count, ways);
  } else if (one.go) foot.append(document.createElement("small"), button(one.go[0], one.go[1], "go"));
  if (foot.childNodes.length) bubble.append(foot);
  bubble.append(closer());
  bubble.setAttribute("role", "status");
  bubble.hidden = true;
  tell({ do: "watch", what: one.at ?? [] });
  if (one.at) tell({ do: "show", what: one.at });
  // Not pointed at anything after a while: it says it from the edge.
  clearTimeout(say.timer);
  say.timer = setTimeout(() => (say.free = true, draw()), one.at ? 900 : 0);
  say.free = false;
  draw();
}

/** Puts the bubble where there is room next to its thing. */
function draw() {
  const one = now();
  // A dialog of the app comes first; the bubble waits until it is closed.
  const hold = !one || state.playing || (behind && !one.dialog) || (one.at && !place && !say.free);
  if (hold) {
    bubble.hidden = dot.hidden = true;
    return;
  }
  const fresh = bubble.hidden;
  bubble.hidden = false;
  const { clientWidth: w, clientHeight: h } = stage;
  const { offsetWidth: bw, offsetHeight: bh } = bubble;
  const edge = 10;
  const gap = 26;
  let x = (w - bw) / 2;
  let y = h - bh - 18;
  let side = "free";
  const target = place && place.map((each) => each * scale);
  // Of a thing that is partly out of sight, only the part in sight counts.
  const box = target && {
    left: Math.max(0, target[0]), top: Math.max(0, target[1]),
    right: Math.min(w, target[0] + target[2]), bottom: Math.min(h, target[1] + target[3]),
  };
  const there = box && box.right - box.left > 4 && box.bottom - box.top > 4;
  if (there) {
    const cx = (box.left + box.right) / 2;
    const cy = (box.top + box.bottom) / 2;
    const large = box.right - box.left > w * 0.5 && box.bottom - box.top > h * 0.35;
    const room = { right: w - box.right, left: box.left, below: h - box.bottom, above: box.top };
    const need = { right: bw + gap + edge, left: bw + gap + edge, below: bh + gap + edge, above: bh + gap + edge };
    side = ["right", "left", "below", "above"].find((each) => room[each] >= need[each]) ?? "free";
    // Large things are spoken about from inside.
    if (side === "free" && large) {
      x = box.right - bw - 24;
      y = box.bottom - bh - 24;
    } else if (side === "free") {
      // No room beside it: at the end of the window that is farther away.
      y = cy > h / 2 ? 14 : h - bh - 14;
    }
    if (side === "right") [x, y] = [box.right + gap, cy - bh / 2];
    if (side === "left") [x, y] = [box.left - gap - bw, cy - bh / 2];
    if (side === "below") [x, y] = [cx - bw / 2, box.bottom + gap];
    if (side === "above") [x, y] = [cx - bw / 2, box.top - gap - bh];
    x = Math.max(edge, Math.min(w - bw - edge, x));
    y = Math.max(edge, Math.min(h - bh - edge, y));
    const upright = side === "right" || side === "left";
    bubble.style.setProperty("--tail", `${Math.max(26, Math.min((upright ? bh : bw) - 26, upright ? cy - y : cx - x))}px`);
    const dx = side === "right" ? box.right + 6 : side === "left" ? box.left - 6 : cx;
    const dy = side === "below" ? box.bottom + 6 : side === "above" ? box.top - 6 : cy;
    dot.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  dot.hidden = !there || side === "free" && !narrow();
  bubble.dataset.at = side;
  bubble.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  if (fresh && !still) {
    bubble.animate([{ opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1 }], { duration: 320, easing: "cubic-bezier(.2,1.3,.4,1)" });
  }
}

function step(way) {
  if (!talk?.page) return;
  const to = talk.step + way;
  if (TOUR[talk.page].says[to]) say({ page: talk.page, step: to });
  else say(null);
}
function dismiss() {
  if (now()) say(null);
}
function onward(page) {
  if (page === "end") {
    say({ title: "That was Deck16", text: "All of it. Keep clicking around if you like, or get the one that starts the games, too.", go: ["Get Deck16", () => by("download").scrollIntoView({ behavior: "smooth" })] });
    return;
  }
  visit(page);
}
let wanted = "";
function visit(page) {
  const { game } = TOUR[page];
  say(null);
  tell({ do: "close" });
  if (page === state.page) return arrive(true);
  wanted = page;
  tell({ do: "go", page, ...(game && { game }) });
}

/** On a page for the first time, the bubbles come by themselves. */
let coming = 0;
function arrive(again = false) {
  const { page } = state;
  clearTimeout(coming);
  say(null);
  if (!TOUR[page]) return;
  const known = seen.has(page);
  seen.add(page);
  mark();
  if (bubblesOn && (again || !known)) coming = setTimeout(() => state.page === page && say({ page, step: 0 }), again ? 150 : 900);
}

// What the app would do now, in a word. Goes away by itself.
const NOTES = {
  play: ["The game would start now", "Deck16 steps aside until you're done. The dummy just pretends."],
  files: ["Your files", "The real app lets you pick them now. The dummy keeps its hands off your disk."],
  link: ["A website", "The real app would open it now."],
  nothing: ["It's a dummy", "The real app would do that now."],
  full: ["Full screen", "The real app fills your whole screen now."],
  fetched: ["Installed", "It was that easy. For real, too."],
};
let toast = null;
function note(name) {
  if (!NOTES[name] || !bubblesOn || scene) return;
  toast?.remove();
  const [title, text] = NOTES[name];
  const one = document.createElement("div");
  one.className = "bubble toast";
  one.dataset.at = "free";
  one.setAttribute("role", "status");
  const head = document.createElement("h3");
  head.textContent = title;
  one.append(head, words(text), closer());
  over.append((toast = one));
  one.style.transform = `translate(${(stage.clientWidth - one.offsetWidth) / 2}px, 14px)`;
  setTimeout(() => one.remove(), 5200);
}

// ------------------------------------------------------- the line below it

for (const page of ORDER) {
  const one = button(TOUR[page].name, () => (bubblesOn ? visit(page) : tell({ do: "go", page })));
  one.dataset.page = page;
  pages.append(one);
}
function mark() {
  for (const one of pages.children) {
    const { page } = one.dataset;
    if (page === state.page) one.setAttribute("aria-current", "true");
    else one.removeAttribute("aria-current");
    if (seen.has(page) && !one.querySelector("svg")) {
      one.insertAdjacentHTML("afterbegin", '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8.500 6 12.500 14 3.500"/></svg>');
    }
  }
}
/** All of them or none: the X of a bubble turns the switch off, too. */
function bubbles(on) {
  bubblesOn = on;
  onOff.setAttribute("aria-checked", String(on));
  clearTimeout(coming);
  // In the beginning they go on with what is happening just now.
  if (!on || scene) say(held);
  else arrive(true);
  if (!on) toast?.remove();
}
onOff.addEventListener("click", () => bubbles(!bubblesOn));

// ------------------------------------------------------------ the beginning

let scene = 0;
const FOLDER = `<svg viewBox="0 0 150 118" aria-hidden="true"><defs><linearGradient id="df" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7fd4f7"/><stop offset="1" stop-color="#38a3dc"/></linearGradient></defs><path d="M8 14q0-8 8-8h38q5 0 8 4l6 8h66q8 0 8 8v78q0 8-8 8H16q-8 0-8-8z" fill="#2b87bb"/><path d="M8 38q0-8 8-8h118q8 0 8 8v66q0 8-8 8H16q-8 0-8-8z" fill="url(#df)"/><path d="M16 31.500h118" stroke="#c6ecfd" stroke-width="2" opacity=".7"/></svg><span>Unreal Series</span>`;

async function begin() {
  if (root.dataset.state !== "poster") return;
  root.dataset.state = "loading";
  const mine = ++scene;
  open(false);
  if (!ready) await until("ready", 30000);
  if (mine !== scene) return;
  frame.classList.add("here");
  root.dataset.state = "app";
  // The switch is there from the first bubble on, the pages come afterwards.
  tools.hidden = false;
  for (const one of pages.children) one.disabled = true;
  const skip = button("Skip to the app", () => finish(true), "disc-skip");
  over.append(skip);
  const folder = document.createElement("div");
  folder.className = "disc-folder";
  folder.innerHTML = FOLDER;
  folder.style.opacity = 0;
  over.append(folder);
  const on = () => mine === scene;

  await wait(700);
  if (!on()) return;
  say({ title: "Easy, just drop", text: "This is a folder full of old discs and archives. In it goes, just as it is." });
  const { clientWidth: w, clientHeight: h } = stage;
  const glide = folder.animate([
    { transform: `translate(${w * 0.56}px, ${h * 0.3}px) rotate(7deg)`, opacity: 0 },
    { transform: `translate(${w * 0.36}px, ${h * 0.16}px) rotate(5deg)`, opacity: 1, offset: 0.25 },
    { transform: `translate(${w * 0.34}px, ${h * 0.14}px) rotate(5deg)`, opacity: 1, offset: 0.6 },
    { transform: "translate(0, -8%) rotate(-2deg)", opacity: 1 },
  ], { duration: still ? 1 : 3600, easing: "cubic-bezier(.45,.05,.25,1)", fill: "both" });
  setTimeout(() => on() && tell({ do: "news", news: { kind: "files-over" } }), still ? 0 : 2700);
  await Promise.all([glide.finished, wait(3900)]);
  if (!on()) return;
  tell({ do: "news", news: { kind: "files-dropped" } });
  folder.animate([{ transform: "translate(0, -8%) rotate(-2deg)", opacity: 1 }, { transform: "scale(0.25)", opacity: 0 }], { duration: 380, easing: "ease-in", fill: "both" });
  say({ title: "Then wait", text: "Deck16 opens every archive and looks what's inside. Even the archive in the archive.", dialog: true });
  await until("found", 9000);
  await wait(500);
  if (!on()) return;
  say({ at: ["dialog[open] .btn.primary"], title: "Look what it found", text: "Nine games, right out of the pile. Untick what you don't want, or just take everything.", dialog: true });
  // Whoever presses the button in the app itself is as right as the clock.
  await Promise.race([wait(5200), until("line", 60000)]);
  if (!on()) return;
  const filled = until("filled", 40000);
  tell({ do: "press", what: "dialog[open] .btn.primary" });
  await wait(900);
  if (!on()) return;
  tell({ do: "press", what: ".work-chip" });
  await wait(250);
  if (!on()) return;
  say({ title: "Wait a bit more", text: "Now it unpacks, patches and sets up every game. On a real Mac that takes a while longer. Get a coffee.", dialog: true });
  await filled;
  await wait(900);
  if (on()) finish(false);
}

/** Everything is in its place: from here on the visitor leads. */
async function finish(skipped) {
  const mine = ++scene;
  heard.clear();
  over.querySelector(".disc-folder")?.remove();
  over.querySelector(".disc-skip")?.remove();
  say(null);
  if (skipped) {
    frame.classList.remove("here");
    open(true);
    await until("ready", 30000);
    frame.classList.add("here");
  } else {
    tell({ do: "close" });
    tell({ do: "go", page: "carousel", game: "ut99" });
    await wait(900);
  }
  if (mine !== scene) return;
  for (const one of pages.children) one.disabled = false;
  seen.add("carousel");
  const go = () => (scene = 0, mark(), tell({ do: "pace", time: 900 }), say({ page: "carousel", step: 0 }));
  if (skipped) return void (scene = 0, mark(), arrive(true));
  say({ title: "All set. Your turn", text: "Click wherever you like. I'll tell you a little about everything as you go.", go: ["Show me", go] });
  scene = 0;
  mark();
}
by("disc-play").addEventListener("click", begin);

// Nobody is looking: the app holds still.
new IntersectionObserver(([entry]) => tell({ do: "sleep", on: !entry.isIntersecting })).observe(stage);
