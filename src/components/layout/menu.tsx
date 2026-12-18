import type { ReactNode } from "react";
import { LayoutDashboardIcon, UsersIcon, ChartPieIcon, UserIcon, PlugIcon, House, ChartSpline, UserCog, FilePlus2, LayoutList, Gavel } from "lucide-react";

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
	/**
	 * Other routes that count as this item — for pages reached through tabs
	 * inside it, so the item stays highlighted and titles the header there.
	 */
	matchPaths?: string[];
};

/**
 * True when `pathname` is this item's page, a page beneath it (e.g. an
 * Insolvency case under /insolvency), or one of its tabs.
 */
export function isNavItemActive(item: SidebarNavItem, pathname: string): boolean {
	if (!item.path) return false;
	return (
		pathname === item.path ||
		pathname.startsWith(`${item.path}/`) ||
		(item.matchPaths?.includes(pathname) ?? false)
	);
}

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
				// Previous Cases, NA Cases and Monthly Collection are tabs on this page — see
				// CaseTabs — rather than items of their own.
				matchPaths: ["/unassigned-case", "/na-cases", "/payments"],
			},
			{
				title: "Insolvency",
				path: "/insolvency",
				icon: (
					<Gavel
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
