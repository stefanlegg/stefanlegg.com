const tau = 2 * Math.PI;
const random = Math.random;

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
	const light = ctx.createRadialGradient(x, y, 0, x, y, r);
	light.addColorStop(0, color);
	light.addColorStop(1, "transparent");
	ctx.fillStyle = light;
	ctx.fillRect(x - r, y - r, r * 2, r * 2);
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
	// The first settlement responds almost immediately, then dusk moves northwest.
	const dusk = (x: number, y: number) => 0.4 - 0.38 * x - 0.2 * y;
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
		ctx.clearRect(-1, -1, 2, 2);
		if (level === 0) return;
		ctx.save();
		ctx.beginPath();
		ctx.arc(0, 0, 1, 0, tau);
		ctx.clip();
		const edge = 1.68 - level * 3.36;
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
		// Bring up the blue rim early, before the first streets light up.
		ctx.globalAlpha = level / (0.2 + 0.8 * level);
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

export function initNightfall(moon: HTMLButtonElement) {
	const canvas = moon.querySelector("canvas");
	const ctx = canvas?.getContext("2d");
	if (!canvas || !ctx) return;
	// Draw in moon radii, with the origin at the center of the disc.
	const radius = canvas.width / 2;
	ctx.setTransform(radius, 0, 0, radius, radius, radius);
	const motion = matchMedia("(prefers-reduced-motion: reduce)");
	const render = nightfall(ctx);
	let level = 0;
	let frame = 0;

	moon.disabled = false;
	moon.onclick = () => {
		cancelAnimationFrame(frame);
		const night = moon.getAttribute("aria-pressed") !== "true";
		moon.setAttribute("aria-pressed", String(night));
		moon.title = night ? "Restore moonlight" : "Light up the night side of the moon";
		const start = performance.now();
		const from = level;
		function advance(now: number) {
			const elapsed = Math.max(0, now - start);
			const step = motion.matches ? 1 : elapsed / (night ? 2450 : 2100);
			level = night ? Math.min(1, from + step) : Math.max(0, from - step);
			render(level);
			moon.classList.toggle("nightfall", level > 0);
			moon.style.setProperty("--night", String(level));
			if (level !== (night ? 1 : 0)) frame = requestAnimationFrame(advance);
		}
		advance(start);
	};
	document.addEventListener("astro:before-swap", () => cancelAnimationFrame(frame), { once: true });
}
