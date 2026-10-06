"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Skeleton } from "@/components/ui/skeleton";
import { CallLogs, getCustomerCallLogs } from "@/features/analytics";
import type { CallLog } from "@/features/analytics/data";

/**
 * The call-analytics log table, narrowed to one customer — the Call Logs tab.
 *
 * Fetched here rather than in `useCaseDetail`: the lookup pages through the
 * whole call log, so it only runs once someone opens the tab (inactive tab
 * panels are unmounted).
 */
export function CustomerCallLogs({ nric }: { nric: string }) {
	const { data: session } = useSession();
	const accessToken = session?.accessToken;

	// Keyed by NRIC so a slower response for the previous case can't land on
	// this one. `logs` null means the fetch failed.
	const [state, setState] = useState<{
		nric: string;
		logs: CallLog[] | null;
	} | null>(null);

	useEffect(() => {
		if (!nric || !accessToken) return;
		let active = true;

		getCustomerCallLogs(nric, accessToken)
			.then((logs) => {
				if (active) setState({ nric, logs });
			})
			.catch((error) => {
				console.error("Could not load call logs", error);
				if (active) setState({ nric, logs: null });
			});

		return () => {
			active = false;
		};
	}, [nric, accessToken]);

	if (state?.nric !== nric) {
		return <Skeleton className="h-[40rem] rounded-xl" />;
	}

	return <CallLogs logs={state.logs} />;
}
