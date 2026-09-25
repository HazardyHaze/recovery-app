import { getServerSession } from "next-auth";
import { AppShell } from "@/components/layout/app-shell";
import { authOptions } from "@/lib/auth";
import { AssignCase } from "@/features/assign-case";
import {
	getAssignCaseOptions,
	getAssignCases,
} from "@/features/assign-case/api";
import { DEFAULT_ENTITY } from "@/features/assign-case/data";

export default async function AssignCasePage() {
	const session = await getServerSession(authOptions);
	const accessToken = session?.accessToken;

	// Independent calls — run them together rather than waterfalling.
	// A failure degrades that one piece instead of blanking the page.
	const [caseResult, options] = await Promise.all([
		// The error travels with the data rather than being thrown away: this
		// fetch runs on the server, so a failure would otherwise only ever appear
		// in the dev terminal. Null cases means failed; [] means none.
		getAssignCases(DEFAULT_ENTITY, accessToken)
			.then((cases) => ({ cases, error: null as string | null }))
			.catch((error) => {
				const status = (error as { status?: number })?.status;
				const message = error instanceof Error ? error.message : String(error);
				console.error(
					`Could not load assign cases for ${DEFAULT_ENTITY}`,
					message,
					status,
					(error as { body?: unknown })?.body,
				);
				return {
					cases: null,
					error: status ? `${status} — ${message}` : message,
				};
			}),
		getAssignCaseOptions(accessToken).catch((error) => {
			console.error("Could not load assign case options", error);
			return { reasons: [], acctTypes: [], collectors: [] };
		}),
	]);

	const loadError = accessToken
		? caseResult.error
		: "No access token on the session — sign out and back in.";

	return (
		<AppShell>
			<AssignCase
				cases={caseResult.cases}
				options={options}
				loadError={loadError}
			/>
		</AppShell>
	);
}
