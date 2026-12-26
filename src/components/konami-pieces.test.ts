import { describe, expect, it } from "vitest";
import { splitIntoPieces } from "./konami-pieces";

/** Each character is one cell, and anything but a dot is filled. */
function split(rows: string[], size: number) {
	const filled = Uint8Array.from(rows.join(""), (char) => (char === "." ? 0 : 1));
	return splitIntoPieces(filled, rows[0].length, rows.length, size, () => 0.5);
}

describe("splitIntoPieces", () => {
	it("keeps separate small shapes whole", () => {
		const pieces = split(["####....###", "####....###", "####....###"], 5);
		expect(pieces.map(({ x, width, height }) => [x, width, height])).toEqual([
			[0, 4, 3],
			[8, 3, 3],
		]);
	});

	it("shatters a large shape without losing or sharing a cell", () => {
		const pieces = split(Array(20).fill("#".repeat(20)), 5);
		expect(pieces).toHaveLength(16);
		const cells = pieces.flatMap((piece) => piece.cells);
		expect(cells).toHaveLength(400);
		expect(new Set(cells).size).toBe(400);
	});

	it("breaks thin lines into longer chunks", () => {
		expect(split(["#".repeat(40)], 5)).toHaveLength(4);
	});

	it("joins dashes into a line", () => {
		const pieces = split(["#..#..#..#"], 20);
		expect(pieces).toHaveLength(1);
		expect(pieces[0]).toMatchObject({ x: 0, width: 10 });
	});

	it("leaves out isolated specks", () => {
		expect(
			split(
				["#....#....#", "...........", "...........", "...........", "...........", "#....#....#"],
				5,
			),
		).toEqual([]);
	});
});
