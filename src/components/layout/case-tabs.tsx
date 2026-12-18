"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleDashed, ReceiptText, UserCog, UserX } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The case queues an admin works through, and the month's collection, shown as tabs across the top
 * of each instead of three sidebar items.
 *
 * Links rather than in-page tabs: each queue stays its own route, so it loads
 * only its own data, keeps its URL for bookmarks, and the browser's back
 * button moves between them.
 */
export const CASE_TABS = [
	{ path: "/assign-case", label: "Assign Case", icon: UserCog },
	{ path: "/unassigned-case", label: "Previous Cases", icon: UserX },
	{ path: "/na-cases", label: "NA Cases", icon: CircleDashed },
	{ path: "/payments", label: "Monthly Collection", icon: ReceiptText },
] as const;

/** Styled as the app's Tabs component, so it reads as the same control. */
export function CaseTabs() {
	const pathname = usePathname();

	return (
		<nav
			aria-label="Case queues"
			className="inline-flex h-9 w-fit shrink-0 items-center gap-0.5 rounded-lg bg-muted p-[3px]"
		>
			{CASE_TABS.map(({ path, label, icon: Icon }) => {
				const active = pathname === path;
				return (
					<Link
						key={path}
						href={path}
						aria-current={active ? "page" : undefined}
						className={cn(
							"inline-flex h-full items-center gap-1.5 rounded-md border border-transparent px-3 text-sm font-medium whitespace-nowrap transition-all focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none [&_svg]:size-4 [&_svg]:shrink-0",
							active
								? "bg-background text-foreground shadow-sm dark:border-input dark:bg-input/30"
								: "text-foreground/60 hover:text-foreground dark:text-muted-foreground dark:hover:text-foreground",
						)}
					>
						<Icon />
						{label}
					</Link>
				);
			})}
		</nav>
	);
}
