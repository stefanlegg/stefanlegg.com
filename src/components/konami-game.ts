/**
 * Konami Code Easter Egg - Game Logic
 * Dynamically imported only when the konami code is entered.
 */

import { CELL, type PageArt, measureArt, renderArt } from './konami-art';
import { getWorldSpan, placeInViewport } from './konami-bounds';
import { type TouchControls, createTouchControls, turnTowards } from './konami-touch';

/** How much page a touch player can fly over, in screens. */
const ROAM_SCREENS = 3;
/** Keeps the copy of the page within mobile canvas limits. */
const MAX_WORLD_HEIGHT = 4096;
/** Lets the last lines of the world rise clear of the thumbs. */
const THUMB_SPACE = 170;
/** Lets the top of the world drop clear of the score and exit button. */
const HUD_SPACE = 64;

export function startGame(onDeactivate?: () => void) {
  let shipModeActive = false;
  let entitiesReady = false;

  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const hud = document.getElementById('ship-hud') as HTMLDivElement;
  const scoreValue = document.getElementById('score-value') as HTMLSpanElement;
  const bombIndicator = document.getElementById('bomb-indicator') as HTMLDivElement;
  const dialog = document.getElementById('game-dialog') as HTMLDialogElement;
  const exitButton = document.getElementById('game-exit') as HTMLButtonElement;
  const status = document.getElementById('game-status') as HTMLParagraphElement;
  if (!canvas || !hud || !dialog || !exitButton || !status) return;
  // On touch screens the world is taller than the screen and a camera follows
  // the ship. Everywhere else the world is exactly what's visible.
  const roaming = !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  // Phones need the GPU to redraw this many pixels every frame
  const ctx = canvas.getContext('2d', { willReadFrequently: !roaming })!;
  const previousFocus = document.activeElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let w = 0, h = 0;
  let dpr = 1;
  let worldTop = 0; // where the world starts, relative to the viewport at launch
  let worldH = 0;
  let cameraY = 0;
  let startCameraY = 0;
  let touch: TouchControls | null = null;
  let score = 0;
  let animId: number | null = null;
  let lastTime = 0;
  let gameTime = 0;
  let backgroundCanvas: HTMLCanvasElement | null = null;
  let art: PageArt | null = null;
  let artOwners: (Entity | undefined)[] = []; // which piece fills each hit-grid cell

  const nav = document.querySelector<HTMLElement>('.nav');

  interface TextLine { color: string; offset: number; thickness: number; }
  interface Entity {
    id: number; text: string; x: number; y: number;
    width: number; height: number; font: string; color: string;
    vx: number; vy: number; rotation: number; rotationSpeed: number;
    destroyed: boolean; alpha: number;
    edge?: boolean; // mostly off-screen or tiny — rendered but doesn't count for victory
    ascent?: number; // text only: distance from the top of the box to the baseline
    lines?: TextLine[]; // text only: underlines and strikethroughs
    cells?: number[]; // artwork still attached to the page
    sprite?: HTMLCanvasElement; // artwork pulled loose by a black hole
  }
  let entities: Entity[] = [];

  interface ShipStar { x: number; y: number; radius: number; phase: number; }
  const shipStars: ShipStar[] = [
    { x: 0, y: -14, radius: 2.5, phase: 0 },
    { x: -10, y: 4, radius: 2.0, phase: 1.2 },
    { x: 10, y: 4, radius: 2.0, phase: 2.4 },
    { x: -5, y: 10, radius: 1.6, phase: 3.6 },
    { x: 5, y: 10, radius: 1.6, phase: 4.8 },
  ];

  const ship = { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, thrust: false, width: 24, height: 30 };
  const keys: Record<string, boolean> = {};
  
  interface Bullet { x: number; y: number; vx: number; vy: number; life: number; radius: number; pulse: number; }
  const bullets: Bullet[] = [];
  
  interface Particle { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; radius: number; }
  const particles: Particle[] = [];
  
  // Upgrade state
  let spreadLevel = 1; // 1 = single, 3 = triple, 5 = penta
  let bulletSizeMultiplier = 1;
  let hasBlackHoleBomb = false;
  let lastUpgradeScore = 0;
  
  interface Pickup { x: number; y: number; type: 'blackhole'; radius: number; pulse: number; }
  const pickups: Pickup[] = [];
  
  interface BlackHole { x: number; y: number; radius: number; maxRadius: number; life: number; maxLife: number; sucking: boolean; }
  const blackHoles: BlackHole[] = [];

  // Fire rate
  let fireCooldown = 0;
  const fireRate = 0.15; // seconds between shots

  // Victory state
  let victoryTriggered = false;
  let victoryTime = 0;
  const victoryMessages = roaming ? [
    "Mission successful: time wasted!",
    "Congratulations! You broke the internet.",
    "You monster... that page had a family.",
    "DOM: Destroyed On Mayhem",
    "Shake to undo won't save you now",
    "Achievement Unlocked: Thumb Warrior",
  ] : [
    "Mission successful: time wasted!",
    "Congratulations! You broke the internet.",
    "You monster... that page had a family.",
    "DOM: Destroyed On Mayhem",
    "ctrl+z won't save you now",
    "Achievement Unlocked: Keyboard Warrior",
  ];
  let victoryMessage = "";

  function resize() {
    // The copy of the page was made for the old layout, so a rotation ends the game
    if (roaming && shipModeActive && w > 0 && w !== window.innerWidth) { deactivateShipMode(true); return; }
    dpr = Math.min(window.devicePixelRatio || 1, roaming ? 2 : Infinity);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Intro state
  let introActive = false;
  let introTime = 0;
  const introDuration = 1.2; // seconds for ship to fly in
  let introShipStartY = 0;
  let introShipEndY = 0;
  let domHidden = false;

  function createPageCanvas(): HTMLCanvasElement {
    const page = document.createElement('canvas');
    page.width = w * dpr;
    page.height = h * dpr;
    return page;
  }

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 1; colorCanvas.height = 1;
  const colorCtx = colorCanvas.getContext('2d', { willReadFrequently: true })!;
  function getColorAsRgba(cssColor: string): string {
    colorCtx.clearRect(0, 0, 1, 1);
    colorCtx.fillStyle = cssColor;
    colorCtx.fillRect(0, 0, 1, 1);
    const data = colorCtx.getImageData(0, 0, 1, 1).data;
    return `rgba(${data[0]}, ${data[1]}, ${data[2]}, ${data[3] / 255})`;
  }

  function transformCase(char: string, transform: string): string {
    if (transform === 'uppercase') return char.toUpperCase();
    if (transform === 'lowercase') return char.toLowerCase();
    return char;
  }

  // Lines set on a link or <s> also run through the elements inside it
  function getTextLines(element: Element, root: Element, baseSize: number): TextLine[] {
    const lines: TextLine[] = [];
    for (let el: Element | null = element; el && el !== root; el = el.parentElement) {
      const styles = window.getComputedStyle(el);
      const kind = styles.textDecorationLine;
      if (kind === 'none') continue;
      const thickness = Math.max(1, parseFloat(styles.textDecorationThickness) || baseSize / 16);
      const color = getColorAsRgba(styles.textDecorationColor);
      if (kind.includes('underline')) {
        lines.push({ color, thickness, offset: parseFloat(styles.textUnderlineOffset) || baseSize * 0.1 });
      }
      if (kind.includes('line-through')) lines.push({ color, thickness, offset: -baseSize * 0.3 });
    }
    return lines;
  }

  interface TextStyle { font: string; color: string; transform: string; ascent: number; lines: TextLine[]; }
  function getTextStyle(styles: CSSStyleDeclaration, scale = 1, fill = styles.color, lines: TextLine[] = []): TextStyle {
    const font = `${styles.fontStyle} ${styles.fontWeight} ${parseFloat(styles.fontSize) * scale}px ${styles.fontFamily}`;
    ctx.font = font;
    return { font, lines, color: getColorAsRgba(fill), transform: styles.textTransform, ascent: ctx.measureText('x').fontBoundingBoxAscent };
  }

  let entityId = 0;
  function addEntity(text: string, x: number, y: number, width: number, height: number, font: string, color: string): Entity {
    const entity: Entity = { id: entityId++, text, x, y: y - worldTop, width, height, font, color, vx: 0, vy: 0, rotation: 0, rotationSpeed: 0, destroyed: false, alpha: 1 };
    entities.push(entity);
    return entity;
  }

  const inWorld = ({ top, bottom }: DOMRect) => bottom > worldTop && top < worldTop + worldH;

  function addText(textNode: Text, style: TextStyle) {
    const range = document.createRange();
    const letters: { char: string; rect: DOMRect }[] = [];
    for (let i = 0; i < textNode.data.length; i++) {
      const char = textNode.data[i];
      if (/\s/.test(char)) continue;
      range.setStart(textNode, i);
      range.setEnd(textNode, i + 1);
      const rect = range.getBoundingClientRect();
      if (rect.width >= 1 && rect.height >= 1) letters.push({ char, rect });
    }
    let dx = 0, dy = 0;
    if (textNode.parentElement instanceof SVGElement) {
      // WebKit measures SVG letters without their y attribute, but gets the whole element right
      const box = textNode.parentElement.getBoundingClientRect();
      dx = box.left - Math.min(...letters.map(({ rect }) => rect.left));
      dy = box.top - Math.min(...letters.map(({ rect }) => rect.top));
    }
    for (const { char, rect } of letters) {
      const entity = addEntity(transformCase(char, style.transform), rect.left + dx, rect.top + dy, rect.width, rect.height, style.font, style.color);
      entity.ascent = style.ascent;
      entity.lines = style.lines;
    }
  }

  function extractText(root: Element) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const textNode = walker.currentNode as Text;
      const parent = textNode.parentElement;
      if (!parent || !textNode.data.trim()) continue;
      // Inactive demo text keeps its layout box, so check that it's really showing
      if (parent.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) === false) continue;
      // Measuring every letter is slow, so skip whole blocks that are out of reach
      if (parent instanceof HTMLElement && ![...parent.getClientRects()].some(inWorld)) continue;
      const styles = window.getComputedStyle(parent);
      if (parent instanceof SVGElement) {
        // Chromium still measures SVG text inside a display: none group, but gives it no boxes
        if (parent.getClientRects().length === 0) continue;
        const matrix = parent instanceof SVGGraphicsElement ? parent.getScreenCTM() : null;
        const scale = matrix ? Math.hypot(matrix.a, matrix.b) : 1;
        addText(textNode, getTextStyle(styles, scale, styles.fill === 'none' ? styles.color : styles.fill));
      } else {
        addText(textNode, getTextStyle(styles, 1, styles.color, getTextLines(parent, root, parseFloat(styles.fontSize))));
      }
    }
  }

  /** Copy the page into breakable entities. Artwork takes a moment to render. */
  async function extractPage(): Promise<void> {
    const background = createPageCanvas();
    const bgCtx = background.getContext('2d', { willReadFrequently: !roaming })!;
    const starsCanvas = document.getElementById('stars') as HTMLCanvasElement | null;
    if (starsCanvas) bgCtx.drawImage(starsCanvas, 0, 0, background.width, background.height);
    backgroundCanvas = background;

    const mainContent = document.querySelector('main');
    if (!mainContent) return;
    extractText(mainContent);

    try {
      const { layers, labels } = measureArt(mainContent, { top: worldTop, width: w, height: worldH });
      for (const { text, rect, style } of labels) {
        const { font, color, ascent } = getTextStyle(style);
        addEntity(text, rect.left, rect.top, rect.width, rect.height, font, color).ascent = ascent;
      }
      const page = await renderArt(layers, { top: worldTop, width: w, height: worldH, dpr, inMemory: !roaming });
      if (!shipModeActive) return;
      // A roaming camera moves over the scenery while the stars stay put
      if (!roaming) bgCtx.drawImage(page.scenery, 0, 0);
      art = page;
      for (const piece of page.pieces) {
        const entity = addEntity('', piece.x * CELL, piece.y * CELL + worldTop, piece.width * CELL, piece.height * CELL, '', piece.color);
        entity.cells = piece.cells;
        // Slivers and small stars are fun to hit but tedious to hunt down
        entity.edge = Math.max(entity.width, entity.height) < 12;
        for (const cell of piece.cells) artOwners[cell] = entity;
      }
    } catch (error) {
      // The text is still playable on its own
      console.warn('Could not copy the artwork into the game', error);
    }

    // Drop fully off-screen entities; mark ones barely clipping the edge
    // so they still render but don't block victory
    entities = entities.filter(e => {
      const placement = placeInViewport(e, w, worldH);
      e.edge ||= placement === 'edge';
      return placement !== 'outside';
    });
  }

  /** Call back with each hit-grid cell a piece covers, in canvas pixels. */
  function forEachArtCell(cells: number[], callback: (x: number, y: number, width: number, height: number) => void) {
    if (!art) return;
    const { cols } = art;
    const px = (cell: number) => Math.round(cell * CELL * dpr);
    for (const cell of cells) {
      const x = cell % cols, y = Math.floor(cell / cols);
      callback(px(x), px(y), px(x + 1) - px(x), px(y + 1) - px(y));
    }
  }

  function eraseArt(entity: Entity) {
    if (!art || !entity.cells) return;
    const { cols, rows } = art;
    const cells = new Set(entity.cells);
    for (const cell of entity.cells) {
      artOwners[cell] = undefined;
      // Take the faint edges around the piece too, unless they belong to another
      const x = cell % cols, y = Math.floor(cell / cols);
      for (let ny = Math.max(0, y - 1); ny <= Math.min(rows - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(cols - 1, x + 1); nx++) {
          const next = ny * cols + nx;
          if (!artOwners[next]) cells.add(next);
        }
      }
    }
    const artCtx = art.art.getContext('2d')!;
    forEachArtCell([...cells], (x, y, width, height) => artCtx.clearRect(x, y, width, height));
    entity.cells = undefined;
  }

  /** Lift a piece off the page so it can move on its own. */
  function detachArt(entity: Entity) {
    if (!art || !entity.cells) return;
    const left = Math.round(entity.x * dpr), top = Math.round(entity.y * dpr);
    const sprite = document.createElement('canvas');
    sprite.width = Math.ceil(entity.width * dpr) + 1;
    sprite.height = Math.ceil(entity.height * dpr) + 1;
    const spriteCtx = sprite.getContext('2d', { willReadFrequently: true })!;
    spriteCtx.beginPath();
    forEachArtCell(entity.cells, (x, y, width, height) => spriteCtx.rect(x - left, y - top, width, height));
    spriteCtx.clip();
    spriteCtx.drawImage(art.art, -left, -top);
    eraseArt(entity);
    entity.sprite = sprite;
  }

  /** Find the piece a bullet passed through during the last frame. */
  function findArtHit(bullet: Bullet, dt: number): Entity | undefined {
    if (!art) return;
    const { cols, rows } = art;
    const travelled = Math.hypot(bullet.vx, bullet.vy) * dt;
    const steps = Math.max(1, Math.ceil(travelled / CELL));
    for (let step = steps - 1; step >= 0; step--) {
      const back = (dt * step) / steps;
      const x = bullet.x - bullet.vx * back, y = bullet.y - bullet.vy * back;
      const top = Math.max(0, Math.floor((y - bullet.radius) / CELL)), bottom = Math.min(rows - 1, Math.floor((y + bullet.radius) / CELL));
      const left = Math.max(0, Math.floor((x - bullet.radius) / CELL)), right = Math.min(cols - 1, Math.floor((x + bullet.radius) / CELL));
      for (let cy = top; cy <= bottom; cy++) {
        for (let cx = left; cx <= right; cx++) {
          const owner = artOwners[cy * cols + cx];
          if (owner) return owner;
        }
      }
    }
  }

  function activateShipMode() {
    if (shipModeActive) return;
    resize();
    shipModeActive = true;
    ({ top: worldTop, height: worldH } = roaming
      ? getWorldSpan(window.scrollY, h, document.documentElement.scrollHeight, Math.min(h * ROAM_SCREENS, MAX_WORLD_HEIGHT))
      : { top: 0, height: h });
    cameraY = startCameraY = -worldTop;
    if (roaming) touch = createTouchControls(canvas);
    window.addEventListener('resize', resize);
    dialog.showModal();
    dialog.focus({ preventScroll: true });
    status.textContent = 'Game started. Fly and shoot to clear the page. Essential gameplay includes movement. Press Escape or use Exit game to return.';
    if (roaming) status.textContent = 'Game started. Drag on the left to fly and hold the right to shoot. Essential gameplay includes movement. Use Exit game to return.';

    score = 0; scoreValue.textContent = '0'; gameTime = 0;
    lastTime = performance.now();
    beginIntro();
  }

  // Lock scroll position without removing the scrollbar (prevents layout shift)
  let scrollLockY = 0;
  function onScrollLock() { window.scrollTo(0, scrollLockY); }

  async function beginIntro() {
    // Lock scroll in place — the scrollbar stays, so zero layout shift
    scrollLockY = window.scrollY;
    window.addEventListener('scroll', onScrollLock);

    // The page stays as it is until its copy is ready. Give up after a while
    // instead of holding the game back, and play with whatever is there.
    await Promise.race([extractPage(), new Promise(resolve => setTimeout(resolve, roaming ? 5000 : 2000))]);
    if (!shipModeActive) return;
    entitiesReady = true;
    lastTime = performance.now();

    // Skip the CSS opacity transition so canvas appears instantly over the DOM —
    // no fade means no frame where both are visible
    canvas.style.transition = 'none';
    canvas.classList.add('active');
    // Force style recalc, then restore transition for the exit fade-out
    canvas.offsetHeight;
    canvas.style.transition = '';

    // Ship starts below the screen and flies to center
    ship.x = w / 2;
    introShipStartY = cameraY + h + 80;
    introShipEndY = cameraY + h / 2;
    ship.y = reducedMotion.matches ? introShipEndY : introShipStartY;
    ship.vx = 0; ship.vy = 0;
    ship.angle = -Math.PI / 2; // pointing up
    introActive = !reducedMotion.matches;
    if (reducedMotion.matches) hud.classList.add('active');
    introTime = 0;

    animId = requestAnimationFrame(gameLoop);
  }

  let outroActive = false;
  let outroTime = 0;
  let domRevealed = false;
  const outroDuration = 0.5;

  /** Bring the real page back, scrolled to wherever the ship ended up. */
  function revealPage() {
    if (domRevealed) return;
    domRevealed = true;
    if (nav) nav.style.transform = '';
    if (domHidden && roaming) {
      scrollLockY = Math.max(0, scrollLockY + cameraY - startCameraY);
      window.scrollTo({ top: scrollLockY, behavior: 'instant' });
    }
    const mainContent = document.querySelector('main') as HTMLElement;
    if (mainContent) mainContent.style.visibility = '';
  }

  function cleanupShipMode() {
    if (!shipModeActive) return;
    shipModeActive = false; entitiesReady = false;
    document.removeEventListener('keydown', handleKeyDown);
    document.removeEventListener('keyup', handleKeyUp);
    document.removeEventListener('astro:before-swap', handleBeforeSwap);
    reducedMotion.removeEventListener('change', handleMotionChange);
    dialog.removeEventListener('cancel', handleCancel);
    dialog.removeEventListener('close', cleanupShipMode);
    touch?.dispose(); touch = null;
    exitButton.removeEventListener('click', handleExit);
    for (const key of Object.keys(keys)) delete keys[key];
    window.removeEventListener('resize', resize);
    if (animId !== null) { cancelAnimationFrame(animId); animId = null; }
    canvas.style.opacity = '';
    canvas.classList.remove('active');
    hud.classList.remove('active');

    // Unlock scrolling
    window.removeEventListener('scroll', onScrollLock);

    revealPage();
    entities = []; bullets.length = 0; particles.length = 0; backgroundCanvas = null;
    art = null; artOwners = [];
    pickups.length = 0; blackHoles.length = 0;
    victoryTriggered = false; victoryTime = 0; victoryMessage = "";
    introActive = false; introTime = 0; domHidden = false;
    outroActive = false; outroTime = 0; domRevealed = false;
    spreadLevel = 1; bulletSizeMultiplier = 1; hasBlackHoleBomb = false; lastUpgradeScore = 0; fireCooldown = 0;
    bombIndicator?.classList.remove('active');
    ctx.clearRect(0, 0, w, h);
    status.textContent = '';
    dialog.close();
    if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
      previousFocus.focus({ preventScroll: true });
    }
    onDeactivate?.();
  }

  function deactivateShipMode(instant = false) {
    if (!shipModeActive) return;
    if (instant || reducedMotion.matches) { cleanupShipMode(); return; }
    // Still copying the page, so there's nothing on screen to fade out
    if (!entitiesReady) { cleanupShipMode(); return; }
    if (outroActive) return;

    outroActive = true;
    outroTime = 0;
    hud.classList.remove('active');

    // DOM stays hidden — we reveal it partway through once distortion is heavy enough
    if (animId !== null) { cancelAnimationFrame(animId); animId = null; }
    lastTime = performance.now();
    animId = requestAnimationFrame(outroLoop);
  }

  function outroLoop(now: number) {
    try {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      outroTime += dt;
      const t = Math.min(1, outroTime / outroDuration);

      // Redraw the game frame (frozen — no updates)
      drawFrame();

      // Glitch distortion ramps UP (reverse of intro)
      const intensity = t * t;
      drawGlitchDistortion(intensity);

      // Phase 1 (0–0.6): pure glitch ramp, canvas stays fully opaque
      // Phase 2 (0.6–1.0): reveal DOM, fade canvas out with purple flash
      if (t > 0.6) {
        // Reveal DOM once distortion is heavy enough to mask the swap
        revealPage();

        const fadeT = (t - 0.6) / 0.4; // 0→1 over the fade phase
        const flashAlpha = fadeT * 0.35;
        ctx.fillStyle = `rgba(160, 128, 196, ${flashAlpha})`;
        ctx.fillRect(0, 0, w, h);

        canvas.style.opacity = `${1 - fadeT * fadeT}`;
      }

      if (t >= 1) {
        cleanupShipMode();
        return;
      }

      animId = requestAnimationFrame(outroLoop);
    } catch (_) {
      cleanupShipMode();
    }
  }

  const glitchDuration = 0.45; // seconds of distortion at intro start
  let glitchTmp: HTMLCanvasElement | null = null;

  function drawGlitchDistortion(intensity: number) {
    if (reducedMotion.matches) return;
    // intensity 0→1: no distortion → full distortion

    // Work from a snapshot, since a canvas can't cheaply draw onto itself
    glitchTmp ??= document.createElement('canvas');
    glitchTmp.width = canvas.width;
    glitchTmp.height = canvas.height;
    const tmpCtx = glitchTmp.getContext('2d', { willReadFrequently: !roaming })!;
    tmpCtx.drawImage(canvas, 0, 0);

    // --- Horizontal slice displacement (VHS tracking) ---
    const sliceCount = 8 + Math.floor(Math.random() * 12 * intensity);
    for (let i = 0; i < sliceCount; i++) {
      const y = Math.floor(Math.random() * h);
      const sliceH = Math.max(1, Math.floor(2 + Math.random() * (20 * intensity)));
      const offset = (Math.random() - 0.5) * 40 * intensity;
      if (Math.abs(offset) > 1) {
        const sliceBottom = Math.min(h, y + sliceH);
        ctx.clearRect(offset, y, w, sliceBottom - y);
        ctx.drawImage(glitchTmp, 0, y * dpr, w * dpr, (sliceBottom - y) * dpr, offset, y, w, sliceBottom - y);
      }
    }

    // --- Noise bands (horizontal static bars) ---
    const bandCount = Math.floor(3 * intensity + Math.random() * 4 * intensity);
    for (let i = 0; i < bandCount; i++) {
      const y = Math.random() * h;
      const bandH = 1 + Math.random() * 4;
      ctx.fillStyle = `rgba(187, 154, 221, ${(0.08 + Math.random() * 0.15) * intensity})`;
      ctx.fillRect(0, y, w, bandH);
    }

    // --- Chromatic aberration (color channel offset via compositing) ---
    if (intensity > 0.3) {
      const shift = Math.round(2 * intensity + Math.random() * 2);
      tmpCtx.clearRect(0, 0, canvas.width, canvas.height);
      tmpCtx.drawImage(canvas, 0, 0);
      // Draw offset copies with lighter blending
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.12 * intensity;
      ctx.drawImage(glitchTmp, shift, 0, w, h);
      ctx.globalAlpha = 0.08 * intensity;
      ctx.drawImage(glitchTmp, -shift, 0, w, h);
      ctx.restore();
    }

    // --- Scanlines ---
    ctx.fillStyle = `rgba(0, 0, 0, ${0.06 * intensity})`;
    for (let y = 0; y < h; y += 3) {
      ctx.fillRect(0, y, w, 1);
    }
  }

  function drawGlitchOverlay(t: number) {
    if (reducedMotion.matches) return;
    // t goes from 0→1 over glitchDuration — intro: distortion fades out
    const intensity = 1 - t * t;
    drawGlitchDistortion(intensity);

    // Brief bright flash in first 30%
    if (t < 0.3) {
      const flashAlpha = (0.3 - t) / 0.3 * 0.25;
      ctx.fillStyle = `rgba(160, 128, 196, ${flashAlpha})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function flashScreen() {
    if (reducedMotion.matches) return;
    const flash = document.createElement('div');
    flash.style.cssText = `position:fixed;inset:0;background:rgba(160,128,196,0.3);z-index:10003;pointer-events:none;animation:flash-out 0.4s ease-out forwards;`;
    document.body.appendChild(flash);
    setTimeout(() => flash.remove(), 400);
  }

  function spawnExplosion(x: number, y: number, entityWidth = 20, entityHeight = 20, color = 'rgba(208,216,234,1)') {
    if (reducedMotion.matches) return;
    const size = Math.max(entityWidth, entityHeight);
    const count = Math.min(30, Math.max(12, Math.floor(size / 3)));
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 80;
      const offsetX = (Math.random() - 0.5) * entityWidth * 0.8;
      const offsetY = (Math.random() - 0.5) * entityHeight * 0.8;
      particles.push({ x: x + offsetX, y: y + offsetY, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, maxLife: 0.5 + Math.random() * 0.6, color, radius: 1 + Math.random() * 2.5 });
    }
    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 100;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, maxLife: 0.3 + Math.random() * 0.3, color: 'rgba(160,128,196,1)', radius: 0.5 + Math.random() * 1 });
    }
  }

  function spawnFirework(x: number, y: number) {
    if (!shipModeActive || reducedMotion.matches) return;
    const colors = [
      'rgba(255,180,120,1)',  // orange
      'rgba(160,128,196,1)',  // purple (site accent)
      'rgba(120,220,180,1)',  // teal
      'rgba(255,120,150,1)',  // pink
      'rgba(208,216,234,1)',  // cream (site text)
      'rgba(255,220,100,1)',  // gold
    ];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const count = 40 + Math.floor(Math.random() * 30);
    
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 100 + Math.random() * 200;
      const life = 0.8 + Math.random() * 0.8;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 50, // slight upward bias
        life: 1,
        maxLife: life,
        color,
        radius: 2 + Math.random() * 3
      });
    }
    // Add sparkle core
    for (let i = 0; i < 15; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 60;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        maxLife: 0.4 + Math.random() * 0.3,
        color: 'rgba(255,255,255,1)',
        radius: 1 + Math.random() * 1.5
      });
    }
  }

  function triggerVictory() {
    if (victoryTriggered) return;
    victoryTriggered = true;
    victoryTime = gameTime;
    victoryMessage = victoryMessages[Math.floor(Math.random() * victoryMessages.length)];
    status.textContent = `${victoryMessage} Final score: ${score}. ${roaming ? 'Use' : 'Press Escape or use'} Exit game to return.`;
    
    // Initial burst of fireworks
    const positions = [
      { x: w * 0.2, y: h * 0.3 },
      { x: w * 0.5, y: h * 0.25 },
      { x: w * 0.8, y: h * 0.3 },
      { x: w * 0.35, y: h * 0.5 },
      { x: w * 0.65, y: h * 0.5 },
    ];
    positions.forEach((pos, i) => {
      setTimeout(() => spawnFirework(pos.x, cameraY + pos.y), i * 150);
    });
  }

  function checkVictory() {
    if (victoryTriggered || !entitiesReady) return;
    // Edge entities (barely clipping viewport) don't count — they're there
    // visually but shouldn't block the win
    const remaining = entities.filter(e => !e.destroyed && !e.edge).length;
    if (remaining === 0 && entities.length > 0) {
      triggerVictory();
      // Keep text controls available alongside the canvas victory message.
    }
  }

  /** Holding a thumb down keeps firing, but a bomb waits for a fresh tap. */
  function shootIfReady() {
    const tapped = touch?.takePress() ?? false;
    if (victoryTriggered || fireCooldown > 0) return;
    if (!keys['Space'] && !tapped && !touch?.firing) return;
    shoot(keys['Space'] || tapped);
    fireCooldown = fireRate;
  }

  function shoot(useBomb: boolean) {
    // Black hole bomb takes priority
    if (hasBlackHoleBomb && useBomb) {
      hasBlackHoleBomb = false;
      bombIndicator?.classList.remove('active');
      const speed = 400;
      const bx = ship.x + Math.cos(ship.angle) * 18;
      const by = ship.y + Math.sin(ship.angle) * 18;
      // Create a special "black hole bullet" - we'll track it separately
      bullets.push({ 
        x: bx, y: by, 
        vx: Math.cos(ship.angle) * speed + ship.vx * 0.3, 
        vy: Math.sin(ship.angle) * speed + ship.vy * 0.3, 
        life: 5, radius: 12, pulse: 0, 
        isBlackHole: true 
      } as any);
      // Purple flash effect
      for (let i = 0; i < 12; i++) {
        const angle = Math.random() * Math.PI * 2, spd = 80 + Math.random() * 100;
        particles.push({ x: bx, y: by, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd, life: 1, maxLife: 0.3, color: 'rgba(120,80,180,1)', radius: 2 + Math.random() * 2 });
      }
      return;
    }
    
    const speed = 500;
    const baseAngle = ship.angle;
    const bulletRadius = 4 * bulletSizeMultiplier;
    const spreadAngle = 0.15; // radians between spread bullets
    
    // Calculate angles based on spread level
    const angles: number[] = [];
    if (spreadLevel === 1) {
      angles.push(baseAngle);
    } else if (spreadLevel === 3) {
      angles.push(baseAngle - spreadAngle, baseAngle, baseAngle + spreadAngle);
    } else if (spreadLevel >= 5) {
      angles.push(baseAngle - spreadAngle * 2, baseAngle - spreadAngle, baseAngle, baseAngle + spreadAngle, baseAngle + spreadAngle * 2);
    }
    
    for (const bulletAngle of angles) {
      bullets.push({ 
        x: ship.x + Math.cos(bulletAngle) * 18, 
        y: ship.y + Math.sin(bulletAngle) * 18, 
        vx: Math.cos(bulletAngle) * speed + ship.vx * 0.3, 
        vy: Math.sin(bulletAngle) * speed + ship.vy * 0.3, 
        life: 2.5, 
        radius: bulletRadius, 
        pulse: Math.random() * Math.PI * 2 
      });
    }
    
    // Muzzle particles
    for (let i = 0; i < 4; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * 0.8, spd = 60 + Math.random() * 80;
      particles.push({ x: ship.x + Math.cos(baseAngle) * 18, y: ship.y + Math.sin(baseAngle) * 18, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd, life: 1, maxLife: 0.2, color: 'rgba(208,216,234,0.8)', radius: 1 + Math.random() * 0.8 });
    }
  }
  
  function spawnPickup(x: number, y: number) {
    pickups.push({ x, y, type: 'blackhole', radius: 20, pulse: 0 });
  }
  
  function detonateBlackHole(x: number, y: number) {
    blackHoles.push({ x, y, radius: 10, maxRadius: 200, life: 2, maxLife: 2, sucking: true });
    // Spawn effect
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2, spd = 30 + Math.random() * 50;
      particles.push({ x, y, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd, life: 1, maxLife: 0.5, color: 'rgba(80,40,120,1)', radius: 3 + Math.random() * 3 });
    }
  }
  
  function checkUpgrades() {
    // Spread upgrades
    if (score >= 500 && spreadLevel < 3) {
      spreadLevel = 3;
      status.textContent = 'Weapon upgraded: triple shot.';
      flashScreen();
    }
    if (score >= 1500 && spreadLevel < 5) {
      spreadLevel = 5;
      status.textContent = 'Weapon upgraded: five-way shot.';
      flashScreen();
    }
    
    // Bullet size upgrades
    if (score >= 300) bulletSizeMultiplier = 1.25;
    if (score >= 800) bulletSizeMultiplier = 1.5;
    if (score >= 1200) bulletSizeMultiplier = 1.75;
    
    // Spawn black hole pickup every 1000 points (if we don't already have one)
    const pickupThreshold = Math.floor(score / 1000) * 1000;
    if (pickupThreshold > lastUpgradeScore && pickupThreshold > 0 && !hasBlackHoleBomb) {
      lastUpgradeScore = pickupThreshold;
      // Spawn pickup at random position (not too close to edges)
      const margin = roaming ? 40 : 100;
      const px = margin + Math.random() * (w - margin * 2);
      const py = Math.min(worldH - 40, cameraY + 100 + Math.random() * (h - (roaming ? 100 + THUMB_SPACE : 200)));
      spawnPickup(px, py);
    }
  }
  
  function updatePickups(dt: number) {
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.pulse += dt * 4;
      
      // Check collision with ship
      const dx = ship.x - p.x, dy = ship.y - p.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < p.radius + 15) {
        hasBlackHoleBomb = true;
        status.textContent = roaming ? 'Black hole bomb ready. Tap to fire.' : 'Black hole bomb ready. Press Space to fire.';
        bombIndicator?.classList.add('active');
        pickups.splice(i, 1);
        flashScreen();
      }
    }
  }
  
  function updateBlackHoles(dt: number) {
    for (let i = blackHoles.length - 1; i >= 0; i--) {
      const bh = blackHoles[i];
      bh.life -= dt;
      
      // Grow radius
      const progress = 1 - (bh.life / bh.maxLife);
      bh.radius = bh.maxRadius * Math.min(1, progress * 2);
      
      // Suck in entities
      if (bh.sucking) {
        for (const entity of entities) {
          if (entity.destroyed) continue;
          const dx = bh.x - (entity.x + entity.width / 2);
          const dy = bh.y - (entity.y + entity.height / 2);
          const dist = Math.sqrt(dx * dx + dy * dy);
          
          if (dist < bh.radius) {
            detachArt(entity);
            // Pull toward center
            const force = (1 - dist / bh.radius) * 800;
            entity.vx += (dx / dist) * force * dt;
            entity.vy += (dy / dist) * force * dt;
            entity.x += entity.vx * dt;
            entity.y += entity.vy * dt;
            
            // Destroy if close to center
            if (dist < 30) {
              destroyEntity(entity);
            }
          }
        }
      }
      
      // Spawn swirl particles
      if (Math.random() < 0.3) {
        const angle = Math.random() * Math.PI * 2;
        const dist = bh.radius * (0.5 + Math.random() * 0.5);
        particles.push({
          x: bh.x + Math.cos(angle) * dist,
          y: bh.y + Math.sin(angle) * dist,
          vx: -Math.sin(angle) * 100,
          vy: Math.cos(angle) * 100,
          life: 1, maxLife: 0.4,
          color: 'rgba(120,80,180,0.8)',
          radius: 2 + Math.random() * 2
        });
      }
      
      if (bh.life <= 0) blackHoles.splice(i, 1);
    }
  }
  
  function drawPickups() {
    for (const p of pickups) {
      const pulse = Math.sin(p.pulse) * 0.3 + 0.7;
      const r = p.radius * pulse;
      
      // Outer glow
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 1.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(80,40,120,0.3)';
      ctx.fill();
      
      // Inner orb
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(120,80,180,0.8)';
      ctx.fill();
      
      // Core
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(180,140,220,1)';
      ctx.fill();
    }
  }
  
  function drawBlackHoles() {
    for (const bh of blackHoles) {
      const alpha = bh.life / bh.maxLife;
      
      // Outer distortion ring
      ctx.beginPath();
      ctx.arc(bh.x, bh.y, bh.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(80,40,120,${alpha * 0.5})`;
      ctx.lineWidth = 3;
      ctx.stroke();
      
      // Inner void
      ctx.beginPath();
      ctx.arc(bh.x, bh.y, bh.radius * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(20,10,40,${alpha})`;
      ctx.fill();
      
      // Event horizon
      ctx.beginPath();
      ctx.arc(bh.x, bh.y, bh.radius * 0.15, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0,0,0,${alpha})`;
      ctx.fill();
    }
  }

  function destroyEntity(entity: Entity) {
    if (entity.destroyed) return;
    entity.destroyed = true; entity.alpha = 0;
    eraseArt(entity);
    const cx = entity.x + entity.width / 2, cy = entity.y + entity.height / 2;
    spawnExplosion(cx, cy, entity.width, entity.height, entity.color);
    score += 10; scoreValue.textContent = score.toString();
  }

  function checkBulletCollisions(dt: number) {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const bullet = bullets[i] as any;
      // Text sits on top of the artwork, so it takes the hit first. Attached
      // artwork is checked by shape, since most of its box can be empty.
      const hit = entities.find(entity => !entity.destroyed && !entity.cells
        && bullet.x >= entity.x && bullet.x <= entity.x + entity.width
        && bullet.y >= entity.y && bullet.y <= entity.y + entity.height)
        ?? findArtHit(bullet, dt);
      if (!hit) continue;
      if (bullet.isBlackHole) detonateBlackHole(bullet.x, bullet.y);
      else destroyEntity(hit);
      bullets.splice(i, 1);
    }
  }

  function updateShip(dt: number) {
    // Friction is per 60th of a second, whatever the screen's refresh rate
    const acceleration = roaming ? 600 : 800, friction = 0.98 ** (dt * 60), maxSpeed = roaming ? 340 : 500, turnSpeed = 4;
    if (keys['ArrowLeft'] || keys['KeyA']) ship.angle -= turnSpeed * dt;
    if (keys['ArrowRight'] || keys['KeyD']) ship.angle += turnSpeed * dt;
    ship.thrust = keys['ArrowUp'] || keys['KeyW'];
    if (ship.thrust) { ship.vx += Math.cos(ship.angle) * acceleration * dt; ship.vy += Math.sin(ship.angle) * acceleration * dt; }
    if (keys['ArrowDown'] || keys['KeyS']) { ship.vx -= Math.cos(ship.angle) * acceleration * 0.5 * dt; ship.vy -= Math.sin(ship.angle) * acceleration * 0.5 * dt; }
    const stick = touch?.stick;
    if (stick) {
      ship.angle = turnTowards(ship.angle, stick.angle, 10 * dt);
      ship.thrust ||= stick.thrust > 0;
      ship.vx += Math.cos(stick.angle) * stick.thrust * acceleration * dt;
      ship.vy += Math.sin(stick.angle) * stick.thrust * acceleration * dt;
    }
    ship.vx *= friction; ship.vy *= friction;
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > maxSpeed) { ship.vx = (ship.vx / speed) * maxSpeed; ship.vy = (ship.vy / speed) * maxSpeed; }
    ship.x += ship.vx * dt; ship.y += ship.vy * dt;
    if (ship.x < -30) ship.x = w + 30; if (ship.x > w + 30) ship.x = -30;
    if (roaming) {
      // Wrapping vertically would throw the camera across the page
      const y = Math.max(20, Math.min(worldH - 20, ship.y));
      if (y !== ship.y) { ship.y = y; ship.vy = 0; }
    } else {
      if (ship.y < -30) ship.y = h + 30; if (ship.y > h + 30) ship.y = -30;
    }
    if (ship.thrust && Math.random() > 0.4) {
      const exhaust = ship.angle + Math.PI + (Math.random() - 0.5) * 0.6, spd = 80 + Math.random() * 80;
      particles.push({ x: ship.x - Math.cos(ship.angle) * 14, y: ship.y - Math.sin(ship.angle) * 14, vx: Math.cos(exhaust) * spd + ship.vx * 0.4, vy: Math.sin(exhaust) * spd + ship.vy * 0.4, life: 1, maxLife: 0.3 + Math.random() * 0.2, color: 'rgba(187,154,221,1)', radius: 1 + Math.random() * 1.2 });
    }
  }

  function updateCamera(dt: number) {
    if (!roaming) return;
    // Look a little ahead, so there's more to see in the direction of fire
    const target = ship.y - h / 2 + Math.sin(ship.angle) * h * 0.1;
    const y = Math.max(-HUD_SPACE, Math.min(worldH - h + THUMB_SPACE, target));
    cameraY += (y - cameraY) * (1 - Math.exp(-4 * dt));
  }

  function updateBullets(dt: number) {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; b.pulse += dt * 10;
      // Shots stop at the edge of the screen, so nothing breaks out of sight
      const gone = roaming ? b.y < cameraY - 20 || b.y > cameraY + h + 20 : b.y > h + 50;
      if (b.life <= 0 || gone) bullets.splice(i, 1);
    }
  }

  function updateEntities(dt: number) {
    for (const entity of entities) {
      if (entity.destroyed) { entity.vy += 400 * dt; entity.x += entity.vx * dt; entity.y += entity.vy * dt; entity.rotation += entity.rotationSpeed * dt; entity.alpha -= dt * 1.2; }
    }
  }

  function updateParticles(dt: number) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt / p.maxLife;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function drawBackground() {
    ctx.clearRect(0, 0, w, h);
    if (backgroundCanvas) {
      ctx.drawImage(backgroundCanvas, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#08090e';
      ctx.fillRect(0, 0, w, h);
    }
  }

  function drawFrame() {
    drawBackground();
    ctx.save();
    // Whole pixels keep the text sharp
    const offset = Math.round(cameraY * dpr) / dpr;
    ctx.translate(0, -offset);
    // The nav isn't part of the game, but it should scroll along with the page
    if (roaming && nav && !domRevealed) nav.style.transform = `translateY(${startCameraY - offset}px)`;
    if (roaming && art) ctx.drawImage(art.scenery, 0, 0, art.scenery.width / dpr, art.scenery.height / dpr);
    drawEntities();
    drawBlackHoles();
    drawPickups();
    drawParticles();
    drawBullets();
    if (!victoryTriggered) drawShip();
    ctx.restore();
  }

  /** Point to the nearest piece left when there's nothing in sight. */
  function drawFinder() {
    if (!roaming || victoryTriggered) return;
    let nearest = Infinity;
    for (const { destroyed, edge, y, height } of entities) {
      if (destroyed || edge) continue;
      const middle = y + height / 2 - cameraY;
      if (middle >= 0 && middle <= h) return;
      const distance = middle < 0 ? middle : middle - h;
      if (Math.abs(distance) < Math.abs(nearest)) nearest = distance;
    }
    if (nearest === Infinity) return;
    const direction = Math.sign(nearest);
    const y = direction < 0 ? 100 : h - THUMB_SPACE;
    const bob = reducedMotion.matches ? 0 : Math.sin(gameTime * 5) * 4;
    ctx.save();
    ctx.translate(w / 2, y + bob * direction);
    ctx.scale(1, direction);
    ctx.beginPath(); ctx.moveTo(-12, -6); ctx.lineTo(0, 6); ctx.lineTo(12, -6);
    ctx.strokeStyle = 'rgba(187,154,221,0.9)'; ctx.lineWidth = 3; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function drawEntities() {
    if (art) {
      // Leftover specks fade out behind the victory message
      ctx.save();
      if (victoryTriggered) ctx.globalAlpha = Math.max(0, 1 - (gameTime - victoryTime));
      ctx.drawImage(art.art, 0, 0, art.art.width / dpr, art.art.height / dpr);
      ctx.restore();
    }
    for (const entity of entities) {
      if (entity.alpha <= 0 || entity.cells) continue;
      if (entity.y > cameraY + h || entity.y + entity.height < cameraY) continue;
      ctx.save(); ctx.globalAlpha = Math.max(0, entity.alpha);
      let drawX = entity.x, drawY = entity.y;
      if (entity.destroyed) { const cx = entity.x + entity.width / 2, cy = entity.y + entity.height / 2; ctx.translate(cx, cy); ctx.rotate(entity.rotation); drawX = -entity.width / 2; drawY = -entity.height / 2; }
      if (entity.sprite) {
        ctx.drawImage(entity.sprite, drawX, drawY, entity.sprite.width / dpr, entity.sprite.height / dpr);
      } else {
        const baseline = drawY + (entity.ascent ?? 0);
        for (const line of entity.lines ?? []) { ctx.fillStyle = line.color; ctx.fillRect(drawX, Math.round((baseline + line.offset) * dpr) / dpr, entity.width, line.thickness); }
        ctx.font = entity.font; ctx.fillStyle = entity.color; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.fillText(entity.text, drawX, baseline);
      }
      ctx.restore();
    }
  }

  function drawShip() {
    ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(ship.angle + Math.PI / 2);
    const spread = ship.thrust ? 1.15 : 1.0;
    const pos = shipStars.map(s => ({ x: s.x * spread, y: s.y * spread, radius: s.radius, phase: s.phase }));
    const lineAlpha = ship.thrust ? 0.6 : 0.4;
    ctx.strokeStyle = `rgba(180,150,210,${lineAlpha})`; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(pos[0].x, pos[0].y); ctx.lineTo(pos[1].x, pos[1].y); ctx.lineTo(pos[3].x, pos[3].y); ctx.lineTo(pos[4].x, pos[4].y); ctx.lineTo(pos[2].x, pos[2].y); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = `rgba(160,128,196,${lineAlpha * 0.25})`; ctx.fill();
    for (let i = 0; i < pos.length; i++) {
      const star = pos[i], twinkle = Math.sin(gameTime * 4 + shipStars[i].phase), alpha = 0.6 + 0.4 * twinkle, thrustBoost = ship.thrust ? 1.3 : 1.0;
      ctx.beginPath(); ctx.arc(star.x, star.y, star.radius * 3, 0, Math.PI * 2); ctx.fillStyle = `rgba(160,128,196,${alpha * 0.25 * thrustBoost})`; ctx.fill();
      ctx.beginPath(); ctx.arc(star.x, star.y, star.radius * 1.8, 0, Math.PI * 2); ctx.fillStyle = `rgba(187,154,221,${alpha * 0.4 * thrustBoost})`; ctx.fill();
      ctx.beginPath(); ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2); ctx.fillStyle = `rgba(235,230,245,${alpha * thrustBoost})`; ctx.fill();
    }
    if (ship.thrust) { const pulse = 0.4 + 0.3 * Math.sin(gameTime * 12); ctx.beginPath(); ctx.arc(0, pos[3].y + 6, 5, 0, Math.PI * 2); ctx.fillStyle = `rgba(187,154,221,${pulse})`; ctx.fill(); }
    ctx.restore();
    
    // Draw "armed" indicator when bomb is ready
    if (hasBlackHoleBomb) {
      const pulse = 0.7 + 0.3 * Math.sin(gameTime * 6);
      ctx.save();
      ctx.font = `bold 14px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      // Glow layers
      ctx.fillStyle = `rgba(120,80,180,${pulse * 0.4})`;
      ctx.fillText('ARMED', ship.x - 1, ship.y - 35);
      ctx.fillText('ARMED', ship.x + 1, ship.y - 35);
      ctx.fillText('ARMED', ship.x, ship.y - 34);
      ctx.fillText('ARMED', ship.x, ship.y - 36);
      // Main text
      ctx.fillStyle = `rgba(180,140,220,${pulse})`;
      ctx.fillText('ARMED', ship.x, ship.y - 35);
      ctx.restore();
    }
  }

  function drawBullets() {
    for (const b of bullets) {
      const twinkle = Math.sin(gameTime * 6 + b.pulse), alpha = 0.7 + 0.3 * twinkle, r = b.radius;
      ctx.beginPath(); ctx.arc(b.x, b.y, r * 2, 0, Math.PI * 2); ctx.fillStyle = `rgba(208,216,234,${alpha * 0.2})`; ctx.fill();
      ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.6, 0, Math.PI * 2); ctx.fillStyle = `rgba(208,216,234,${alpha})`; ctx.fill();
    }
  }

  function drawParticles() {
    if (reducedMotion.matches) return;
    for (const p of particles) { ctx.beginPath(); ctx.arc(p.x, p.y, p.radius * p.life, 0, Math.PI * 2); ctx.fillStyle = p.color.replace('1)', `${p.life})`); ctx.fill(); }
  }

  function drawVictory() {
    if (!victoryTriggered) return;
    
    const elapsed = gameTime - victoryTime;
    const fadeIn = Math.min(1, elapsed / 0.5);
    
    // Break the message into lines that fit, with smaller text on small screens
    const messageSize = Math.min(42, w / 14), lineHeight = messageSize * 1.3;
    ctx.save();
    ctx.font = `bold ${messageSize}px monospace`;
    const lines: string[] = [];
    for (const word of victoryMessage.split(' ')) {
      const longer = `${lines.at(-1)} ${word}`;
      if (lines.length > 0 && ctx.measureText(longer).width < w - 40) lines[lines.length - 1] = longer;
      else lines.push(word);
    }
    const lastLine = h / 2 + ((lines.length - 1) * lineHeight) / 2;
    const drawLines = (dx: number, dy: number) => lines.forEach((line, i) =>
      ctx.fillText(line, w / 2 + dx, lastLine - (lines.length - 1 - i) * lineHeight + dy));

    // Draw message with glow
    ctx.globalAlpha = fadeIn;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Glow layers
    ctx.fillStyle = 'rgba(160,128,196,0.3)';
    drawLines(0, -2);
    drawLines(0, 2);
    drawLines(-2, 0);
    drawLines(2, 0);
    
    // Main text
    ctx.fillStyle = 'rgba(235,230,245,1)';
    drawLines(0, 0);
    
    // Score display
    ctx.font = `24px monospace`;
    ctx.fillStyle = 'rgba(208,216,234,0.8)';
    ctx.fillText(`FINAL SCORE: ${score}`, w / 2, lastLine + 50);
    
    // Exit hint (fade in after 1.5s)
    if (elapsed > 1.5) {
      const hintAlpha = Math.min(0.6, (elapsed - 1.5) / 0.5);
      ctx.globalAlpha = hintAlpha;
      ctx.font = `16px monospace`;
      ctx.fillStyle = 'rgba(208,216,234,1)';
      ctx.fillText(roaming ? 'Exit to return to reality' : 'ESC to return to reality', w / 2, lastLine + 100);
    }
    
    ctx.restore();
  }

  function updateVictory() {
    if (!victoryTriggered) return;
    
    const elapsed = gameTime - victoryTime;
    
    // Spawn periodic fireworks for first 3 seconds
    if (elapsed < 3 && Math.random() < 0.08) {
      spawnFirework(
        w * (0.15 + Math.random() * 0.7),
        cameraY + h * (0.2 + Math.random() * 0.4)
      );
    }
  }

  function updateIntro(dt: number) {
    introTime += dt;
    // Ease out cubic
    const t = Math.min(1, introTime / introDuration);
    const eased = 1 - Math.pow(1 - t, 3);
    ship.y = introShipStartY + (introShipEndY - introShipStartY) * eased;

    // Engine exhaust particles during fly-in
    if (Math.random() > 0.2) {
      const exhaust = ship.angle + Math.PI + (Math.random() - 0.5) * 0.6;
      const spd = 100 + Math.random() * 120;
      particles.push({
        x: ship.x + (Math.random() - 0.5) * 6,
        y: ship.y + 14, // behind the ship (pointing up)
        vx: Math.cos(exhaust) * spd * 0.3,
        vy: Math.sin(exhaust) * spd + 60,
        life: 1, maxLife: 0.4 + Math.random() * 0.3,
        color: 'rgba(187,154,221,1)',
        radius: 1.5 + Math.random() * 1.5
      });
    }

    if (t >= 1) {
      introActive = false;
      ship.y = introShipEndY;
      hud.classList.add('active');
    }
  }

  function gameLoop(now: number) {
    const dt = Math.min((now - lastTime) / 1000, 0.1); lastTime = now; gameTime += dt;
    if (entitiesReady) {
      if (introActive) {
        // Intro phase: ship flies in, no player control
        updateIntro(dt);
        updateParticles(dt);
        drawFrame();
        // VHS glitch overlay masks the DOM→canvas transition
        if (introTime < glitchDuration) {
          drawGlitchOverlay(introTime / glitchDuration);
        }
      } else {
        // Normal gameplay
        updateShip(dt);
        fireCooldown -= dt;
        shootIfReady();
        updateCamera(dt);
        updateBullets(dt); 
        updateEntities(dt); 
        updateParticles(dt);
        updatePickups(dt);
        updateBlackHoles(dt);
        checkBulletCollisions(dt);
        checkUpgrades();
        checkVictory();
        updateVictory();
        drawFrame();
        drawFinder();
        if (!victoryTriggered) touch?.draw(ctx, w, h, hasBlackHoleBomb);
        drawVictory();
      }
    }
    else { ctx.fillStyle = '#0a0a0f'; ctx.fillRect(0, 0, w, h); }
    // Hide DOM after the first canvas frame is painted so there's no visible gap
    if (!domHidden && entitiesReady) {
      domHidden = true;
      const mainContent = document.querySelector('main') as HTMLElement;
      if (mainContent) mainContent.style.visibility = 'hidden';
    }
    if (shipModeActive) animId = requestAnimationFrame(gameLoop);
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (!shipModeActive) return;
    if (e.code === 'Tab') {
      e.preventDefault();
      if (document.activeElement === exitButton) dialog.focus({ preventScroll: true });
      else exitButton.focus({ preventScroll: true });
      return;
    }
    if (outroActive) return;
    if (e.code === 'Escape') { e.preventDefault(); deactivateShipMode(); return; }
    // Let Space/Enter activate the exit button instead of firing the ship.
    if (e.target === exitButton) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (e.code === 'Space' && !introActive) shootIfReady();
  }

  function handleKeyUp(e: KeyboardEvent) { keys[e.code] = false; }

  function handleMotionChange() {
    if (!reducedMotion.matches) return;
    particles.length = 0;
    if (outroActive) { cleanupShipMode(); return; }
    if (introActive) {
      introActive = false;
      ship.y = introShipEndY;
      hud.classList.add('active');
    }
  }

  function handleBeforeSwap() {
    deactivateShipMode(true);
  }

  function handleExit() { deactivateShipMode(); }
  function handleCancel(event: Event) {
    // Keep the dialog modal until the game's normal teardown finishes.
    event.preventDefault();
    deactivateShipMode();
  }

  reducedMotion.addEventListener('change', handleMotionChange);
  dialog.addEventListener('cancel', handleCancel);
  // Android's back gesture can close the dialog without asking first
  dialog.addEventListener('close', cleanupShipMode);
  exitButton.addEventListener('click', handleExit);

  // Start the game immediately
  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('keyup', handleKeyUp);
  document.addEventListener('astro:before-swap', handleBeforeSwap, { once: true });

  activateShipMode();
}
