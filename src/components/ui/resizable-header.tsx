"use client";

import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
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
	/**
	 * Reads the value to order by. Absent means the column cannot be sorted —
	 * the editable ones are left out, since sorting by a field while it is being
	 * changed would move the row out from under the officer mid-edit.
	 */
	sortBy?: (row: never) => string | number | null;
};

/** Which column the table is ordered by, and in which direction. */
export type SortState = {
	key: string;
	direction: "asc" | "desc";
} | null;

/**
 * Cycles a column through ascending → descending → unsorted.
 *
 * The third state matters: it returns the table to the order the backend sent,
 * which no sort can reproduce.
 */
export function nextSort(current: SortState, key: string): SortState {
	if (current?.key !== key) return { key, direction: "asc" };
	if (current.direction === "asc") return { key, direction: "desc" };
	return null;
}

/**
 * Orders rows by a column, leaving the input untouched.
 *
 * Blanks always sort last regardless of direction — an absent figure is not a
 * small one, and burying the empties keeps the useful rows together.
 */
export function sortRows<T>(
	rows: T[],
	columns: ColumnDef[],
	sort: SortState,
): T[] {
	if (!sort) return rows;

	const column = columns.find((entry) => entry.key === sort.key);
	const read = column?.sortBy as ((row: T) => string | number | null) | undefined;
	if (!read) return rows;

	const factor = sort.direction === "asc" ? 1 : -1;

	return rows.slice().sort((a, b) => {
		const left = read(a);
		const right = read(b);

		const leftBlank = left === null || left === undefined || left === "";
		const rightBlank = right === null || right === undefined || right === "";
		if (leftBlank || rightBlank) {
			return leftBlank && rightBlank ? 0 : leftBlank ? 1 : -1;
		}

		if (typeof left === "number" && typeof right === "number") {
			return (left - right) * factor;
		}
		return (
			String(left).localeCompare(String(right), "en-MY", { numeric: true }) *
			factor
		);
	});
}

/** Below this a column becomes unreadable, so dragging stops here. */
const MIN_WIDTH = 56;

/**
 * Column layout persists per browser: an officer who narrows the employer
 * columns, or hides the ones they never read, should not redo it every visit.
 *
 * Namespaced per table by the caller's `storageKey` — two tables sharing one
 * key would apply each other's widths to columns that don't exist in both.
 */
function widthsKey(storageKey: string) {
	return `${storageKey}:column-widths`;
}

function hiddenKey(storageKey: string) {
	return `${storageKey}:hidden-columns`;
}

/**
 * Manages column widths for a resizable table.
 *
 * Widths live here rather than in the table so both the `<colgroup>` and the
 * header handles read the same source. Restored from localStorage on mount
 * rather than during render, so the server and client agree on first paint.
 */
export function useColumnWidths(columns: ColumnDef[], storageKey: string) {
	const key = widthsKey(storageKey);

	// Read through useSyncExternalStore rather than an effect: the server has no
	// localStorage, so the stored widths must not be part of the first render.
	const stored = useSyncExternalStore(
		subscribe,
		() => read<Record<string, number>>(key),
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
		(columnKey: string, width: number) => {
			write(key, {
				...widths,
				[columnKey]: Math.max(MIN_WIDTH, Math.round(width)),
			});
		},
		[key, widths],
	);

	const reset = useCallback(() => write(key, null), [key]);

	return { widths, setWidth, reset };
}

/**
 * Manages which columns are rendered.
 *
 * Stores the *hidden* keys rather than the visible ones so a column added to
 * `COLUMNS` later shows up by default instead of silently staying out of a
 * saved list. Same store as the widths, so both survive a reload together.
 */
export function useVisibleColumns(columns: ColumnDef[], storageKey: string) {
	const key = hiddenKey(storageKey);

	const stored = useSyncExternalStore(
		subscribe,
		() => read<string[]>(key),
		// Server snapshot — nothing is hidden before hydration.
		() => null,
	);

	const hidden = useMemo(() => new Set(stored ?? []), [stored]);

	const visibleColumns = useMemo(
		() => columns.filter((column) => !hidden.has(column.key)),
		[columns, hidden],
	);

	const setHidden = useCallback(
		(keys: Iterable<string>) => {
			const next = [...keys];
			write(key, next.length > 0 ? next : null);
		},
		[key],
	);

	const resetColumns = useCallback(() => write(key, null), [key]);

	return { visibleColumns, hidden, setHidden, resetColumns };
}

/** Listeners for the layout store — one per mounted table. */
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

/**
 * Cached per key so `getSnapshot` returns a stable reference — parsing on every
 * call would hand React a new object each time and loop forever.
 */
const cache = new Map<string, { raw: string | null; value: unknown }>();

function read<T>(key: string): T | null {
	let raw: string | null = null;
	try {
		raw = window.localStorage.getItem(key);
	} catch {
		return null;
	}

	const cached = cache.get(key);
	if (cached && raw === cached.raw) return cached.value as T | null;

	let value: T | null = null;
	try {
		value = raw ? (JSON.parse(raw) as T) : null;
	} catch (error) {
		console.error(`Could not restore ${key}`, error);
	}
	cache.set(key, { raw, value });
	return value;
}

function write(key: string, next: unknown | null) {
	try {
		if (next) window.localStorage.setItem(key, JSON.stringify(next));
		else window.localStorage.removeItem(key);
	} catch (error) {
		console.error(`Could not save ${key}`, error);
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
	sort,
	onSort,
	className,
}: {
	column: ColumnDef;
	width: number;
	onResize: (key: string, width: number) => void;
	sort?: SortState;
	onSort?: (key: string) => void;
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
				"group/head relative bg-muted select-none dark:bg-background",
				column.align === "right" && "text-right",
				className,
			)}
		>
			{column.sortBy && onSort ? (
				<button
					type="button"
					onClick={() => onSort(column.key)}
					// pr-3 keeps the label clear of the resize handle, which overlays
					// the right edge of every header cell.
					className={cn(
						"flex w-full items-center gap-1 pr-3 text-left transition-colors hover:text-foreground",
						column.align === "right" && "justify-end",
						sort?.key !== column.key && "text-muted-foreground",
					)}
				>
					<span className="truncate">{column.label}</span>
					{sort?.key === column.key ? (
						sort.direction === "asc" ? (
							<ArrowUp className="size-3 shrink-0" />
						) : (
							<ArrowDown className="size-3 shrink-0" />
						)
					) : (
						// Always visible, so which columns can be sorted is readable
						// without hovering each one. Dimmed to stay behind the active
						// column's arrow.
						<ChevronsUpDown className="size-3 shrink-0 opacity-40 transition-opacity group-hover/head:opacity-70" />
					)}
				</button>
			) : (
				column.label
			)}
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
