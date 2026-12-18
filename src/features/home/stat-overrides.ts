/**
 * The Home stat cards' live values, built from the page's figures.
 *
 * Shared by Home and Home (Temporary) so the four cards always read the same
 * on both. Only keys present here override their card; a failed call leaves
 * its placeholder ("—", "Unavailable") rather than a made-up figure.
 */

import {
	formatCompactRM,
	type AssignedTotals,
	type PromiseTotals,
	type StatPart,
} from "@/features/home/data";

/** The figures behind the four cards; undefined where that call failed. */
export type HomeStats = {
	/** Assigned accounts and the distinct customers behind them. */
	assignedTotals?: AssignedTotals;
	/** Outstanding balance and how many cases carry one. */
	outstanding?: { total: number; caseCount: number };
	/** Confirmed manual payments on the caller's cases. */
	totalPaid?: number;
	/** Promised amount still awaited (PTP cases). */
	promises?: PromiseTotals;
};

/**
 * The same figures, still on their way: one promise each, so every card fills
 * in as its own call returns instead of the page waiting for the slowest. A
 * failed call resolves to undefined, like HomeStats.
 */
export type HomeStatSources = {
	[K in keyof HomeStats]-?: Promise<HomeStats[K]>;
};

/** Which card each figure feeds — the StatCard key the overrides use. */
export const STAT_CARD_KEY: Record<keyof HomeStats, string> = {
	assignedTotals: "assigned",
	outstanding: "outstanding",
	totalPaid: "paid",
	promises: "promises",
};

export type StatOverrides = Record<
	string,
	{ value: string; caption?: string; parts?: StatPart[] }
>;

export function buildHomeStatOverrides({
	assignedTotals,
	outstanding,
	totalPaid,
	promises,
}: HomeStats): StatOverrides {
	const overrides: StatOverrides = {};
	if (assignedTotals) {
		overrides.assigned = {
			// `value` is the fallback for anything rendering a single figure; the
			// card itself prefers `parts`.
			value: assignedTotals.accounts.toLocaleString(),
			parts: [
				{ label: "Accounts", value: assignedTotals.accounts.toLocaleString() },
				{ label: "Unique IC", value: assignedTotals.uniqueIc.toLocaleString() },
			],
		};
	}
	if (outstanding) {
		overrides.outstanding = {
			value: formatCompactRM(outstanding.total),
			caption: `Across ${outstanding.caseCount.toLocaleString()} accounts`,
		};
	}
	// typeof, not truthiness: RM 0 paid is a real answer, not a failed call.
	if (typeof totalPaid === "number") {
		overrides.paid = { value: formatCompactRM(totalPaid) };
	}
	if (promises) {
		overrides.promises = {
			value: formatCompactRM(promises.amount),
			caption: `Across ${promises.cases.toLocaleString()} ${promises.cases === 1 ? "case" : "cases"} at PTP`,
		};
	}
	return overrides;
}
