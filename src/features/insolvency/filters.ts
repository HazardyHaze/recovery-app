/**
 * Which Insolvency list columns can be filtered. The identity columns — DNo,
 * IC, name — are left to the search box, which already covers them.
 */

import type { FilterColumn } from "@/hooks/use-data-filter";
import type { InsolvencyCase } from "@/features/insolvency/data";

export const FILTERABLE_COLUMNS: FilterColumn<InsolvencyCase>[] = [
	{ key: "entity", label: "Entity", accessor: (r) => r.entity },
	{ key: "insolvencyStatus", label: "Insolvency Status", accessor: (r) => r.insolvencyStatus },
	{ key: "juaraStatus", label: "Juara Status", accessor: (r) => r.juaraStatus },
	{ key: "insolvencyState", label: "MDI State", accessor: (r) => r.insolvencyState },
	{ key: "blCode", label: "BL Code", accessor: (r) => r.blCode },
	{
		// The year only: a full date would make nearly every row its own option.
		key: "bankruptYear",
		label: "Bankrupt Year",
		accessor: (r) => r.bankruptDate.slice(0, 4) || null,
	},
];
