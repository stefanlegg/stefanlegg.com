/**
 * Konami Code Easter Egg - Touch Controls
 * A thumbstick that appears under the left thumb, and a fire button that takes
 * the whole right half of the screen. Both are drawn on the game canvas.
 */

const STICK_RADIUS = 52;
const DEAD_ZONE = 8;
/** Push further than this fraction of the stick to move as well as turn. */
const THRUST_START = 0.45;
const FIRE_RADIUS = 38;

export interface StickReading {
	angle: number;
	/** 0 only turns the ship, 1 is full power. */
	thrust: number;
}

export function readStick(dx: number, dy: number): StickReading | null {
	const distance = Math.hypot(dx, dy);
	if (distance < DEAD_ZONE) return null;
	const push = Math.min(1, distance / STICK_RADIUS);
	return {
		angle: Math.atan2(dy, dx),
		thrust: Math.max(0, (push - THRUST_START) / (1 - THRUST_START)),
	};
}

/** Turn towards an angle the short way round, by at most `step`. */
export function turnTowards(from: number, to: number, step: number): number {
	const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
	return from + Math.max(-step, Math.min(step, difference));
}

export function createTouchControls(surface: HTMLElement) {
	const controller = new AbortController();
	const options = { signal: controller.signal };
	let stick: { id: number; baseX: number; baseY: number; x: number; y: number } | null = null;
	const firing = new Set<number>();
	let pressed = false;
	let used = false;

	surface.addEventListener(
		"pointerdown",
		(event) => {
			event.preventDefault();
			const { pointerId: id, clientX: x, clientY: y } = event;
			if (!stick && x < window.innerWidth / 2) {
				stick = { id, baseX: x, baseY: y, x, y };
				used = true;
			} else {
				firing.add(id);
				pressed = true;
			}
		},
		options,
	);
	window.addEventListener(
		"pointermove",
		({ pointerId, clientX, clientY }) => {
			if (stick?.id !== pointerId) return;
			stick.x = clientX;
			stick.y = clientY;
			// Drag the base along, so reversing never means travelling back to it.
			const dx = clientX - stick.baseX;
			const dy = clientY - stick.baseY;
			const excess = 1 - STICK_RADIUS / Math.hypot(dx, dy);
			if (excess > 0) {
				stick.baseX += dx * excess;
				stick.baseY += dy * excess;
			}
		},
		options,
	);
	const release = ({ pointerId }: PointerEvent) => {
		if (stick?.id === pointerId) stick = null;
		firing.delete(pointerId);
	};
	window.addEventListener("pointerup", release, options);
	window.addEventListener("pointercancel", release, options);
	// A long press would otherwise open a menu mid-fight.
	surface.addEventListener("contextmenu", (event) => event.preventDefault(), options);

	function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) {
		ctx.beginPath();
		ctx.arc(x, y, r, 0, Math.PI * 2);
		ctx.fillStyle = `rgba(160, 128, 196, ${alpha * 0.35})`;
		ctx.fill();
		ctx.strokeStyle = `rgba(208, 216, 234, ${alpha})`;
		ctx.lineWidth = 1.5;
		ctx.stroke();
	}

	return {
		get stick() {
			return stick && readStick(stick.x - stick.baseX, stick.y - stick.baseY);
		},
		get firing() {
			return firing.size > 0;
		},
		/** True once per press, even if the finger has already lifted. */
		takePress() {
			const was = pressed;
			pressed = false;
			return was;
		},
		draw(ctx: CanvasRenderingContext2D, width: number, height: number, bombReady: boolean) {
			ctx.save();
			ctx.font = "12px monospace";
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			const restX = 24 + STICK_RADIUS;
			const restY = height - 32 - STICK_RADIUS;
			circle(ctx, stick?.baseX ?? restX, stick?.baseY ?? restY, STICK_RADIUS, stick ? 0.35 : 0.25);
			circle(ctx, stick?.x ?? restX, stick?.y ?? restY, 22, stick ? 0.7 : 0.4);
			ctx.fillStyle = "rgba(208, 216, 234, 0.8)";
			if (!used) ctx.fillText("FLY", restX, restY);

			const fireX = width - 32 - FIRE_RADIUS;
			circle(ctx, fireX, restY, FIRE_RADIUS, firing.size > 0 || bombReady ? 0.8 : 0.4);
			ctx.fillStyle = "rgba(235, 230, 245, 0.9)";
			ctx.fillText(bombReady ? "BOMB" : "FIRE", fireX, restY);
			ctx.restore();
		},
		dispose() {
			controller.abort();
		},
	};
}

export type TouchControls = ReturnType<typeof createTouchControls>;
