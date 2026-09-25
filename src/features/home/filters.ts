/**
 * Which assigned-case fields the accounts list can be filtered by.
 *
 * The filtering itself is generic and lives in `@/hooks/use-data-filter`; this
 * module holds only what is specific to a case — the accessors and the money
 * banding.
 */

import { orderBy, type FilterColumn } from "@/hooks/use-data-filter";
import { remarkLabel, type AssignedCase } from "@/features/home/data";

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
	{
		key: "outstanding",
		label: "Outstanding",
		accessor: (c) => moneyBand(c.outstanding),
		sort: byBand,
	},
	{ key: "entity", label: "Entity", accessor: (c) => c.entity },
	{
		// Pre-formatted by the API as "Ageing since Dec 2021", so it is shown as
		// it arrives rather than re-parsed.
		key: "agingMonth",
		label: "Aging",
		accessor: (c) => c.agingMonth,
	},
];
