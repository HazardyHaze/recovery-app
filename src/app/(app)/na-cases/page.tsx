import { getSession } from "@/lib/session";
import { CaseTabs } from "@/components/layout/case-tabs";
import { getNaCases } from "@/features/na-cases/api";
import { NaCasesView } from "./na-cases-view";

export default async function NaCasesPage() {
	const session = await getSession();
	const accessToken = session?.accessToken;

	// Every entity: the page opens unfiltered and narrows in memory.
	//
	// The error travels with the data rather than being thrown away: this fetch
	// runs on the server, so a failure would otherwise only ever appear in the
	// dev terminal. Null cases means failed; [] means none.
	const { cases, error } = await getNaCases(accessToken)
		.then((rows) => ({ cases: rows, error: null as string | null }))
		.catch((cause) => {
			const status = (cause as { status?: number })?.status;
			const message = cause instanceof Error ? cause.message : String(cause);
			console.error("Could not load NA cases", message, status);
			return {
				cases: null,
				error: status ? `${status} — ${message}` : message,
			};
		});

	const loadError = accessToken
		? error
		: "No access token on the session — sign out and back in.";

	return (
		<>
			<div className="flex min-h-0 flex-1 flex-col gap-4">
				<CaseTabs />
				<NaCasesView cases={cases} loadError={loadError} />
			</div>
		</>
	);
}
