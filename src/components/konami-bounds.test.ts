import { expect, it } from "vitest";
import { placeInViewport } from "./konami-bounds";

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
