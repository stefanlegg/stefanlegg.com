const NUMBER = String.raw`\d+\s+\d+/\d+|\d+/\d+|\d+(?:\.\d+)?`;
const AMOUNT = new RegExp(`^(${NUMBER})(?:(\\s*[-–]\\s*|\\s+to\\s+)(${NUMBER}))?(.*)$`);

// Weights read best as decimals. Spoons, cups, and counts read best as fractions.
const METRIC = /^\s*(?:mg|g|kg|ml|l)\b/i;
const DENOMINATORS = [1, 2, 3, 4, 6, 8, 16];

const PLURALS: Record<string, string> = {
	batch: "batches",
	can: "cans",
	clove: "cloves",
	cookie: "cookies",
	cup: "cups",
	loaf: "loaves",
	package: "packages",
	piece: "pieces",
	pinch: "pinches",
	slice: "slices",
	stick: "sticks",
};
const SINGULARS = Object.fromEntries(Object.entries(PLURALS).map(([one, many]) => [many, one]));

function parse(text: string): number {
	return text.split(/\s+/).reduce((sum, part) => {
		const [top, bottom = "1"] = part.split("/");
		return sum + Number(top) / Number(bottom);
	}, 0);
}

function toDecimal(value: number): string {
	return String(Number(value.toFixed(value >= 10 ? 0 : 2)));
}

function toFraction(value: number): string {
	const bottom = DENOMINATORS.find((d) => Math.abs(value * d - Math.round(value * d)) < 0.001);
	if (!bottom) return toDecimal(value);
	const total = Math.round(value * bottom);
	const whole = Math.floor(total / bottom);
	const top = total % bottom;
	if (!top) return String(whole);
	return whole ? `${whole} ${top}/${bottom}` : `${top}/${bottom}`;
}

/** Scale "1/2 tsp", "170 g", or "2 to 3 cups". Text without a leading number is left alone. */
export function scaleAmount(amount: string, scale: number): string {
	const match = amount.match(AMOUNT);
	if (!match || scale === 1) return amount;

	const [, low, separator, high, unit] = match;
	const format = METRIC.test(unit) ? toDecimal : toFraction;
	const largest = parse(high ?? low) * scale;
	const scaled = [low, high].filter(Boolean).map((part) => format(parse(part) * scale));

	const words = largest > 1 ? PLURALS : SINGULARS;
	const agreed = unit.replace(/^(\s*)([a-z]+)/i, (_, space, word) => space + (words[word] ?? word));
	return scaled.join(separator) + agreed;
}
