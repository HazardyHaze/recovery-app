"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LogoIcon } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarRail,
} from "@/components/ui/sidebar";
import { AppSearch } from "@/components/layout/app-search";
import {
	isNavItemActive,
	navGroups,
	type NavBadges,
} from "@/components/layout/menu";
import { CustomTrigger } from "@/components/layout/custom-trigger";
import { LatestChange } from "@/components/layout/latest-change";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { SettingsIcon } from "lucide-react";

/**
 * Counts for the nav badges, fetched by the shell.
 *
 * Passed in rather than fetched here: this is a client component rendered on
 * every page, so fetching would mean a request per navigation and a badge that
 * pops in after paint.
 */
export function AppSidebar({ badges }: { badges?: NavBadges }) {
	const pathname = usePathname();

	return (
		<Sidebar
			className={cn(
				"*:data-[slot=sidebar-inner]:bg-background",
				"transition-[left,right,top,width] group-data-[collapsible=offcanvas]:top-[calc(var(--app-header-height)*0.5)]"
			)}
			collapsible="offcanvas"
			variant="sidebar"
		>
			<SidebarHeader className="h-(--app-header-height,3rem) flex-row items-center justify-between">
				<Button variant="ghost" render={<Link href="/" />} nativeButton={false}><LogoIcon /><span className="font-medium">Collection</span></Button>
				<CustomTrigger place="sidebar" />
			</SidebarHeader>
			<SidebarContent>
				<SidebarGroup>
					<AppSearch />
				</SidebarGroup>
				{navGroups.map((group) => (
					<SidebarGroup key={group.label}>
						<SidebarGroupLabel className="group-data-[collapsible=icon]:pointer-events-none">
							{group.label}
						</SidebarGroupLabel>
						<SidebarMenu className="gap-1">
							{group.items.map((item) => {
								const count = item.badgeKey
									? badges?.[item.badgeKey]
									: undefined;
								// Zero is shown — an empty queue is a real answer, and a badge
								// that vanishes is indistinguishable from one that never
								// loaded. Only `null` (the fetch failed) hides it, so the
								// sidebar never claims a count the backend didn't confirm.
								const showBadge = typeof count === "number";

								return (
									<SidebarMenuItem key={item.title}>
										<SidebarMenuButton
											isActive={isNavItemActive(item, pathname)}
											tooltip={
												showBadge ? `${item.title} (${count})` : item.title
											}
											render={<Link href={item.path ?? "#"} />}
											className="hover:bg-(--sidebar-accent)/15 hover:text-foreground data-active:bg-(--sidebar-accent) data-active:text-(--sidebar-accent-foreground) data-active:hover:bg-(--sidebar-accent) data-active:hover:text-(--sidebar-accent-foreground)"
										>
											{item.icon}
											<span>{item.title}</span>
											{showBadge ? (
												// Inline, directly after the label, rather than the
												// kit's SidebarMenuBadge — that one absolutely
												// positions itself at the right edge, which strands
												// the count far from the word it counts.
												//
												// A div, not a span: the button truncates its last
												// span, so a span here would take that rule and let
												// the label overflow instead.
												//
												// Tinted so it reads as a count at a glance, and
												// capped so a large backlog can't widen the rail.
												// Hidden when collapsed to icons, where the tooltip
												// carries the number instead.
												//
												// Muted at zero: an accent chip signals "there is
												// something here", which is the wrong cue for an
												// empty queue. Still present, just quiet.
												<div
													className={cn(
														"ml-1 flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full px-1.5 text-[0.6875rem] font-medium tabular-nums group-data-[collapsible=icon]:hidden group-data-active/menu-button:bg-(--sidebar-accent-foreground)/20 group-data-active/menu-button:text-(--sidebar-accent-foreground)",
														count > 0
															? "bg-(--sidebar-accent)/15 text-(--sidebar-accent)"
															: "bg-muted text-muted-foreground",
													)}
												>
													{count > 99 ? "99+" : count}
												</div>
											) : null}
										</SidebarMenuButton>
									</SidebarMenuItem>
								);
							})}
						</SidebarMenu>
					</SidebarGroup>
				))}
			</SidebarContent>
			<SidebarFooter className="px-4">
				<LatestChange />
				<div className="flex items-center pt-4 pb-2">
					<ThemeSwitcher />
					<Button className="text-muted-foreground" size="icon-sm" variant="ghost" render={<a aria-label="Settings" href="#" />} nativeButton={false}><SettingsIcon
                    							/></Button>
				</div>
			</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	);
}
