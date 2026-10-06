import { getServerSession } from "next-auth";
import { AppShell } from "@/components/layout/app-shell";
import { authOptions } from "@/lib/auth";
import { getNaCases } from "@/features/na-cases/api";
import { NaCasesView } from "./na-cases-view";

export default async function NaCasesPage() {
	const session = await getServerSession(authOptions);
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
		<AppShell>
			<NaCasesView cases={cases} loadError={loadError} />
		</AppShell>
	);
}
