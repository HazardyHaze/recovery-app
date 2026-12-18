/**
 * Which assigned-case fields the accounts list can be filtered by.
 *
 * The filtering itself is generic and lives in `@/hooks/use-data-filter`; this
 * module holds only what is specific to a case — the accessors and the money
 * banding.
 */

import {
	ALL,
	NONE_LABEL,
	orderBy,
	type FilterColumn,
	type FilterState,
} from "@/hooks/use-data-filter";
import { agingLabel } from "@/features/home/api";
import {
	remarkLabel,
	type AssignedCase,
	type CaseFacetKey,
	type CaseFacets,
	type CasePageFilters,
	type MoneyRange,
} from "@/features/home/data";

/**
 * Money bands, rather than one option per distinct figure.
 *
 * Outstanding balances are near-unique across an officer's caseload, so a raw
 * value list would be one option per row. Upper bound is exclusive.
 */
const MONEY_BANDS: { label: string; min: number; max: number }[] = [
	{ label: "Below RM 1,000", min: 0, max: 1_000 },
	{ label: "RM 1,000 – 5,000", min: 1_000, max: 5_000 },
	{ label: "RM 5,000 – 10,000", min: 5_000, max: 10_000 },
	{ label: "RM 10,000 – 50,000", min: 10_000, max: 50_000 },
	{ label: "RM 50,000 and above", min: 50_000, max: Infinity },
];

/** The band a figure falls in, or null when there is no figure. */
function moneyBand(value: number | null): string | null {
	if (value === null || value === undefined) return null;
	const band = MONEY_BANDS.find((b) => value >= b.min && value < b.max);
	return band?.label ?? null;
}

/** Bands read low-to-high, which is not how their labels sort as strings. */
const byBand = orderBy(MONEY_BANDS.map((band) => band.label));

/**
 * Filterable fields, ordered by how often an officer works the list by them.
 *
 * Name, account no and IC are absent: they are unique per row, so each would
 * offer a dropdown of one-row options — and the search box above already
 * covers exactly those three.
 */
export const ACCOUNT_FILTER_COLUMNS: FilterColumn<AssignedCase>[] = [
	{
		// "Not touch yet" mirrors the badge the row already shows for a case with
		// no remark, so the filter option reads as the thing on screen.
		key: "remark",
		label: "Remark",
		accessor: (c) => (c.remark ? remarkLabel(c.remark) : "Not touch yet"),
	},
	{
		key: "callOutcome",
		label: "Call Outcome",
		accessor: (c) => c.callOutcome,
	},
	{ key: "reason", label: "Reason", accessor: (c) => c.reason },
	{
		key: "outstanding",
		label: "Outstanding",
		accessor: (c) => moneyBand(c.outstanding),
		sort: byBand,
	},
	{
		key: "settlement",
		label: "Settlement Amount",
		accessor: (c) => moneyBand(c.settlement),
		sort: byBand,
	},
	{ key: "entity", label: "Entity", accessor: (c) => c.entity },
	{ key: "blCode", label: "BL Code", accessor: (c) => c.blCode },
	{
		// Pre-formatted by the API as "Ageing since Dec 2021", so it is shown as
		// it arrives rather than re-parsed.
		key: "agingMonth",
		label: "Aging",
		accessor: (c) => c.agingMonth,
	},
];

/** The collector a case is assigned to — for admins, who see every collector. */
const OFFICER_FILTER: FilterColumn<AssignedCase> = {
	key: "officer",
	label: "Officer",
	accessor: (c) => c.officerName || "Unassigned",
};

/**
 * The filter columns for a given caseload: the standard set, plus Officer when
 * the cases span more than one collector.
 *
 * That is what makes Officer an admin-only filter without a role check: the
 * backend scopes list-of-cases to the caller, so a collector's list only ever
 * holds their own cases and the dropdown would offer one name. An admin's
 * holds everyone's.
 *
 * The same list must drive both the panel and the filtering, or a selection
 * made in one would be ignored by the other.
 */
export function accountFilterColumns(
	cases: AssignedCase[],
): FilterColumn<AssignedCase>[] {
	const officers = new Set(cases.map((c) => c.officerId));
	// First in the panel, above Remark: an admin narrows to a collector before
	// anything else.
	return officers.size > 1
		? [OFFICER_FILTER, ...ACCOUNT_FILTER_COLUMNS]
		: ACCOUNT_FILTER_COLUMNS;
}

/*
 * Home (Temporary) pages the list on the backend, so its panel can't draw its
 * options from rows in memory, and its selections have to go to the backend
 * as raw values. The panel still shows — and FilterState still holds — the same
 * labels as the in-memory list: "Not touch yet", "Aging since Dec 2021",
 * "RM 1,000 – 5,000", "(None)". These translate both ways, from the
 * list-of-cases/facets response.
 */

/** Panel filter key → list-of-cases/page filter key, for the plain values. */
const FACET_FOR_FILTER: Record<string, CaseFacetKey> = {
	remark: "remark",
	callOutcome: "callOutcome",
	reason: "reason",
	entity: "entity",
	blCode: "blCode",
	agingMonth: "agingStart",
};

/** How a raw facet value reads in the panel — matching the columns' accessors. */
function facetLabel(filterKey: string, raw: string | null): string {
	if (filterKey === "remark") return raw ? remarkLabel(raw) : "Not touch yet";
	if (raw === null) return NONE_LABEL;
	if (filterKey === "agingMonth") return agingLabel(raw);
	return raw;
}

function officerLabel(officer: CaseFacets["officers"][number]): string {
	return officer.id ? officer.name || officer.id : "Unassigned";
}

/** Options in the in-memory panel's order: sorted, with "(None)" last. */
function ordered(labels: string[], sort?: (a: string, b: string) => number): string[] {
	const unique = [...new Set(labels)];
	const hasNone = unique.includes(NONE_LABEL);
	const rest = unique
		.filter((label) => label !== NONE_LABEL)
		.sort(sort ?? ((a, b) => a.localeCompare(b, undefined, { numeric: true })));
	return hasNone ? [...rest, NONE_LABEL] : rest;
}

/**
 * The filter columns for a paged caseload: the standard set, plus Officer when
 * the caseload spans more than one collector — as accountFilterColumns does.
 */
export function pagedFilterColumns(facets: CaseFacets | null): FilterColumn<AssignedCase>[] {
	return facets && facets.officers.length > 1
		? [OFFICER_FILTER, ...ACCOUNT_FILTER_COLUMNS]
		: ACCOUNT_FILTER_COLUMNS;
}

/** Each filter's options, as labels, from the facets. Bands are fixed. */
export function facetOptions(facets: CaseFacets | null): Record<string, string[]> {
	const options: Record<string, string[]> = {
		outstanding: MONEY_BANDS.map((band) => band.label),
		// A case can have no settlement generated, so "(None)" is a real option.
		settlement: [...MONEY_BANDS.map((band) => band.label), NONE_LABEL],
	};
	if (!facets) return options;
	options.officer = ordered(facets.officers.map(officerLabel));
	for (const [filterKey, facetKey] of Object.entries(FACET_FOR_FILTER)) {
		options[filterKey] = ordered(
			facets.values[facetKey].map((raw) => facetLabel(filterKey, raw)),
			filterKey === "agingMonth"
				? // By month, not alphabetically: raw values are "YYYY-MM".
					orderBy(
						[...facets.values.agingStart]
							.filter((raw): raw is string => raw !== null)
							.sort()
							.map((raw) => agingLabel(raw)),
					)
				: undefined,
		);
	}
	return options;
}

/** A band label to the range the backend filters on. */
function moneyRange(label: string): MoneyRange | undefined {
	if (label === NONE_LABEL) return { blank: true };
	const band = MONEY_BANDS.find((b) => b.label === label);
	if (!band) return undefined;
	return Number.isFinite(band.max) ? { min: band.min, max: band.max } : { min: band.min };
}

/**
 * The panel's selections as list-of-cases/page filters. Each label is matched
 * back to the raw value the facets offered; a label that no longer matches
 * any is dropped rather than sent as text the backend wouldn't recognise.
 */
export function toPageFilters(
	filters: FilterState,
	facets: CaseFacets | null,
): CasePageFilters {
	const out: CasePageFilters = {};
	for (const [key, label] of Object.entries(filters)) {
		if (!label || label === ALL) continue;

		if (key === "outstanding" || key === "settlement") {
			const range = moneyRange(label);
			if (range) out[key] = range;
			continue;
		}

		if (key === "officer") {
			const officer = facets?.officers.find((o) => officerLabel(o) === label);
			if (officer) out.officer = officer.id;
			continue;
		}

		const facetKey = FACET_FOR_FILTER[key];
		if (!facetKey || !facets) continue;
		const raw = facets.values[facetKey].find((value) => facetLabel(key, value) === label);
		if (raw !== undefined) out[facetKey] = raw;
	}
	return out;
}
