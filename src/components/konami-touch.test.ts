import { describe, expect, it } from "vitest";
import { readStick, turnTowards } from "./konami-touch";

describe("readStick", () => {
	it("ignores a resting thumb", () => {
		expect(readStick(3, -4)).toBeNull();
	});

	it("only turns on a small push", () => {
		expect(readStick(0, -15)).toEqual({ angle: -Math.PI / 2, thrust: 0 });
	});

	it("reaches full power at the rim and no more", () => {
		expect(readStick(52, 0)?.thrust).toBe(1);
		expect(readStick(300, 0)?.thrust).toBe(1);
	});
});

describe("turnTowards", () => {
	it("takes the short way across the wrap", () => {
		expect(turnTowards(3, -3, 0.1)).toBeCloseTo(3.1);
		expect(turnTowards(-3, 3, 0.1)).toBeCloseTo(-3.1);
	});

	it("doesn't overshoot", () => {
		expect(turnTowards(0, 0.05, 1)).toBeCloseTo(0.05);
	});
});
