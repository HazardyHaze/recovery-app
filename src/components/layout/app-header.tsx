"use client";

import { usePathname } from "next/navigation";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbList,
	BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { isNavItemActive, navLinks } from "@/components/layout/menu";
import { CustomTrigger } from "@/components/layout/custom-trigger";
import { NavUser } from "@/components/layout/nav-user";
import { HeaderSlotTarget } from "@/components/layout/header-slot";
import { HelpCircleIcon, BellIcon } from "lucide-react";

export function AppHeader() {
	const pathname = usePathname();
	const activeItem = navLinks.find((item) => isNavItemActive(item, pathname));

	return (
		<header className="sticky top-0 z-50 flex h-(--app-header-height) w-full shrink-0 items-center justify-between gap-2 border-b bg-background px-4 md:px-6">
			<div className="flex min-w-0 flex-1 items-center gap-3">
				<CustomTrigger place="navbar" />
				<Breadcrumb className="shrink-0">
					<BreadcrumbList>
						<BreadcrumbItem>
							<BreadcrumbPage>{activeItem?.title}</BreadcrumbPage>
						</BreadcrumbItem>
					</BreadcrumbList>
				</Breadcrumb>
				{/* A page's own figures, beside its title — see HeaderSlot. */}
				<HeaderSlotTarget />
			</div>
			<div className="flex shrink-0 items-center gap-3">
				<Button size="icon-sm" variant="outline">
					<HelpCircleIcon
					/>
				</Button>
				<Button aria-label="Notifications" size="icon-sm" variant="outline">
					<BellIcon
					/>
				</Button>
				<Separator
					className="h-4 data-[orientation=vertical]:self-center"
					orientation="vertical"
				/>
				<NavUser />
			</div>
		</header>
	);
}
