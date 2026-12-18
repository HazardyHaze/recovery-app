/**
 * Which call-log columns can be filtered, and how their values are derived.
 *
 * The filtering itself is generic and lives in `@/hooks/use-data-filter`; this
 * module holds only what is specific to a call.
 *
 * Omits the free-text identity columns — phone number and customer name, where
 * nearly every row is unique and a dropdown of thousands of one-row options
 * would be worse than the search box that already covers them. Duration and the
 * answered/ended stamps are omitted for the same reason: they are effectively
 * continuous. Dates have their own day / range / month control on the toolbar
 * (CallDateFilter) rather than a dropdown of every day.
 */

import type { FilterColumn } from "@/hooks/use-data-filter";
import type { CallLog } from "@/features/analytics/data";

export const FILTERABLE_COLUMNS: FilterColumn<CallLog>[] = [
	{ key: "officer", label: "Officer", accessor: (r) => r.officer },
	{ key: "status", label: "Status", accessor: (r) => r.status },
	{ key: "hangupCause", label: "Hangup Cause", accessor: (r) => r.hangupCause },
	{
		// Bucketed, not raw: whether a call has a recording is the useful question,
		// and the keys themselves are unique per row.
		key: "recording",
		label: "Recording",
		accessor: (r) => (r.recordingKey || r.recordingUrl ? "Available" : "None"),
	},
];
