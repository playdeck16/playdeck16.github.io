// ../page/ui/src/design/dom.ts
function apply(element, attributes) {
	for (const [name, value] of Object.entries(attributes)) {
		if (value === void 0 || value === null || value === false) continue;
		if (name === "class") element.setAttribute("class", String(value));
		else if (name === "tip") element.setAttribute("data-tip", String(value));
		else if (name === "style") css(element, value);
		else if (name === "on") for (const [type, listener] of Object.entries(value)) element.addEventListener(type, listener);
		else element.setAttribute(name, value === true ? "" : String(value));
	}
}
/** Sets style values one by one; the content rules forbid style attributes. */
function css(element, style) {
	for (const [name, value] of Object.entries(style)) element.style.setProperty(name, value);
}
function h(tag, attributes = {}, ...children) {
	const element = document.createElement(tag);
	apply(element, attributes);
	for (const child of children) if (child) element.append(child);
	return element;
}
function svg(tag, attributes = {}, ...children) {
	const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
	apply(element, attributes);
	element.append(...children);
	return element;
}
// ../page/ui/src/components/box.ts
/** Cases are thin; their scans are the paper inlay under plastic. The case
*  of a CD counts however thick: Europe's Dreamcast had a thick one. */
var isCase = (edition) => edition.jewel === true || edition.depth < .1;
/**
* What stands where nobody has a scan: the logo of the game on plain green,
* like the mods that came without a picture.
*/
function logoPlate(app, logo, name) {
	const src = app.picture(logo);
	return h("div", {
		class: "logo-plate",
		"aria-hidden": "true"
	}, src ? h("img", {
		src,
		alt: "",
		draggable: "false"
	}) : h("span", {}, name));
}
/** What shows around the paper: the rim of the case, and on the front of
*  a CD case its hinge. Both come from box.css. */
var INLAY = "var(--around)";
/**
* `room` is the height of a DVD case or a carton. A lower case stands on the
* same ground: the space it leaves is above it.
*/
function createBox(app, game, room, edition = app.edition(game)) {
	const height = Math.round(room * (edition.scale ?? 1));
	const thin = isCase(edition);
	const name = app.editionTitle(edition);
	const side = (kind, picture, ...children) => {
		const face = h("div", { class: `face ${kind}${thin && picture ? " inlay" : ""}` }, ...children, h("i", { class: "shade" }));
		if (picture) face.style.backgroundImage = `url("${picture}")${thin ? `,${INLAY}` : ""}`;
		return face;
	};
	const picture = app.picture(edition.front);
	const front = picture ? side("front", picture) : side("front plain", null, h("b", {}, game.name), h("span", {}, edition.year || game.look.year));
	const backPicture = app.picture(edition.back);
	const back = backPicture ? side(`back${edition.backWhole ? " whole" : ""}`, backPicture) : side("back", null, logoPlate(app, edition.logo, name));
	const spine = app.picture(edition.spine);
	const edge = (kind) => {
		if (spine) return side(`edge ${kind}`, spine);
		const logo = app.picture(edition.logo);
		return side(`edge made ${kind}`, null, h("div", { class: "edge-print" }, logo ? h("img", {
			src: logo,
			alt: "",
			draggable: "false"
		}) : h("span", {}, name)));
	};
	const box = h("div", {
		class: `box ${thin ? "case" : "carton"}${thin && edition.shell ? ` shell-${edition.shell}` : ""}${edition.jewel ? " jewel" : ""}`,
		"aria-hidden": "true"
	}, front, back, edge("left"), thin ? side("edge right plastic", null) : edge("right"), side(`lid top${thin ? " plastic" : ""}`, null), side(`lid bottom${thin ? " plastic" : ""}`, null));
	css(box, {
		"--w": `${Math.round(height * edition.width)}px`,
		"--h": `${height}px`,
		"--d": `${Math.round(height * edition.depth)}px`,
		"--box-colour": edition.colour,
		"margin-top": `${room - height}px`
	});
	return box;
}
// ../page/ui/src/motion/pad-steps.ts
/** The pictures with the steps, unpacked once, ready to be shown at once. */
var pictures = /* @__PURE__ */ new Map();
/** Unpacks the steps of the platforms in the background, one after another. */
async function holdSteps(app, pads) {
	for (const pad of pads) await stepsOf(app, pad);
}
function stepsOf(app, pad) {
	const name = pad.turn?.atlas;
	if (!name) return Promise.resolve(null);
	let known = pictures.get(name);
	if (!known) {
		const address = app.picture(name);
		known = address ? (async () => {
			const image = new Image();
			image.src = address;
			try {
				await image.decode();
				held$1.push(image);
				return address;
			} catch {
				return null;
			}
		})() : Promise.resolve(null);
		pictures.set(name, known);
	}
	return known;
}
/** Held, so that the browser keeps them unpacked. */
var held$1 = [];
/** The window with the two nearest steps, made with the platform. */
function createSteps(app, pad) {
	const { turn } = pad;
	const address = turn && app.picture(turn.atlas);
	if (!turn || !address) return null;
	const rows = Math.ceil(turn.frames / turn.columns);
	const step = () => h("div", { class: "step" }, h("img", {
		src: address,
		alt: "",
		draggable: "false",
		decoding: "sync",
		style: {
			width: `${turn.columns * 100}%`,
			height: `${rows * 100}%`
		}
	}));
	return h("div", {
		class: "pad-steps",
		"aria-hidden": "true"
	}, step(), step());
}
/** Shows the steps for this angle, in radians, as the box is turned. */
function showSteps(steps, pad, turned) {
	const { turn } = pad;
	if (!turn) return;
	const rows = Math.ceil(turn.frames / turn.columns);
	let at = (-(turned * 180) / Math.PI - turn.start) / turn.step;
	let next;
	if (turn.repeat) {
		at = (at % turn.frames + turn.frames) % turn.frames;
		next = (Math.floor(at) + 1) % turn.frames;
	} else {
		at = Math.min(Math.max(at, 0), turn.frames - 1);
		next = Math.min(Math.floor(at) + 1, turn.frames - 1);
	}
	const first = Math.floor(at);
	const [one, two] = steps.querySelectorAll(".step img");
	const place = (image, index) => {
		if (!image) return;
		const x = index % turn.columns * 100 / turn.columns;
		const y = Math.floor(index / turn.columns) * 100 / rows;
		image.style.transform = `translate3d(${-x}%, ${-y}%, 0)`;
	};
	place(one, first);
	place(two, next);
	if (two) two.parentElement.style.opacity = (at - first).toFixed(3);
}
// ../page/ui/src/motion/reduced.ts
/** Whether the user asked the system for less movement. Can change any time. */
var query = matchMedia("(prefers-reduced-motion: reduce)");
var reducedMotion = () => query.matches;
// ../page/ui/src/motion/rest.ts
var now = false;
var listeners = /* @__PURE__ */ new Set();
var atRest = () => now;
function setRest(resting) {
	if (resting === now) return;
	now = resting;
	for (const listener of [...listeners]) listener(now);
}
/** Returns the function that ends it. */
function onRest(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
// ../page/ui/src/motion/sparks.ts
/** Repeatable "random" numbers: the same sparks every time. */
function* numbers(seed) {
	for (let value = seed;;) {
		value = (value * 9301 + 49297) % 233280;
		yield value / 233280;
	}
}
function sparks(count, seed) {
	const source = numbers(seed);
	const next = () => source.next().value;
	return Array.from({ length: count }, (_, i) => {
		const soft = i % 4 === 3;
		return {
			soft,
			x: .1 + next() * .8,
			size: soft ? 7 + next() * 7 : 2.4 + next() * 2.8,
			time: soft ? 9 + next() * 6 : 4.5 + next() * 4.5,
			ahead: next() * 12,
			drift: Math.round((next() - .5) * (soft ? 60 : 36)),
			shine: soft ? .4 + next() * .25 : .75 + next() * .25
		};
	});
}
/** A spark as a small picture, drawn once and then only stamped. */
function stamp(light, soft, pixels) {
	const picture = document.createElement("canvas");
	picture.width = picture.height = pixels;
	const context = picture.getContext("2d");
	if (!context) return picture;
	const middle = pixels / 2;
	const fill = context.createRadialGradient(middle, middle, 0, middle, middle, middle * Math.SQRT2);
	if (soft) {
		fill.addColorStop(0, "rgb(255 248 232 / 0.55)");
		fill.addColorStop(.45, `rgba(${light}, 0.25)`);
		fill.addColorStop(.72, `rgba(${light}, 0)`);
	} else {
		fill.addColorStop(0, "rgb(255 252 240)");
		fill.addColorStop(.35, `rgba(${light}, 0.75)`);
		fill.addColorStop(.7, `rgba(${light}, 0)`);
	}
	context.fillStyle = fill;
	context.beginPath();
	context.arc(middle, middle, middle, 0, Math.PI * 2);
	context.fill();
	return picture;
}
/** Comes up fast, stays for a while, fades on the last stretch. */
var glowAt = (way) => {
	if (way < .1) return way / .1;
	if (way < .6) return 1 - (way - .1) / .5 * .2;
	return .8 * (1 - (way - .6) / .4);
};
/**
* `light` is the colour "red,green,blue", `rise` the width of the light in
* pixels: the sparks rise 1.7 times as high.
*/
function createSparks(light, rise) {
	const layers = [{
		canvas: document.createElement("canvas"),
		sparks: sparks(50, 7)
	}, {
		canvas: document.createElement("canvas"),
		sparks: sparks(22, 23)
	}];
	layers[0].canvas.className = "sparks";
	layers[1].canvas.className = "sparks near";
	let stamps = null;
	let frame = 0;
	let began = 0;
	let drawn = 0;
	/** When they stood still, to go on from there. */
	let paused = 0;
	let forget = null;
	const stop = () => {
		cancelAnimationFrame(frame);
		frame = 0;
		forget?.();
		forget = null;
	};
	const rest = (resting) => {
		cancelAnimationFrame(frame);
		frame = 0;
		if (resting) paused = performance.now();
		else {
			if (paused) began += performance.now() - paused;
			paused = 0;
			frame = requestAnimationFrame(draw);
		}
	};
	const draw = (now) => {
		if (!layers[0].canvas.isConnected) {
			stop();
			return;
		}
		frame = requestAnimationFrame(draw);
		if (now - drawn < 14) return;
		drawn = now;
		const seconds = (now - began) / 1e3;
		for (const { canvas, sparks: all } of layers) {
			const width = canvas.clientWidth;
			const height = canvas.clientHeight;
			if (!width || !height) continue;
			const scale = Math.min(2, devicePixelRatio || 1);
			if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
				canvas.width = Math.round(width * scale);
				canvas.height = Math.round(height * scale);
			}
			const context = canvas.getContext("2d");
			if (!context) continue;
			stamps ??= {
				sharp: stamp(light, false, 24),
				soft: stamp(light, true, 56)
			};
			context.setTransform(scale, 0, 0, scale, 0, 0);
			context.clearRect(0, 0, width, height);
			const plain = canvas.closest(".light-effects") !== null;
			for (const spark of all) {
				if (spark.soft && plain) continue;
				const way = (seconds + spark.ahead) % spark.time / spark.time;
				const size = spark.size * (.5 + .5 * way);
				const x = spark.x * width + spark.size / 2 + spark.drift * way;
				const y = height - spark.size / 2 - rise * 1.7 * way;
				context.globalAlpha = spark.shine * glowAt(way);
				context.drawImage(spark.soft ? stamps.soft : stamps.sharp, x - size / 2, y - size / 2, size, size);
			}
		}
	};
	return {
		far: layers[0].canvas,
		near: layers[1].canvas,
		start: () => {
			if (forget || reducedMotion()) return;
			began ||= performance.now();
			paused = 0;
			forget = onRest(rest);
			if (atRest()) paused = performance.now();
			else frame = requestAnimationFrame(draw);
		},
		stop
	};
}
// ../page/ui/src/components/pictures.ts
var pads = /* @__PURE__ */ new Map();
function copy(source, width, height) {
	const canvas = h("canvas", { class: "pad-picture" });
	canvas.width = width;
	canvas.height = height;
	canvas.getContext("2d")?.drawImage(source, 0, 0);
	return canvas;
}
/** The drawn platform with this name, to be read but not shown. */
var padSource = (name) => pads.get(name);
/** A platform to show, at once if it is ready. */
function padPicture(app, name) {
	const source = name === void 0 ? void 0 : pads.get(name);
	if (source) return copy(source, source.width, source.height);
	const address = app.picture(name);
	return address ? h("img", {
		class: "pad-picture",
		src: address,
		alt: "",
		draggable: "false"
	}) : null;
}
// ../page/ui/src/components/pad.ts
function lamps(pad) {
	return pad.lamps.map(([x, y, big], i) => {
		const delay = big ? i * 1.37 % 1 * 8 : i / pad.lamps.length * 7;
		return h("i", {
			class: big ? "big" : "",
			style: {
				left: `${(x * 100).toFixed(1)}%`,
				top: `${(y * 100).toFixed(1)}%`,
				"animation-delay": `${(-delay).toFixed(2)}s`
			}
		});
	});
}
/** The lit parts of the picture, breathing over it, if it has them. */
function sheen(app, pad) {
	const address = pad.picture && pad.glow ? app.picture(pad.glow) : null;
	const picture = address && h("img", {
		src: address,
		alt: "",
		draggable: "false"
	});
	return picture ? [h("span", { class: "sheen" }, picture)] : [];
}
/** Stands in where there is no picture: a plain disc with a ring of light. */
function drawnPad(pad) {
	const width = 400;
	const height = width * pad.ratio;
	const y = height * pad.centre;
	const oval = (rx, ry, kind, cy = y) => svg("ellipse", {
		cx: width / 2,
		cy,
		rx,
		ry,
		class: kind
	});
	const ring = width * pad.ring;
	return svg("svg", {
		class: "pad-picture",
		viewBox: `0 0 ${width} ${height}`,
		"aria-hidden": "true"
	}, oval(190, 36, "pad-foot", y + 20), oval(186, 34, "pad-top"), oval(ring * 1.9, ring * .38, "pad-groove"), oval(ring, ring * .2, "pad-ring"));
}
/** The parts of the light, in the order they come on (see pad.css). */
var PARTS = [
	"part-1",
	"part-2",
	"part-3"
];
/** The sparks of each pad, to let them rise and rest with its light. */
var sparksOf = /* @__PURE__ */ new WeakMap();
/**
* Switches the light of a pad on: a part per frame, then all of it fades
* in. Returns the function that stops it halfway.
*/
function light(pad) {
	let part = 0;
	let frame = requestAnimationFrame(function next() {
		const name = PARTS[part++];
		pad.classList.add(name ?? "lit");
		if (!name) sparksOf.get(pad)?.start();
		frame = name ? requestAnimationFrame(next) : 0;
	});
	return () => cancelAnimationFrame(frame);
}
/**
* A pad is dark until `light` switches it on.
*
* `width` is the width of the light, about four fifths of the box width.
*/
function createPad(app, pad, width) {
	const sparks = createSparks(pad.light, width);
	const element = h("div", {
		class: "pad",
		"aria-hidden": "true"
	}, padPicture(app, pad.picture) ?? drawnPad(pad), ...[createSteps(app, pad)].filter((steps) => steps !== null), h("div", { class: "glow" }, ...sheen(app, pad), h("div", { class: "ring" }, h("i", { class: "pulse" }), h("i", { class: "wave" }), h("i", { class: "wave later" })), h("div", { class: "lamps" }, ...lamps(pad)), h("div", { class: "beam" }, h("i", { class: "haze" })), sparks.far, h("div", { class: "mist" }, h("i"), h("i"))), sparks.near);
	sparksOf.set(element, sparks);
	css(element, {
		"--light-width": `${width}px`,
		"--light": pad.light,
		"--hue": pad.hue,
		"--centre": String(pad.centre),
		"--ring": String(pad.ring),
		"--flat": String(pad.flat ?? .2),
		"--ratio": String(pad.ratio)
	});
	return element;
}
// ../page/ui/src/data/games.ts
var LOOKS = {
	unreal: {
		name: "Unreal Gold",
		year: "1998",
		tagline: "tagline.unreal",
		logo: "logo/unrealgold.webp",
		backdrop: "unreal",
		editions: [
			{
				id: "us",
				title: "Unreal",
				year: "1998",
				region: "region.northAmerica",
				front: "box/unreal-us-f.webp",
				back: "box/unreal-us-b.webp",
				spine: "box/unreal-us-s.webp",
				logo: "logo/unreal.webp",
				width: .815,
				depth: .166,
				colour: "#14131c"
			},
			{
				id: "de",
				title: { text: "edition.uncut" },
				year: "1998",
				region: "region.germany",
				front: "box/unreal-de-f.webp",
				back: "box/unreal-de-b.webp",
				logo: "logo/unreal.webp",
				width: .768,
				depth: .2,
				colour: "#0c0b0f"
			},
			{
				id: "eu",
				title: "Unreal",
				year: "1998",
				region: "region.europe",
				front: "box/unreal-eu-f.webp",
				back: "box/unreal-eu-b.webp",
				logo: "logo/unreal.webp",
				width: .786,
				depth: .2,
				colour: "#0c0b0f"
			},
			{
				id: "gold",
				title: "Unreal Gold",
				year: "2000",
				region: "region.northAmerica",
				front: "box/gold-f.webp",
				back: "box/gold-b.webp",
				logo: "logo/unrealgold.webp",
				width: .8,
				depth: .2,
				colour: "#1d2620"
			}
		],
		pad: {
			picture: "pad-unreal.webp",
			glow: "pad-unreal-glow.webp",
			centre: .4288,
			ring: .1349,
			ratio: .3119,
			flat: .344,
			turn: {
				atlas: "pad-unreal-turn.webp",
				frames: 24,
				columns: 6,
				start: 0,
				step: 2.5,
				repeat: 60
			},
			light: "176,136,255",
			hue: "215deg",
			lamps: []
		}
	},
	ut99: {
		name: "Unreal Tournament",
		year: "1999",
		tagline: "tagline.ut99",
		logo: "logo/ut99.webp",
		backdrop: "ut99",
		editions: [{
			id: "orig",
			title: { text: "edition.original" },
			year: "1999",
			region: "region.world",
			front: "box/ut99-orig-f.webp",
			back: "box/ut99-orig-b.webp",
			backWhole: true,
			logo: "logo/ut99.webp",
			width: .795,
			depth: .2,
			colour: "#1b1636"
		}, {
			id: "goty",
			title: { text: "edition.goty" },
			year: "2000",
			region: "region.northAmerica",
			front: "box/ut99-goty-f.webp",
			back: "box/ut99-goty-b.webp",
			logo: "logo/ut99-goty.webp",
			width: .826,
			depth: .2,
			colour: "#3b0e09"
		}],
		pad: {
			picture: "pad-ut99.webp",
			glow: "pad-ut99-glow.webp",
			centre: .4604,
			ring: .1337,
			ratio: .3226,
			flat: .346,
			turn: {
				atlas: "pad-ut99-turn.webp",
				frames: 24,
				columns: 6,
				start: 0,
				step: 1.875,
				repeat: 45
			},
			light: "255,206,112",
			hue: "-8deg",
			lamps: []
		}
	},
	ut2003: {
		name: "Unreal Tournament 2003",
		year: "2002",
		tagline: "tagline.ut2003",
		logo: "logo/ut2003.webp",
		backdrop: "ut2003",
		windowsOnly: true,
		windowsOnlyText: "game.ut2003Elsewhere",
		ownDisc: { link: "ut2003-patch" },
		editions: [{
			id: "eu",
			title: { text: "edition.original" },
			year: "2002",
			region: "region.europe",
			front: "box/ut2003-f.webp",
			back: "box/ut2003-b.webp",
			logo: "logo/ut2003.webp",
			width: .709,
			depth: .075,
			colour: "#14161c"
		}],
		pad: {
			picture: "pad-ut2003.webp",
			centre: .4597,
			ring: .12,
			ratio: .3267,
			flat: .34,
			turn: {
				atlas: "pad-ut2003-turn.webp",
				frames: 37,
				columns: 7,
				start: -90,
				step: 5
			},
			light: "120,190,255",
			hue: "165deg",
			lamps: []
		}
	},
	unreal2: {
		name: "Unreal II",
		year: "2003",
		tagline: "tagline.unreal2",
		logo: "logo/unreal2.webp",
		backdrop: "unreal2",
		windowsOnly: true,
		ownDisc: { link: "unreal2-patch" },
		extraLink: {
			text: "xmp.text",
			link: "unreal2-xmp"
		},
		editions: [
			{
				id: "eu",
				title: "The Awakening",
				year: "2003",
				region: "region.europe",
				front: "box/u2-eu-f.webp",
				back: "box/u2-eu-b.webp",
				spine: "box/u2-eu-s.webp",
				logo: "logo/unreal2.webp",
				width: .713,
				depth: .075,
				colour: "#4e0902"
			},
			{
				id: "us",
				title: "The Awakening",
				year: "2003",
				region: "region.northAmerica",
				front: "box/u2-us-f.webp",
				back: "box/u2-us-b.webp",
				spine: "box/u2-us-s.webp",
				logo: "logo/unreal2.webp",
				width: .697,
				depth: .2,
				colour: "#43170f"
			},
			{
				id: "kr",
				title: { text: "edition.special" },
				year: "2004",
				region: "region.korea",
				front: "box/u2-kr-f.webp",
				back: "box/u2x-b.webp",
				logo: "logo/unreal2.webp",
				width: .796,
				depth: .2,
				colour: "#111111"
			}
		],
		pad: {
			picture: "pad-unreal2.webp",
			glow: "pad-unreal2-glow.webp",
			centre: .5032,
			ring: .1461,
			ratio: .3312,
			flat: .347,
			turn: {
				atlas: "pad-unreal2-turn.webp",
				frames: 24,
				columns: 6,
				start: 0,
				step: 3.75,
				repeat: 90
			},
			light: "255,70,50",
			hue: "-48deg",
			lamps: []
		}
	},
	ut2004: {
		name: "Unreal Tournament 2004",
		year: "2004",
		tagline: "tagline.ut2004",
		logo: "logo/ut2004.webp",
		backdrop: "ut2004",
		editions: [{
			id: "std",
			title: { text: "edition.dvd" },
			year: "2004",
			region: "region.europe",
			front: "box/ut2004-std-f.webp",
			back: "box/ut2004-std-b.webp",
			logo: "logo/ut2004.webp",
			width: .709,
			depth: .075,
			colour: "#101119"
		}, {
			id: "ece",
			title: { text: "edition.ece" },
			year: "2004",
			region: "region.northAmerica",
			front: "box/ut2004-ece-f.webp",
			spine: "box/ut2004-ece-s.webp",
			logo: "logo/ut2004.webp",
			width: .667,
			depth: .075,
			colour: "#0c1140"
		}],
		pad: {
			picture: "pad-ut2004.webp",
			centre: .4164,
			ring: .156,
			ratio: .3636,
			flat: .34,
			turn: {
				atlas: "pad-ut2004-turn.webp",
				frames: 37,
				columns: 7,
				start: -90,
				step: 5
			},
			light: "255,200,120",
			hue: "-12deg",
			lamps: []
		}
	}
};
LOOKS["ut3"] = {
	name: "Unreal Tournament 3",
	year: "2007",
	tagline: "tagline.ut3",
	logo: "logo/ut3.webp",
	backdrop: "ut3",
	windowsOnly: true,
	ownDisc: { link: "ut3sk" },
	online: {
		text: "online.ut3",
		link: "ut3sk-master",
		linkText: "online.ut3Link"
	},
	editions: [{
		id: "eu",
		title: "Unreal Tournament 3",
		year: "2007",
		region: "region.europe",
		front: "box/ut3-f.webp",
		back: "box/ut3-b.webp",
		logo: "logo/ut3.webp",
		width: .709,
		depth: .075,
		colour: "#2a0b09"
	}],
	pad: {
		picture: "pad-ut3.webp",
		glow: "pad-ut3-glow.webp",
		centre: .3647,
		ring: .1498,
		ratio: .3729,
		flat: .147,
		turn: {
			atlas: "pad-ut3-turn.webp",
			frames: 37,
			columns: 7,
			start: -90,
			step: 5
		},
		light: "255,96,72",
		hue: "-45deg",
		lamps: []
	}
};
LOOKS["ut4"] = {
	name: "Unreal Tournament Pre-Alpha",
	year: "2014",
	tagline: "tagline.ut4",
	logo: "logo/ut4.webp",
	backdrop: "ut4",
	windowsOnly: true,
	fetched: {
		size: 0x267388e72,
		by: "UT4ever",
		link: "ut4ever"
	},
	online: {
		text: "online.ut4",
		link: "ut4-account",
		linkText: "online.ut4Link"
	},
	editions: [{
		id: "pre",
		title: "Pre-Alpha",
		year: "2014",
		front: "box/ut4-f.webp",
		logo: "logo/ut4.webp",
		madeUp: true,
		width: .737,
		depth: .075,
		colour: "#20262c"
	}],
	pad: {
		picture: "pad-ut4.webp",
		glow: "pad-ut4-glow.webp",
		centre: .4178,
		ring: .2149,
		ratio: .3421,
		flat: .357,
		turn: {
			atlas: "pad-ut4-turn.webp",
			frames: 37,
			columns: 7,
			start: -90,
			step: 5
		},
		light: "120,190,255",
		hue: "165deg",
		lamps: []
	}
};
// ../page/ui/src/data/coming.ts
var emulated = (program, windows, macos, linux) => {
	const way = (level) => level === "none" ? {
		level,
		how: "coming.noWay"
	} : {
		level,
		how: "coming.emulator",
		with: program
	};
	return {
		macos: way(macos),
		windows: way(windows),
		linux: way(linux)
	};
};
var CHAMPIONSHIP = LOOKS["unreal2"].pad;
var CHAMPIONSHIP_2 = LOOKS["unreal"].pad;
var RED = LOOKS["ut3"].pad;
var COMING = {
	ps2: {
		platform: "PlayStation 2",
		text: "coming.ps2",
		ownDisc: true,
		ways: emulated("PCSX2", "good", "open", "good"),
		look: {
			name: "Unreal Tournament",
			year: "2000",
			logo: "logo/ut99.webp",
			backdrop: "ps2",
			editions: [{
				id: "us",
				title: "Unreal Tournament",
				year: "2000",
				region: "region.northAmerica",
				front: "box/ps2-f.webp",
				back: "box/ps2-b.webp",
				spine: "box/ps2-s.webp",
				width: .709,
				depth: .077,
				colour: "#15132c"
			}, ...[
				[
					"uk",
					"region.uk",
					.71
				],
				[
					"de",
					"region.germany",
					.697
				],
				[
					"fr",
					"region.france",
					.697
				],
				[
					"es",
					"region.spain",
					.697
				]
			].map(([id, region, width]) => ({
				id,
				title: "Unreal Tournament",
				year: "2001",
				region,
				front: `box/ps2-${id}-f.webp`,
				back: `box/ps2-${id}-b.webp`,
				logo: "logo/ut99.webp",
				width,
				depth: .077,
				colour: "#15132c"
			}))],
			pad: LOOKS["ut99"].pad
		}
	},
	dc: {
		platform: "Dreamcast",
		text: "coming.dc",
		ownDisc: true,
		ways: emulated("Flycast", "open", "open", "open"),
		look: {
			name: "Unreal Tournament",
			year: "2001",
			logo: "logo/ut99.webp",
			backdrop: "dc",
			editions: [{
				id: "eu",
				title: "Unreal Tournament",
				year: "2001",
				region: "region.europe",
				front: "box/dc-eu-f.webp",
				back: "box/dc-eu-b.webp",
				spine: "box/dc-eu-s.webp",
				width: 1.136,
				depth: .125,
				colour: "#1b2320",
				scale: .66,
				shell: "clear",
				jewel: true
			}, {
				id: "us",
				title: "Unreal Tournament",
				year: "2001",
				region: "region.northAmerica",
				front: "box/dc-us-f.webp",
				back: "box/dc-us-b.webp",
				spine: "box/dc-us-s.webp",
				width: 1.136,
				depth: .083,
				colour: "#16181a",
				scale: .66,
				jewel: true
			}],
			pad: LOOKS["ut99"].pad
		}
	},
	uc: {
		platform: "Xbox",
		text: "coming.uc",
		ownDisc: true,
		ways: {
			...emulated("xemu", "partly", "open", "open"),
			macos: {
				level: "good",
				how: "coming.port"
			},
			windows: {
				level: "good",
				how: "coming.port"
			}
		},
		look: {
			name: "Unreal Championship",
			year: "2002",
			logo: "logo/uc.webp",
			backdrop: "uc",
			editions: [
				{
					id: "us",
					title: "Unreal Championship",
					year: "2002",
					region: "region.northAmerica",
					front: "box/uc-f.webp",
					back: "box/uc-b.webp",
					spine: "box/uc-s.webp",
					width: .697,
					depth: .075,
					colour: "#101210",
					shell: "xbox"
				},
				{
					id: "de",
					title: "Unreal Championship",
					year: "2002",
					region: "region.germany",
					front: "box/uc-de-f.webp",
					back: "box/uc-de-b.webp",
					logo: "logo/uc.webp",
					width: .704,
					depth: .075,
					colour: "#101210",
					shell: "xbox"
				},
				{
					id: "eucl",
					title: "Unreal Championship",
					year: "Classics",
					region: "region.europe",
					front: "box/uc-eucl-f.webp",
					back: "box/uc-eucl-b.webp",
					spine: "box/uc-eucl-s.webp",
					width: .718,
					depth: .077,
					colour: "#101210",
					shell: "xbox"
				},
				{
					id: "decl",
					title: "Unreal Championship",
					year: "Classics",
					region: "region.germany",
					front: "box/uc-decl-f.webp",
					back: "box/uc-decl-b.webp",
					logo: "logo/uc.webp",
					width: .7,
					depth: .075,
					colour: "#101210",
					shell: "xbox"
				}
			],
			pad: CHAMPIONSHIP
		}
	},
	u2x: {
		platform: "Xbox",
		text: "coming.u2x",
		ownDisc: true,
		ways: emulated("xemu", "open", "open", "partly"),
		look: {
			name: "Unreal II: The Awakening",
			year: "2004",
			logo: "logo/unreal2.webp",
			backdrop: "u2x",
			editions: [
				{
					id: "us",
					title: "The Awakening",
					year: "2004",
					region: "region.northAmerica",
					front: "box/u2x-f.webp",
					back: "box/u2x-b.webp",
					spine: "box/u2x-s.webp",
					width: .697,
					depth: .073,
					colour: "#101210",
					shell: "xbox"
				},
				{
					id: "eu",
					title: "The Awakening",
					year: "2004",
					region: "region.europe",
					front: "box/u2x-eu-f.webp",
					back: "box/u2x-eu-b.webp",
					spine: "box/u2x-eu-s.webp",
					width: .711,
					depth: .072,
					colour: "#101210",
					shell: "xbox"
				},
				{
					id: "de",
					title: "The Awakening",
					year: "2004",
					region: "region.germany",
					front: "box/u2x-de-f.webp",
					back: "box/u2x-de-b.webp",
					logo: "logo/unreal2.webp",
					width: .693,
					depth: .073,
					colour: "#101210",
					shell: "xbox"
				}
			],
			pad: LOOKS["unreal2"].pad
		}
	},
	uc2: {
		platform: "Xbox",
		text: "coming.uc2",
		ownDisc: true,
		ways: {
			...emulated("xemu", "partly", "open", "open"),
			macos: {
				level: "good",
				how: "coming.port"
			},
			windows: {
				level: "good",
				how: "coming.port"
			}
		},
		look: {
			name: "Unreal Championship 2",
			year: "2005",
			logo: "logo/uc2.webp",
			backdrop: "uc2",
			editions: [{
				id: "us",
				title: "The Liandri Conflict",
				year: "2005",
				region: "region.northAmerica",
				front: "box/uc2-f.webp",
				back: "box/uc2-b.webp",
				spine: "box/uc2-s.webp",
				width: .697,
				depth: .077,
				colour: "#101210",
				shell: "xbox"
			}, {
				id: "uk",
				title: "The Liandri Conflict",
				year: "2005",
				region: "region.uk",
				front: "box/uc2-uk-f.webp",
				back: "box/uc2-uk-b.webp",
				logo: "logo/uc2.webp",
				width: .711,
				depth: .077,
				colour: "#101210",
				shell: "xbox"
			}],
			pad: CHAMPIONSHIP_2
		}
	},
	ut3ps3: {
		platform: "PlayStation 3",
		text: "coming.ut3ps3",
		ownDisc: true,
		ways: emulated("RPCS3", "good", "open", "good"),
		look: {
			name: "Unreal Tournament 3",
			year: "2007",
			logo: "logo/ut3.webp",
			backdrop: "ut3ps3",
			editions: [{
				id: "us",
				title: "Unreal Tournament 3",
				year: "2007",
				region: "region.northAmerica",
				front: "box/ut3ps3-f.webp",
				back: "box/ut3ps3-b.webp",
				spine: "box/ut3ps3-s.webp",
				width: .868,
				depth: .0875,
				colour: "#15171a",
				scale: .9,
				shell: "clear"
			}, ...[
				[
					"uk",
					"region.uk",
					"2008",
					.864
				],
				[
					"de",
					"region.germany",
					"2008",
					.869
				],
				[
					"kr",
					"region.korea",
					"",
					.872
				]
			].map(([id, region, year, width]) => ({
				id,
				title: "Unreal Tournament 3",
				year,
				region,
				front: `box/ut3ps3-${id}-f.webp`,
				back: `box/ut3ps3-${id}-b.webp`,
				spine: `box/ut3ps3-${id}-s.webp`,
				width,
				depth: .0875,
				colour: "#15171a",
				scale: .9,
				shell: "clear"
			}))],
			pad: RED
		}
	},
	ut3x360: {
		platform: "Xbox 360",
		text: "coming.ut3x360",
		ownDisc: true,
		ways: emulated("Xenia", "partly", "partly", "open"),
		look: {
			name: "Unreal Tournament 3",
			year: "2008",
			logo: "logo/ut3.webp",
			backdrop: "ut3x360",
			editions: [
				{
					id: "us",
					title: "Unreal Tournament 3",
					year: "2008",
					region: "region.northAmerica",
					front: "box/ut3x360-f.webp",
					back: "box/ut3x360-b.webp",
					logo: "logo/ut3.webp",
					width: .709,
					depth: .075,
					colour: "#4d6b1c",
					shell: "xbox360"
				},
				{
					id: "de",
					title: "Unreal Tournament 3",
					year: "2008",
					region: "region.germany",
					front: "box/ut3x360-de-f.webp",
					logo: "logo/ut3.webp",
					width: .707,
					depth: .075,
					colour: "#4d6b1c",
					shell: "xbox360"
				},
				{
					id: "kr",
					title: "Unreal Tournament 3",
					year: "2008",
					region: "region.korea",
					front: "box/ut3x360-kr-f.webp",
					back: "box/ut3x360-kr-b.webp",
					spine: "box/ut3x360-kr-s.webp",
					width: .709,
					depth: .072,
					colour: "#4d6b1c",
					shell: "xbox360"
				}
			],
			pad: RED
		}
	}
};
Object.entries(COMING).map(([id, { look }]) => ({
	id,
	name: look.name,
	look,
	availability: { kind: "not-in-catalog" }
}));
// ../page/ui/src/motion/physics.ts
/** One step of a damped spring towards `target`. */
function springStep(spring, target, stiffness, damping, seconds) {
	spring.velocity += ((target - spring.position) * stiffness - spring.velocity * damping) * seconds;
	spring.position += spring.velocity * seconds;
}
/** The share of the way to go in `seconds`, the same at every frame rate. */
var approach = (seconds, speed = 7) => 1 - Math.exp(-seconds * speed);
var clamp = (value, low, high) => Math.max(low, Math.min(high, value));
/** The angle equal to `rest` (plus full turns) that is closest to `angle`. */
var nearestTurn = (angle, rest) => rest + Math.round((angle - rest) / 360) * 360;
/** The shortest way from `angle` to the direction of `target`. */
var shortestTo = (angle, target) => angle + ((target - angle) % 360 + 540) % 360 - 180;
/** From 1 close to a point down to 0 further away, with soft ends. */
function nearness(distance, reach) {
	const near = clamp(reach - distance, 0, 1);
	return near * near * (3 - 2 * near);
}
/** Less than this is a trembling hand and no change of direction. In degrees. */
var SWING = 18;
/** Turning slower than this is looking. In degrees per second. */
var FAST = 300;
/** So long it may be slower without being forgotten: a finger has to lift. */
var PAUSE = 500;
/** Two full turns, less what is missing when somebody lets go early. */
var TURNS = 700;
/** The third time to and fro is under way: five changes of direction. */
var CHANGES = 5;
/**
* Notices when a box is spun or shaken instead of looked at. Two fast full
* turns the same way make it dizzy, over several grabs too, since a phone is
* too narrow for them in one go. Three times to and fro make it angry.
*/
var Temper = class {
	/** Where this way of turning began, and the furthest it has come. */
	#start = 0;
	#end = 0;
	#way = 0;
	/** Whether a hand turned it this way, and not only the spring back. */
	#turned = true;
	/** When it last was fast, and when each change of direction was. */
	#fast = 0;
	#changed = 0;
	#changes = [];
	#last = {
		position: 0,
		at: 0
	};
	/** From here on, with nothing held against anybody. */
	calm(position, now) {
		this.#start = this.#end = position;
		this.#way = 0;
		this.#turned = true;
		this.#fast = this.#changed = now;
		this.#changes = [];
		this.#last = {
			position,
			at: now
		};
	}
	/** The box was grabbed: a new shake, but maybe still the same spin. */
	grabbed() {
		this.#changes = [];
	}
	/** The box stands at `position` now; `held` while a hand moves it. */
	moved(position, now, held) {
		const { position: before, at } = this.#last;
		this.#last = {
			position,
			at: now
		};
		if (now > at && Math.abs(position - before) / (now - at) * 1e3 >= FAST) this.#fast = now;
		if (now - this.#fast > PAUSE) {
			this.calm(position, now);
			return null;
		}
		const step = position - this.#end;
		if (!this.#way || Math.sign(step) === this.#way) {
			if (step) this.#way = Math.sign(step);
			this.#end = position;
		} else if (Math.abs(step) >= SWING) {
			if (now - this.#changed < PAUSE) this.#fast = now;
			this.#changed = now;
			const swing = Math.abs(this.#end - this.#start) >= SWING;
			this.#changes = this.#changes.filter((time) => now - time < CHANGES * PAUSE);
			if (held && swing) this.#changes.push(now);
			this.#start = this.#end;
			this.#end = position;
			this.#way = -this.#way;
			this.#turned = held;
		}
		if (!this.#turned) this.#start = this.#end;
		this.#turned ||= held;
		if (held && this.#changes.length >= CHANGES) return "angry";
		return Math.abs(this.#end - this.#start) >= TURNS ? "dizzy" : null;
	}
};
// ../page/ui/src/motion/tantrums.ts
var finished = (animation) => animation.finished.then(() => void 0, () => void 0);
async function stomps({ body, box, pad }) {
	const pose = (x, y, turn, height, offset) => ({
		transform: `translate(${x}px,${y}px) rotateZ(${turn}deg) scaleY(${height})`,
		offset
	});
	const shaking = Array.from({ length: 9 }, (_, i) => {
		const swing = (i % 2 ? 5 : -5) * Math.sin(Math.PI * (i + 1) / 10);
		return pose(swing, 0, swing, 1, .04 + i * .055);
	});
	body.style.transformOrigin = "50% 100%";
	box.classList.add("angry");
	box.animate([
		{ "--anger": 0 },
		{
			"--anger": .26,
			offset: .18
		},
		{
			"--anger": .3,
			offset: .6
		},
		{ "--anger": 0 }
	], {
		duration: 2400,
		easing: "ease-in-out"
	});
	pad?.animate([
		{ transform: "none" },
		{
			transform: "none",
			offset: .79
		},
		{
			transform: "translateY(2px)",
			offset: .83
		},
		{
			transform: "none",
			offset: .9
		},
		{ transform: "none" }
	], {
		duration: 1500,
		delay: 120
	});
	const stomp = body.animate([
		pose(0, 0, 0, 1, 0),
		...shaking,
		pose(0, 0, 0, 1, .56),
		pose(0, 2, 0, .95, .62),
		pose(0, -16, 0, 1.03, .72),
		pose(0, 0, 0, 1, .8),
		pose(0, 1.5, 0, .94, .85),
		pose(0, 0, 0, 1, 1)
	], {
		duration: 1500,
		easing: "ease-in-out",
		delay: 120
	});
	setTimeout(() => box.classList.remove("angry"), 2450);
	await finished(stomp);
}
/** Backs out of the light, looks away ashamed, peeks and comes back. */
async function shies({ body, box, scene }) {
	const width = parseFloat(getComputedStyle(box).getPropertyValue("--w")) || 250;
	const pose = (offset, back, turn, lean, easing = "ease-in-out") => ({
		offset,
		easing,
		transform: `translate3d(${(-.62 * width * back).toFixed(1)}px,0,${(-3.4 * width * back).toFixed(1)}px) rotateY(${turn}deg) rotateX(${lean}deg)`
	});
	const duration = 3e3;
	const behind = setTimeout(() => scene?.classList.add("fallen"), duration * .09);
	const before = setTimeout(() => scene?.classList.remove("fallen"), duration * .84);
	await finished(body.animate([
		pose(0, 0, 0, 0, "cubic-bezier(.2,.8,.3,1)"),
		pose(.2, 1, -34, -9),
		pose(.38, 1.05, -38, -11),
		pose(.48, 1.02, -8, -3),
		pose(.58, 1.02, -8, -3),
		pose(.88, 0, 4, 0),
		pose(.95, 0, -1.5, 0),
		pose(1, 0, 0, 0)
	], { duration }));
	clearTimeout(behind);
	clearTimeout(before);
	scene?.classList.remove("fallen");
}
async function falls({ body, box, pad, padWidth, scene }) {
	const style = getComputedStyle(box);
	const size = (name) => parseFloat(style.getPropertyValue(name)) || 30;
	const [width, height, depth] = [
		size("--w"),
		size("--h"),
		size("--d")
	];
	const boxRect = box.getBoundingClientRect();
	const padRect = pad?.getBoundingClientRect();
	const back = padWidth ? padWidth * .56 : width * .55;
	let drop = height * .3;
	if (padRect) {
		drop = Math.max(20, padRect.top + padRect.height * .3 - boxRect.bottom);
		const grip = padWidth ? null : body.closest(".float")?.getBoundingClientRect();
		if (grip) {
			const horizon = grip.top + grip.height * .45;
			const floor = padRect.top + padRect.height * .34 - horizon;
			drop = Math.max(20, floor * (1700 + back) / 1700 - (boxRect.bottom - horizon));
		}
	}
	const pose = (offset, y, z, lean, sway = 0, tall = 1, easing = "ease-in-out") => ({
		offset,
		easing,
		transform: `translateY(${y.toFixed(1)}px) translateZ(${(-z).toFixed(1)}px) rotateX(${lean}deg) rotateZ(${sway}deg) scaleY(${tall})`
	});
	body.style.transformOrigin = `50% 100% ${(-depth / 2).toFixed(1)}px`;
	body.classList.add("falling");
	const duration = 3400;
	const under = setTimeout(() => scene?.classList.add("fallen"), duration * .15);
	const over = setTimeout(() => scene?.classList.remove("fallen"), duration * .62);
	pad?.animate([
		{ transform: "none" },
		{
			transform: "none",
			offset: .75
		},
		{
			transform: "translateY(3px)",
			offset: .77
		},
		{
			transform: "none",
			offset: .82
		},
		{ transform: "none" }
	], { duration });
	await finished(body.animate([
		pose(0, 0, 0, 0),
		pose(.08, 0, 0, -7),
		pose(.16, 0, 0, 4, 0, 1, "cubic-bezier(.5,0,1,.5)"),
		pose(.34, drop, back, 90),
		pose(.38, drop - 8, back, 84),
		pose(.42, drop, back, 90),
		pose(.46, drop, back, 88.6),
		pose(.5, drop, back, 90.6),
		pose(.54, drop, back, 89.2),
		pose(.58, drop, back, 90, 0, 1, "cubic-bezier(.2,.8,.3,1)"),
		pose(.7, -height * .26, 0, -6),
		pose(.77, 2, 0, 0, 0, .95),
		pose(.81, 0, 0, 0),
		pose(.84, 0, 0, 0, -4),
		pose(.87, 0, 0, 0, 4),
		pose(.9, 0, 0, 0, -3),
		pose(.93, 0, 0, 0, 2.5),
		pose(.96, 0, 0, 0, -1),
		pose(1, 0, 0, 0)
	], { duration }));
	clearTimeout(under);
	clearTimeout(over);
	scene?.classList.remove("fallen");
	body.classList.remove("falling");
	body.style.transformOrigin = "50% 100%";
}
// ../page/ui/src/motion/box-motion.ts
var TURN = {
	stiffness: 170,
	damping: 11.5
};
var TILT = {
	stiffness: 150,
	damping: 10
};
/** Degrees per pixel while dragging. */
var DRAG_TURN = .72;
var DRAG_TILT = .4;
/** A finger has less room than a mouse, and is less steady. */
var TOUCH_TURN = .95;
var TOUCH_SLACK = 12;
var BoxMotion = class {
	/** True after a drag, until the next press: a drag is not a click. */
	dragged = false;
	#parts;
	#base;
	#rest = 0;
	#turn = {
		position: 0,
		velocity: 0
	};
	#turnTarget = 0;
	#tilt = {
		position: 0,
		velocity: 0
	};
	#look = {
		x: 0,
		y: 0
	};
	#lookTarget = {
		x: 0,
		y: 0
	};
	#drag = null;
	#springing = false;
	/** Turning from a throw, not because a button asked for another side. */
	#thrown = false;
	#finger = null;
	#busy = false;
	#frame = 0;
	#lastFrame = 0;
	#listeners = new AbortController();
	#bounds = null;
	#temper = new Temper();
	#lastX = 0;
	#lastMove = 0;
	#pressedAt = 0;
	constructor(parts, base, look = {
		x: 0,
		y: 0
	}) {
		this.#parts = parts;
		this.#base = base;
		this.#look = { ...look };
		const on = { signal: this.#listeners.signal };
		parts.grip.addEventListener("pointerdown", (event) => this.#grab(event), on);
		parts.grip.addEventListener("pointermove", (event) => this.#pull(event), on);
		for (const type of [
			"pointerup",
			"pointercancel",
			"lostpointercapture"
		]) parts.grip.addEventListener(type, () => {
			if (type === "pointercancel") this.#turn.velocity = 0;
			this.#release(type === "pointerup");
		}, on);
		queueMicrotask(() => {
			const holder = parts.grip.parentElement ?? parts.grip;
			for (const type of ["touchstart", "touchmove"]) holder.addEventListener(type, (event) => {
				if (parts.grip.contains(event.target)) this.#touch(event);
			}, {
				...on,
				passive: false
			});
		});
		addEventListener("blur", () => this.#release(), on);
		this.#wake();
	}
	/** Must be called when the box goes away. */
	destroy() {
		this.#listeners.abort();
		cancelAnimationFrame(this.#frame);
		this.#frame = 0;
		this.#drag = null;
		this.#springing = false;
	}
	get resting() {
		return !this.#drag && !this.#springing && !this.#busy && this.#rest === 0;
	}
	/** Turns the short way round to show another side, and stays there. */
	show(angle) {
		this.#rest = angle;
		this.#thrown = false;
		this.#turnTo(shortestTo(this.#turn.position, angle));
	}
	/** Leans towards the pointer: not at all from afar, more when it is close. */
	follow(event) {
		if (this.#drag || this.#busy) return;
		const now = performance.now();
		if (!this.#bounds || now - this.#bounds.at > 500) this.#bounds = {
			rect: this.#parts.box.getBoundingClientRect(),
			at: now
		};
		const { rect } = this.#bounds;
		const dx = event.clientX - rect.left - rect.width / 2;
		const dy = event.clientY - rect.top - rect.height / 2;
		const near = nearness(Math.hypot(dx, dy) / (Math.max(rect.width, rect.height) * 1.05), 1.15);
		this.#lookTarget = {
			x: -clamp(dy / (rect.height * .7), -1, 1) * 8 * near,
			y: clamp(dx / (rect.width * .9), -1, 1) * 21 * near
		};
		this.#wake();
	}
	/** What a hand does moves the box also where less movement is wanted, which
	*  phones ask for as soon as they save power. Nothing moves by itself. */
	#turnTo(target, byHand = false) {
		this.#turnTarget = target;
		if (!byHand && reducedMotion()) {
			this.#turn = {
				position: target,
				velocity: 0
			};
			this.#tilt = {
				position: 0,
				velocity: 0
			};
		} else this.#springing = true;
		this.#wake();
	}
	#wake() {
		if (this.#frame || this.#listeners.signal.aborted) return;
		this.#lastFrame = 0;
		this.#frame = requestAnimationFrame(this.#draw);
	}
	#draw = (now) => {
		const seconds = this.#lastFrame ? Math.min(.033, (now - this.#lastFrame) / 1e3) : .016;
		this.#lastFrame = now;
		const share = reducedMotion() ? 1 : approach(seconds);
		this.#look.x += (this.#lookTarget.x - this.#look.x) * share;
		this.#look.y += (this.#lookTarget.y - this.#look.y) * share;
		if (this.#springing && !this.#drag) this.#spring(seconds);
		const x = this.#base.x + this.#look.x + this.#tilt.position;
		const y = this.#base.y + this.#look.y + this.#turn.position;
		this.#parts.box.style.transform = `translateZ(0) rotateX(${x.toFixed(2)}deg) rotateY(${y.toFixed(2)}deg)`;
		const looking = Math.abs(this.#lookTarget.x - this.#look.x) + Math.abs(this.#lookTarget.y - this.#look.y) > .02;
		this.#frame = this.#drag || this.#springing || looking ? requestAnimationFrame(this.#draw) : 0;
	};
	#spring(seconds) {
		springStep(this.#turn, this.#turnTarget, TURN.stiffness, TURN.damping, seconds);
		springStep(this.#tilt, 0, TILT.stiffness, TILT.damping, seconds);
		if (this.#thrown && this.#upset(false)) return;
		if (!(Math.abs(this.#turnTarget - this.#turn.position) < .05 && Math.abs(this.#turn.velocity) < .5 && Math.abs(this.#tilt.position) < .05 && Math.abs(this.#tilt.velocity) < .5)) return;
		this.#turn = {
			position: this.#rest,
			velocity: 0
		};
		this.#turnTarget = this.#rest;
		this.#tilt = {
			position: 0,
			velocity: 0
		};
		this.#springing = false;
		this.#thrown = false;
	}
	/** Up and down scrolls the page, everything else belongs to the box. Left
	*  to itself the browser takes the finger away at the first crooked move. */
	#touch(event) {
		const [finger] = event.touches;
		if (!finger || event.touches.length > 1) return;
		const { clientX: x, clientY: y } = finger;
		if (event.type === "touchstart") {
			this.#finger = {
				x,
				y,
				ours: null
			};
			return;
		}
		const from = this.#finger;
		if (!from) return;
		if (from.ours === null) {
			const [across, down] = [Math.abs(x - from.x), Math.abs(y - from.y)];
			if (Math.hypot(across, down) < 6) return;
			from.ours = across * 1.75 >= down;
		}
		if (from.ours && event.cancelable) event.preventDefault();
	}
	#grab(event) {
		if (this.#busy || event.button !== 0) return;
		event.preventDefault();
		this.dragged = false;
		this.#drag = {
			x: event.clientX,
			y: event.clientY,
			turn: this.#turn.position,
			tilt: this.#tilt.position
		};
		this.#turn.velocity = 0;
		this.#tilt.velocity = 0;
		this.#lastX = event.clientX;
		this.#lastMove = performance.now();
		this.#pressedAt = this.#lastMove;
		if (this.#thrown) this.#temper.grabbed();
		else this.#temper.calm(this.#turn.position, this.#lastMove);
		this.#thrown = false;
		this.#parts.grip.setPointerCapture(event.pointerId);
		this.#wake();
	}
	#pull(event) {
		if (!this.#drag) return;
		const touch = event.pointerType === "touch";
		const perPixel = touch ? TOUCH_TURN : DRAG_TURN;
		if (event.pointerType === "mouse" && !(event.buttons & 1)) {
			this.#release();
			return;
		}
		const now = performance.now();
		const step = event.clientX - this.#lastX;
		if (now > this.#lastMove) {
			const speed = step * perPixel / ((now - this.#lastMove) / 1e3);
			this.#turn.velocity = (this.#turn.velocity + speed) / 2;
		}
		this.#lastX = event.clientX;
		this.#lastMove = now;
		if (Math.abs(event.clientX - this.#drag.x) > (touch ? TOUCH_SLACK : 5)) this.dragged = true;
		this.#turn.position = this.#drag.turn + (event.clientX - this.#drag.x) * perPixel;
		const tilt = -(event.clientY - this.#drag.y) * DRAG_TILT;
		this.#tilt.position = this.#drag.tilt + 32 * Math.tanh(tilt / 32);
		if (!this.#upset(true)) this.#wake();
	}
	#release(lifted = false) {
		if (!this.#drag) return;
		this.#drag = null;
		if (lifted && !this.dragged && performance.now() - this.#pressedAt < 350 && !this.#parts.padWidth) {
			this.#turnTo(nearestTurn(this.#turn.position, this.#rest), true);
			this.#surprise(shies);
			return;
		}
		if (performance.now() - this.#lastMove > 90) this.#turn.velocity = 0;
		this.#turn.velocity = clamp(this.#turn.velocity, -2600, 2600);
		this.#turnTo(nearestTurn(this.#turn.position + this.#turn.velocity * .55, this.#rest), true);
		this.#thrown = this.#springing;
	}
	/** Asks the box whether it has had enough, and lets it show that at once. */
	#upset(held) {
		if (this.#busy) return false;
		const upset = this.#temper.moved(this.#turn.position, performance.now(), held);
		if (!upset) return false;
		this.#drag = null;
		this.#thrown = false;
		this.#turn.velocity = clamp(this.#turn.velocity, -2600, 2600) * (upset === "angry" ? .3 : .5);
		this.#turnTo(nearestTurn(this.#turn.position, this.#rest), true);
		this.#surprise(upset === "angry" ? stomps : falls);
		return true;
	}
	async #surprise(play) {
		this.#busy = true;
		this.#lookTarget = {
			x: 0,
			y: 0
		};
		try {
			await play(this.#parts);
		} finally {
			this.#busy = false;
		}
	}
};
// ../page/ui/src/motion/pad-turn.ts
/** Room around the picture for corners that stick out on the way. */
var MARGIN = .12;
var VERTEX = `
attribute vec2 corner;
varying vec2 at;
void main() {
  at = vec2(corner.x, 1.0 - corner.y);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;
var FRAGMENT = `
precision highp float;
varying vec2 at;
uniform sampler2D picture;
uniform float turned;   // radians
uniform float ratio;    // height by width of the picture
uniform float centre;   // of the top, as a share of the height
uniform float sides;    // 0 if it is round
uniform float repeat;   // the angle after which the sides look the same
uniform vec3 size;      // half width on top, half width below, height
const float FLAT = 0.2; // how flat circles look from this height
const float PI = 3.14159265;

float wrap(float angle, float period) {
  return angle - period * floor(angle / period + 0.5);
}
/* The distance from the axis, measured so that each edge has one value. */
float edge(vec2 p) {
  if (sides < 1.0) return length(p);
  return length(p) * cos(wrap(atan(p.x, p.y) + turned, 2.0 * PI / sides));
}
vec4 look(float angle, float radius, float down) {
  vec2 p = vec2(0.5 + radius * sin(angle), centre * ratio + down + FLAT * radius * cos(angle));
  p.y /= ratio;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return vec4(0.0);
  return texture2D(picture, p);
}
void main() {
  float x = (at.x * (1.0 + 2.0 * ${MARGIN}) - ${MARGIN}) - 0.5;
  float y = (at.y * (1.0 + 2.0 * ${MARGIN}) - ${MARGIN}) * ratio - centre * ratio;
  vec2 top = vec2(x, y / FLAT);
  float down = 0.0;
  float slope = (size.y - size.x) / size.z;
  float before = edge(top) - size.x;
  float outside = 0.0;
  if (before > 0.0) {
    // Down the side until the line of sight meets it.
    float step = size.z * 1.12 / 16.0;
    bool met = false;
    for (int i = 1; i <= 16; i++) {
      float d = float(i) * step;
      float now = edge(vec2(x, (y - d) / FLAT)) - size.x - slope * d;
      if (now <= 0.0) {
        down = d - step * now / (now - before);
        met = true;
        break;
      }
      before = now;
    }
    // Past the edge only the glow of the picture is left, and not for long:
    // further in the picture there are sides that do not belong here.
    if (!met) {
      outside = smoothstep(0.0, 0.015, before);
      if (y > 0.0) down = size.z;
    }
  }
  vec2 p = vec2(x, (y - down) / FLAT);
  float radius = length(p);
  float angle = atan(p.x, p.y) + turned;
  vec4 colour = look(angle, radius, down);
  float moved = smoothstep(0.03, 0.2, abs(turned));
  if (down > 0.0) {
    // The picture does not show the far sides. They look like the near ones.
    float near = wrap(angle, repeat);
    float far = step(1.0, abs(wrap(angle, 2.0 * PI) - near));
    colour = mix(colour, look(near, radius, down), far * moved);
  }
  gl_FragColor = colour * (1.0 - outside * moved);
}`;
/** One canvas for all platforms; only one of them turns at a time. */
var stage$1;
var textures = /* @__PURE__ */ new Map();
var stop = () => {};
/** How long the last step takes to give way to the picture, in ms. */
var SETTLE = 260;
var fading = 0;
function program(gl, fragment, corners) {
	const made = gl.createProgram();
	if (!made) return null;
	for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
		const shader = gl.createShader(type);
		if (!shader) return null;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(made, shader);
	}
	gl.linkProgram(made);
	if (!gl.getProgramParameter(made, gl.LINK_STATUS)) return null;
	const corner = gl.getAttribLocation(made, "corner");
	return {
		use: () => {
			gl.useProgram(made);
			gl.bindBuffer(gl.ARRAY_BUFFER, corners);
			gl.enableVertexAttribArray(corner);
			gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
		},
		set: (name, ...values) => {
			const place = gl.getUniformLocation(made, name);
			if (values.length === 3) gl.uniform3fv(place, values);
			else gl.uniform1f(place, values[0]);
		}
	};
}
function setStage() {
	const canvas = h("canvas", { class: "pad-turning" });
	const gl = canvas.getContext("webgl", { premultipliedAlpha: true });
	const corners = gl?.createBuffer();
	if (!gl || !corners) return null;
	gl.bindBuffer(gl.ARRAY_BUFFER, corners);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
		0,
		0,
		1,
		0,
		0,
		1,
		1,
		1
	]), gl.STATIC_DRAW);
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
	const solid = program(gl, FRAGMENT, corners);
	return solid ? {
		canvas,
		gl,
		solid
	} : null;
}
function upload(gl, picture) {
	const made = gl.createTexture();
	if (!made) return null;
	gl.bindTexture(gl.TEXTURE_2D, made);
	try {
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
	} catch {
		gl.deleteTexture(made);
		return null;
	}
	for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
	return made;
}
function texture(gl, name) {
	const known = textures.get(name);
	if (known) {
		gl.bindTexture(gl.TEXTURE_2D, known);
		return true;
	}
	const picture = padSource(name);
	const made = picture ? upload(gl, picture) : null;
	if (!made) return false;
	textures.set(name, made);
	return true;
}
/** How far the box is turned right now, in radians. */
function turnOf(body) {
	const { m11, m13 } = new DOMMatrix(getComputedStyle(body).transform);
	return Math.atan2(-m13, m11);
}
/** Turns a platform against its box for as long as `body` is animated. */
function turnPad(element, pad, body) {
	stop();
	if (!element) return;
	const picture = element.querySelector("canvas.pad-picture");
	const steps = pad.turn ? element.querySelector(".pad-steps") : null;
	if (steps) return turnSteps(element, steps, pad, body);
	const { shape } = pad;
	let drawn = null;
	let bound = null;
	if (picture && pad.picture && shape) {
		stage$1 ??= setStage();
		const live = stage$1 && !stage$1.gl.isContextLost() ? stage$1 : null;
		if (live && shape) {
			live.solid.use();
			if (texture(live.gl, pad.picture)) {
				bound = textures.get(pad.picture) ?? null;
				const [sides, top, below, height] = shape;
				drawn = live.solid;
				drawn.set("ratio", pad.ratio);
				drawn.set("centre", pad.centre);
				drawn.set("sides", sides);
				drawn.set("repeat", 2 * Math.PI / (sides || 8));
				drawn.set("size", top, below, height);
			}
		}
	}
	if (drawn && stage$1) {
		const { canvas, gl } = stage$1;
		const room = 1.24;
		const sharp = Math.min(devicePixelRatio, 2);
		const width = Math.round(picture.offsetWidth * room * sharp);
		const height = Math.round(picture.offsetHeight * room * sharp);
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		gl.viewport(0, 0, width, height);
		clearTimeout(fading);
		canvas.classList.remove("settling");
		picture.after(canvas);
		element.classList.add("turning");
	}
	const gl = stage$1?.gl;
	let frame = 0;
	const draw = () => {
		const turned = turnOf(body);
		if (drawn && gl) {
			drawn.use();
			gl.bindTexture(gl.TEXTURE_2D, bound);
			drawn.set("turned", turned);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		}
		if (body.getAnimations().some(({ playState }) => playState === "running") && element.isConnected) frame = requestAnimationFrame(draw);
		else if (Math.abs(turned) < .01 || !element.isConnected) settle();
	};
	stop = () => {
		stop = () => {};
		cancelAnimationFrame(frame);
		element.classList.remove("turning");
		clearTimeout(fading);
		if (drawn) stage$1?.canvas.classList.remove("settling");
		if (drawn) stage$1?.canvas.remove();
	};
	const settle = () => {
		const canvas = drawn && element.isConnected ? stage$1?.canvas : void 0;
		if (!canvas) return stop();
		stop = () => {};
		cancelAnimationFrame(frame);
		element.classList.remove("turning");
		canvas.classList.add("settling");
		fading = window.setTimeout(() => {
			canvas.classList.remove("settling");
			canvas.remove();
		}, SETTLE);
	};
	draw();
}
/** Turns a platform that brings its rendered steps. Nothing is drawn. */
function turnSteps(element, steps, pad, body) {
	let frame = 0;
	element.classList.add("turning");
	const from = turnOf(body);
	const settles = Math.abs(from) > .17;
	const draw = () => {
		const turned = turnOf(body);
		if (settles && (Math.sign(turned) !== Math.sign(from) || Math.abs(turned) < .005)) {
			showSteps(steps, pad, 0);
			return stop();
		}
		showSteps(steps, pad, turned);
		if (body.getAnimations().some(({ playState }) => playState === "running") && element.isConnected) frame = requestAnimationFrame(draw);
		else if (Math.abs(turned) < .01 || !element.isConnected) stop();
	};
	stop = () => {
		stop = () => {};
		cancelAnimationFrame(frame);
		element.classList.remove("turning");
	};
	draw();
}
// live-box.ts
var NATIVE = "Runs right on the Mac, thanks to OldUnreal.";
var WINE = "Made for PC. Runs through Wine, which Deck16 sets up.";
var PORT = "A fan-made PC port, built from your Xbox disc image.";
var GAMES = [
	["unreal", [[
		"PC",
		"unreal",
		"gold",
		NATIVE
	]]],
	["ut99", [
		[
			"PC",
			"ut99",
			"orig",
			NATIVE
		],
		[
			"Dreamcast",
			"dc",
			"us",
			"Runs in Flycast. Your disc image is enough."
		],
		[
			"PlayStation 2",
			"ps2",
			"us",
			"Runs in PCSX2. Bring your disc image and your BIOS."
		]
	]],
	["uc", [[
		"PC port",
		"uc",
		"us",
		PORT
	], [
		"Xbox",
		"uc",
		"us",
		"Runs in xemu. Still crashes while loading, so take the port."
	]]],
	["ut2003", [[
		"PC",
		"ut2003",
		"eu",
		WINE
	]]],
	["unreal2", [[
		"PC",
		"unreal2",
		"us",
		WINE
	], [
		"Xbox",
		"u2x",
		"us",
		"Runs in xemu, not very smoothly yet."
	]]],
	["ut2004", [[
		"PC",
		"ut2004",
		"std",
		NATIVE
	]]],
	["uc2", [[
		"PC port",
		"uc2",
		"us",
		PORT
	], [
		"Xbox",
		"uc2",
		"us",
		"Runs in xemu. The port is a lot smoother."
	]]],
	["ut3", [
		[
			"PC",
			"ut3",
			"eu",
			WINE
		],
		[
			"Xbox 360",
			"ut3x360",
			"us",
			"Runs in XeniOS. Your disc image is enough."
		],
		[
			"PlayStation 3",
			"ut3ps3",
			"us",
			"Runs in RPCS3. The system software comes from Sony."
		]
	]],
	["ut4", [[
		"PC",
		"ut4",
		"pre",
		WINE
	]]]
];
/** What stands below the covers. */
var SHORT = {
	unreal: "Unreal",
	ut99: "UT",
	uc: "Championship",
	ut2003: "UT2003",
	unreal2: "Unreal II",
	ut2004: "UT2004",
	uc2: "Championship 2",
	ut3: "UT3",
	ut4: "UT4"
};
var LINES = {
	unreal: "Na Pali is still out there. So are the Skaarj.",
	ut99: "Fast, loud, and still the best deathmatch on the planet.",
	uc: "The tournament, on the first Xbox.",
	ut2003: "Bigger, faster, brighter.",
	unreal2: "A slower, story-driven ride through the stars.",
	ut2004: "Vehicles, Onslaught, and more ways to frag than you have evenings.",
	uc2: "Swords, on an Xbox. Yes, really.",
	ut3: "Darker, heavier, meaner.",
	ut4: "Never finished, and still good."
};
var one = (id) => document.getElementById(id);
var app = {
	picture: (name) => name ? `art/${name}` : null,
	editionTitle: ({ title }) => typeof title === "string" ? title : ""
};
var scene = one("scene");
var shelf = one("shelf");
var parts;
var motion;
var stopLight = () => {};
var busy = false;
var touched = 0;
var current = "";
var shown;
var SAYS = {
	shake: "You suck!",
	spin: "Holy shit!",
	poke: "Dodged!"
};
one("shout");
var lookOf = (id) => LOOKS[id] ?? COMING[id].look;
function put(lightAfter = 0) {
	const [, id, wanted] = shown;
	const look = lookOf(id);
	const edition = look.editions.find((each) => each.id === wanted);
	motion?.destroy();
	stopLight();
	const height = innerWidth <= 720 ? 290 : Math.round(Math.min(440, Math.max(250, innerHeight * .33)));
	const box = createBox(app, {
		id,
		name: look.name,
		look
	}, height, edition);
	const body = document.createElement("div");
	body.className = "body";
	body.append(box);
	const grip = document.createElement("div");
	grip.className = "float";
	grip.append(body);
	const pad = createPad(app, look.pad, Math.round(height * edition.width * .8));
	const shadow = document.createElement("div");
	shadow.className = "shadow";
	pad.prepend(shadow);
	scene.replaceChildren(grip, pad);
	parts = {
		box,
		grip,
		body,
		pad: pad.querySelector(".pad-picture"),
		scene
	};
	motion = new BoxMotion(parts, {
		x: -6,
		y: 16
	});
	const timer = window.setTimeout(() => stopLight = light(pad), lightAfter);
	stopLight = () => clearTimeout(timer);
	let was = "";
	new MutationObserver(() => {
		const now = box.classList.contains("angry") ? "shake" : body.classList.contains("falling") ? "spin" : "";
		if (now && now !== was && !busy);
		was = now;
	}).observe(grip, {
		subtree: true,
		attributeFilter: ["class"]
	});
	grip.addEventListener("pointerup", () => {
		const { dragged } = motion;
		requestAnimationFrame(() => !dragged && !busy && !reducedMotion() && body.getAnimations().length && void 0);
	});
	grip.addEventListener("pointerdown", () => touched = performance.now());
}
function choose(id, way = 1) {
	if (id === current || busy) return;
	current = id;
	const versions = GAMES.find(([game]) => game === id)[1];
	for (const button of shelf.querySelectorAll("button")) {
		const chosen = button.dataset["game"] === id;
		button.setAttribute("aria-pressed", String(chosen));
		if (chosen && shelf.scrollWidth > shelf.clientWidth) shelf.scrollTo({
			left: button.offsetLeft - (shelf.clientWidth - button.offsetWidth) / 2,
			behavior: reducedMotion() ? "auto" : "smooth"
		});
	}
	const { name, year } = lookOf(id);
	one("game-name").textContent = name.endsWith(year) ? name : `${name}, ${year}`;
	one("game-line").textContent = LINES[id];
	one("versions").replaceChildren(...versions.map((version) => {
		const button = document.createElement("button");
		button.type = "button";
		button.textContent = version[0];
		button.addEventListener("click", () => {
			touched = performance.now();
			if (version !== shown && !busy) show(version);
		});
		return button;
	}));
	show(versions[0], way);
}
/** To the next or the previous game, round and round. */
function step(way) {
	touched = performance.now();
	choose(GAMES[(GAMES.findIndex(([id]) => id === current) + way + GAMES.length) % GAMES.length][0], way);
}
/** The new picture covers the old one, so the dark never shows through. */
var wanted = "";
function paint(name) {
	const address = `art/bg/${name}.jpg`;
	if (address === wanted) return;
	wanted = address;
	const layer = new Image();
	layer.alt = "";
	layer.src = address;
	const appear = () => {
		if (wanted !== address) return;
		const back = one("back");
		const below = [...back.children];
		back.append(layer);
		layer.animate([{ opacity: 0 }, { opacity: 1 }], {
			duration: reducedMotion() ? 0 : 700,
			easing: "ease"
		}).onfinish = () => below.forEach((old) => old.remove());
	};
	const turned = new Promise((done) => setTimeout(done, shown && !reducedMotion() && one("back").children.length ? 640 : 0));
	Promise.all([layer.decode().catch(() => void 0), turned]).then(appear);
}
/** As in the app: the old box turns away and the new one turns in, and the
*  platform turns with it, step by step from its own rendered pictures. */
function show(version, way = 1) {
	const before = shown;
	shown = version;
	for (const button of one("versions").children) button.setAttribute("aria-pressed", String(button.textContent === version[0]));
	one("how").textContent = version[3];
	paint(version[1]);
	if (before?.[1] === version[1]) return;
	const old = scene.querySelector(".body");
	if (!old || reducedMotion()) {
		put();
		return;
	}
	busy = true;
	const oldPad = scene.querySelector(".pad");
	old.animate([{ transform: getComputedStyle(old).transform }, { transform: `rotateY(${90 * way}deg)` }], {
		duration: 230,
		easing: "cubic-bezier(.5,0,.9,.6)",
		fill: "forwards"
	});
	oldPad?.animate([{ opacity: 1 }, { opacity: .25 }], {
		duration: 230,
		fill: "forwards"
	});
	turnPad(oldPad, lookOf(before.at(1)).pad, old);
	setTimeout(() => {
		put(560);
		parts.body.animate([
			{
				transform: `rotateY(${-90 * way}deg)`,
				easing: "cubic-bezier(.25,.7,.35,1)"
			},
			{
				transform: `rotateY(${3.5 * way}deg)`,
				offset: .62,
				easing: "ease-in-out"
			},
			{
				transform: `rotateY(${-way}deg)`,
				offset: .84,
				easing: "ease-in-out"
			},
			{ transform: "rotateY(0)" }
		], { duration: 820 });
		const pad = scene.querySelector(".pad");
		pad?.animate([{ opacity: .25 }, { opacity: 1 }], {
			duration: 420,
			easing: "ease-out"
		});
		turnPad(pad, lookOf(version[1]).pad, parts.body);
		busy = false;
	}, 225);
}
async function play(mood) {
	if (busy || !motion?.resting || parts.body.getAnimations().length) return;
	busy = true;
	parts.grip.style.pointerEvents = "none";
	try {
		if (mood === "spin") await parts.body.animate([{ transform: "rotateY(0)" }, { transform: "rotateY(720deg)" }], {
			duration: 1e3,
			easing: "cubic-bezier(.3,.1,.3,1)"
		}).finished;
		await {
			shake: stomps,
			spin: falls,
			poke: shies
		}[mood](parts);
	} finally {
		parts.grip.style.pointerEvents = "";
		busy = false;
	}
}
for (const [id, [first]] of GAMES) {
	const look = lookOf(id);
	const edition = first[2];
	const button = document.createElement("button");
	button.type = "button";
	button.dataset["game"] = id;
	button.setAttribute("aria-label", `${look.name}, ${look.year}`);
	const picture = document.createElement("img");
	picture.src = `art/${look.editions.find((each) => each.id === edition).front}`;
	picture.alt = "";
	const name = document.createElement("span");
	name.textContent = SHORT[id];
	const year = document.createElement("small");
	year.textContent = look.year;
	button.append(picture, name, year);
	button.addEventListener("click", () => {
		touched = performance.now();
		const order = GAMES.map(([game]) => game);
		choose(id, order.indexOf(id) < order.indexOf(current) ? -1 : 1);
	});
	shelf.append(button);
}
choose("ut99");
one("before").addEventListener("click", () => step(-1));
one("after").addEventListener("click", () => step(1));
one("games").addEventListener("keydown", ({ key }) => {
	if (key === "ArrowLeft") step(-1);
	else if (key === "ArrowRight") step(1);
});
document.addEventListener("keydown", (event) => {
	if (!seen || event.metaKey || event.ctrlKey || event.altKey || !/^[1-9]$/.test(event.key)) return;
	if (event.target.closest?.("input, dialog, #disc")) return;
	shelf.querySelectorAll("button")[Number(event.key) - 1]?.click();
});
var stage = one("stage");
var from = null;
stage.addEventListener("pointerdown", (event) => {
	from = event.target.closest(".float, button") ? null : {
		x: event.clientX,
		y: event.clientY
	};
});
stage.addEventListener("pointerup", (event) => {
	const moved = from ? event.clientX - from.x : 0;
	if (from && Math.abs(moved) > 40 && Math.abs(moved) > Math.abs(event.clientY - from.y)) step(moved < 0 ? 1 : -1);
	from = null;
});
var later = window.requestIdleCallback ?? ((task) => setTimeout(task, 1200));
addEventListener("load", () => later(async () => {
	await holdSteps(app, GAMES.map(([id]) => lookOf(id).pad));
	for (const [, versions] of GAMES) for (const [, id, wantedEdition] of versions) {
		const { front, spine } = lookOf(id).editions.find((each) => each.id === wantedEdition);
		for (const name of [front, spine]) {
			if (!name) continue;
			const picture = new Image();
			picture.src = `art/${name}`;
			await picture.decode().then(() => held.push(picture), () => {});
		}
	}
}));
var held = [];
for (const button of document.querySelectorAll("[data-mood]")) button.addEventListener("click", () => {
	touched = performance.now();
	const mood = button.dataset["mood"];
	one("said").textContent = "";
	requestAnimationFrame(() => one("said").textContent = SAYS[mood]);
	play(mood);
});
addEventListener("pointermove", (event) => {
	if (event.pointerType === "mouse" && !busy) motion?.follow(event);
}, { passive: true });
var seen = true;
new IntersectionObserver(([entry]) => {
	seen = entry.isIntersecting;
	setRest(!seen);
	document.body.classList.toggle("at-rest", !seen);
}, { threshold: .3 }).observe(scene);
var ORDER = [
	"shake",
	"poke",
	"spin"
];
var turn = 0;
setInterval(() => {
	if (seen && !document.hidden && !reducedMotion() && performance.now() - touched > 9e3) play(ORDER[turn++ % ORDER.length]);
}, 7500);
var width = innerWidth;
addEventListener("resize", () => {
	if (innerWidth === width || busy) return;
	width = innerWidth;
	put();
});
var CONSOLES = [
	["dc", "us"],
	["ps2", "us"],
	["uc", "us"],
	["u2x", "us"],
	["uc2", "us"],
	["ut3ps3", "us"],
	["ut3x360", "us"]
];
var row = one("lineup");
var turning = [];
function lineUp() {
	for (const each of turning) each.destroy();
	turning = [];
	const places = row.querySelectorAll(".stand");
	const room = Math.round(Math.min(250, places[0].clientWidth / .74));
	CONSOLES.forEach(([id, wantedEdition], i) => {
		const look = lookOf(id);
		const edition = look.editions.find((each) => each.id === wantedEdition);
		const box = createBox(app, {
			id,
			name: look.name,
			look
		}, room, edition);
		const body = document.createElement("div");
		body.className = "body";
		body.append(box);
		const grip = document.createElement("div");
		grip.className = "grip";
		grip.append(body);
		places[i].style.height = `${room}px`;
		places[i].replaceChildren(grip);
		turning.push(new BoxMotion({
			box,
			grip,
			body,
			pad: null
		}, {
			x: -3,
			y: 26
		}));
	});
}
lineUp();
addEventListener("resize", () => innerWidth !== lined && (lined = innerWidth, lineUp()));
var lined = innerWidth;
