import { expect, it } from "vitest";
import formatDate from "./formatDate";

it("formats a frontmatter date without shifting the day", () => {
	expect(formatDate(new Date("2024-01-15"))).toBe("1/15/2024");
});
