/**
 * Which New Case columns can be filtered, and how their values are derived.
 *
 * The filtering itself is generic and lives in `@/hooks/use-data-filter`; this
 * module holds only what is specific to a case.
 *
 * Omits `no`, a render-time index rather than data on the case, and the
 * free-text identity columns — Account No, IC, Customer — where every row is
 * unique and a dropdown of thousands of one-row options would be worse than the
 * search box that already covers them.
 *
 * Entity IS filterable here, unlike on Assign Case: `list-of-cases` returns
 * every entity in one response, so there is no toolbar entity select already
 * deciding it.
 */

import type { FilterColumn } from "@/hooks/use-data-filter";
import type { NewCase } from "@/features/new-case/data";

export const FILTERABLE_COLUMNS: FilterColumn<NewCase>[] = [
	{ key: "entity", label: "Entity", accessor: (r) => r.entity },
	{ key: "aging", label: "Aging Since", accessor: (r) => r.agingMonth },
	{ key: "assignedTo", label: "Assigned To", accessor: (r) => r.officerName },
	{
		// The long description when the payload carries one, so the dropdown reads
		// "Promise To Pay" rather than "PTP" — but keyed off whichever is present,
		// so the options still match what the column renders.
		key: "recentOutcome",
		label: "Recent Outcome",
		accessor: (r) => r.recentCallOutcomeDesc ?? r.recentCallOutcome,
	},
	{
		// Date only: the raw value carries a time, which would make nearly every
		// row its own option.
		key: "assignedAt",
		label: "Assigned At",
		accessor: (r) => r.assignedAt.slice(0, 10),
	},
];
