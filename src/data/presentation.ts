type Social = {
	label: string;
	link: string;
};

type Presentation = {
	mail: string;
	title: string;
	description: string;
	socials: Social[];
	profile?: string;
};

const presentation: Presentation = {
	mail: "",
	title: "Stefan Legg",
	// profile: "/profile.webp",
	description:
		"I’ve spent over 16 years building for the web. These days, I work on catalogs, markets, and publishing.",
	socials: [
		{
			label: "X",
			link: "https://x.com/stefanlegg",
		},
		{
			label: "Github",
			link: "https://github.com/stefanlegg",
		},
	],
};

export default presentation;
