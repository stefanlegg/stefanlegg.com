const WHEEL_THRESHOLD = 6;
const PULL_THRESHOLD = 3;
const PULL_DISTANCE = 40;
/** Mobile toolbars slide around, so the bottom is a little fuzzy there. */
const TOUCH_SLACK = 24;

export function initScrollSecret(element: HTMLElement): void {
	const controller = new AbortController();
	const options = { passive: true, signal: controller.signal };
	const distanceToBottom = () =>
		document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
	let overscrollCount = 0;

	function pushPast(threshold: number) {
		overscrollCount++;
		if (overscrollCount >= threshold) element.classList.add("visible");
	}
	function reset() {
		element.classList.remove("visible");
		overscrollCount = 0;
	}

	if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
		window.addEventListener(
			"wheel",
			(e) => {
				if (e.deltaY > 0) {
					if (distanceToBottom() <= 10) pushPast(WHEEL_THRESHOLD);
				} else if (e.deltaY < 0) {
					reset();
				}
			},
			options,
		);
	} else {
		// Count separate pulls that begin at the bottom and keep going.
		let startY: number | null = null;
		window.addEventListener(
			"touchstart",
			({ touches }) => {
				// Dragging inside an open dialog, like the game, isn't scrolling the page.
				const inDialog = document.querySelector("dialog[open]") !== null;
				const atBottom = !inDialog && touches.length === 1 && distanceToBottom() <= TOUCH_SLACK;
				startY = atBottom ? touches[0].clientY : null;
			},
			options,
		);
		window.addEventListener(
			"touchmove",
			({ touches }) => {
				if (startY === null || startY - touches[0].clientY < PULL_DISTANCE) return;
				startY = null;
				pushPast(PULL_THRESHOLD);
			},
			options,
		);
		window.addEventListener(
			"scroll",
			() => {
				if (distanceToBottom() > TOUCH_SLACK * 3) reset();
			},
			options,
		);
	}

	document.addEventListener("astro:before-swap", () => controller.abort(), {
		once: true,
		signal: controller.signal,
	});
}
