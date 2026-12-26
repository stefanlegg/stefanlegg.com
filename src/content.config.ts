import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const postsCollection = defineCollection({
	loader: glob({ pattern: "**/[^_]*.md", base: "./src/content/posts" }),
	schema: z.object({
		title: z.string(),
		publishedAt: z.coerce.date(),
		modifiedAt: z.coerce.date().optional(),
		description: z.string(),
		isDraft: z.boolean().default(false),
	}),
});

const bookmarksCollection = defineCollection({
	loader: glob({ pattern: "**/[^_]*.md", base: "./src/content/bookmarks" }),
	schema: z.object({
		title: z.string(),
		publishedAt: z.coerce.date(),
		description: z.string(),
		url: z.url(),
	}),
});

const recipesCollection = defineCollection({
	loader: glob({ pattern: "**/[^_]*.md", base: "./src/content/recipes" }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		makes: z.string(),
		time: z.string(),
		source: z.object({ name: z.string(), url: z.url() }).optional(),
		// Group to ingredient to amount, shown in the order they appear in the file.
		ingredients: z.record(z.string(), z.record(z.string(), z.coerce.string())),
	}),
});

export const collections = {
	posts: postsCollection,
	bookmarks: bookmarksCollection,
	recipes: recipesCollection,
};
