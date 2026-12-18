"use client";

import { useEffect, useState } from "react";
import { StatCards } from "@/features/home/components/stat-cards";
import {
	buildHomeStatOverrides,
	STAT_CARD_KEY,
	type HomeStatSources,
	type HomeStats,
} from "@/features/home/stat-overrides";

const FIGURES = Object.keys(STAT_CARD_KEY) as (keyof HomeStats)[];

/**
 * Home's four stat cards, each filled in as its own figure arrives.
 *
 * The page hands the figures over still loading, so the case list can show
 * without waiting for them — Total Paid alone comes from the whole dashboard
 * summary, which can take seconds when its server cache is cold. Until a
 * figure lands its card shows a placeholder bar; one that failed shows
 * "Unavailable", as before.
 */
export function LiveStatCards({ sources }: { sources: HomeStatSources }) {
	const [figures, setFigures] = useState<HomeStats>({});
	const [arrived, setArrived] = useState<ReadonlySet<keyof HomeStats>>(() => new Set());

	useEffect(() => {
		let active = true;
		for (const figure of FIGURES) {
			// Wrapped in a real Promise first: a promise passed from the server
			// arrives as React's own thenable, whose then() returns nothing, so
			// chaining .catch().then() on it directly throws. Each source already
			// resolves to undefined on failure; the rejection handler only guards
			// one that rejects anyway.
			Promise.resolve(sources[figure])
				.catch(() => undefined)
				.then((value) => {
					if (!active) return;
					setFigures((current) => ({ ...current, [figure]: value }));
					setArrived((current) => new Set(current).add(figure));
				});
		}
		return () => {
			active = false;
		};
	}, [sources]);

	const loading = FIGURES.filter((figure) => !arrived.has(figure)).map(
		(figure) => STAT_CARD_KEY[figure],
	);

	return <StatCards overrides={buildHomeStatOverrides(figures)} loading={loading} />;
}
