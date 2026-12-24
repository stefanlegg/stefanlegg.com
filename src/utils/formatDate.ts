export default function formatDate(date: Date) {
	// Date-only frontmatter parses as midnight UTC, so format in UTC to keep the same day.
	return new Intl.DateTimeFormat("en-US", { timeZone: "UTC" }).format(date);
}
