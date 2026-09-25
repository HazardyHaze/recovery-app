"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { getCaseRemarks } from "@/features/home/api";
import type { ActivityItem } from "@/features/home/data";

/**
 * Loads the activity logged against the selected case.
 *
 * Client-side rather than server-side because selection lives in component
 * state — the row is clicked without a navigation, so there is no server render
 * to fetch in. Mirrors `useCaseDetail`.
 *
 * `refresh` is exposed so the Add Update drawer can re-read the timeline after
 * a write instead of the caller guessing at what the entry looked like.
 */
export function useCaseRemarks(rowId?: number | null) {
	const { data: session } = useSession();
	const accessToken = session?.accessToken;

	// Keyed by case so a stale response can't overwrite a newer selection, and
	// so one case's activity is never shown against another.
	const [state, setState] = useState<{
		key: string;
		items: ActivityItem[];
	} | null>(null);

	const key = typeof rowId === "number" ? String(rowId) : "";

	const load = useCallback(
		async (signal?: { cancelled: boolean }) => {
			if (!key || typeof rowId !== "number" || !accessToken) return;
			try {
				const items = await getCaseRemarks(rowId, accessToken);
				if (!signal?.cancelled) setState({ key, items });
			} catch (error) {
				console.error("Could not load case remarks", error);
				// An empty timeline rather than a stuck spinner; the console carries
				// the reason.
				if (!signal?.cancelled) setState({ key, items: [] });
			}
		},
		[key, rowId, accessToken],
	);

	useEffect(() => {
		const signal = { cancelled: false };
		load(signal);
		return () => {
			signal.cancelled = true;
		};
	}, [load]);

	const isSettled = state?.key === key;
	return {
		activity: isSettled ? state.items : [],
		isLoading: Boolean(key) && !isSettled,
		refresh: useCallback(() => load(), [load]),
	};
}
