export type WorkItem = {
	demo?: "variants" | "bundle" | "price" | "volume";
	title: string;
	description: string;
	link: string;
	helpLink?: string;
	details: string[];
	company: string;
};

const work: WorkItem[] = [
	{
		title: "Catalog Pricing by Vendor",
		description:
			"When a vendor’s terms changed, B2B merchants had to match a product export with a catalog export just to find the items to reprice. I added a vendor filter to catalogs and a vendor column to the CSV. Now merchants can export one vendor’s products, edit the prices, and import the same file.",
		link: "https://www.shopify.com/editions/fall2026#vendor-column-in-catalog-csvs",
		details: ["Solo project", "Fall ’26 Editions"],
		company: "Shopify",
	},
	{
		title: "Cart Preview in Shopify Markets",
		description:
			"What would a buyer in Canada actually pay? I helped extend “View as” in the Markets graph with a simulated checkout. Merchants will be able to add products and enter a shipping address to check availability, prices, discounts, shipping options, and the final total right in Shopify admin.",
		link: "https://www.shopify.com/editions/fall2026#cart-preview-in-markets-graph",
		details: ["Announced", "Fall ’26 Editions"],
		company: "Shopify",
	},
	{
		title: "Variant Publishing",
		demo: "variants",
		description:
			"I helped build a feature Shopify merchants had requested for years. They can now publish individual variants to sales channels and to catalogs assigned to markets or B2B buyers.",
		link: "https://www.shopify.com/editions/spring2026#variant-level-publishing-for-products",
		helpLink: "https://help.shopify.com/en/manual/products/variants/publish-variants",
		details: ["Spring ’26 Editions"],
		company: "Shopify",
	},
	{
		title: "Compare-at Pricing",
		demo: "price",
		description:
			"Shipped compare-at price support for catalogs, showing original vs. discounted prices per audience.",
		link: "https://shopify.dev/docs/apps/build/b2b/manage-catalogs",
		details: ["React", "TypeScript", "GraphQL"],
		company: "Shopify",
	},
	{
		title: "Unified Markets & Catalogs Experience",
		description:
			"Helped build the catalogs side of the new Markets experience. Markets define the audience (B2B, retail, regions); catalogs control what they see and at what price.",
		link: "https://www.shopify.com/editions/summer2024#expand-across-markets",
		details: ["React", "TypeScript"],
		company: "Shopify",
	},
	{
		title: "Cart Transform",
		demo: "bundle",
		description:
			"Helped build cart transformation functions for price overrides, bundle expansion, and line item customization at checkout.",
		link: "https://www.shopify.com/editions/summer2023#cart-transform-api",
		details: ["TypeScript", "Rust"],
		company: "Shopify",
	},
	{
		title: "Quantity Rules & Volume Pricing",
		demo: "volume",
		description:
			"Shipped order minimums, maximums, and increments for catalogs to support real wholesale purchasing workflows.",
		link: "https://www.shopify.com/editions/summer2023#b2b-volume-pricing",
		details: ["React", "TypeScript", "GraphQL"],
		company: "Shopify",
	},
	{
		title: "Catalogs",
		description:
			"Helped build the catalog system that controls which products are published to which customers. Powers both B2B and international commerce.",
		link: "https://www.shopify.com/editions/winter2023#expand-with-b2b",
		details: ["React", "TypeScript", "GraphQL"],
		company: "Shopify",
	},
	{
		title: "Price Lists",
		description:
			"Shipped the pricing primitive that lets merchants set custom prices per audience. Supports fixed prices and percentage-based adjustments on any variant.",
		link: "https://shopify.dev/docs/api/admin-graphql/latest/objects/PriceList",
		details: ["React", "TypeScript", "GraphQL"],
		company: "Shopify",
	},
	{
		title: "Polaris & Accessibility",
		description:
			"Ongoing contributions to Shopify's open-source design system and accessibility improvements across admin.",
		link: "https://www.shopify.com/editions/summer2023#app-design-guidelines-and-polaris",
		details: ["React", "TypeScript"],
		company: "Shopify",
	},
	{
		title: "LanSchool Air",
		description:
			"Helped build the teacher-facing web interface for a cloud classroom management platform. Joined pre-launch, shipped through the COVID-19 remote learning surge.",
		link: "https://lanschool.com/solutions/lanschool-air",
		details: ["TypeScript", "Angular"],
		company: "Lenovo (LanSchool)",
	},
];

export default work;
