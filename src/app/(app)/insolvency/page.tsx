import { getSession } from "@/lib/session";
import { InsolvencyList } from "@/features/insolvency";
import { getInsolvencyCases } from "@/features/insolvency/api";

export default async function InsolvencyPage() {
	const session = await getSession();
	const accessToken = session?.accessToken;

	// The error travels with the data rather than being thrown away: this fetch
	// runs on the server, so a failure would otherwise only show in the dev
	// terminal. Null cases means failed; [] means none.
	const { cases, error } = await getInsolvencyCases(accessToken)
		.then((rows) => ({ cases: rows, error: null as string | null }))
		.catch((cause) => {
			const status = (cause as { status?: number })?.status;
			const message = cause instanceof Error ? cause.message : String(cause);
			console.error("Could not load insolvency cases", message, status);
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
			<InsolvencyList cases={cases} loadError={loadError} />
		</>
	);
}
