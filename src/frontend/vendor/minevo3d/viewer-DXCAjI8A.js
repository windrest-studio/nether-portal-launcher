import { AmbientLight as e, Bone as t, BoxGeometry as n, BufferAttribute as r, CanvasTexture as i, CircleGeometry as a, Color as o, DirectionalLight as s, Euler as c, Float32BufferAttribute as l, GridHelper as u, Group as d, LinearFilter as f, LinearMipmapLinearFilter as p, MOUSE as m, MathUtils as h, Mesh as g, MeshBasicMaterial as _, MeshLambertMaterial as v, NearestFilter as y, PerspectiveCamera as b, Quaternion as x, SRGBColorSpace as S, Scene as C, Skeleton as w, SkeletonHelper as T, SkinnedMesh as E, Spherical as D, TOUCH as O, Uint16BufferAttribute as k, Vector3 as A, WebGLRenderer as ee } from "../three/three.module.min.js";
import { OrbitControls as te } from "../three/examples/jsm/controls/OrbitControls.js";
//#region src/character/pose.ts
var ne = () => ({
	pitch: 0,
	yaw: 0,
	roll: 0
}), j = () => ({
	forward: 0,
	out: 0,
	bend: 0,
	bendIn: 0
}), M = () => ({
	x: 0,
	y: 0,
	z: 0
}), re = {
	position: {
		x: 0,
		y: 0,
		z: 0
	},
	rotation: ne(),
	torso: ne(),
	head: ne(),
	armL: j(),
	armR: j(),
	legL: j(),
	legR: j(),
	camera: {
		zoom: 1,
		fov: 0,
		azimuth: 0,
		polar: 0,
		target: {
			x: 0,
			y: 0,
			z: 0
		}
	},
	cape: {
		swing: 0,
		bend: 0,
		sway: 0
	},
	offset: {
		head: M(),
		torso: M(),
		armL: M(),
		armR: M(),
		legL: M(),
		legR: M()
	}
}, ie = {
	position: { y: 7 },
	torso: {
		pitch: -15,
		yaw: 14
	},
	head: {
		pitch: 8,
		yaw: 12
	},
	armL: {
		forward: 58,
		out: 11,
		bend: 115,
		bendIn: 17
	},
	armR: {
		forward: 5,
		out: 118,
		bend: 60,
		bendIn: -15
	},
	legL: {
		forward: 70,
		out: 8,
		bend: 90
	},
	legR: {
		forward: 40,
		out: 25,
		bend: 60
	},
	offset: { armR: { x: -1 } }
}, ae = {
	position: { y: -6 },
	armL: {
		forward: 25,
		out: 4,
		bend: 55
	},
	armR: {
		forward: 25,
		out: 4,
		bend: 55
	},
	legL: {
		forward: 90,
		out: 3,
		bend: 90
	},
	legR: {
		forward: 90,
		out: 3,
		bend: 90
	}
}, oe = { camera: {
	zoom: 3,
	target: { y: 12 }
} };
function N(...e) {
	let t = {};
	for (let n of e) if (n) for (let e of Object.keys(n)) {
		let r = n[e];
		if (r !== void 0) {
			if (typeof r == "number") t[e] = r;
			else if (typeof r == "string") {
				let n = Number(r);
				r.trim() !== "" && Number.isFinite(n) && (t[e] = n);
			} else typeof r == "object" && r && (t[e] = N(t[e], r));
		}
	}
	return t;
}
function P(e) {
	return N(re, e);
}
function se(e, t, n) {
	let r = {};
	for (let i of Object.keys(e)) r[i] = typeof e[i] == "number" ? n(e[i], t[i]) : se(e[i], t[i], n);
	return r;
}
function F(e, t, n) {
	let r = se(e, t, (e, t) => e + (t - e) * n);
	return e.camera.zoom > 0 && t.camera.zoom > 0 && (r.camera.zoom = e.camera.zoom * (t.camera.zoom / e.camera.zoom) ** +n), r;
}
var I = {
	linear: (e) => e,
	easeIn: (e) => e * e,
	easeOut: (e) => 1 - (1 - e) * (1 - e),
	easeInOut: (e) => e * e * (3 - 2 * e),
	step: (e) => +(e >= 1)
}, L = Math.sin, ce = Math.PI * 2;
function le({ breathing: e = 1, look: t = 1 } = {}) {
	return ({ time: n, intensity: r }) => {
		let i = L(n * 1.8);
		return {
			torso: { pitch: i * .8 * e * r },
			head: {
				yaw: L(n * .5) * 6 * t * r,
				pitch: L(n * .9) * 2 * t * r
			},
			armL: {
				forward: i * 2 * e * r,
				out: 3 + i * e * r
			},
			armR: {
				forward: -i * 2 * e * r,
				out: 3 + i * e * r
			},
			cape: { swing: L(n * 1.1) * 1.5 * e * r }
		};
	};
}
function R(e = {}) {
	let { frequency: t = 1, legSwing: n = 30, knee: r = 55, armSwing: i = 27, elbow: a = 35, elbowBase: o = 8, bob: s = .35, twist: c = 4, lean: l = 0, cape: u = 6 } = e;
	return ({ time: e, intensity: d }) => {
		let f = e * ce * t, p = (e) => ({
			forward: n * d * L(e),
			bend: r * d * Math.max(0, Math.cos(e))
		}), m = (e) => {
			let t = -L(e);
			return {
				forward: i * d * t,
				bend: (o + a * Math.max(0, t)) * d
			};
		};
		return {
			position: { y: Math.abs(Math.cos(f)) * s * d },
			torso: {
				yaw: c * d * L(f),
				pitch: l * d
			},
			legL: p(f),
			legR: p(f + Math.PI),
			armL: m(f),
			armR: m(f + Math.PI),
			cape: {
				swing: u * d * (.7 + .3 * Math.cos(2 * f)),
				bend: u * .6 * d * (.5 + .5 * L(2 * f)),
				sway: c * .5 * d * L(f)
			}
		};
	};
}
function ue(e = {}) {
	return R({
		frequency: 1.8,
		legSwing: 50,
		knee: 90,
		armSwing: 45,
		elbow: 70,
		elbowBase: 50,
		bob: 1,
		twist: 8,
		lean: 12,
		cape: 22,
		...e
	});
}
function de(e = {}) {
	let { pose: t = ie, height: n = 7, bob: r = .9, bobSpeed: i = 1.6, sway: a = 7, swaySpeed: o = .6 } = e;
	return ({ time: e, intensity: s }) => {
		let c = L(e * i);
		return N(t, {
			position: { y: n + c * r * s },
			rotation: { yaw: L(e * o) * a * s },
			armR: { forward: (t.armR?.forward ?? 0) + c * 2.3 * s },
			cape: { swing: c * 3 * s }
		});
	};
}
function fe({ side: e = "R", speed: t = 9, amplitude: n = 28 } = {}) {
	let r = e === "R" ? "armR" : "armL";
	return ({ time: i, intensity: a }) => ({
		[r]: {
			forward: 0,
			out: 125,
			bend: 20,
			bendIn: L(i * t) * n * a
		},
		head: { roll: L(i * t * .5) * 3 * a },
		offset: { [r]: { x: (e === "R" ? 1 : -1) * -.8 } }
	});
}
function pe(e) {
	let { to: t, duration: n, yoyo: r = !1, loop: i = !1, ease: a } = e, o = typeof a == "function" ? a : I[a ?? "easeInOut"], s = r ? n * 2 : n, c = (e) => Math.tan(e * Math.PI / 360), l = e.from;
	return ({ time: e, camera: a }) => {
		let u = a.fov, d = l ?? u, f = i ? e % s : Math.min(e, s), p = r ? f <= n ? f / n : 2 - f / n : f / n, m = d + (t - d) * o(Math.min(1, Math.max(0, p)));
		return { camera: {
			fov: m - u,
			zoom: a.keepFraming ? 1 : c(m) / c(u)
		} };
	};
}
function me({ amplitude: e = 1.2, frequency: t = 18, duration: n, decay: r = !0 } = {}) {
	return ({ time: i, intensity: a }) => {
		let o = e * a;
		if (n !== void 0) {
			if (i >= n) return { camera: {
				azimuth: 0,
				polar: 0
			} };
			r && (o *= (1 - i / n) ** 2);
		}
		let s = i * t * ce;
		return { camera: {
			azimuth: o * (.6 * L(s) + .4 * L(1.7 * s + 1.3)),
			polar: o * (.6 * L(1.3 * s + .7) + .4 * L(2.3 * s + 2.1))
		} };
	};
}
var z = le(), he = R(), ge = ue(), _e = de(), ve = fe(), ye = (e) => N(z(e), ae), be = {
	idle: z,
	walk: he,
	run: ge,
	float: _e,
	wave: ve,
	sit: ye
};
function xe(...e) {
	return (t) => N(...e.map((e) => e(t)));
}
function Se(e) {
	let { duration: t, loop: n = !0, base: r, ease: i = "easeInOut" } = e, a = e.keyframes;
	if (!a.length) throw Error("createKeyframeAnimation: keyframes cannot be empty.");
	let o = (e) => typeof e == "function" ? e : I[e ?? "easeInOut"], s = a.slice().sort((e, t) => e.time - t.time).map((e) => ({
		time: e.time,
		pose: P(N(r, e.pose)),
		ease: o(e.ease ?? i)
	})), c = s.at(0), l = s.at(-1);
	if (!c || !l) throw Error("createKeyframeAnimation: keyframes cannot be empty.");
	let u = n ? [
		{
			...l,
			time: l.time - t
		},
		...s,
		{
			...c,
			time: c.time + t
		}
	] : s, d = ({ time: e }) => {
		let r = n ? (e % t + t) % t : Math.min(Math.max(e, 0), t);
		if (!n) {
			if (r <= c.time) return c.pose;
			if (r >= l.time) return l.pose;
		}
		for (let e = 0; e < u.length - 1; e++) {
			let t = u[e], n = u[e + 1];
			if (t && n && r >= t.time && r < n.time) {
				let e = (r - t.time) / (n.time - t.time);
				return F(t.pose, n.pose, t.ease(e));
			}
		}
		return l.pose;
	}, f = e.channels;
	return (e) => {
		let t = d(e);
		if (!f) return t;
		let n = {};
		for (let e of f) n[e] = t[e];
		return n;
	};
}
function Ce(e) {
	return Se({
		duration: e.duration,
		loop: e.loop,
		ease: e.ease,
		channels: ["camera"],
		keyframes: e.keyframes.map((e) => ({
			time: e.time,
			ease: e.ease,
			pose: { camera: e.camera }
		}))
	});
}
//#endregion
//#region src/animation/controller.ts
var we = class {
	rig;
	registry = {};
	speed = 1;
	intensity = 1;
	transition = .25;
	override;
	getCameraState = () => ({
		distance: 62,
		azimuth: 40,
		polar: 72,
		zoom: 1,
		fov: 40,
		keepFraming: !1,
		target: [
			0,
			16,
			0
		]
	});
	current = null;
	currentSource = void 0;
	time = 0;
	from = null;
	blend = 1;
	duration = 0;
	lastOut = P();
	constructor(e) {
		this.rig = e;
	}
	resolve(e) {
		return e == null ? null : typeof e == "function" ? e : this.registry[e] ?? be[e] ?? null;
	}
	play(e, t = {}) {
		if (!t.restart && e === this.currentSource && this.current) return;
		let n = this.resolve(e);
		e != null && typeof e == "string" && !n && console.warn(`[MinecraftCharacter] Animation "${e}" was not found.`);
		let r = t.transition ?? this.transition;
		this.from = r > 0 ? this.lastOut : null, this.duration = r, this.blend = r > 0 ? 0 : 1, this.current = n, this.currentSource = e, this.time = 0;
	}
	restart(e = {}) {
		let t = Math.max(0, e.transition ?? 0);
		this.time = 0, this.from = t > 0 ? this.lastOut : null, this.duration = t, this.blend = t > 0 ? 0 : 1;
	}
	update(e, t = !1) {
		let n = t ? 0 : e, r = n * this.speed;
		this.time += r;
		let i = P(this.current ? this.current({
			time: this.time,
			delta: r,
			intensity: this.intensity,
			rig: this.rig,
			camera: this.getCameraState()
		}) : void 0);
		return this.from && this.blend < 1 && (this.blend = Math.min(1, this.blend + n / Math.max(this.duration, 1e-6)), i = F(this.from, i, I.easeInOut(this.blend)), this.blend >= 1 && (this.from = null)), this.lastOut = i, this.override ? P(N(i, this.override)) : i;
	}
};
//#endregion
//#region src/skin/skin.ts
async function B(e) {
	if (typeof e == "string") return new Promise((t, n) => {
		let r = new Image();
		r.crossOrigin = "anonymous", r.onload = () => t(r), r.onerror = () => n(/* @__PURE__ */ Error(`Failed to load skin from: ${e.slice(0, 80)}`)), r.src = e;
	});
	if (typeof Blob < "u" && e instanceof Blob) {
		if (typeof createImageBitmap == "function") try {
			return await createImageBitmap(e, {
				premultiplyAlpha: "none",
				colorSpaceConversion: "none"
			});
		} catch {
			return await createImageBitmap(e);
		}
		let t = URL.createObjectURL(e);
		try {
			return await B(t);
		} finally {
			URL.revokeObjectURL(t);
		}
	}
	return typeof HTMLImageElement < "u" && e instanceof HTMLImageElement && !e.complete && await e.decode(), e;
}
function Te(e) {
	return typeof HTMLImageElement < "u" && e instanceof HTMLImageElement ? {
		w: e.naturalWidth,
		h: e.naturalHeight
	} : {
		w: e.width,
		h: e.height
	};
}
function Ee(e) {
	return () => {
		e |= 0, e = e + 1831565813 | 0;
		let t = Math.imul(e ^ e >>> 15, 1 | e);
		return t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t, ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}
var De = class {
	canvas;
	texture;
	info = {
		width: 64,
		height: 64,
		legacy: !1,
		slim: !1,
		isDefault: !0,
		scale: 1,
		downscaled: !1
	};
	ctx;
	maxSize;
	filter;
	loadToken = 0;
	constructor(e = {}) {
		this.maxSize = Math.max(64, e.maxSize ?? 4096), this.filter = e.filter ?? "auto", this.canvas = document.createElement("canvas"), this.canvas.width = this.canvas.height = 64;
		let t = this.canvas.getContext("2d", { willReadFrequently: !0 });
		if (!t) throw Error("Canvas 2D is not available.");
		this.ctx = t, t.imageSmoothingEnabled = !1, this.texture = new i(this.canvas), this.texture.colorSpace = S, this.paintDefault();
	}
	setFilter(e) {
		this.filter = e, this.applyFilter();
	}
	applyFilter() {
		let e = this.texture, t = this.filter === "smooth" || this.filter === "auto" && this.info.scale > 1;
		e.magFilter = this.filter === "smooth" ? f : y, e.minFilter = t ? p : y, e.generateMipmaps = t, e.anisotropy = t ? 8 : 1, e.dispose(), e.needsUpdate = !0;
	}
	resize(e) {
		(this.canvas.width !== e || this.canvas.height !== e) && (this.canvas.width = this.canvas.height = e), this.ctx.imageSmoothingEnabled = !1;
	}
	paintDefault() {
		this.loadToken++, this.resize(64);
		let e = this.ctx, t = Ee(1337);
		e.clearRect(0, 0, 64, 64);
		let n = [
			224,
			172,
			132
		], r = [
			78,
			50,
			30
		], i = [
			37,
			168,
			160
		], a = [
			58,
			74,
			160
		], o = [
			72,
			72,
			80
		], s = (e, t) => `rgb(${e[0] * t | 0},${e[1] * t | 0},${e[2] * t | 0})`, c = (n, r, i, a, o) => {
			for (let c = 0; c < a; c++) for (let a = 0; a < i; a++) e.fillStyle = s(o, 1 - t() * .12), e.fillRect(n + a, r + c, 1, 1);
		}, l = (e, t, n, r, i, a) => {
			c(e + i, t, n * 2, i, a), c(e, t + i, 2 * i + 2 * n, r, a);
		};
		l(0, 0, 8, 8, 8, n), c(8, 0, 8, 8, r), c(0, 8, 8, 4, r), c(16, 8, 8, 4, r), c(24, 8, 8, 8, r), c(8, 8, 8, 2, r), e.fillStyle = "#ffffff", e.fillRect(9, 11, 2, 1), e.fillRect(13, 11, 2, 1), e.fillStyle = "#3b4fd0", e.fillRect(10, 11, 1, 1), e.fillRect(13, 11, 1, 1), e.fillStyle = "#9a5a4a", e.fillRect(11, 13, 2, 1), l(16, 16, 8, 12, 4, i);
		for (let [e, t] of [[40, 16], [32, 48]]) l(e, t, 4, 12, 4, n), c(e, t + 4, 16, 4, i), c(e + 4, t, 4, 4, i);
		for (let [e, t] of [[0, 16], [16, 48]]) l(e, t, 4, 12, 4, a), c(e, t + 4 + 12 - 3, 16, 3, o), c(e + 8, t, 4, 4, o);
		return this.info = {
			width: 64,
			height: 64,
			legacy: !1,
			slim: !1,
			isDefault: !0,
			scale: 1,
			downscaled: !1
		}, this.applyFilter(), this.info;
	}
	async load(e) {
		let t = ++this.loadToken, n = await B(e), r = typeof ImageBitmap < "u" && n instanceof ImageBitmap && !(e instanceof ImageBitmap);
		try {
			if (t !== this.loadToken) return this.info;
			let { w: e, h: r } = Te(n), i = e === r * 2;
			if (e < 64 || !(e === r || i) || e % 64 != 0) throw Error(`Skin size ${e}x${r} is not supported. Use 64x64 or 64x32, or a multiple of 64 (for example, 128x128, 256x256, or 512x512).`);
			let a = e, o = !1;
			a > this.maxSize && (a = Math.max(64, Math.floor(this.maxSize / 64) * 64), o = !0);
			let s = a / 64;
			this.resize(a);
			let c = this.ctx;
			return c.clearRect(0, 0, a, a), c.imageSmoothingEnabled = o, c.drawImage(n, 0, 0, e, r, 0, 0, a, i ? a / 2 : a), c.imageSmoothingEnabled = !1, i && this.mirrorLegacy(s), this.info = {
				width: e,
				height: r,
				legacy: i,
				isDefault: !1,
				scale: s,
				downscaled: o,
				slim: !i && this.detectSlim(s)
			}, this.applyFilter(), this.info;
		} finally {
			r && n.close();
		}
	}
	mirrorLegacy(e) {
		let t = this.ctx, n = this.canvas, r = (e, r, i, a, o, s) => {
			t.save(), t.translate(o + i, s), t.scale(-1, 1), t.drawImage(n, e, r, i, a, 0, 0, i, a), t.restore();
		}, i = (t, n, i, a) => {
			let o = 4 * e, s = 12 * e, c = 4 * e;
			t *= e, n *= e, i *= e, a *= e, r(t + c, n, o, c, i + c, a), r(t + c + o, n, o, c, i + c + o, a), r(t + c, n + c, o, s, i + c, a + c), r(t + 2 * c + o, n + c, o, s, i + 2 * c + o, a + c), r(t, n + c, c, s, i + c + o, a + c), r(t + c + o, n + c, c, s, i, a + c);
		};
		i(0, 16, 16, 48), i(40, 16, 32, 48);
	}
	detectSlim(e) {
		return [
			[
				50,
				16,
				2,
				4
			],
			[
				54,
				20,
				2,
				12
			],
			[
				42,
				48,
				2,
				4
			],
			[
				46,
				52,
				2,
				12
			]
		].every(([t, n, r, i]) => {
			let a = this.ctx.getImageData(t * e, n * e, r * e, i * e).data;
			for (let e = 3; e < a.length; e += 4) if (a[e] !== 0) return !1;
			return !0;
		});
	}
	dispose() {
		this.texture.dispose();
	}
};
//#endregion
//#region src/cape/cape.ts
function Oe(e) {
	return () => {
		e |= 0, e = e + 1831565813 | 0;
		let t = Math.imul(e ^ e >>> 15, 1 | e);
		return t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t, ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}
var V = class {
	canvas;
	texture;
	info = {
		width: 64,
		height: 32,
		format: "standard",
		scale: 1,
		isDefault: !0,
		downscaled: !1
	};
	ctx;
	maxSize;
	filter;
	loadToken = 0;
	constructor(e = {}) {
		this.maxSize = Math.max(64, e.maxSize ?? 4096), this.filter = e.filter ?? "auto", this.canvas = document.createElement("canvas"), this.canvas.width = 64, this.canvas.height = 32;
		let t = this.canvas.getContext("2d", { willReadFrequently: !0 });
		if (!t) throw Error("Canvas 2D context is unavailable.");
		this.ctx = t, t.imageSmoothingEnabled = !1, this.texture = new i(this.canvas), this.texture.colorSpace = S, this.paintDefault();
	}
	setFilter(e) {
		this.filter = e, this.applyFilter();
	}
	applyFilter() {
		let e = this.texture, t = this.filter === "smooth" || this.filter === "auto" && this.info.scale > 1;
		e.magFilter = this.filter === "smooth" ? f : y, e.minFilter = t ? p : y, e.generateMipmaps = t, e.anisotropy = t ? 8 : 1, e.dispose(), e.needsUpdate = !0;
	}
	resize(e, t) {
		(this.canvas.width !== e || this.canvas.height !== t) && (this.canvas.width = e, this.canvas.height = t), this.ctx.imageSmoothingEnabled = !1;
	}
	cancelPending() {
		this.loadToken++;
	}
	paintDefault() {
		this.loadToken++, this.resize(64, 32);
		let e = this.ctx, t = Oe(4242);
		e.clearRect(0, 0, 64, 32);
		let n = (t, n, r, i = 1) => {
			e.fillStyle = `rgb(${r[0] * i | 0},${r[1] * i | 0},${r[2] * i | 0})`, e.fillRect(t, n, 1, 1);
		}, r = [
			170,
			28,
			36
		], i = [
			96,
			14,
			20
		], a = [
			232,
			186,
			60
		];
		for (let e = 0; e < 16; e++) for (let i = 0; i < 10; i++) {
			let o = i === 0 || i === 9 || e === 0 || e === 15, s = Math.abs(i - 4.5) + Math.abs(e - 7.5);
			o || s < 3.2 && s > 1.6 ? n(1 + i, 1 + e, a, 1 - t() * .1) : n(1 + i, 1 + e, r, 1.1 - e * .02 - t() * .1);
		}
		for (let e = 0; e < 16; e++) for (let r = 0; r < 10; r++) n(12 + r, 1 + e, i, 1 - t() * .08);
		for (let e = 0; e < 10; e++) n(1 + e, 0, i), n(11 + e, 0, i);
		for (let e = 0; e < 16; e++) n(0, 1 + e, i), n(11, 1 + e, i);
		return this.info = {
			width: 64,
			height: 32,
			format: "standard",
			scale: 1,
			isDefault: !0,
			downscaled: !1
		}, this.applyFilter(), this.info;
	}
	async load(e) {
		let t = ++this.loadToken, n = await B(e), r = typeof ImageBitmap < "u" && n instanceof ImageBitmap && !(e instanceof ImageBitmap);
		try {
			if (t !== this.loadToken) return this.info;
			let { w: e, h: r } = Te(n), i, a;
			if (e >= 64 && e % 64 == 0 && r * 2 === e) i = e / 64, a = "standard";
			else if (e >= 22 && e % 22 == 0 && r * 22 == e * 17) i = e / 22, a = "compact";
			else throw Error(`Unsupported cape dimensions: ${e}x${r}. Use 64x32 (or 128x64, 256x128, ...) or compact 22x17 (or 44x34, ...).` + (e === r ? " Square images are usually skins, not capes." : ""));
			let o = Math.max(1, Math.floor(this.maxSize / 64)), s = Math.min(i, o), c = s < i;
			this.resize(64 * s, 32 * s);
			let l = this.ctx;
			return l.clearRect(0, 0, this.canvas.width, this.canvas.height), l.imageSmoothingEnabled = c, a === "standard" ? l.drawImage(n, 0, 0, e, r, 0, 0, 64 * s, 32 * s) : l.drawImage(n, 0, 0, e, r, 0, 0, 22 * s, 17 * s), l.imageSmoothingEnabled = !1, this.info = {
				width: e,
				height: r,
				format: a,
				scale: s,
				isDefault: !1,
				downscaled: c
			}, this.applyFilter(), this.info;
		} finally {
			r && n.close();
		}
	}
	dispose() {
		this.texture.dispose();
	}
}, ke = class {
	cape;
	rig;
	controller;
	token = 0;
	constructor(e, t, n) {
		this.cape = e, this.rig = t, this.controller = n;
	}
	async set(e, t = {}) {
		let n = ++this.token, r;
		if (e === null || e === !1) this.cape.cancelPending(), this.rig.setCapeVisible(!1), r = null;
		else if (e === !0) r = this.cape.paintDefault(), this.rig.setCapeVisible(!0);
		else {
			if (r = await this.cape.load(e), n !== this.token) return r;
			this.rig.setCapeVisible(!0);
		}
		return t.resetAnimation && this.controller.restart({ transition: t.transition }), r;
	}
	cancel() {
		this.token++, this.cape.cancelPending();
	}
};
//#endregion
//#region src/texture/uv.ts
function H(e, t, n, r, i, a = {}) {
	let [o, s, c, l, u] = i, d = a.texW ?? 64, f = a.texH ?? 64, p = e.attributes.position, m = e.attributes.normal, g = e.attributes.uv, _ = .02, v = h.clamp;
	for (let e = 0; e < p.count; e++) {
		let i = p.getX(e) / t + .5, h = p.getY(e) / n + .5, y = p.getZ(e) / r + .5, b = m.getX(e), x = m.getY(e), S = m.getZ(e);
		a.yaw180 && (i = 1 - i, y = 1 - y, b = -b, S = -S);
		let C, w, T, E, D, O;
		b > .5 ? (C = o + u + c, w = s + u, T = u, E = l, D = 1 - y, O = 1 - h) : b < -.5 ? (C = o, w = s + u, T = u, E = l, D = y, O = 1 - h) : x > .5 ? (C = o + u, w = s, T = c, E = u, D = i, O = y) : x < -.5 ? (C = o + u + c, w = s, T = c, E = u, D = i, O = 1 - y) : S > .5 ? (C = o + u, w = s + u, T = c, E = l, D = i, O = 1 - h) : (C = o + 2 * u + c, w = s + u, T = c, E = l, D = 1 - i, O = 1 - h), D = v(D, 0, 1), O = v(O, 0, 1);
		let k = C + (_ + D * (1 - 2 * _)) * T, A = w + (_ + O * (1 - 2 * _)) * E;
		g.setXY(e, k / d, 1 - A / f);
	}
	g.needsUpdate = !0;
}
//#endregion
//#region src/cape/capeRig.ts
var U = Math.PI / 180, W = h.clamp, Ae = 6, je = 10, Me = 16, Ne = 1, Pe = 24, Fe = 1.6, Ie = class {
	makeMaterial;
	holder = new d();
	mesh;
	bones;
	constructor(e) {
		this.makeMaterial = e;
		let r = new n(je, Me, Ne, 1, Pe, 1);
		H(r, je, Me, Ne, [
			0,
			0,
			je,
			Me,
			Ne
		], {
			texW: 64,
			texH: 32,
			yaw180: !0
		}), r.translate(0, -8, -1 / 2);
		let i = r.attributes.position, a = i.count, o = new Uint16Array(a * 4), s = new Float32Array(a * 4), c = (e, t) => {
			let n = W((-5.333333333333333 * t + Fe - e) / (2 * Fe), 0, 1);
			return n * n * (3 - 2 * n);
		};
		for (let e = 0; e < a; e++) {
			let t = i.getY(e), n = c(t, 1), r = c(t, 2);
			o[e * 4] = 0, o[e * 4 + 1] = 1, o[e * 4 + 2] = 2, s[e * 4] = 1 - n, s[e * 4 + 1] = n - r, s[e * 4 + 2] = r;
		}
		r.setAttribute("skinIndex", new k(o, 4)), r.setAttribute("skinWeight", new l(s, 4)), this.mesh = new E(r, e()), this.mesh.frustumCulled = !1;
		let u = new t(), d = new t(), f = new t();
		this.bones = [
			u,
			d,
			f
		], d.position.y = -5.333333333333333, f.position.y = -5.333333333333333, u.add(d), d.add(f), this.mesh.add(u), this.holder.add(this.mesh), this.holder.updateMatrixWorld(!0);
		let p = new w(this.bones);
		this.mesh.bind(p), this.holder.visible = !1;
	}
	get visible() {
		return this.holder.visible;
	}
	set visible(e) {
		this.holder.visible = e;
	}
	apply(e, t, n) {
		let [r, i, a] = this.bones;
		r.rotation.set(e * U, 0, n * U), i.rotation.set(t * .5 * U, 0, n * .3 * U), a.rotation.set(t * .5 * U, 0, n * .3 * U);
	}
	setWireframe(e) {
		this.mesh.material.wireframe = e;
	}
	refreshMaterials() {
		let e = this.mesh.material;
		this.mesh.material = this.makeMaterial(), e.dispose();
	}
	dispose() {
		this.mesh.geometry.dispose(), this.mesh.material.dispose();
	}
}, Le = class {
	enabled = !0;
	stiffness = 60;
	damping = 7;
	gravity = .7;
	swing = 6;
	bend = 0;
	sway = 0;
	v = {
		swing: 0,
		bend: 0,
		sway: 0
	};
	ready = !1;
	set(e) {
		if (typeof e == "boolean") {
			this.enabled = e;
			return;
		}
		typeof e.enabled == "boolean" && (this.enabled = e.enabled);
		let { stiffness: t, damping: n, gravity: r } = e;
		typeof t == "number" && Number.isFinite(t) && t > 0 && (this.stiffness = t), typeof n == "number" && Number.isFinite(n) && n >= 0 && (this.damping = n), typeof r == "number" && Number.isFinite(r) && r >= 0 && r <= 1.5 && (this.gravity = r);
	}
	reset() {
		this.ready = !1;
	}
	targets(e) {
		let t = W(6 + e.cape.swing - this.gravity * e.torso.pitch, 0, 85);
		return {
			swing: t,
			bend: W(e.cape.bend + .4 * (t - 6), -30, 70),
			sway: W(e.cape.sway, -60, 60)
		};
	}
	update(e, t) {
		let n = this.targets(e);
		if (!this.enabled || !(t > 0) || !this.ready) {
			this.swing = n.swing, this.bend = n.bend, this.sway = n.sway, this.v.swing = this.v.bend = this.v.sway = 0, this.ready = !0;
			return;
		}
		let r = Math.max(1, Math.ceil(t * 120)), i = t / r, a = this.stiffness, o = this.damping;
		for (let e = 0; e < r; e++) for (let e of [
			"swing",
			"bend",
			"sway"
		]) {
			let t = a * (n[e] - this[e]) - o * this.v[e];
			this.v[e] += t * i, this[e] += this.v[e] * i;
		}
		let s = (e, t, n) => {
			let r = W(this[e], t, n);
			r !== this[e] && (this[e] = r, this.v[e] = 0);
		};
		s("swing", 0, 85), s("bend", -30, 70), s("sway", -60, 60);
	}
}, Re = 16, G = Math.PI / 180, K = [
	"head",
	"torso",
	"armL",
	"armR",
	"legL",
	"legR"
], ze = () => ({
	head: {
		x: 0,
		y: 0,
		z: 0
	},
	torso: {
		x: 0,
		y: 0,
		z: 0
	},
	armL: {
		x: 0,
		y: 0,
		z: 0
	},
	armR: {
		x: 0,
		y: 0,
		z: 0
	},
	legL: {
		x: 0,
		y: 0,
		z: 0
	},
	legR: {
		x: 0,
		y: 0,
		z: 0
	}
}), Be = () => ({
	pitch: 0,
	yaw: 0,
	roll: 0
}), q = () => ({
	forward: 0,
	out: 0,
	bend: 0,
	bendIn: 0
}), Ve = () => ({
	head: Be(),
	torso: Be(),
	armL: q(),
	armR: q(),
	legL: q(),
	legR: q()
}), He = Object.freeze(Be()), J = Object.freeze(q()), Ue = [
	"pitch",
	"yaw",
	"roll"
], Y = [
	"forward",
	"out",
	"bend",
	"bendIn"
];
function X(e, t) {
	let n = {
		map: t ?? e.skin.texture,
		alphaTest: .5,
		wireframe: e.wireframe
	};
	return e.unlit ? new _(n) : new v(n);
}
function We(e, t) {
	let n = e.material;
	e.material = X(t), n.dispose();
}
var Z = class {
	cfg;
	state;
	holder = new d();
	base;
	overlay;
	root;
	joint;
	jointY = 0;
	constructor(e, t) {
		this.cfg = e, this.state = t, this.build(e);
	}
	build(e = this.cfg) {
		this.cfg = e;
		let n = this.root ? {
			root: this.root,
			joint: this.joint
		} : null;
		this.disposeMeshes(), this.holder.clear(), this.jointY = -e.h * e.jointRatio + e.pivotDrop, this.base = this.makeMesh(0, e.region), this.overlay = this.makeMesh(.5, e.overlayRegion), this.root = new t(), this.joint = new t(), this.joint.position.y = this.jointY, this.root.add(this.joint), this.base.add(this.root), this.holder.add(this.base, this.overlay), this.holder.updateMatrixWorld(!0);
		let r = new w([this.root, this.joint]);
		if (this.base.bind(r), this.overlay.bind(r, this.base.matrixWorld), this.setBlend(this.state.blend), this.overlay.visible = this.state.overlay, n) {
			this.root.rotation.copy(n.root.rotation), this.joint.rotation.copy(n.joint.rotation);
			for (let e of [...n.joint.children]) this.joint.add(e);
			for (let e of [...n.root.children]) e !== n.joint && this.root.add(e);
		}
	}
	makeMesh(e, t) {
		let { w: i, h: a, d: o, pivotX: s, pivotDrop: c } = this.cfg, u = new n(i + e, a + e, o + e, 1, Re, 1);
		H(u, i + e, a + e, o + e, [
			t[0],
			t[1],
			i,
			a,
			o
		]), u.translate(-s, -a / 2 + c, 0);
		let d = u.getAttribute("position");
		if (!(d instanceof r)) throw Error("Limb geometry is missing its position attribute.");
		let f = d.count;
		u.setAttribute("skinIndex", new k(new Uint16Array(f * 4), 4)), u.setAttribute("skinWeight", new l(new Float32Array(f * 4), 4));
		let p = new E(u, X(this.state));
		return p.frustumCulled = !1, p;
	}
	setBlend(e) {
		let t = Math.max(.01, e), n = this.jointY;
		for (let e of [this.base, this.overlay]) {
			let i = e.geometry, a = i.getAttribute("position"), o = i.getAttribute("skinIndex"), s = i.getAttribute("skinWeight");
			if (!(a instanceof r) || !(o instanceof r) || !(s instanceof r)) throw Error("Limb geometry is missing required skinning attributes.");
			for (let e = 0; e < a.count; e++) {
				let r = h.clamp((n + t - a.getY(e)) / (2 * t), 0, 1);
				r = r * r * (3 - 2 * r), o.setXYZW(e, 0, 1, 0, 0), s.setXYZW(e, 1 - r, r, 0, 0);
			}
			o.needsUpdate = !0, s.needsUpdate = !0;
		}
	}
	setWireframe(e) {
		this.base.material.wireframe = e, this.overlay.material.wireframe = e;
	}
	refreshMaterials() {
		We(this.base, this.state), We(this.overlay, this.state);
	}
	disposeMeshes() {
		for (let e of [this.base, this.overlay]) e && (e.geometry.dispose(), e.material.dispose());
	}
	dispose() {
		this.disposeMeshes();
	}
}, Ge = class {
	object = new d();
	torso = new d();
	head = new d();
	limbs;
	capeTexture;
	cape;
	capeDynamics = new Le();
	onRebuild;
	base = {
		head: new A(0, 12, 0),
		torso: new A(0, 12, 0),
		armL: new A(5, 10, 0),
		armR: new A(-5, 10, 0),
		legL: new A(2, 12, 0),
		legR: new A(-2, 12, 0)
	};
	offsets = ze();
	poseOffset;
	rotations = Ve();
	lastPose;
	state;
	armMode;
	statics = [];
	overlays = [];
	constructor(e, t = {}) {
		this.state = {
			skin: e,
			blend: t.blendWidth ?? 1.5,
			overlay: t.showOverlay ?? !0,
			wireframe: t.wireframe ?? !1,
			unlit: t.unlit ?? !1
		}, this.armMode = t.armModel ?? "auto", this.assignOffsets(t.partOffsets), this.assignRotations(t.partRotations);
		let n = this.box(8, 8, 8, 0, [
			0,
			0,
			8,
			8,
			8
		]), r = this.box(8, 8, 8, 1, [
			32,
			0,
			8,
			8,
			8
		], !0);
		n.position.y = 4, r.position.y = 4, this.head.add(n, r);
		let i = this.box(8, 12, 4, 0, [
			16,
			16,
			8,
			12,
			4
		]), a = this.box(8, 12, 4, .5, [
			16,
			32,
			8,
			12,
			4
		], !0), o = new d();
		o.position.set(0, 6, 0), o.add(i, a), this.torso.add(this.head, o), this.object.add(this.torso), this.capeTexture = t.capeTexture ?? new V(), this.cape = new Ie(() => X(this.state, this.capeTexture.texture)), this.cape.holder.position.set(0, 12, -2.3), this.torso.add(this.cape.holder), t.capePhysics !== void 0 && this.capeDynamics.set(t.capePhysics);
		let s = {
			w: 4,
			h: 12,
			d: 4,
			jointRatio: .5,
			pivotX: 0,
			pivotDrop: 0
		}, c = {
			w: 4,
			h: 12,
			d: 4,
			jointRatio: .5,
			pivotDrop: 2
		};
		this.limbs = {
			legL: new Z({
				...s,
				region: [16, 48],
				overlayRegion: [0, 48]
			}, this.state),
			legR: new Z({
				...s,
				region: [0, 16],
				overlayRegion: [0, 32]
			}, this.state),
			armL: new Z({
				...c,
				pivotX: -1,
				region: [32, 48],
				overlayRegion: [48, 48]
			}, this.state),
			armR: new Z({
				...c,
				pivotX: 1,
				region: [40, 16],
				overlayRegion: [40, 32]
			}, this.state)
		}, this.object.add(this.limbs.legL.holder, this.limbs.legR.holder), this.torso.add(this.limbs.armL.holder, this.limbs.armR.holder), this.refreshArms();
	}
	box(e, t, r, i, a, o = !1) {
		let s = new n(e + i, t + i, r + i);
		H(s, e + i, t + i, r + i, a);
		let c = new g(s, X(this.state));
		return this.statics.push(c), o && (this.overlays.push(c), c.visible = this.state.overlay), c;
	}
	applyPose(e, t = 0) {
		let n = (e, t) => e.rotation.set(t.pitch * G, t.yaw * G, -t.roll * G, "YXZ");
		if (this.lastPose = e, this.object.position.set(e.position.x, e.position.y, e.position.z), n(this.object, e.rotation), this.poseOffset = e.offset, this.placeParts(), this.placeRotations(), this.cape.visible) {
			let n = this.rotations.torso.pitch, r = n === 0 ? e : {
				...e,
				torso: {
					...e.torso,
					pitch: e.torso.pitch + n
				}
			};
			this.capeDynamics.update(r, t), this.cape.apply(this.capeDynamics.swing, this.capeDynamics.bend, this.capeDynamics.sway);
		}
	}
	placeRotations() {
		let e = this.lastPose, t = this.rotations, n = (e, t, n) => e.rotation.set((t.pitch + n.pitch) * G, (t.yaw + n.yaw) * G, -(t.roll + n.roll) * G, "YXZ");
		n(this.torso, t.torso, e?.torso ?? He), n(this.head, t.head, e?.head ?? He);
		let r = (e, t, n, r, i) => {
			let a = n.forward + r.forward, o = n.out + r.out, s = n.bend + r.bend, c = n.bendIn + r.bendIn;
			e.root.rotation.set(-a * G, 0, o * G * t), e.joint.rotation.set(i * s * G, 0, -c * G * t);
		};
		r(this.limbs.armL, 1, t.armL, e?.armL ?? J, -1), r(this.limbs.armR, -1, t.armR, e?.armR ?? J, -1), r(this.limbs.legL, 1, t.legL, e?.legL ?? J, 1), r(this.limbs.legR, -1, t.legR, e?.legR ?? J, 1);
	}
	assignRotation(e, t, n) {
		if (t) for (let r of n) {
			let n = t[r];
			typeof n == "number" && Number.isFinite(n) && (e[r] = n);
		}
	}
	assignRotations(e) {
		e && (this.assignRotation(this.rotations.head, e.head, Ue), this.assignRotation(this.rotations.torso, e.torso, Ue), this.assignRotation(this.rotations.armL, e.armL, Y), this.assignRotation(this.rotations.armR, e.armR, Y), this.assignRotation(this.rotations.legL, e.legL, Y), this.assignRotation(this.rotations.legR, e.legR, Y));
	}
	setPartRotation(e, t) {
		this.assignRotations({ [e]: t }), this.placeRotations();
	}
	setPartRotations(e) {
		let t = Ve();
		for (let e of K) Object.assign(this.rotations[e], t[e]);
		this.assignRotations(e), this.placeRotations();
	}
	getPartRotation(e) {
		return { ...this.rotations[e] };
	}
	getPartRotations() {
		let e = Ve();
		for (let t of K) Object.assign(e[t], this.rotations[t]);
		return e;
	}
	resetPartRotations() {
		this.setPartRotations();
	}
	objectOf(e) {
		switch (e) {
			case "head": return this.head;
			case "torso": return this.torso;
			default: return this.limbs[e].holder;
		}
	}
	placeParts() {
		for (let e of K) {
			let t = this.base[e], n = this.offsets[e], r = this.poseOffset?.[e];
			this.objectOf(e).position.set(t.x + n.x + (r?.x ?? 0), t.y + n.y + (r?.y ?? 0), t.z + n.z + (r?.z ?? 0));
		}
	}
	assignOffsets(e) {
		for (let t of K) {
			let n = e?.[t], r = this.offsets[t];
			n?.x !== void 0 && Number.isFinite(n.x) && (r.x = n.x), n?.y !== void 0 && Number.isFinite(n.y) && (r.y = n.y), n?.z !== void 0 && Number.isFinite(n.z) && (r.z = n.z);
		}
	}
	setPartOffset(e, t) {
		this.assignOffsets({ [e]: t }), this.placeParts();
	}
	setPartOffsets(e) {
		let t = ze();
		for (let e of K) Object.assign(this.offsets[e], t[e]);
		this.assignOffsets(e), this.placeParts();
	}
	getPartOffset(e) {
		return { ...this.offsets[e] };
	}
	getPartOffsets() {
		let e = ze();
		for (let t of K) Object.assign(e[t], this.offsets[t]);
		return e;
	}
	resetPartOffsets() {
		this.setPartOffsets();
	}
	setCapeVisible(e) {
		e && !this.cape.visible && this.capeDynamics.reset(), this.cape.visible = e;
	}
	get capeVisible() {
		return this.cape.visible;
	}
	setCapePhysics(e) {
		this.capeDynamics.set(e);
	}
	getJointWorldPosition(e, t, n = new A()) {
		this.object.updateMatrixWorld(!0);
		let r = this.limbs[e];
		return t === "root" ? r.root.getWorldPosition(n) : t === "joint" ? r.joint.getWorldPosition(n) : (n.set(0, -r.cfg.h * (1 - r.cfg.jointRatio), 0), r.joint.localToWorld(n));
	}
	setBlendWidth(e) {
		this.state.blend = e, Object.values(this.limbs).forEach((t) => t.setBlend(e));
	}
	setOverlayVisible(e) {
		this.state.overlay = e, this.overlays.forEach((t) => t.visible = e), Object.values(this.limbs).forEach((t) => t.overlay.visible = e);
	}
	setWireframe(e) {
		this.state.wireframe = e, this.statics.forEach((t) => t.material.wireframe = e), this.cape.setWireframe(e), Object.values(this.limbs).forEach((t) => t.setWireframe(e));
	}
	setUnlit(e) {
		this.state.unlit !== e && (this.state.unlit = e, this.statics.forEach((e) => We(e, this.state)), Object.values(this.limbs).forEach((e) => e.refreshMaterials()), this.cape.refreshMaterials());
	}
	get unlit() {
		return this.state.unlit;
	}
	setArmModel(e) {
		this.armMode = e, this.refreshArms();
	}
	refreshArms() {
		let e = this.isSlim() ? 3 : 4, t = !1;
		for (let [n, r] of [["armL", 1], ["armR", -1]]) {
			let i = this.limbs[n];
			i.cfg.w !== e && (i.build({
				...i.cfg,
				w: e
			}), t = !0), this.base[n].set(r * 5, 10, 0);
		}
		this.placeParts(), t && this.onRebuild?.();
	}
	isSlim() {
		return this.armMode === "slim" || this.armMode === "auto" && this.state.skin.info.slim;
	}
	dispose() {
		this.statics.forEach((e) => {
			e.geometry.dispose(), e.material.dispose();
		}), Object.values(this.limbs).forEach((e) => e.dispose()), this.cape.dispose();
	}
}, Ke = (e) => typeof e == "number" && Number.isFinite(e), qe = class {
	enabled = !1;
	speed = 15;
	resumeDelay = 2;
	ramp = .6;
	pauseOnHover = !1;
	idle = Infinity;
	factor = 0;
	holding = !1;
	hovering = !1;
	set(e) {
		let t = this.enabled;
		typeof e == "boolean" ? this.enabled = e : typeof e == "number" ? Ke(e) && (e === 0 ? this.enabled = !1 : (this.speed = e, this.enabled = !0)) : (Ke(e.speed) && (this.speed = e.speed), typeof e.resumeDelay == "number" && !Number.isNaN(e.resumeDelay) && e.resumeDelay >= 0 && (this.resumeDelay = e.resumeDelay), Ke(e.ramp) && e.ramp >= 0 && (this.ramp = e.ramp), typeof e.pauseOnHover == "boolean" && (this.pauseOnHover = e.pauseOnHover), this.enabled = e.enabled ?? !0), this.enabled ? t || (this.idle = Infinity) : this.factor = 0;
	}
	start() {
		this.enabled || (this.factor = 0), this.enabled = !0, this.idle = Infinity;
	}
	stop() {
		this.enabled = !1, this.factor = 0;
	}
	toggle() {
		return this.enabled ? this.stop() : this.start(), this.enabled;
	}
	interact() {
		this.idle = 0, this.factor = 0;
	}
	setHold(e) {
		this.holding = e, e && (this.factor = 0);
	}
	setHover(e) {
		this.hovering = e;
	}
	get active() {
		return this.enabled && this.factor > 0;
	}
	step(e, t = !1) {
		if (!(e > 0)) return 0;
		if (!this.enabled || (this.idle += e, !(!t && !this.holding && !(this.pauseOnHover && this.hovering) && this.idle >= this.resumeDelay))) return this.factor = 0, 0;
		this.factor = this.ramp > 0 ? Math.min(1, this.factor + e / this.ramp) : 1;
		let n = this.factor * this.factor * (3 - 2 * this.factor);
		return this.speed * n * e;
	}
}, Q = Math.PI / 180, Je = 40, Ye = 5, Xe = 120, Ze = .05, Qe = 50, $e = {
	zoom: 1,
	fov: 0,
	azimuth: 0,
	polar: 0,
	target: {
		x: 0,
		y: 0,
		z: 0
	}
}, $ = h.clamp, et = new A(0, 1, 0), tt = 1e-6, nt = 1e-6, rt = 1e-10;
function it(e, t, n) {
	let r = t - e;
	return Math.abs(r) < 1e-4 * Math.max(1, Math.abs(t)) ? t : e + r * n;
}
var at = class {
	camera = new b(40, 1, .5, 5e3);
	orbitCamera = new b(40, 1, .5, 5e3);
	controls;
	target;
	focus = new A(0, 16, 0);
	onUserChange;
	distance = 62;
	azimuth = 40;
	polar = 72;
	minZoom = .3;
	maxZoom = 5;
	keepFraming = !1;
	smoothing = !0;
	zoom = 1;
	zoomGoal = 1;
	fov = 40;
	fovGoal = 40;
	home = {
		distance: 62,
		azimuth: 40,
		polar: 72,
		zoom: 1,
		fov: 40,
		target: [
			0,
			16,
			0
		]
	};
	tweens = /* @__PURE__ */ new Map();
	lastOffset = $e;
	targetSnap = new A(0, 16, 0);
	pendingSpin = 0;
	apiDirty = !1;
	suppressChange = !1;
	qUp = new x();
	qUpInv = new x();
	vec = new A();
	sph = new D();
	constructor(e, t = {}) {
		this.controls = new te(this.orbitCamera, e), this.target = this.controls.target, this.target.set(0, 16, 0), this.focus.copy(this.target), this.controls.minPolarAngle = 10 * Q, this.controls.maxPolarAngle = 170 * Q, this.configureControls({}), this.controls.addEventListener("change", this.onControlsChange), this.commit(), this.set(t, {
			immediate: !0,
			asHome: !0
		}), this.update(0);
	}
	get minPolar() {
		return this.controls.minPolarAngle / Q;
	}
	set minPolar(e) {
		this.controls.minPolarAngle = e * Q;
	}
	get maxPolar() {
		return this.controls.maxPolarAngle / Q;
	}
	set maxPolar(e) {
		this.controls.maxPolarAngle = e * Q;
	}
	get minAzimuth() {
		return this.controls.minAzimuthAngle / Q;
	}
	set minAzimuth(e) {
		this.controls.minAzimuthAngle = e * Q;
	}
	get maxAzimuth() {
		return this.controls.maxAzimuthAngle / Q;
	}
	set maxAzimuth(e) {
		this.controls.maxAzimuthAngle = e * Q;
	}
	get currentZoom() {
		return this.zoomFromCamera();
	}
	get currentFov() {
		return this.fov;
	}
	get appliedZoom() {
		return this.zoomWith(this.lastOffset);
	}
	get appliedFov() {
		return this.fovWith(this.lastOffset);
	}
	get effectiveDistance() {
		return this.distanceFor(this.lastOffset);
	}
	get isAnimating() {
		return this.tweens.size > 0;
	}
	zoomWith(e) {
		return $(this.zoom * e.zoom, Ze, 50);
	}
	fovWith(e) {
		return $(this.fov + e.fov, 5, 120);
	}
	distanceFor(e) {
		let t = this.distance / this.zoomWith(e);
		return this.keepFraming ? t * Math.tan(40 * Q / 2) / Math.tan(this.fovWith(e) * Q / 2) : t;
	}
	configureControls(e = {}) {
		let t = this.controls;
		t.enableRotate = e.rotate ?? !0, t.enableZoom = e.zoom ?? !1, t.enablePan = e.pan ?? !1, t.rotateSpeed = e.rotateSpeed ?? 1, t.zoomSpeed = e.zoomSpeed ?? 1, t.panSpeed = e.panSpeed ?? 1, t.enableDamping = e.enableDamping ?? !1, t.dampingFactor = e.dampingFactor ?? .05, t.screenSpacePanning = e.screenSpacePanning ?? !0, t.zoomToCursor = e.zoomToCursor ?? !1, t.minDistance = e.minDistance ?? 0, t.maxDistance = e.maxDistance ?? Infinity, t.mouseButtons = {
			LEFT: m.ROTATE,
			MIDDLE: m.DOLLY,
			RIGHT: m.PAN,
			...e.mouseButtons
		}, t.touches = {
			ONE: O.ROTATE,
			TWO: O.DOLLY_PAN,
			...e.touches
		}, t.enabled = t.enableRotate || t.enableZoom || t.enablePan;
	}
	set(e, t = {}) {
		this.readCamera(!0), e.minZoom !== void 0 && e.minZoom > 0 && (this.minZoom = e.minZoom), e.maxZoom !== void 0 && e.maxZoom > 0 && (this.maxZoom = e.maxZoom), this.minZoom > this.maxZoom && ([this.minZoom, this.maxZoom] = [this.maxZoom, this.minZoom]), e.minPolar !== void 0 && Number.isFinite(e.minPolar) && (this.minPolar = $(e.minPolar, 1, 179)), e.maxPolar !== void 0 && Number.isFinite(e.maxPolar) && (this.maxPolar = $(e.maxPolar, 1, 179)), this.minPolar > this.maxPolar && ([this.minPolar, this.maxPolar] = [this.maxPolar, this.minPolar]), e.minAzimuth !== void 0 && !Number.isNaN(e.minAzimuth) && (this.minAzimuth = e.minAzimuth), e.maxAzimuth !== void 0 && !Number.isNaN(e.maxAzimuth) && (this.maxAzimuth = e.maxAzimuth), this.minAzimuth > this.maxAzimuth && ([this.minAzimuth, this.maxAzimuth] = [this.maxAzimuth, this.minAzimuth]), this.polar = $(this.polar, this.minPolar, this.maxPolar), this.azimuth = $(this.azimuth, this.minAzimuth, this.maxAzimuth), e.keepFraming !== void 0 && (this.keepFraming = e.keepFraming), e.smoothing !== void 0 && (this.smoothing = e.smoothing), e.distance !== void 0 && e.distance > 0 && (this.cancelTween("distance"), this.distance = e.distance, t.asHome && (this.home.distance = this.distance)), e.azimuth !== void 0 && (this.cancelTween("azimuth"), this.azimuth = $(e.azimuth, this.minAzimuth, this.maxAzimuth), t.asHome && (this.home.azimuth = this.azimuth)), e.polar !== void 0 && (this.cancelTween("polar"), this.polar = $(e.polar, this.minPolar, this.maxPolar), t.asHome && (this.home.polar = this.polar)), e.target && (this.cancelTween("tx"), this.cancelTween("ty"), this.cancelTween("tz"), this.target.set(...e.target), t.asHome && (this.home.target = [...e.target])), this.zoomGoal = $(this.zoomGoal, this.minZoom, this.maxZoom), this.zoom = $(this.zoom, this.minZoom, this.maxZoom), this.commit(), e.zoom !== void 0 && this.setZoom(e.zoom, t), e.fov !== void 0 && this.setFov(e.fov, t);
	}
	setZoom(e, t = {}) {
		Number.isFinite(e) && (this.readCamera(!0), this.cancelTween("zoom"), this.zoomGoal = $(e, this.minZoom, this.maxZoom), (t.immediate || !this.smoothing) && (this.zoom = this.zoomGoal, this.commit()), t.asHome && (this.home.zoom = this.zoomGoal), this.apiDirty = !0);
	}
	zoomBy(e, t = {}) {
		this.readCamera(!0), this.setZoom(this.zoomGoal * e, t);
	}
	getZoom() {
		return this.readCamera(!0), this.zoomGoal;
	}
	setFov(e, t = {}) {
		Number.isFinite(e) && (this.readCamera(!0), this.cancelTween("fov"), this.fovGoal = $(e, 5, 120), (t.immediate || !this.smoothing) && (this.fov = this.fovGoal, this.commit()), t.asHome && (this.home.fov = this.fovGoal), this.apiDirty = !0);
	}
	getFov() {
		return this.fovGoal;
	}
	rotateBy(e, t) {
		this.readCamera(!0), this.cancelTween("azimuth"), this.cancelTween("polar"), this.azimuth = $(this.azimuth + e, this.minAzimuth, this.maxAzimuth), this.polar = $(this.polar + t, this.minPolar, this.maxPolar), this.commit();
	}
	spin(e) {
		this.pendingSpin += e;
	}
	animateTo(e, t = {}) {
		this.readCamera(!0);
		let { duration: n = 1, delay: r = 0 } = t, i = typeof t.ease == "function" ? t.ease : I[t.ease ?? "easeInOut"], a = [];
		if (e.zoom !== void 0 && Number.isFinite(e.zoom) && a.push(["zoom", $(e.zoom, this.minZoom, this.maxZoom)]), e.fov !== void 0 && Number.isFinite(e.fov) && a.push(["fov", $(e.fov, 5, 120)]), e.azimuth !== void 0 && Number.isFinite(e.azimuth) && a.push(["azimuth", $(e.azimuth, this.minAzimuth, this.maxAzimuth)]), e.polar !== void 0 && Number.isFinite(e.polar) && a.push(["polar", $(e.polar, this.minPolar, this.maxPolar)]), e.distance !== void 0 && e.distance > 0 && a.push(["distance", e.distance]), e.target && a.push(["tx", e.target[0]], ["ty", e.target[1]], ["tz", e.target[2]]), !a.length) return Promise.resolve(!0);
		let o = n <= 0 && r <= 0, s, c = new Promise((e) => s = e), l = {
			pending: 0,
			interrupted: !1,
			resolve: s
		};
		for (let [e, t] of a) this.cancelTween(e), e === "zoom" && (this.zoomGoal = t), e === "fov" && (this.fovGoal = t), o ? this.applyValue(e, t) : (l.pending++, this.tweens.set(e, {
			from: this.getValue(e),
			to: t,
			elapsed: 0,
			delay: r,
			duration: n,
			ease: i,
			group: l
		}));
		return o && this.commit(), this.apiDirty = !0, l.pending === 0 && s(!0), c;
	}
	stopAnimations() {
		for (let e of [...this.tweens.keys()]) this.cancelTween(e);
	}
	cancelTween(e) {
		let t = this.tweens.get(e);
		t && (this.tweens.delete(e), e === "zoom" && (this.zoomGoal = this.zoom), e === "fov" && (this.fovGoal = this.fov), t.group.interrupted = !0, this.finish(t.group));
	}
	finish(e) {
		e.pending--, e.pending <= 0 && e.resolve(!e.interrupted);
	}
	getValue(e) {
		switch (e) {
			case "zoom": return this.zoom;
			case "fov": return this.fov;
			case "azimuth": return this.azimuth;
			case "polar": return this.polar;
			case "distance": return this.distance;
			case "tx": return this.target.x;
			case "ty": return this.target.y;
			case "tz": return this.target.z;
		}
	}
	applyValue(e, t) {
		switch (e) {
			case "zoom":
				this.zoom = t;
				break;
			case "fov":
				this.fov = t;
				break;
			case "azimuth":
				this.azimuth = t;
				break;
			case "polar":
				this.polar = t;
				break;
			case "distance":
				this.distance = t;
				break;
			case "tx":
				this.target.x = t;
				break;
			case "ty":
				this.target.y = t;
				break;
			case "tz": this.target.z = t;
		}
	}
	stepTweens(e) {
		for (let [t, n] of [...this.tweens]) {
			if (n.elapsed += e, n.elapsed < n.delay) continue;
			let r = n.duration <= 0 ? 1 : Math.min(1, (n.elapsed - n.delay) / n.duration), i = n.ease(r), a = t === "zoom" && n.from > 0 && n.to > 0 ? n.from * (n.to / n.from) ** +i : n.from + (n.to - n.from) * i;
			this.applyValue(t, r >= 1 ? n.to : a), r >= 1 && (this.tweens.delete(t), this.finish(n.group));
		}
	}
	reset(e) {
		this.readCamera(!0);
		let t = this.home;
		if (e && (e.duration ?? 0) > 0) {
			let n = ((t.azimuth - this.azimuth) % 360 + 540) % 360 - 180;
			return this.animateTo({
				distance: t.distance,
				azimuth: this.azimuth + n,
				polar: t.polar,
				zoom: t.zoom,
				fov: t.fov,
				target: t.target
			}, e).then((e) => (e && !this.tweens.has("azimuth") && (this.azimuth = t.azimuth, this.commit()), e));
		}
		return this.stopAnimations(), this.distance = t.distance, this.azimuth = t.azimuth, this.polar = t.polar, this.target.set(...t.target), this.commit(), this.setZoom(t.zoom), this.setFov(t.fov), Promise.resolve(!0);
	}
	getState() {
		return this.readCamera(!0), {
			distance: this.distance,
			azimuth: this.azimuth,
			polar: this.polar,
			zoom: this.zoomGoal,
			fov: this.fovGoal,
			keepFraming: this.keepFraming,
			target: [
				this.target.x,
				this.target.y,
				this.target.z
			]
		};
	}
	setAspect(e) {
		this.orbitCamera.aspect = e, this.orbitCamera.updateProjectionMatrix(), this.camera.aspect = e, this.camera.updateProjectionMatrix();
	}
	dispose() {
		this.stopAnimations(), this.controls.removeEventListener("change", this.onControlsChange), this.controls.dispose();
	}
	update(e, t = $e) {
		this.lastOffset = t, e = Math.max(0, e), this.readCamera(!0);
		let n = this.apiDirty;
		this.apiDirty = !1, this.tweens.size > 0 && (this.stepTweens(e), n = !0);
		let r = this.smoothing ? 1 - Math.exp(-e * 12) : 1;
		if (!this.tweens.has("zoom") && this.zoom !== this.zoomGoal && (this.zoom = it(this.zoom, this.zoomGoal, r), n = !0), !this.tweens.has("fov") && this.fov !== this.fovGoal && (this.fov = it(this.fov, this.fovGoal, r), n = !0), this.pendingSpin !== 0) {
			let e = this.pendingSpin;
			this.pendingSpin = 0, this.tweens.has("azimuth") || (this.azimuth = $((this.azimuth + e) % 360, this.minAzimuth, this.maxAzimuth), n = !0);
		}
		n && this.commit(!0), this.suppressChange = n;
		try {
			this.controls.update(e);
		} finally {
			this.suppressChange = !1;
		}
		this.readCamera(!1), this.buildRenderCamera();
	}
	onControlsChange = () => {
		this.suppressChange || this.onUserChange?.();
	};
	zoomFromCamera() {
		let e = this.orbitOf();
		return this.distance / Math.max(e.radius, tt);
	}
	orbitOf() {
		return this.qUp.setFromUnitVectors(this.orbitCamera.up, et), this.vec.copy(this.orbitCamera.position).sub(this.target).applyQuaternion(this.qUp), this.sph.setFromVector3(this.vec);
	}
	place(e, t, n, r, i) {
		this.qUpInv.setFromUnitVectors(e.up, et).invert(), this.sph.set(n, r, i).makeSafe(), this.vec.setFromSpherical(this.sph).applyQuaternion(this.qUpInv), e.position.copy(t).add(this.vec);
	}
	unwrapAzimuth(e) {
		let t = ((e - this.azimuth) % 360 + 540) % 360 - 180;
		return this.azimuth + t;
	}
	readCamera(e) {
		let t = this.orbitOf(), n = Math.max(t.radius, tt), r = this.unwrapAzimuth(t.theta / Q), i = t.phi / Q, a = this.distance / n;
		if (Math.abs(r - this.azimuth) > nt && (e && this.cancelTween("azimuth"), this.azimuth = r), Math.abs(i - this.polar) > nt && (e && this.cancelTween("polar"), this.polar = i), Math.abs(a - this.zoom) > nt * Math.max(1, a) && (e && this.cancelTween("zoom"), this.zoom = a, this.zoomGoal = a), this.target.distanceToSquared(this.targetSnap) > rt && (e && (this.cancelTween("tx"), this.cancelTween("ty"), this.cancelTween("tz")), this.targetSnap.copy(this.target)), e) {
			let e = $(this.zoom, this.minZoom, this.maxZoom);
			e !== this.zoom && (this.zoom = e, this.zoomGoal = e, this.commit());
		}
	}
	commit(e = !1) {
		e || (this.apiDirty = !0);
		let t = this.distance / Math.max(this.zoom, tt);
		this.place(this.orbitCamera, this.target, t, this.polar * Q, this.azimuth * Q), this.orbitCamera.fov !== this.fov && (this.orbitCamera.fov = this.fov, this.orbitCamera.updateProjectionMatrix()), this.orbitCamera.lookAt(this.target), this.targetSnap.copy(this.target);
	}
	buildRenderCamera() {
		let e = this.lastOffset, t = this.orbitCamera, n = this.camera;
		n.up.copy(t.up), n.near = t.near, n.far = t.far, n.aspect = t.aspect, n.zoom = t.zoom, n.filmGauge = t.filmGauge, n.filmOffset = t.filmOffset, n.view = t.view, n.layers.mask = t.layers.mask, n.fov = this.fovWith(e), n.updateProjectionMatrix();
		let r = this.orbitOf(), i = r.theta + e.azimuth * Q, a = $(r.phi + e.polar * Q, 1 * Q, 179 * Q);
		this.focus.set(this.target.x + e.target.x, this.target.y + e.target.y, this.target.z + e.target.z), this.place(n, this.focus, this.distanceFor(e), a, i), n.lookAt(this.focus), n.updateMatrixWorld(!0);
	}
}, ot = Math.PI / 180, st = 100, ct = class {
	group = new d();
	ambient;
	sun;
	cameraLight;
	onUnlitChange;
	g = {
		enabled: !0,
		ambient: .7,
		directional: .45
	};
	c = {
		enabled: !1,
		intensity: .6,
		yaw: 0,
		pitch: 0
	};
	shading = "auto";
	isUnlit = !1;
	scale;
	euler = new c(0, 0, 0, "YXZ");
	vec = new A();
	quat = new x();
	constructor(t = Math.PI, n = {}) {
		this.scale = t, this.ambient = new e(16777215, 0), this.sun = new s(16777215, 0), this.sun.position.set(20, 40, 30), this.cameraLight = new s(16777215, 0), this.group.add(this.ambient, this.sun, this.cameraLight, this.cameraLight.target), this.assign(this.g, n.global, !0), this.assign(this.c, n.camera, !1), n.shading && (this.shading = n.shading), this.apply(!1);
	}
	get unlit() {
		return this.isUnlit;
	}
	get directionalLights() {
		return +!!this.sun.visible + +!!this.cameraLight.visible;
	}
	setGlobal(e) {
		this.assign(this.g, e, !0), this.apply(!0);
	}
	setCamera(e) {
		this.assign(this.c, e, !1), this.apply(!0);
	}
	setShading(e) {
		this.shading = e, this.apply(!0);
	}
	getState() {
		return {
			global: { ...this.g },
			camera: { ...this.c },
			shading: this.shading,
			unlit: this.isUnlit,
			directionalLights: this.directionalLights
		};
	}
	update(e, t) {
		this.cameraLight.visible && (this.euler.set(-this.c.pitch * ot, this.c.yaw * ot, 0, "YXZ"), e.getWorldQuaternion(this.quat), this.vec.set(0, 0, 1).applyEuler(this.euler).applyQuaternion(this.quat).multiplyScalar(st), this.cameraLight.target.position.copy(t), this.cameraLight.position.copy(t).add(this.vec));
	}
	assign(e, t, n) {
		if (t !== void 0) {
			if (typeof t == "boolean") e.enabled = t;
			else {
				for (let n of [
					"enabled",
					"ambient",
					"directional",
					"intensity",
					"yaw",
					"pitch"
				]) {
					let r = t[n];
					(n === "enabled" ? typeof r == "boolean" : typeof r == "number" && Number.isFinite(r)) && n in e && (e[n] = r);
				}
				t.color !== void 0 && (n ? (this.ambient.color.set(t.color), this.sun.color.set(t.color)) : this.cameraLight.color.set(t.color)), n && "position" in t && t.position && this.sun.position.set(...t.position);
			}
		}
	}
	apply(e) {
		let t = this.g, n = this.c, r = this.shading !== "unlit";
		this.ambient.intensity = t.ambient * this.scale, this.sun.intensity = t.directional * this.scale, this.cameraLight.intensity = n.intensity * this.scale, this.ambient.visible = r && t.enabled && t.ambient > 0, this.sun.visible = r && t.enabled && t.directional > 0, this.cameraLight.visible = r && n.enabled && n.intensity > 0;
		let i = this.shading === "unlit" || this.shading === "auto" && !(t.enabled || n.enabled);
		i !== this.isUnlit && (this.isUnlit = i, e && this.onUnlitChange?.(i));
	}
}, lt = class {
	skin;
	rig;
	controller;
	token = 0;
	constructor(e, t, n) {
		this.skin = e, this.rig = t, this.controller = n;
	}
	async set(e, t = {}) {
		let n = ++this.token, r = e == null ? this.skin.paintDefault() : await this.skin.load(e);
		return n === this.token && (this.rig.refreshArms(), t.resetAnimation && this.controller.restart({ transition: t.transition })), r;
	}
	cancel() {
		this.token++;
	}
}, ut = class {
	scene = new C();
	renderer;
	cameraController;
	camera;
	skin;
	capeTexture;
	rig;
	controller;
	skinSwitcher;
	capeSwitcher;
	onFrame;
	onCameraChange;
	paused = !1;
	container;
	lightRig;
	gridHelper;
	shadowMesh;
	shadowEnabled = !0;
	helpers = [];
	showBones = !1;
	ctl = {
		rotate: !0,
		zoom: !1,
		pan: !1,
		resetOnDoubleClick: !1
	};
	rotator = new qe();
	autoRotateExplicit = !1;
	controlsAutoRotate;
	raf = 0;
	last = 0;
	visible = !0;
	disposed = !1;
	skinToken = 0;
	resizeObserver;
	intersectionObserver;
	constructor(e, t = {}) {
		this.container = e, this.renderer = new ee({
			antialias: t.antialias ?? !0,
			alpha: !0,
			preserveDrawingBuffer: !1
		}), this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.maxPixelRatio ?? 2));
		let n = this.renderer.domElement;
		n.style.display = "block", n.style.width = "100%", n.style.height = "100%", e.appendChild(n), this.cameraController = new at(n, t.camera), this.camera = this.cameraController.camera, this.cameraController.onUserChange = () => {
			this.rotator.interact(), this.emitCamera();
		}, this.controls.addEventListener("start", this.onControlsStart), this.controls.addEventListener("end", this.onControlsEnd);
		let r = "useLegacyLights" in this.renderer && this.renderer.useLegacyLights ? 1 : Math.PI, i = t.lights ?? {}, o = typeof t.globalLight == "boolean" ? {
			enabled: t.globalLight,
			...i
		} : {
			...i,
			...t.globalLight
		};
		this.lightRig = new ct(r, {
			global: o,
			camera: t.cameraLight,
			shading: t.shading
		}), this.scene.add(this.lightRig.group), this.gridHelper = new u(80, 20, 8952234, 8952234);
		let s = this.gridHelper.material;
		s.transparent = !0, s.opacity = .25, this.gridHelper.visible = !1, this.scene.add(this.gridHelper), this.shadowMesh = new g(new a(9, 24), new _({
			color: 0,
			transparent: !0,
			opacity: .18,
			depthWrite: !1
		})), this.shadowMesh.rotation.x = -Math.PI / 2, this.shadowMesh.position.y = .05, this.scene.add(this.shadowMesh), this.skin = new De({
			maxSize: this.renderer.capabilities.maxTextureSize,
			filter: t.skinFilter
		}), this.capeTexture = new V({
			maxSize: this.renderer.capabilities.maxTextureSize,
			filter: t.skinFilter
		}), this.rig = new Ge(this.skin, {
			capeTexture: this.capeTexture,
			capePhysics: t.capePhysics,
			armModel: t.armModel,
			showOverlay: t.showOverlay,
			blendWidth: t.blendWidth,
			partOffsets: t.partOffsets,
			partRotations: t.partRotations,
			wireframe: t.wireframe,
			unlit: this.lightRig.unlit
		}), this.lightRig.onUnlitChange = (e) => this.rig.setUnlit(e), this.rig.onRebuild = () => this.rebuildHelpers(), this.scene.add(this.rig.object), this.controller = new we(this.rig), this.skinSwitcher = new lt(this.skin, this.rig, this.controller), this.capeSwitcher = new ke(this.capeTexture, this.rig, this.controller), t.animations && (this.controller.registry = t.animations), this.controller.speed = t.animationSpeed ?? 1, this.controller.intensity = t.intensity ?? 1, this.controller.transition = t.transition ?? .25, this.controller.override = t.pose, this.controller.play(t.animation === void 0 ? "idle" : t.animation, { transition: 0 }), this.controller.getCameraState = () => this.cameraController.getState(), this.paused = t.paused ?? !1, this.onFrame = t.onFrame, this.onCameraChange = t.onCameraChange, this.setBackground(t.background ?? null), this.setGrid(t.grid ?? !1), this.setShadow(t.shadow ?? !0), this.setShowBones(t.showBones ?? !1), this.setControls(t.controls), t.autoRotate !== void 0 && this.setAutoRotate(t.autoRotate), n.addEventListener("dblclick", this.onDoubleClick), n.addEventListener("pointerenter", this.onPointerEnter), n.addEventListener("pointerleave", this.onPointerLeave), this.resizeObserver = new ResizeObserver(() => this.resize()), this.resizeObserver.observe(e), typeof IntersectionObserver < "u" && (this.intersectionObserver = new IntersectionObserver((e) => {
			this.visible = e[e.length - 1]?.isIntersecting ?? !0;
		}), this.intersectionObserver.observe(e)), this.resize(), t.skin && this.setSkin(t.skin).catch(() => {}), t.cape && this.setCape(t.cape).catch(() => {}), this.last = performance.now(), this.raf = requestAnimationFrame(this.tick);
	}
	setSkin(e, t) {
		return this.skinSwitcher.set(e, t);
	}
	setSkinFilter(e) {
		this.skin.setFilter(e), this.capeTexture.setFilter(e);
	}
	async setCape(e, t) {
		let n = await this.capeSwitcher.set(e, t);
		return this.showBones && this.rebuildHelpers(), n;
	}
	setCapePhysics(e) {
		this.rig.setCapePhysics(e);
	}
	play(e, t) {
		this.controller.play(e, t);
	}
	setPose(e) {
		this.controller.override = e;
	}
	setBackground(e) {
		e ? this.renderer.setClearColor(new o(e), 1) : this.renderer.setClearColor(0, 0);
	}
	setGlobalLight(e) {
		this.lightRig.setGlobal(e);
	}
	setCameraLight(e) {
		this.lightRig.setCamera(e);
	}
	setShading(e) {
		this.lightRig.setShading(e);
	}
	getLightState() {
		return this.lightRig.getState();
	}
	setLights(e) {
		e && this.lightRig.setGlobal(e);
	}
	setGrid(e) {
		this.gridHelper.visible = e;
	}
	setShadow(e) {
		this.shadowEnabled = e, this.shadowMesh.visible = e;
	}
	setShowBones(e) {
		this.showBones = e, this.rebuildHelpers();
	}
	get controls() {
		return this.cameraController.controls;
	}
	setCamera(e, t) {
		this.cameraController.set(e, t), this.emitCamera(t);
	}
	setZoom(e, t) {
		this.cameraController.setZoom(e, t), this.emitCamera(t);
	}
	zoomBy(e, t) {
		this.cameraController.zoomBy(e, t), this.emitCamera(t);
	}
	getZoom() {
		return this.cameraController.getZoom();
	}
	setFov(e, t) {
		this.cameraController.setFov(e, t), this.emitCamera(t);
	}
	getFov() {
		return this.cameraController.getFov();
	}
	resetCamera(e) {
		let t = this.cameraController.reset(e);
		return this.emitCamera(e), t;
	}
	animateCamera(e, t) {
		let n = this.cameraController.animateTo(e, t);
		return this.emitCamera(t), n;
	}
	zoomTo(e, t) {
		return this.animateCamera({ zoom: e }, t);
	}
	fovTo(e, t) {
		return this.animateCamera({ fov: e }, t);
	}
	stopCameraAnimation() {
		this.cameraController.stopAnimations();
	}
	getCameraState() {
		return this.cameraController.getState();
	}
	setControls(e) {
		let t = e === !1 ? {
			rotate: !1,
			zoom: !1,
			pan: !1
		} : e === !0 || e === void 0 ? {} : e;
		this.ctl = {
			rotate: t.rotate ?? !0,
			zoom: t.zoom ?? !1,
			pan: t.pan ?? !1,
			resetOnDoubleClick: t.resetOnDoubleClick ?? !1
		}, this.cameraController.configureControls(t), this.controlsAutoRotate = e && typeof e == "object" ? e.autoRotate : void 0, this.autoRotateExplicit || this.rotator.set(this.controlsAutoRotate ?? !1);
		let n = this.renderer.domElement;
		n.style.touchAction = this.ctl.rotate || this.ctl.zoom || this.ctl.pan ? "none" : "auto", n.style.cursor = this.idleCursor();
	}
	setAutoRotate(e) {
		this.autoRotateExplicit = e !== void 0, this.rotator.set(e === void 0 ? this.controlsAutoRotate ?? !1 : e);
	}
	startAutoRotate() {
		this.autoRotateExplicit = !0, this.rotator.start();
	}
	stopAutoRotate() {
		this.autoRotateExplicit = !0, this.rotator.stop();
	}
	toggleAutoRotate() {
		return this.autoRotateExplicit = !0, this.rotator.toggle();
	}
	isAutoRotating() {
		return this.rotator.active;
	}
	getAutoRotate() {
		let e = this.rotator;
		return {
			enabled: e.enabled,
			speed: e.speed,
			resumeDelay: e.resumeDelay,
			ramp: e.ramp,
			pauseOnHover: e.pauseOnHover
		};
	}
	screenshot(e = "image/png", t) {
		return this.renderer.render(this.scene, this.camera), this.renderer.domElement.toDataURL(e, t);
	}
	dispose() {
		if (this.disposed) return;
		this.disposed = !0, cancelAnimationFrame(this.raf), this.skinSwitcher.cancel(), this.capeSwitcher.cancel(), this.controls.removeEventListener("start", this.onControlsStart), this.controls.removeEventListener("end", this.onControlsEnd), this.cameraController.dispose(), this.resizeObserver.disconnect(), this.intersectionObserver?.disconnect();
		let e = this.renderer.domElement;
		e.removeEventListener("dblclick", this.onDoubleClick), e.removeEventListener("pointerenter", this.onPointerEnter), e.removeEventListener("pointerleave", this.onPointerLeave), this.clearHelpers(), this.rig.dispose(), this.skin.dispose(), this.capeTexture.dispose(), this.gridHelper.geometry.dispose(), this.gridHelper.material.dispose(), this.shadowMesh.geometry.dispose(), this.shadowMesh.material.dispose(), this.renderer.dispose(), this.renderer.forceContextLoss(), e.parentNode?.removeChild(e);
	}
	emitCamera(e) {
		e?.silent || this.onCameraChange?.(this.cameraController.getState());
	}
	clearHelpers() {
		this.helpers.forEach((e) => {
			this.scene.remove(e), e.geometry.dispose(), e.material.dispose();
		}), this.helpers = [];
	}
	rebuildHelpers() {
		if (this.clearHelpers(), !this.showBones) return;
		this.rig.object.updateMatrixWorld(!0);
		let e = Object.values(this.rig.limbs).map((e) => e.holder);
		this.rig.capeVisible && e.push(this.rig.cape.holder);
		for (let t of e) {
			let e = new T(t), n = e.material;
			n.depthTest = !1, e.renderOrder = 10, this.scene.add(e), this.helpers.push(e);
		}
	}
	resize() {
		let e = this.container.clientWidth, t = this.container.clientHeight;
		e !== 0 && t !== 0 && (this.renderer.setSize(e, t, !1), this.cameraController.setAspect(e / t));
	}
	tick = () => {
		if (this.disposed) return;
		this.raf = requestAnimationFrame(this.tick);
		let e = performance.now(), t = Math.min((e - this.last) / 1e3, .1);
		if (this.last = e, !this.visible) return;
		let n = this.controller.update(t, this.paused);
		if (this.rig.applyPose(n, t), this.shadowEnabled) {
			let e = Math.max(0, n.position.y);
			this.shadowMesh.scale.setScalar(Math.max(.4, 1 - e * .02));
		}
		let r = this.rotator.step(t, this.cameraController.isAnimating);
		r !== 0 && this.cameraController.spin(r), this.cameraController.update(t, n.camera), this.lightRig.update(this.camera, this.cameraController.focus), this.onFrame?.({
			delta: t,
			pose: n,
			viewer: this
		}), this.renderer.render(this.scene, this.camera);
	};
	idleCursor() {
		return this.ctl.rotate || this.ctl.pan ? "grab" : "default";
	}
	onControlsStart = () => {
		this.renderer.domElement.style.cursor = "grabbing", this.rotator.setHold(!0), this.rotator.interact();
	};
	onControlsEnd = () => {
		this.rotator.setHold(!1), this.rotator.interact(), this.renderer.domElement.style.cursor = this.idleCursor();
	};
	onPointerEnter = (e) => {
		e.pointerType !== "touch" && this.rotator.setHover(!0);
	};
	onPointerLeave = (e) => {
		e.pointerType !== "touch" && this.rotator.setHover(!1);
	};
	onDoubleClick = () => {
		this.ctl.resetOnDoubleClick && (this.cameraController.reset(), this.rotator.interact(), this.emitCamera());
	};
};
//#endregion
export { fe as A, ae as B, me as C, Se as D, le as E, he as F, F as H, ve as I, oe as L, z as M, ge as N, ue as O, ye as P, I as R, Ce as S, de as T, N as U, re as V, P as W, V as _, Xe as a, be as b, Qe as c, Ge as d, Z as f, ke as g, Ie as h, at as i, _e as j, R as k, Ze as l, Le as m, lt as n, Ye as o, Ae as p, ct as r, Je as s, ut as t, qe as u, De as v, pe as w, xe as x, we as y, ie as z };
