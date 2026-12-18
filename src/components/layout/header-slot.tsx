"use client";

import {
	createContext,
	useContext,
	useState,
	type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Separator } from "@/components/ui/separator";

/**
 * Lets a page put its own content in the app header, beside the title — Call
 * Analytics' figures, for one.
 *
 * The header lives in the shared layout, which stays mounted between pages,
 * so a page can't pass it props. Instead the header renders a target and the
 * page portals into it; leaving the page unmounts the portal and the header
 * is back to just the title.
 */
const HeaderSlotContext = createContext<{
	target: HTMLElement | null;
	setTarget: (node: HTMLElement | null) => void;
} | null>(null);

export function HeaderSlotProvider({ children }: { children: ReactNode }) {
	const [target, setTarget] = useState<HTMLElement | null>(null);
	return (
		<HeaderSlotContext.Provider value={{ target, setTarget }}>
			{children}
		</HeaderSlotContext.Provider>
	);
}

/** Where the header shows a page's content; empty, it takes no room. */
export function HeaderSlotTarget() {
	const slot = useContext(HeaderSlotContext);
	return (
		<div
			ref={slot?.setTarget}
			className="flex min-w-0 flex-1 items-center gap-3 empty:hidden"
		/>
	);
}

/** Renders its children in the header, after a divider from the title. */
export function HeaderSlot({ children }: { children: ReactNode }) {
	const slot = useContext(HeaderSlotContext);
	if (!slot?.target) return null;
	return createPortal(
		<>
			<Separator
				className="h-4 data-[orientation=vertical]:self-center"
				orientation="vertical"
			/>
			<div className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
				{children}
			</div>
		</>,
		slot.target,
	);
}
