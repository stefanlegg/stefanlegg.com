interface Bounds {
	x: number;
	y: number;
	width: number;
	height: number;
}

const EDGE_MARGIN = 10;

/**
 * Locate a letter relative to the viewport. "edge" letters are cut off with
 * only a sliver showing, so they render without blocking victory. Small
 * letters that fit entirely on screen still count.
 */
export function placeInViewport(
	{ x, y, width, height }: Bounds,
	viewportWidth: number,
	viewportHeight: number,
): "outside" | "edge" | "inside" {
	const visibleX = Math.min(x + width, viewportWidth) - Math.max(x, 0);
	const visibleY = Math.min(y + height, viewportHeight) - Math.max(y, 0);
	if (visibleX <= 0 || visibleY <= 0) return "outside";
	const cutOff = x < 0 || y < 0 || x + width > viewportWidth || y + height > viewportHeight;
	const sliver =
		visibleX < Math.min(EDGE_MARGIN, width / 2) || visibleY < Math.min(EDGE_MARGIN, height / 2);
	return cutOff && sliver ? "edge" : "inside";
}
