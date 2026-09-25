"use client";

import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils";

/** One column's identity and its starting width in pixels. */
export type ColumnDef = {
	key: string;
	label: string;
	/** Starting width; the user's own value takes over once they drag. */
	width: number;
	/** Right-aligns the header and is applied to cells by the row. */
	align?: "right";
};

/** Below this a column becomes unreadable, so dragging stops here. */
const MIN_WIDTH = 56;

/**
 * Column widths persist per browser: an officer who narrows the employer
 * columns should not have to redo it on every visit.
 */
const STORAGE_KEY = "assign-case:column-widths";

/**
 * Manages column widths for a resizable table.
 *
 * Widths live here rather than in the table so both the `<colgroup>` and the
 * header handles read the same source. Restored from localStorage on mount
 * rather than during render, so the server and client agree on first paint.
 */
export function useColumnWidths(columns: ColumnDef[]) {
	// Read through useSyncExternalStore rather than an effect: the server has no
	// localStorage, so the stored widths must not be part of the first render.
	const stored = useSyncExternalStore(
		subscribe,
		() => readStored(),
		// Server snapshot — no saved widths exist, so the defaults stand.
		() => null,
	);

	const widths = useMemo(() => {
		const defaults = Object.fromEntries(
			columns.map((column) => [column.key, column.width]),
		);
		// Merged over the defaults so a column added later still gets a width.
		return stored ? { ...defaults, ...stored } : defaults;
	}, [columns, stored]);

	const setWidth = useCallback(
		(key: string, width: number) => {
			write({ ...widths, [key]: Math.max(MIN_WIDTH, Math.round(width)) });
		},
		[widths],
	);

	const reset = useCallback(() => write(null), []);

	return { widths, setWidth, reset };
}

/** Listeners for the width store — one per mounted table. */
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

/**
 * Cached so `getSnapshot` returns a stable reference — parsing on every call
 * would hand React a new object each time and loop forever.
 */
let cachedRaw: string | null = null;
let cachedValue: Record<string, number> | null = null;

function readStored(): Record<string, number> | null {
	let raw: string | null = null;
	try {
		raw = window.localStorage.getItem(STORAGE_KEY);
	} catch {
		return null;
	}
	if (raw === cachedRaw) return cachedValue;

	cachedRaw = raw;
	try {
		cachedValue = raw ? (JSON.parse(raw) as Record<string, number>) : null;
	} catch (error) {
		console.error("Could not restore column widths", error);
		cachedValue = null;
	}
	return cachedValue;
}

function write(next: Record<string, number> | null) {
	try {
		if (next) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
		else window.localStorage.removeItem(STORAGE_KEY);
	} catch (error) {
		console.error("Could not save column widths", error);
	}
	for (const listener of listeners) listener();
}

/**
 * A header cell with a drag handle on its right edge.
 *
 * Dragging is tracked on the window rather than the handle so the pointer can
 * leave the 4px strip mid-drag without dropping it.
 */
export function ResizableHead({
	column,
	width,
	onResize,
	className,
}: {
	column: ColumnDef;
	width: number;
	onResize: (key: string, width: number) => void;
	className?: string;
}) {
	const [dragging, setDragging] = useState(false);
	const start = useRef({ x: 0, width: 0 });

	useEffect(() => {
		if (!dragging) return;

		const onMove = (event: PointerEvent) => {
			onResize(column.key, start.current.width + (event.clientX - start.current.x));
		};
		const onUp = () => setDragging(false);

		window.addEventListener("pointermove", onMove);
		window.addEventListener("pointerup", onUp);
		// Stops the drag selecting text across the table while resizing.
		const previousSelect = document.body.style.userSelect;
		document.body.style.userSelect = "none";
		document.body.style.cursor = "col-resize";

		return () => {
			window.removeEventListener("pointermove", onMove);
			window.removeEventListener("pointerup", onUp);
			document.body.style.userSelect = previousSelect;
			document.body.style.cursor = "";
		};
	}, [dragging, column.key, onResize]);

	return (
		<TableHead
			// On the cell too: thead backgrounds are unreliable in some browsers,
			// and the cell has to be opaque for the sticky header.
			className={cn(
				"relative bg-muted select-none dark:bg-background",
				column.align === "right" && "text-right",
				className,
			)}
		>
			{column.label}
			{/* Runs the full height of the scroll container, not just the header
			    cell, so the divider is grabbable anywhere down the column. The
			    container clips the overflow; `group` drives the hover tint, since a
			    1px strip is hard to aim at with :hover alone. */}
			<span
				role="separator"
				aria-orientation="vertical"
				aria-label={`Resize ${column.label}`}
				onPointerDown={(event) => {
					event.preventDefault();
					start.current = { x: event.clientX, width };
					setDragging(true);
				}}
				// Double-click snaps back to this column's default.
				onDoubleClick={() => onResize(column.key, column.width)}
				className="group/handle absolute top-0 right-0 z-20 flex h-screen w-3 translate-x-1/2 cursor-col-resize touch-none justify-center"
			>
				<span
					className={cn(
						"h-full w-px transition-colors",
						dragging
							? "w-0.5 bg-(--sidebar-accent)"
							: "bg-transparent group-hover/handle:w-0.5 group-hover/handle:bg-(--sidebar-accent)",
					)}
				/>
			</span>
		</TableHead>
	);
}
