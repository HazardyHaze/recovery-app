/**
 * Which NA Cases columns can be filtered, and how their values are derived.
 *
 * Omits the free-text identity columns — customer, account no, IC — which the
 * search box covers; a dropdown of thousands of one-row options would be worse.
 * Omits Entity too: the toolbar's entity select beside the panel already does
 * that job, and na-cases.tsx applies it.
 */

import type { FilterColumn } from "@/hooks/use-data-filter";
import type { NaCase } from "@/features/na-cases/data";

export const FILTERABLE_COLUMNS: FilterColumn<NaCase>[] = [
	{ key: "blCode", label: "BL Code", accessor: (r) => r.blCode },
	{ key: "aging", label: "Aging Since", accessor: (r) => r.agingMonth },
	{ key: "reason", label: "Reason", accessor: (r) => r.reason },
	{ key: "acctType", label: "Account Type", accessor: (r) => r.acctType },
	{ key: "assignedTo", label: "Assigned To", accessor: (r) => r.officerName },
];
