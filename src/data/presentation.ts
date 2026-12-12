type Social = {
	label: string;
	link: string;
};

type Presentation = {
	mail: string;
	title: string;
	socials: Social[];
	profile?: string;
};

const presentation: Presentation = {
	mail: "",
	title: "Stefan Legg",
	// profile: "/profile.webp",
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
