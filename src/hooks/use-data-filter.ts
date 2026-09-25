"use client";

import { useCallback, useMemo, useState } from "react";

/**
 * Generic "one selected value per column" filtering, shared by every table.
 *
 * Domain-agnostic by design: a caller describes its columns with an accessor
 * and passes its own rows, so nothing here knows about cases, accounts or
 * loans. Pair with `<DataFilter>` for the UI.
 */

/** Shown for a row whose value is null or empty, so it stays selectable. */
export const NONE_LABEL = "(None)";

/** The "no filter" option value. */
export const ALL = "__all__";

/** One filterable column. */
export type FilterColumn<T> = {
	/** Unique within the column set; also the key in `FilterState`. */
	key: string;
	label: string;
	/**
	 * Pulls the filterable value out of a row. Returning an array means the row
	 * matches if *any* entry does — for list-valued fields like phone numbers.
	 *
	 * Bucket here to keep option lists short: a near-unique numeric field should
	 * map to a band label rather than its raw value.
	 */
	accessor: (row: T) => string | string[] | number | null | undefined;
	/**
	 * Orders this column's options. Defaults to natural-alphabetical, which puts
	 * ISO dates in chronological order. Supply one when the labels don't sort
	 * the way they read — e.g. money bands, which sort by magnitude.
	 */
	sort?: (a: string, b: string) => number;
};

/**
 * Selected value per column key. A key that is absent — or set to ALL — is not
 * filtering.
 */
export type FilterState = Record<string, string>;

export const EMPTY_FILTERS: FilterState = {};

/**
 * Builds a `sort` comparator that orders options by a fixed label sequence.
 *
 * For banded columns, where the labels read low-to-high but don't sort that
 * way as strings. Labels outside the list fall back to alphabetical, after the
 * known ones.
 */
export function orderBy(labels: string[]): (a: string, b: string) => number {
	const order = new Map(labels.map((label, index) => [label, index]));
	return (a, b) => {
		const rankA = order.get(a);
		const rankB = order.get(b);
		if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
		if (rankA !== undefined) return -1;
		if (rankB !== undefined) return 1;
		return a.localeCompare(b, undefined, { numeric: true });
	};
}

/** Natural-alphabetical, with digit runs compared numerically. */
function defaultSort(a: string, b: string): number {
	return a.localeCompare(b, undefined, { numeric: true });
}

/** Normalises a row's value to the strings the dropdown offers. */
function valuesOf<T>(column: FilterColumn<T>, row: T): string[] {
	const raw = column.accessor(row);
	if (Array.isArray(raw)) {
		const list = raw.filter((v) => v !== null && v !== undefined && v !== "");
		return list.length > 0 ? list.map(String) : [NONE_LABEL];
	}
	if (raw === null || raw === undefined || raw === "") return [NONE_LABEL];
	return [String(raw)];
}

/**
 * The options for one column's dropdown, drawn from the rows themselves.
 *
 * Derived from the data rather than a fixed list so every option returns at
 * least one row, and so columns with no backing options endpoint work the same
 * as the ones that have one.
 */
export function optionsFor<T>(rows: T[], column: FilterColumn<T>): string[] {
	const seen = new Set<string>();
	for (const row of rows) {
		for (const value of valuesOf(column, row)) seen.add(value);
	}

	const hasNone = seen.delete(NONE_LABEL);
	const sorted = [...seen].sort(column.sort ?? defaultSort);

	// "(None)" last: it is a catch-all, not a value among the others.
	return hasNone ? [...sorted, NONE_LABEL] : sorted;
}

/** Column keys currently narrowing the rows. */
function activeKeys<T>(
	filters: FilterState,
	columns: FilterColumn<T>[],
): string[] {
	const known = new Set(columns.map((column) => column.key));
	// Unknown keys are ignored rather than matching nothing, so a filter saved
	// against a column that has since been removed can't silently empty a table.
	return Object.keys(filters).filter(
		(key) => filters[key] && filters[key] !== ALL && known.has(key),
	);
}

/** How many columns are filtering — for the button's count chip. */
export function activeFilterCount<T>(
	filters: FilterState,
	columns: FilterColumn<T>[],
): number {
	return activeKeys(filters, columns).length;
}

/** Applies the selections to the rows. Every active column must match. */
export function applyFilters<T>(
	rows: T[],
	filters: FilterState,
	columns: FilterColumn<T>[],
): T[] {
	const keys = activeKeys(filters, columns);
	if (keys.length === 0) return rows;

	const byKey = new Map(columns.map((column) => [column.key, column]));

	return rows.filter((row) =>
		keys.every((key) => {
			const column = byKey.get(key);
			if (!column) return true;
			return valuesOf(column, row).includes(filters[key]);
		}),
	);
}

/**
 * Holds filter state and applies it, so a caller wires up a filtered table
 * without repeating the plumbing.
 *
 * Returns `filtered` rows alongside the props `<DataFilter>` needs. Callers
 * that own filter state elsewhere (lifted to a parent, or in the URL) can skip
 * this and use `applyFilters` directly.
 */
export function useDataFilter<T>(rows: T[], columns: FilterColumn<T>[]) {
	const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);

	const filtered = useMemo(
		() => applyFilters(rows, filters, columns),
		[rows, filters, columns],
	);

	const count = useMemo(
		() => activeFilterCount(filters, columns),
		[filters, columns],
	);

	const reset = useCallback(() => setFilters(EMPTY_FILTERS), []);

	return { filters, setFilters, filtered, count, reset };
}
