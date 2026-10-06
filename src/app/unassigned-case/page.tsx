import { getServerSession } from "next-auth";
import { AppShell } from "@/components/layout/app-shell";
import { authOptions } from "@/lib/auth";
import { AssignCase } from "@/features/assign-case";
import {
	getAssignCaseOptions,
	getAssignCases,
} from "@/features/assign-case/api";
import { DEFAULT_ENTITY } from "@/features/assign-case/data";

/**
 * Unassigned Case: the Assign Case page narrowed to cases with no collector,
 * no reason and no account type, so they can be assigned from here.
 *
 * Same data as Assign Case — assign-case/list already returns only cases with
 * no reason and no account type; the component drops those with a collector.
 * The backend scopes the list to the caller, so a collector only ever sees
 * their own cases and none of them are unassigned: this queue is for admins.
 */
export default async function UnassignedCasePage() {
	const session = await getServerSession(authOptions);
	const accessToken = session?.accessToken;

	const [caseResult, options] = await Promise.all([
		getAssignCases(DEFAULT_ENTITY, accessToken)
			.then((cases) => ({ cases, error: null as string | null }))
			.catch((error) => {
				const status = (error as { status?: number })?.status;
				const message = error instanceof Error ? error.message : String(error);
				console.error(
					`Could not load unassigned cases for ${DEFAULT_ENTITY}`,
					message,
					status,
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
				unassignedOnly
			/>
		</AppShell>
	);
}
