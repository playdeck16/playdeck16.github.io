// SPDX-License-Identifier: GPL-3.0-only

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// A film plays while it can be seen, unless less movement is wanted. It
// can be stopped and wound to any place.
for (const film of document.querySelectorAll(".film")) {
  const video = film.querySelector("video");
  const reel = film.querySelector(".reel");
  const wind = reel.querySelector("input");
  const hold = reel.querySelector("button");
  let halted = still;
  video.controls = false;
  reel.hidden = false;
  const mark = () => {
    film.classList.toggle("paused", video.paused && halted);
    hold.setAttribute("aria-label", halted ? "Play" : "Pause");
  };
  const toggle = () => {
    halted = !halted;
    if (halted) video.pause();
    else video.play().catch(() => (halted = true, mark()));
    mark();
  };
  hold.addEventListener("click", toggle);
  let touch = false;
  video.addEventListener("pointerdown", (event) => (touch = event.pointerType === "touch"));
  let fade = 0;
  video.addEventListener("click", () => {
    // The first tap of a finger only shows the bar.
    if (touch && !film.classList.contains("touched") && !halted) {
      film.classList.add("touched");
      clearTimeout(fade);
      fade = setTimeout(() => film.classList.remove("touched"), 4000);
    } else toggle();
  });
  let winding = false;
  const draw = () => {
    if (video.duration && !winding) wind.value = String((video.currentTime / video.duration) * 1000);
    wind.style.setProperty("--at", `${wind.value / 10}%`);
    if (!video.paused) requestAnimationFrame(draw);
  };
  video.addEventListener("play", draw);
  video.addEventListener("seeked", draw);
  wind.addEventListener("input", () => {
    winding = true;
    video.pause();
    video.currentTime = (wind.value / 1000) * video.duration;
    wind.style.setProperty("--at", `${wind.value / 10}%`);
  });
  wind.addEventListener("change", () => {
    winding = false;
    if (!halted) video.play().catch(() => {});
  });
  mark();
  new IntersectionObserver(([entry]) => {
    if (halted) return;
    if (entry.isIntersecting) video.play().catch(() => (halted = true, mark()));
    else video.pause();
  }, { threshold: 0.25 }).observe(film);
  const loud = reel.querySelector(".loud");
  loud?.addEventListener("click", () => {
    video.muted = !video.muted;
    loud.setAttribute("aria-pressed", String(!video.muted));
  });
}

// The large pictures come up once, when they are reached.
if (!still) {
  const come = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.add("here");
      come.unobserve(target);
    }
  }, { rootMargin: "0px 0px -8% 0px" });
  // The film and the large pictures only. Words are simply there.
  for (const part of document.querySelectorAll(".film, .dance, .demos img, #lineup, .disc, .ini img, .big")) {
    part.classList.add("come");
    come.observe(part);
  }
}

// The measurements: a version with a picture opens it, with what was set.
const shots = await fetch("fps/list.json").then((answer) => (answer.ok ? answer.json() : {})).catch(() => ({}));
const dialog = document.getElementById("shot");
for (const cell of document.querySelectorAll(".runs [data-id]")) {
  const shot = shots[cell.dataset.id];
  if (!shot) continue;
  const name = cell.querySelector("b");
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = name.textContent;
  button.setAttribute("aria-haspopup", "dialog");
  name.replaceChildren(button);
  button.addEventListener("click", () => {
    const image = dialog.querySelector(".proof img");
    image.src = `fps/${cell.dataset.id}.jpg`;
    const lens = dialog.querySelector(".lens");
    lens.hidden = !shot.lens;
    if (shot.lens) Object.assign(lens, { src: `fps/${shot.lens}`, alt: "The frame counter of the picture, enlarged" });
    image.alt = `${shot.title} during the measurement, with the frame counter`;
    dialog.querySelector("h3").textContent = shot.title;
    dialog.querySelector("p").textContent = shot.settings;
    dialog.showModal();
  });
}
dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());

// The small menu closes once somebody has chosen.
const menu = document.querySelector(".menu");
menu.addEventListener("click", ({ target }) => target.closest("a") && (menu.open = false));
