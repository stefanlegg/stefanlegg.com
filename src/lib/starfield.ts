let initialized = false;

export function initStarfield(c: HTMLCanvasElement): void {
	if (initialized) return;
	initialized = true;

	const context = c.getContext("2d");
	if (!context) return;
	const ctx = context;
	let w: number, h: number;

	function resize() {
		w = c.width = window.innerWidth;
		h = c.height = window.innerHeight;
	}
	resize();

	// Target density: ~250 stars at 1800x900 ≈ 0.000154 per px²
	const STAR_DENSITY = 250 / (1800 * 900);
	let stars: {
		x: number;
		y: number;
		r: number;
		a: number;
		baseA: number;
		s: number;
		phase: number;
	}[] = [];

	function generateStars() {
		const count = Math.round(STAR_DENSITY * w * h);
		stars = [];
		for (let i = 0; i < count; i++) {
			stars.push({
				x: Math.random() * w,
				y: Math.random() * h,
				r: Math.random() * 1.2 + 0.3,
				a: Math.random() * 0.6 + 0.2,
				baseA: Math.random() * 0.6 + 0.2,
				s: Math.random() * 0.004 + 0.001,
				phase: Math.random() * Math.PI * 2,
			});
		}
	}
	generateStars();

	const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

	function drawStatic() {
		ctx!.clearRect(0, 0, w, h);
		for (const s of stars) {
			ctx!.beginPath();
			ctx!.arc(s.x, s.y, s.r, 0, Math.PI * 2);
			ctx!.fillStyle = "rgba(208,216,234," + s.baseA + ")";
			ctx!.fill();
		}
	}

	window.addEventListener("resize", () => {
		const oldW = w;
		const oldH = h;
		resize();
		const sx = w / oldW;
		const sy = h / oldH;
		for (const s of stars) {
			s.x *= sx;
			s.y *= sy;
		}
		// Resizing clears the bitmap, and a hidden tab may not get another frame yet.
		drawStatic();
	});

	let mouseX = 0.5;
	let mouseY = 0.5;
	document.addEventListener("mousemove", (e) => {
		mouseX = e.clientX / window.innerWidth;
		mouseY = e.clientY / window.innerHeight;
	});

	class ShootingStar {
		x: number;
		y: number;
		vx: number;
		vy: number;
		life: number;
		maxLife: number;
		length: number;
		brightness: number;
		constructor(canvasW: number, canvasH: number) {
			this.x = Math.random() * canvasW;
			this.y = Math.random() * canvasH * 0.3;
			const angle = Math.PI * 0.2 + Math.random() * Math.PI * 0.3;
			const speed = 400 + Math.random() * 300;
			this.vx = Math.cos(angle) * speed;
			this.vy = Math.sin(angle) * speed;
			this.life = 0;
			this.maxLife = 0.5 + Math.random() * 0.5;
			this.length = 60 + Math.random() * 80;
			this.brightness = 0.6 + Math.random() * 0.4;
		}
		update(dt: number) {
			this.x += this.vx * dt;
			this.y += this.vy * dt;
			this.life += dt;
			return this.life < this.maxLife;
		}
		draw(drawCtx: CanvasRenderingContext2D) {
			const progress = this.life / this.maxLife;
			const alpha = this.brightness * (1 - progress * progress);
			if (alpha <= 0) return;
			const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
			const tailX = this.x - ((this.vx * this.length) / speed) * 0.15;
			const tailY = this.y - ((this.vy * this.length) / speed) * 0.15;
			const grad = drawCtx.createLinearGradient(tailX, tailY, this.x, this.y);
			grad.addColorStop(0, "rgba(200,210,240,0)");
			grad.addColorStop(0.7, "rgba(200,210,240," + alpha * 0.5 + ")");
			grad.addColorStop(1, "rgba(220,230,255," + alpha + ")");
			drawCtx.strokeStyle = grad;
			drawCtx.lineWidth = 1.5;
			drawCtx.beginPath();
			drawCtx.moveTo(tailX, tailY);
			drawCtx.lineTo(this.x, this.y);
			drawCtx.stroke();
			drawCtx.beginPath();
			drawCtx.arc(this.x, this.y, 1.5, 0, Math.PI * 2);
			drawCtx.fillStyle = "rgba(255,255,255," + alpha + ")";
			drawCtx.fill();
		}
	}

	class Satellite {
		x: number;
		y: number;
		vx: number;
		vy: number;
		phase: number;
		angle: number;
		variant: number;
		constructor(canvasW: number, canvasH: number) {
			const goRight = Math.random() > 0.5;
			this.x = goRight ? -20 : canvasW + 20;
			this.y = Math.random() * canvasH * 0.5;
			const dir = goRight
				? -0.1 + Math.random() * 0.2
				: Math.PI - 0.1 + Math.random() * 0.2;
			const speed = 40 + Math.random() * 40;
			this.vx = Math.cos(dir) * speed;
			this.vy = Math.sin(dir) * speed;
			this.angle = Math.atan2(this.vy, this.vx);
			this.phase = Math.random() * Math.PI * 2;
			this.variant = Math.floor(Math.random() * 3);
		}
		update(dt: number, canvasW: number, canvasH: number) {
			this.x += this.vx * dt;
			this.y += this.vy * dt;
			const margin = 40;
			return (
				this.x > -margin &&
				this.x < canvasW + margin &&
				this.y > -margin &&
				this.y < canvasH + margin
			);
		}
		draw(drawCtx: CanvasRenderingContext2D, now: number) {
			const pulse = 0.5 + 0.5 * Math.sin(now * 0.002 + this.phase);
			const alpha = 0.4 + pulse * 0.5;
			const col = "rgba(235,225,210," + alpha + ")";
			drawCtx.save();
			drawCtx.translate(this.x, this.y);
			drawCtx.rotate(this.angle);
			drawCtx.fillStyle = col;
			drawCtx.strokeStyle = col;
			drawCtx.lineWidth = 1;
			if (this.variant === 0) {
				// Variant A: box body + panel struts + panel tips
				drawCtx.fillRect(-2, -1.5, 4, 3);
				drawCtx.beginPath();
				drawCtx.moveTo(-2, 0);
				drawCtx.lineTo(-5, 0);
				drawCtx.moveTo(2, 0);
				drawCtx.lineTo(5, 0);
				drawCtx.stroke();
				drawCtx.fillRect(-6, -1, 2, 2);
				drawCtx.fillRect(4, -1, 2, 2);
			} else if (this.variant === 1) {
				// Variant B: H-shape (two tall panels + thin connecting strut)
				drawCtx.fillRect(-5, -2.5, 2, 5);
				drawCtx.fillRect(3, -2.5, 2, 5);
				drawCtx.beginPath();
				drawCtx.moveTo(-3, 0);
				drawCtx.lineTo(3, 0);
				drawCtx.stroke();
			} else {
				// Variant C: tiny rocket ship (steady body, flickering exhaust)
				const rocketCol = "rgba(235,225,210,0.8)";
				drawCtx.fillStyle = rocketCol;
				drawCtx.strokeStyle = rocketCol;
				// nose cone
				drawCtx.beginPath();
				drawCtx.moveTo(8, 0);
				drawCtx.lineTo(4, -2);
				drawCtx.lineTo(4, 2);
				drawCtx.closePath();
				drawCtx.fill();
				// body
				drawCtx.fillRect(-4, -1.5, 8, 3);
				// fins
				drawCtx.beginPath();
				drawCtx.moveTo(-4, -1.5);
				drawCtx.lineTo(-6, -4.5);
				drawCtx.lineTo(-1, -1.5);
				drawCtx.closePath();
				drawCtx.fill();
				drawCtx.beginPath();
				drawCtx.moveTo(-4, 1.5);
				drawCtx.lineTo(-6, 4.5);
				drawCtx.lineTo(-1, 1.5);
				drawCtx.closePath();
				drawCtx.fill();
				// exhaust flame (flickers with pulse)
				const flicker = 0.6 + pulse * 0.4;
				const flameLen = 5 + pulse * 5;
				drawCtx.beginPath();
				drawCtx.moveTo(-4, -1);
				drawCtx.lineTo(-4 - flameLen, 0);
				drawCtx.lineTo(-4, 1);
				drawCtx.closePath();
				drawCtx.fillStyle = "rgba(255,180,80," + 0.8 * flicker + ")";
				drawCtx.fill();
			}
			drawCtx.restore();
		}
	}

	class Debris {
		x: number;
		y: number;
		particles: {
			x: number;
			y: number;
			vx: number;
			vy: number;
			life: number;
		}[];
		textAlpha: number;
		textY: number;
		done: boolean;
		constructor(x: number, y: number) {
			this.x = x;
			this.y = y;
			this.textAlpha = 1;
			this.textY = y;
			this.done = false;
			this.particles = [];
			const count = 8 + Math.floor(Math.random() * 5);
			for (let i = 0; i < count; i++) {
				const angle = Math.random() * Math.PI * 2;
				const speed = 30 + Math.random() * 60;
				this.particles.push({
					x,
					y,
					vx: Math.cos(angle) * speed,
					vy: Math.sin(angle) * speed,
					life: 1,
				});
			}
		}
		update(dt: number) {
			let anyAlive = false;
			for (const p of this.particles) {
				if (p.life <= 0) continue;
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				p.vx *= 0.96;
				p.vy *= 0.96;
				p.life -= dt;
				if (p.life > 0) anyAlive = true;
			}
			this.textAlpha -= dt * 0.67;
			this.textY -= dt * 20;
			if (this.textAlpha > 0) anyAlive = true;
			this.done = !anyAlive;
			return !this.done;
		}
		draw(drawCtx: CanvasRenderingContext2D) {
			for (const p of this.particles) {
				if (p.life <= 0) continue;
				drawCtx.beginPath();
				drawCtx.arc(p.x, p.y, 1, 0, Math.PI * 2);
				drawCtx.fillStyle =
					"rgba(235,225,210," + Math.max(0, p.life) + ")";
				drawCtx.fill();
			}
			if (this.textAlpha > 0) {
				drawCtx.save();
				drawCtx.font =
					'11px ui-monospace, "JetBrains Mono", monospace';
				drawCtx.fillStyle =
					"rgba(235,225,210," + Math.max(0, this.textAlpha) + ")";
				drawCtx.textAlign = "center";
				drawCtx.fillText("oops", this.x, this.textY);
				drawCtx.restore();
			}
		}
	}

	const shootingStars: ShootingStar[] = [];
	let nextShootingStarTime = 2 + Math.random() * 3;
	const satellites: Satellite[] = [];
	const debrisList: Debris[] = [];
	let nextSatelliteTime = 20 + Math.random() * 30;
	let lastTime = performance.now();
	let animationId: number | null = null;

	let pulse: { x: number; y: number; radius: number; start: number } | undefined;
	if (import.meta.env.DEV) {
		document.addEventListener("moon-pulse", (event) => {
			pulse = { ...(event as CustomEvent).detail, start: performance.now() };
		});
		document.addEventListener("astro:before-swap", () => { pulse = undefined; });
	}

	document.addEventListener("click", (e: MouseEvent) => {
		const cx = e.clientX;
		const cy = e.clientY;
		for (let i = satellites.length - 1; i >= 0; i--) {
			const s = satellites[i];
			const dx = s.x - cx;
			const dy = s.y - cy;
			if (dx * dx + dy * dy < 15 * 15) {
				debrisList.push(new Debris(s.x, s.y));
				satellites.splice(i, 1);
				break;
			}
		}
	});

	function draw(now: number) {
		if (reducedMotion.matches) { drawStatic(); return; }
		const dt = Math.min((now - lastTime) / 1000, 0.1);
		lastTime = now;
		ctx.clearRect(0, 0, w, h);
		const parallaxX = (mouseX - 0.5) * -4;
		const parallaxY = (mouseY - 0.5) * -4;
		let radius = 0;
		if (import.meta.env.DEV && pulse) {
			const t = Math.max(0, (now - pulse.start) / 1800);
			if (t >= 1) pulse = undefined;
			else {
				radius = pulse.radius + Math.hypot(w, h) * (1 - (1 - t) ** 2) * .85;
				const wave = ctx.createRadialGradient(pulse.x, pulse.y, Math.max(0, radius - 110), pulse.x, pulse.y, radius);
				wave.addColorStop(0, "transparent");
				wave.addColorStop(.94, "#ac88ff24");
				wave.addColorStop(.99, "#e2cfffad");
				wave.addColorStop(1, "transparent");
				ctx.globalAlpha = 1 - t;
				ctx.fillStyle = wave;
				ctx.fillRect(0, 0, w, h);
				ctx.globalAlpha = 1;
			}
		}
		for (const s of stars) {
			const twinkle = Math.sin(now * 0.001 * s.s * 1000 + s.phase);
			const a = Math.max(0.05, Math.min(0.9, s.baseA + twinkle * 0.25));
			let sx = s.x + parallaxX;
			let sy = s.y + parallaxY;
			let spark = 0;
			if (import.meta.env.DEV && pulse) {
				const dx = sx - pulse.x;
				const dy = sy - pulse.y;
				const distance = Math.hypot(dx, dy) || 1;
				spark = Math.exp(-(((distance - radius + 55) / 85) ** 2));
				sx += dx * spark * 36 / distance;
				sy += dy * spark * 36 / distance;
			}
			ctx.beginPath();
			ctx.arc(sx, sy, s.r + spark * 1.8, 0, Math.PI * 2);
			ctx.fillStyle = "rgba(208,216,234," + (a + spark) + ")";
			ctx.fill();
		}
		nextShootingStarTime -= dt;
		if (nextShootingStarTime <= 0) {
			shootingStars.push(new ShootingStar(w, h));
			nextShootingStarTime = 3 + Math.random() * 5;
		}
		for (let i = shootingStars.length - 1; i >= 0; i--) {
			const alive = shootingStars[i].update(dt);
			if (alive) {
				shootingStars[i].draw(ctx);
			} else {
				shootingStars.splice(i, 1);
			}
		}
		nextSatelliteTime -= dt;
		if (nextSatelliteTime <= 0) {
			satellites.push(new Satellite(w, h));
			nextSatelliteTime = 30 + Math.random() * 30;
		}
		for (let i = satellites.length - 1; i >= 0; i--) {
			const alive = satellites[i].update(dt, w, h);
			if (alive) {
				satellites[i].draw(ctx, now);
			} else {
				satellites.splice(i, 1);
			}
		}
		for (let i = debrisList.length - 1; i >= 0; i--) {
			const alive = debrisList[i].update(dt);
			if (alive) {
				debrisList[i].draw(ctx);
			} else {
				debrisList.splice(i, 1);
			}
		}
		animationId = requestAnimationFrame(draw);
	}

	function updateMotion() {
		if (animationId !== null) cancelAnimationFrame(animationId);
		animationId = null;
		shootingStars.length = 0;
		satellites.length = 0;
		debrisList.length = 0;
		drawStatic();
		if (!reducedMotion.matches) {
			lastTime = performance.now();
			animationId = requestAnimationFrame(draw);
		}
	}
	reducedMotion.addEventListener("change", updateMotion);
	updateMotion();
}
