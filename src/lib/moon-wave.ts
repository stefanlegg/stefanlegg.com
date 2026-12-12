// Dev-only effects share the starfield's clock, coordinates and existing animation loop.
type Point = { x: number; y: number };
type Star = Point & { r: number };
type Origin = Point & { radius: number };
export type WaveMode = "pulse" | "echo" | "trace" | "relay";

let wave:
	| {
			mode: WaveMode;
			source: Origin;
			start: number;
			reply?: Origin;
			links?: [Star, Star][];
	  }
	| undefined;

function center(element: Element): Origin {
	const { left, top, width, height } = element.getBoundingClientRect();
	return { x: left + width / 2, y: top + height / 2, radius: width / 2 };
}

export function emitWave(moon: Element, mode: WaveMode) {
	wave = { mode, source: center(moon), start: performance.now() };
}

export function stopWave() {
	wave = undefined;
}

// One short connection per star towards the outside keeps the sky legible.
function connections(stars: Star[], source: Origin) {
	const links: [Star, Star][] = [];
	const sorted = [...stars].sort(
		(a, b) =>
			Math.hypot(a.x - source.x, a.y - source.y) - Math.hypot(b.x - source.x, b.y - source.y),
	);
	for (const [i, a] of sorted.entries()) {
		let nearest: Star | undefined;
		let limit = 104;
		for (let j = i + 1; j < sorted.length; j++) {
			const b = sorted[j];
			const distance = Math.hypot(a.x - b.x, a.y - b.y);
			if (distance < limit) {
				limit = distance;
				nearest = b;
			}
		}
		if (nearest) links.push([a, nearest]);
	}
	return links;
}

function ring(
	ctx: CanvasRenderingContext2D,
	origin: Origin,
	radius: number,
	intensity: number,
	warm = false,
) {
	const { x, y } = origin;
	const band = ctx.createRadialGradient(x, y, Math.max(0, radius - 110), x, y, radius);
	band.addColorStop(0, "transparent");
	band.addColorStop(0.94, warm ? "#ffb45824" : "#ac88ff24");
	band.addColorStop(0.99, warm ? "#ffdda6ad" : "#e2cfffad");
	band.addColorStop(1, "transparent");
	ctx.globalAlpha = intensity;
	ctx.fillStyle = band;
	ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
}

export function drawWave(
	ctx: CanvasRenderingContext2D,
	stars: Star[],
	now: number,
	px: number,
	py: number,
) {
	if (!wave) return;
	const { source, mode, start } = wave;
	const ms = Math.max(0, now - start);
	const duration = mode === "trace" ? 3400 : mode === "pulse" ? 1800 : 2450;
	if (ms >= duration) {
		stopWave();
		return;
	}
	const reach = Math.hypot(ctx.canvas.width, ctx.canvas.height) * 0.85;
	const t = Math.min(1, ms / 1800);
	const radius = source.radius + reach * (1 - (1 - t) ** 2);
	ctx.save();
	if (t < 1) ring(ctx, source, radius, 1 - t);
	if (mode === "relay" && ms > 400) {
		if (!wave.reply) {
			const satellite = document.querySelector(".sky .craft");
			if (satellite) wave.reply = center(satellite);
		}
		if (wave.reply) {
			const u = (ms - 400) / 2050;
			ring(ctx, wave.reply, wave.reply.radius + reach * (1 - (1 - u) ** 2), 0.82 * (1 - u), true);
		}
	}
	if (mode === "trace") {
		wave.links ??= connections(stars, source);
		ctx.strokeStyle = "#cfb5ff";
		ctx.lineWidth = 0.85;
		for (const [a, b] of wave.links) {
			const behind = radius - Math.hypot(b.x - source.x, b.y - source.y);
			if (behind <= 0) continue;
			const length = Math.min(1, behind / 125);
			ctx.globalAlpha = 0.38 * length * Math.min(1, (duration - ms) / 1700);
			ctx.beginPath();
			ctx.moveTo(a.x + px, a.y + py);
			ctx.lineTo(a.x + px + (b.x - a.x) * length, b.y + py + (b.y - a.y) * length);
			ctx.stroke();
		}
	}
	ctx.restore();
	return { source, radius, mode, t, ms, reach };
}

export function reactToWave(
	ctx: CanvasRenderingContext2D,
	front: NonNullable<ReturnType<typeof drawWave>>,
	x: number,
	y: number,
	size: number,
) {
	const { source, radius, mode, t, ms, reach } = front;
	const dx = x - source.x;
	const dy = y - source.y;
	const distance = Math.hypot(dx, dy) || 1;
	const spark = Math.exp(-(((distance - radius + 55) / 85) ** 2)) * Math.min(1, (1 - t) * 4);
	const push = ((mode === "trace" || mode === "echo" ? 4 : 36) * spark) / distance;
	if (
		mode === "echo" &&
		size > 1.2 &&
		distance > source.radius &&
		distance < source.radius + reach
	) {
		// Invert the expanding front's easing to find when this star was touched.
		const arrival = 1800 * (1 - Math.sqrt(1 - (distance - source.radius) / reach));
		const age = (ms - arrival) / 820;
		if (age > 0 && age < 1) {
			ctx.beginPath();
			ctx.arc(x, y, 4 + size * 28 * (1 - (1 - age) ** 2), 0, Math.PI * 2);
			ctx.strokeStyle = `rgba(197,175,255,${0.75 * (1 - age) ** 2 * Math.min(1, (2450 - ms) / 500)})`;
			ctx.stroke();
		}
	}
	return { x: x + dx * push, y: y + dy * push, spark };
}
