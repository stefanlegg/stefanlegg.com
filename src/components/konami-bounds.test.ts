import { describe, expect, it } from "vitest";
import { getWorldSpan, placeInViewport } from "./konami-bounds";

const place = (x: number, y: number, width = 20, height = 30) =>
	placeInViewport({ x, y, width, height }, 1000, 800);

it("counts small letters that are fully on screen", () => {
	expect(place(500, 400, 6, 9)).toBe("inside");
	expect(place(0, 0, 6, 9)).toBe("inside");
});

it("ignores slivers of letters cut off by the viewport", () => {
	expect(place(-15, 400)).toBe("edge");
	expect(place(500, 795)).toBe("edge");
	expect(place(998, 400, 6, 9)).toBe("edge");
});

it("counts cut-off letters that are still mostly visible", () => {
	expect(place(-3, 400)).toBe("inside");
	expect(place(-1, 400, 6, 9)).toBe("inside");
});

it("drops letters outside the viewport", () => {
	expect(place(500, 800)).toBe("outside");
	expect(place(-40, 400)).toBe("outside");
});

describe("getWorldSpan", () => {
	it("centers the world on the visible part of the page", () => {
		expect(getWorldSpan(2000, 800, 6000, 2400)).toEqual({ top: -800, height: 2400 });
	});

	it("stays inside the page at either end", () => {
		expect(getWorldSpan(100, 800, 6000, 2400)).toEqual({ top: -100, height: 2400 });
		expect(getWorldSpan(5200, 800, 6000, 2400)).toEqual({ top: -1600, height: 2400 });
	});

	it("covers the whole page when it's short", () => {
		expect(getWorldSpan(200, 800, 1000, 2400)).toEqual({ top: -200, height: 1000 });
		expect(getWorldSpan(0, 800, 500, 2400).height).toBe(800);
	});
});
