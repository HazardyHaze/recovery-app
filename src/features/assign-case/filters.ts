/**
 * Which Assign Case columns can be filtered, and how their values are derived.
 *
 * The filtering itself is generic and lives in `@/hooks/use-data-filter`; this
 * module holds only what is specific to a case — the accessors and the money
 * banding.
 */

import { orderBy, type FilterColumn } from "@/hooks/use-data-filter";
import { remarkLabel, type AssignCase } from "@/features/assign-case/data";

/**
 * Money bands, rather than one option per distinct figure.
 *
 * Outstanding balances are near-unique across thousands of cases, so a raw
 * value list would be unusable. Upper bound is exclusive.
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
 * Filterable columns: Home (Temporary)'s set, in its order, plus Acct Type,
 * which only Assign Case edits.
 *
 * Entity is absent: `assign-case/list` fetches one entity at a time, so the
 * toolbar's own entity select already decides it and a second control would
 * only ever narrow to the value already loaded. Name, account no and IC are
 * absent too — unique per row; the search box covers them.
 */
export const FILTERABLE_COLUMNS: FilterColumn<AssignCase>[] = [
	{
		// "Unassigned" mirrors the dropdown's own placeholder.
		key: "assignedTo",
		label: "Officer",
		accessor: (r) => r.officerName || "Unassigned",
	},
	{
		// "Not touch yet" mirrors the chip the row shows for an untouched case.
		key: "remark",
		label: "Remark",
		accessor: (r) => (r.remark ? remarkLabel(r.remark) : "Not touch yet"),
	},
	{
		key: "recentOutcome",
		label: "Call Outcome",
		accessor: (r) => r.recentCallOutcome,
	},
	{ key: "reason", label: "Reason", accessor: (r) => r.reason },
	{
		key: "outstanding",
		label: "Outstanding",
		accessor: (r) => moneyBand(r.outstanding),
		sort: byBand,
	},
	{
		key: "settlement",
		label: "Settlement Amount",
		accessor: (r) => moneyBand(r.settlement),
		sort: byBand,
	},
	{ key: "blCode", label: "BL Code", accessor: (r) => r.blCode },
	{ key: "aging", label: "Aging Since", accessor: (r) => r.agingMonth },
	{ key: "acctType", label: "Acct Type", accessor: (r) => r.acctType },
];
