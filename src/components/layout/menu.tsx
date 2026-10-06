import type { ReactNode } from "react";
import { LayoutDashboardIcon, UsersIcon, ChartPieIcon, UserIcon, PlugIcon, House, ChartSpline, UserCog, FilePlus2, CircleDashed, LayoutList, UserX } from "lucide-react";

export type SidebarNavItem = {
	title: string;
	path?: string;
	icon?: ReactNode;
	subItems?: SidebarNavItem[];
	/**
	 * Key this item's count is looked up by — see `NavBadges`.
	 *
	 * Named rather than holding the number itself: this module is a static
	 * import, while the counts are fetched per request in the shell.
	 */
	badgeKey?: NavBadgeKey;
};

/** Nav items that can carry a count. */
export type NavBadgeKey = "newCase";

/** Counts for the badge-carrying nav items; absent means "don't show one". */
export type NavBadges = Partial<Record<NavBadgeKey, number | null>>;

export type SidebarNavGroup = {
	label: string;
	items: SidebarNavItem[];
};

export const navGroups: SidebarNavGroup[] = [
	{
		label: "Main",
		items: [
			{
				title: "Home",
				path: "/home",
				icon: (
					<House
					/>
				),
			},
			{
				title: "Home (Temporary)",
				path: "/home-temp",
				icon: (
					<LayoutList
					/>
				),
			},
			{
				title: "Dashboard",
				path: "/dashboard",
				icon: (
					<LayoutDashboardIcon
					/>
				),
			},
			{
				title: "Call Analytics",
				path: "/analytics",
				icon: (
					<ChartSpline
					/>
				),
			},
			{
				title: "New Case",
				path: "/new-case",
				icon: (
					<FilePlus2
					/>
				),
				badgeKey: "newCase",
			},
			{
				title: "Assign Case",
				path: "/assign-case",
				icon: (
					<UserCog
					/>
				),
			},
			{
				title: "Unassigned Case",
				path: "/unassigned-case",
				icon: (
					<UserX
					/>
				),
			},
			{
				title: "NA Cases",
				path: "/na-cases",
				icon: (
					<CircleDashed
					/>
				),
			},
			// {
			// 	title: "Funnels",
			// 	path: "#/funnels",
			// 	icon: (
			// 		<FunnelIcon
			// 		/>
			// 	),
			// },
			// {
			// 	title: "Retention",
			// 	path: "#/retention",
			// 	icon: (
			// 		<RepeatIcon
			// 		/>
			// 	),
			// },
			// {
			// 	title: "Flows",
			// 	path: "#/flows",
			// 	icon: (
			// 		<GitBranchIcon
			// 		/>
			// 	),
			// },
		],
	},
	// {
	// 	label: "Audiences",
	// 	items: [
	// 		{
	// 			title: "Segments",
	// 			path: "#/segments",
	// 			icon: (
	// 				<UsersIcon
	// 				/>
	// 			),
	// 		},
	// 		{
	// 			title: "Cohorts",
	// 			path: "#/cohorts",
	// 			icon: (
	// 				<ChartPieIcon
	// 				/>
	// 			),
	// 		},
	// 		{
	// 			title: "Profiles",
	// 			path: "#/profiles",
	// 			icon: (
	// 				<UserIcon
	// 				/>
	// 			),
	// 		},
	// 	],
	// },
	// {
	// 	label: "Configure",
	// 	items: [
	// 		{
	// 			title: "Integrations",
	// 			path: "#/integrations",
	// 			icon: (
	// 				<PlugIcon
	// 				/>
	// 			),
	// 		},
	// 	],
	// },
];

export const navLinks: SidebarNavItem[] = [
	...navGroups.flatMap((group) =>
		group.items.flatMap((item) =>
			item.subItems?.length ? [item, ...item.subItems] : [item]
		)
	),
];
