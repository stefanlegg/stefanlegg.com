import { describe, expect, it } from "vitest";
import { scaleAmount } from "./scale-amount";

describe("scaleAmount", () => {
	it.each([
		["170 g", 0.5, "85 g"],
		["250 g", 1.5, "375 g"],
		["5 g", 0.5, "2.5 g"],
		["1/2 tsp", 0.5, "1/4 tsp"],
		["1/2 tsp", 3, "1 1/2 tsp"],
		["1 1/2 tsp", 2, "3 tsp"],
		["1/3 cup", 0.5, "1/6 cup"],
		["0.5 tsp", 0.5, "1/4 tsp"],
		["1 large", 1.5, "1 1/2 large"],
		["3", 2, "6"],
	])("scales %s by %d to %s", (amount, scale, expected) => {
		expect(scaleAmount(amount, scale)).toBe(expected);
	});

	it.each([
		["1 cup", 2, "2 cups"],
		["2 cups", 0.5, "1 cup"],
		["1 loaf", 3, "3 loaves"],
		["18 cookies", 2, "36 cookies"],
	])("keeps the unit in agreement: %s by %d is %s", (amount, scale, expected) => {
		expect(scaleAmount(amount, scale)).toBe(expected);
	});

	it.each([
		["2-3 tbsp", 2, "4-6 tbsp"],
		["12 to 14 cookies", 0.5, "6 to 7 cookies"],
	])("scales both ends of a range: %s by %d is %s", (amount, scale, expected) => {
		expect(scaleAmount(amount, scale)).toBe(expected);
	});

	it("leaves unmeasured amounts and the original scale alone", () => {
		expect(scaleAmount("to taste", 3)).toBe("to taste");
		expect(scaleAmount("0.5 tsp", 1)).toBe("0.5 tsp");
	});
});
