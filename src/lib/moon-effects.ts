import { emitWave, stopWave, type WaveMode } from "./moon-wave";
// Development-only comparison of moon interactions. All art uses a unit moon radius.
const tau = 2 * Math.PI;
const random = Math.random;

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
	const light = ctx.createRadialGradient(x, y, 0, x, y, r);
	light.addColorStop(0, color);
	light.addColorStop(1, "transparent");
	ctx.fillStyle = light;
	ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function galaxy(ctx: CanvasRenderingContext2D) {
	// Start in a sphere. Wind into two trailing arms and a denser central bulge.
	const clouds = document.createElement("canvas");
	clouds.width = clouds.height = 800;
	const haze = clouds.getContext("2d")!;
	haze.setTransform(200, 0, 0, 200, 400, 400);
	haze.globalCompositeOperation = "lighter";
	for (let i = 0; i < 880; i++) {
		const r = 0.08 + random() * 0.92;
		const angle = (i % 2) * Math.PI + 6 * r + 3.2 + (random() - 0.5) * 0.33;
		const d = 1.58 * r;
		haze.globalAlpha = 0.85 - r * 0.6;
		glow(
			haze,
			Math.cos(angle) * d,
			Math.sin(angle) * d,
			0.04 + random() * 0.2,
			i % 3 === 0 ? "#f791d31a" : "#7a8fff19",
		);
	}
	const dust = Array.from({ length: 4600 }, (_, i) => {
		const r = random() ** 1.4;
		const cloud = random() + random() + random() - 1.5;
		return {
			start: Math.sqrt(random()),
			angle: random() * tau,
			end: r * 1.58,
			arm: i % 6 === 0 ? random() * tau : (i % 2) * Math.PI + 6 * r + cloud * (0.35 + 0.25 * r),
			height: cloud * (0.07 + 0.14 * (1 - r)),
			size: 0.004 + random() ** 6 * 0.017,
			color: ["#a897ff", "#c389e3", "#839fff", "#ffe4cf", "#ffffff"][i % 5],
		};
	});
	return (progress: number) => {
		ctx.clearRect(-2, -2, 4, 4);
		ctx.save();
		ctx.globalCompositeOperation = "lighter";
		ctx.rotate(-0.46);
		ctx.scale(1, 1 - 0.33 * progress);
		ctx.globalAlpha = progress ** 6;
		ctx.drawImage(clouds, -2, -2, 4, 4);
		ctx.globalAlpha = 1;
		glow(ctx, 0, 0, 1.52, "#45306966");
		glow(ctx, 0, 0, 0.57, "#da90e7aa");
		glow(ctx, 0, 0, 0.18, "#ffddaeee");
		for (const p of dust) {
			const angle = p.angle * (1 - progress) + p.arm * progress + 3.2 * progress;
			const radius = p.start * (1 - progress) + p.end * progress;
			const x = Math.cos(angle) * radius;
			const y = Math.sin(angle) * radius + p.height;
			ctx.globalAlpha = 0.82 - p.end * 0.26;
			ctx.fillStyle = p.color;
			ctx.fillRect(x, y, p.size, p.size);
		}
		ctx.restore();
	};
}

// Keep the same settlements through dusk, dawn, and interrupted transitions.
function nightfall(ctx: CanvasRenderingContext2D) {
	const lights: { x: number; y: number; size: number; color: string; start: number }[] = [];
	const cities = [
		[-0.48, 0.12],
		[-0.66, -0.4],
		[0.06, -0.23],
		[0.31, -0.52],
		[0.5, 0.04],
		[0.67, 0.51],
		[-0.17, 0.62],
	];
	const smooth = (t: number) => {
		const f = Math.max(0, Math.min(1, t));
		return f * f * (3 - 2 * f);
	};
	// The shadow travels from the lower right towards the sunlit rim.
	const dusk = (x: number, y: number) => 0.52 - 0.23 * x - 0.13 * y;
	function road(
		x: number,
		y: number,
		heading: number,
		length: number,
		depth: number,
		start: number,
	) {
		for (let i = 0; i < length; i++) {
			heading += (random() - 0.5) * 0.68;
			x += 0.014 * Math.cos(heading);
			y += 0.014 * Math.sin(heading);
			if (x * x + y * y > 0.97) return;
			if (depth && random() < 0.07)
				road(x, y, heading + (random() < 0.5 ? 1 : -1), length * 0.45, depth - 1, start + 0.025);
			if (random() > 0.8) continue;
			lights.push({
				x: x + random() * 0.012,
				y: y + random() * 0.012,
				size: 0.003 + random() ** 3 * 0.009,
				color: random() > 0.75 ? "#fff0be" : "#ff9834bb",
				start: Math.min(0.94, start + 0.003 * i + random() * 0.04),
			});
		}
	}
	for (const [x, y] of cities) {
		for (let i = 0; i < 6; i++)
			road(x, y, (i * tau) / 6, 14 + random() * 22, 2, dusk(x, y) + 0.085 * random());
	}
	const atmosphere = ctx.createRadialGradient(0.1, 0.12, 0.52, 0.1, 0.12, 1.17);
	atmosphere.addColorStop(0, "#06112a33");
	atmosphere.addColorStop(0.72, "#24509555");
	atmosphere.addColorStop(0.94, "#619fffc9");
	atmosphere.addColorStop(1, "#f0fcff");
	return (level: number) => {
		ctx.clearRect(-2, -2, 4, 4);
		if (level === 0) return;
		ctx.save();
		ctx.beginPath();
		ctx.arc(0, 0, 1, 0, tau);
		ctx.clip();
		const edge = 1.95 - level * 3.9;
		const shadow = ctx.createLinearGradient(
			edge + 0.8,
			(edge + 0.8) * 0.55,
			edge - 0.8,
			(edge - 0.8) * 0.55,
		);
		shadow.addColorStop(0, "#060916cf");
		shadow.addColorStop(1, "#06091600");
		ctx.fillStyle = shadow;
		ctx.fill();
		ctx.globalAlpha = smooth(level);
		ctx.fillStyle = atmosphere;
		ctx.fill();
		ctx.globalCompositeOperation = "lighter";
		for (const [x, y] of cities) {
			ctx.globalAlpha = smooth((level - dusk(x, y) + 0.05) / 0.16);
			glow(ctx, x, y, 0.14, "#ffa83d72");
		}
		for (const light of lights) {
			if (level <= light.start) continue;
			ctx.globalAlpha = smooth((level - light.start) / 0.055);
			ctx.fillStyle = light.color;
			ctx.fillRect(light.x, light.y, light.size, light.size);
			if (light.size > 0.009) glow(ctx, light.x, light.y, 0.035, "#ff872532");
		}
		ctx.restore();
	};
}

const titles = {
	echo: "Send a pulse that echoes from bright stars",
	trace: "Reveal constellations with a pulse",
	relay: "Signal the satellite to switch between night and day",
	spiral: "Scatter the moon into a spiral galaxy",
	nightfall: "Light up the night side of the moon",
	pulse: "Send a pulse through the stars",
	original: "Eclipse the moon to reveal Stefan’s constellation",
};
type Effect = keyof typeof titles;

export function setupMoon(moon: HTMLButtonElement) {
	const picker = document.querySelector<HTMLElement>("#moon-experiments");
	if (!picker) return;
	const options = picker.querySelectorAll<HTMLButtonElement>("button");
	const art = document.createElement("canvas");
	const context = art.getContext("2d");
	if (!context) return;
	const ctx = context;
	art.className = "moon-art";
	art.width = art.height = 800;
	art.setAttribute("aria-hidden", "true");
	ctx.setTransform(200, 0, 0, 200, 400, 400);
	moon.append(art);
	const motion = matchMedia("(prefers-reduced-motion: reduce)");
	const query = new URLSearchParams(location.search).get("moon");
	let effect: Effect = query && Object.hasOwn(titles, query) ? (query as Effect) : "relay";
	let frame = 0;
	let animation: Animation | undefined;
	let reply: Animation | undefined;
	let spiral: ReturnType<typeof galaxy> | undefined;
	let drawNight: ReturnType<typeof nightfall> | undefined;
	let level = 0;

	function stop() {
		cancelAnimationFrame(frame);
		animation?.cancel();
		reply?.cancel();
		stopWave();
	}

	function reset() {
		stop();
		level = 0;
		delete moon.dataset.scene;
		moon.style.removeProperty("--night");
		moon.setAttribute("aria-pressed", "false");
		moon.title = titles[effect];
		if ((effect === "pulse" || effect === "echo" || effect === "trace") && !motion.matches)
			moon.removeAttribute("aria-pressed");
	}

	function pulse(mode: WaveMode) {
		emitWave(moon, mode);
		if (mode === "relay") {
			reply = document
				.querySelector(".sky .craft")
				?.animate(
					[
						{ filter: "brightness(1.75)" },
						{ filter: "brightness(3) drop-shadow(0 0 6px #ffd398)", offset: 0.25 },
						{ filter: "brightness(1.75)" },
					],
					{ duration: 680, delay: 270 },
				);
		}
		animation = moon.animate(
			[
				{ filter: "brightness(1)" },
				{ filter: "brightness(1.55)", boxShadow: "0 0 34px #c5a1ff", offset: 0.12 },
				{ filter: "brightness(1)" },
			],
			{ duration: 1300, easing: "ease-out" },
		);
	}

	function toggleNight() {
		stop();
		const night = moon.getAttribute("aria-pressed") !== "true";
		moon.setAttribute("aria-pressed", String(night));
		moon.title = night ? "Restore moonlight" : titles[effect];
		moon.dataset.scene = "nightfall";
		const render = (drawNight ??= nightfall(ctx));
		if (effect === "relay" && !motion.matches) pulse("relay");
		const start = performance.now();
		const from = level;
		function advance(now: number) {
			const elapsed = Math.max(0, now - start);
			const step = motion.matches ? 1 : elapsed / (night ? 2450 : 2100);
			level = night ? Math.min(1, from + step) : Math.max(0, from - step);
			render(level);
			moon.style.setProperty("--night", String(level));
			if (level !== (night ? 1 : 0)) frame = requestAnimationFrame(advance);
			else if (!night) delete moon.dataset.scene;
		}
		advance(start);
	}

	function play() {
		if (effect === "nightfall" || effect === "relay") {
			toggleNight();
			return;
		}
		const restore = moon.getAttribute("aria-pressed") === "true";
		reset();
		if (restore) return;
		if (effect === "pulse" || effect === "echo" || effect === "trace") {
			ctx.clearRect(-2, -2, 4, 4);
			moon.dataset.scene = effect;
			if (!motion.matches) {
				pulse(effect);
				return;
			}
			ctx.strokeStyle = "#c1acff";
			ctx.lineWidth = 0.012;
			for (const r of [1.08, 1.24, 1.48]) {
				ctx.beginPath();
				ctx.arc(0, 0, r, 0, tau);
				ctx.stroke();
			}
		}
		moon.setAttribute("aria-pressed", "true");
		moon.title = "Restore moonlight";
		if (effect !== "spiral") return;
		moon.dataset.scene = effect;
		const draw = (spiral ??= galaxy(ctx));
		const start = performance.now();
		function animate(now: number) {
			const t = motion.matches ? 1 : Math.max(0, Math.min(1, (now - start) / 1550));
			draw(1 - (1 - t) ** 3);
			if (t < 1) frame = requestAnimationFrame(animate);
		}
		animate(start);
	}

	function select(next: Effect) {
		const keepNight =
			moon.dataset.scene === "nightfall" && (next === "nightfall" || next === "relay");
		effect = next;
		if (!keepNight) reset();
		moon.setAttribute("aria-label", titles[effect]);
		for (const option of options)
			option.setAttribute("aria-pressed", String(option.dataset.effect === effect));
	}

	select(effect);
	picker.hidden = false;
	moon.onclick = play;
	for (const option of options) {
		option.onclick = () => {
			const next = option.dataset.effect as Effect;
			if (effect !== next) select(next);
			play();
		};
	}
	document.addEventListener("astro:before-swap", stop, { once: true });
}
