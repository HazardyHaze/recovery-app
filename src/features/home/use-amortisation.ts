"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { getAmortisationSchedule } from "@/features/home/api";
import type { AmortisationRowLive } from "@/features/home/data";

/**
 * Installment schedule for one loan, loaded when its DNo is clicked.
 *
 * Fetched on demand rather than with the loan list: a customer with three loans
 * would otherwise pull 360 rows nobody has asked to see.
 */
export function useAmortisation(dno?: string, blCode?: string) {
	const { data: session } = useSession();
	const accessToken = session?.accessToken;

	// Keyed by loan so a slow response can't land under a different schedule.
	const [state, setState] = useState<{
		key: string;
		rows: AmortisationRowLive[];
	} | null>(null);

	const key = dno && blCode ? `${dno}:${blCode}` : "";

	useEffect(() => {
		if (!key || !dno || !blCode || !accessToken) return;

		let active = true;

		getAmortisationSchedule(dno, blCode, accessToken)
			.then((rows) => {
				if (active) setState({ key, rows });
			})
			.catch((error) => {
				console.error("Could not load amortisation schedule", error);
				if (active) setState({ key, rows: [] });
			});

		return () => {
			active = false;
		};
	}, [key, dno, blCode, accessToken]);

	const isSettled = state?.key === key;
	return {
		rows: isSettled ? state.rows : [],
		isLoading: Boolean(key) && !isSettled,
	};
}
