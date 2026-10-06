/**
 * Which Assign Case columns can be filtered, and how their values are derived.
 *
 * The filtering itself is generic and lives in `@/hooks/use-data-filter`; this
 * module holds only what is specific to a case — the accessors and the money
 * banding.
 */

import { orderBy, type FilterColumn } from "@/hooks/use-data-filter";
import type { AssignCase } from "@/features/assign-case/data";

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
	{ label: "RM 50,000 – 100,000", min: 50_000, max: 100_000 },
	{ label: "RM 100,000 and above", min: 100_000, max: Infinity },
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
 * Filterable columns, in the table's own order.
 *
 * Omits `no`, which is a render-time index rather than data on the case.
 *
 * Also omits the free-text identity columns — Account No, IC, Customer,
 * Employer Address — where every row is unique and a dropdown of thousands of
 * one-row options would be worse than the search box that already covers them.
 *
 * Entity is absent too: `assign-case/list` fetches one entity at a time, so the
 * toolbar's own entity select already decides it and a second control would
 * only ever narrow to the value already loaded.
 */
export const FILTERABLE_COLUMNS: FilterColumn<AssignCase>[] = [
	{ key: "aging", label: "Aging Since", accessor: (r) => r.agingMonth },
	{
		key: "outstanding",
		label: "Outstanding",
		accessor: (r) => moneyBand(r.outstanding),
		sort: byBand,
	},
	{
		key: "manualPaid",
		label: "Manual Paid",
		accessor: (r) => moneyBand(r.manualPaidConfirm),
		sort: byBand,
	},
	{
		key: "totalOutstanding",
		label: "Total Outstanding",
		accessor: (r) => moneyBand(r.totalOutstanding),
		sort: byBand,
	},
	{ key: "reason", label: "Reason", accessor: (r) => r.reason },
	{ key: "acctType", label: "Acct Type", accessor: (r) => r.acctType },
	{ key: "assignedTo", label: "Assigned To", accessor: (r) => r.officerName },
	{
		key: "recentOutcome",
		label: "Recent Outcome",
		accessor: (r) => r.recentCallOutcome,
	},
	{ key: "job", label: "Job", accessor: (r) => r.job },
	{ key: "grade", label: "Grade", accessor: (r) => r.grade },
	{ key: "employer", label: "Employer", accessor: (r) => r.employerName },
	{ key: "city", label: "City", accessor: (r) => r.employerCity },
	{ key: "poscode", label: "Poscode", accessor: (r) => r.employerPoscode },
	{ key: "state", label: "State", accessor: (r) => r.employerState },
	{
		// Date only: the raw value carries a time, which would make nearly every
		// row its own option.
		key: "updatedAt",
		label: "Updated At",
		accessor: (r) => r.updatedAt.slice(0, 10),
	},
	{ key: "updatedBy", label: "Updated By", accessor: (r) => r.updatedBy },
];
