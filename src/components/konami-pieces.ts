/** A breakable chunk of artwork, measured in cells of the hit grid. */
export interface Piece {
	cells: number[];
	x: number;
	y: number;
	width: number;
	height: number;
}

const SPECK = 2;
const SPECK_REACH = 4;

function bounds(cells: number[], cols: number): Piece {
	let left = Number.POSITIVE_INFINITY;
	let top = Number.POSITIVE_INFINITY;
	let right = 0;
	let bottom = 0;
	for (const cell of cells) {
		const x = cell % cols;
		const y = Math.floor(cell / cols);
		left = Math.min(left, x);
		top = Math.min(top, y);
		right = Math.max(right, x);
		bottom = Math.max(bottom, y);
	}
	return { cells, x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/** Group cells that sit within `reach` of each other. */
function connect(cells: Iterable<number>, cols: number, rows: number, reach: number): Piece[] {
	const waiting = new Set(cells);
	const groups: Piece[] = [];
	for (const start of waiting) {
		waiting.delete(start);
		const group = [start];
		// The group grows while it's being read, so this visits every reachable cell.
		for (const cell of group) {
			const x = cell % cols;
			const y = Math.floor(cell / cols);
			for (let ny = Math.max(0, y - reach); ny <= Math.min(rows - 1, y + reach); ny++) {
				for (let nx = Math.max(0, x - reach); nx <= Math.min(cols - 1, x + reach); nx++) {
					const next = ny * cols + nx;
					if (waiting.delete(next)) group.push(next);
				}
			}
		}
		groups.push(bounds(group, cols));
	}
	return groups;
}

/** Break a large shape into uneven chunks around jittered grid points. */
function shatter(shape: Piece, cols: number, size: number, random: () => number): Piece[] {
	// Rules and outlines are only a cell or two thick, so give them longer chunks.
	const target = Math.min(shape.width, shape.height) <= SPECK ? size * 2 : size;
	const across = Math.max(1, Math.round(shape.width / target));
	const down = Math.max(1, Math.round(shape.height / target));
	if (across * down === 1) return [shape];

	const stepX = shape.width / across;
	const stepY = shape.height / down;
	const seeds = Array.from({ length: across * down }, (_, i) => ({
		x: ((i % across) + 0.5 + (random() - 0.5) * 0.6) * stepX,
		y: (Math.floor(i / across) + 0.5 + (random() - 0.5) * 0.6) * stepY,
	}));
	const chunks: number[][] = seeds.map(() => []);
	for (const cell of shape.cells) {
		const x = (cell % cols) - shape.x + 0.5;
		const y = Math.floor(cell / cols) - shape.y + 0.5;
		const column = Math.floor(x / stepX);
		const row = Math.floor(y / stepY);
		let nearest = 0;
		let distance = Number.POSITIVE_INFINITY;
		for (let r = Math.max(0, row - 1); r <= Math.min(down - 1, row + 1); r++) {
			for (let c = Math.max(0, column - 1); c <= Math.min(across - 1, column + 1); c++) {
				const seed = seeds[r * across + c];
				const d = (seed.x - x) ** 2 + (seed.y - y) ** 2;
				if (d < distance) {
					distance = d;
					nearest = r * across + c;
				}
			}
		}
		chunks[nearest].push(cell);
	}
	return chunks.filter((cells) => cells.length > 0).map((cells) => bounds(cells, cols));
}

/**
 * Turn a grid of filled cells into breakable pieces. Small shapes stay whole
 * and large ones shatter. Specks join into dashed lines when they're close
 * together. Isolated specks, like the dots behind a diagram, are left out.
 */
export function splitIntoPieces(
	filled: Uint8Array,
	cols: number,
	rows: number,
	size: number,
	random: () => number = Math.random,
): Piece[] {
	const cells: number[] = [];
	for (let i = 0; i < filled.length; i++) if (filled[i]) cells.push(i);

	const isSpeck = ({ width, height }: Piece) => Math.max(width, height) <= SPECK;
	const shapes = connect(cells, cols, rows, 1);
	const dashed = connect(
		shapes.filter(isSpeck).flatMap((shape) => shape.cells),
		cols,
		rows,
		SPECK_REACH,
	);
	return [...shapes, ...dashed]
		.filter((shape) => !isSpeck(shape))
		.flatMap((shape) => shatter(shape, cols, size, random));
}
