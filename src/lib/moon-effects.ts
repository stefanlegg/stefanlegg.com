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

function nightfall(ctx: CanvasRenderingContext2D) {
	ctx.clearRect(-2, -2, 4, 4);
	ctx.save();
	ctx.beginPath();
	ctx.arc(0, 0, 1, 0, tau);
	ctx.clip();
	const atmosphere = ctx.createRadialGradient(0.1, 0.12, 0.52, 0.1, 0.12, 1.17);
	atmosphere.addColorStop(0, "#06112a33");
	atmosphere.addColorStop(0.72, "#24509555");
	atmosphere.addColorStop(0.94, "#619fffc9");
	atmosphere.addColorStop(1, "#f0fcff");
	ctx.fillStyle = atmosphere;
	ctx.fill();
	ctx.globalCompositeOperation = "lighter";

	// Connect clusters of settlement lights with winding, branching roads.
	const road = (x: number, y: number, heading: number, length: number, depth: number) => {
		for (let i = 0; i < length; i++) {
			heading += (random() - 0.5) * 0.68;
			x += 0.014 * Math.cos(heading);
			y += 0.014 * Math.sin(heading);
			if (x * x + y * y > 0.97) return;
			if (depth && random() < 0.07)
				road(x, y, heading + (random() < 0.5 ? 1 : -1), length * 0.45, depth - 1);
			if (random() > 0.8) continue;
			const size = 0.003 + random() ** 3 * 0.009;
			ctx.fillStyle = random() > 0.75 ? "#fff0be" : "#ff9834bb";
			ctx.fillRect(x + random() * 0.012, y + random() * 0.012, size, size);
			if (size > 0.009) glow(ctx, x, y, 0.035, "#ff872532");
		}
	};
	for (const [x, y] of [
		[-0.48, 0.12],
		[-0.66, -0.4],
		[0.06, -0.23],
		[0.31, -0.52],
		[0.5, 0.04],
		[0.67, 0.51],
		[-0.17, 0.62],
	]) {
		glow(ctx, x, y, 0.14, "#ffa83d6b");
		for (let i = 0; i < 6; i++) road(x, y, (i * tau) / 6, 14 + random() * 22, 2);
	}
	ctx.restore();
}

const titles = {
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
	let effect: Effect = query && Object.hasOwn(titles, query) ? (query as Effect) : "spiral";
	let frame = 0;
	let animation: Animation | undefined;
	let spiral: ReturnType<typeof galaxy> | undefined;

	function reset() {
		cancelAnimationFrame(frame);
		animation?.cancel();
		delete moon.dataset.scene;
		moon.setAttribute("aria-pressed", "false");
		moon.setAttribute("aria-label", titles[effect]);
		moon.title = titles[effect];
		if (effect === "pulse" && !motion.matches) moon.removeAttribute("aria-pressed");
		for (const option of options)
			option.setAttribute("aria-pressed", String(option.dataset.effect === effect));
	}

	function play() {
		reset();
		if (effect === "pulse") {
			ctx.clearRect(-2, -2, 4, 4);
			const rect = moon.getBoundingClientRect();
			moon.dataset.scene = effect;
			if (motion.matches) {
				ctx.strokeStyle = "#c1acff";
				ctx.lineWidth = 0.012;
				for (const r of [1.08, 1.24, 1.48]) {
					ctx.beginPath();
					ctx.arc(0, 0, r, 0, tau);
					ctx.stroke();
				}
				moon.setAttribute("aria-pressed", "true");
				moon.title = "Restore moonlight";
				return;
			}
			animation = moon.animate(
				[
					{ filter: "brightness(1)" },
					{ filter: "brightness(1.55)", boxShadow: "0 0 34px #c5a1ff", offset: 0.12 },
					{ filter: "brightness(1)" },
				],
				{ duration: 1300, easing: "ease-out" },
			);
			document.dispatchEvent(
				new CustomEvent("moon-pulse", {
					detail: {
						x: rect.left + rect.width / 2,
						y: rect.top + rect.height / 2,
						radius: rect.width / 2,
					},
				}),
			);
			return;
		}
		moon.setAttribute("aria-pressed", "true");
		moon.title = "Restore moonlight";
		if (effect === "original") return;
		moon.dataset.scene = effect;
		if (effect === "nightfall") {
			nightfall(ctx);
			if (!motion.matches) {
				animation = art.animate(
					[{ clipPath: "circle(0% at 70% 62%)" }, { clipPath: "circle(52% at 70% 62%)" }],
					{ duration: 1350, easing: "cubic-bezier(.28,.5,.4,1)" },
				);
			}
			return;
		}
		const draw = (spiral ??= galaxy(ctx));
		const start = performance.now();
		function animate(now: number) {
			const t = motion.matches ? 1 : Math.max(0, Math.min(1, (now - start) / 1550));
			draw(1 - (1 - t) ** 3);
			if (t < 1) frame = requestAnimationFrame(animate);
		}
		animate(start);
	}

	reset();
	picker.hidden = false;
	moon.onclick = () => (moon.getAttribute("aria-pressed") === "true" ? reset() : play());
	for (const option of options) {
		option.onclick = () => {
			effect = option.dataset.effect as Effect;
			play();
		};
	}
	document.addEventListener(
		"astro:before-swap",
		() => {
			cancelAnimationFrame(frame);
			animation?.cancel();
		},
		{ once: true },
	);
}
