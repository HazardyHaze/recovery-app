import { getSession } from "@/lib/session";
import { CaseTabs } from "@/components/layout/case-tabs";
import { AssignCase } from "@/features/assign-case";
import {
	getAssignCaseOptions,
	getPreviousMonthsCases,
} from "@/features/assign-case/api";
import { DEFAULT_ENTITY } from "@/features/assign-case/data";

/**
 * Previous Cases: every case from months before the latest, from
 * assign-case/previous-months — those still missing a reason or account type
 * first, then the ones already assigned — in the editable Assign Case table
 * so they can be dealt with or corrected from here.
 *
 * The backend filters and scopes the list (admins see every collector's
 * cases, a collector only their own), so the rows are shown as they come.
 */
export default async function UnassignedCasePage() {
	const session = await getSession();
	const accessToken = session?.accessToken;

	const [caseResult, options] = await Promise.all([
		getPreviousMonthsCases(DEFAULT_ENTITY, accessToken)
			.then((cases) => ({ cases, error: null as string | null }))
			.catch((error) => {
				const status = (error as { status?: number })?.status;
				const message = error instanceof Error ? error.message : String(error);
				console.error(
					`Could not load previous months' cases for ${DEFAULT_ENTITY}`,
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
		<>
			<div className="flex min-h-0 flex-1 flex-col gap-4">
				<CaseTabs />
				<AssignCase
					cases={caseResult.cases}
					options={options}
					loadError={loadError}
					unassignedOnly
				/>
			</div>
		</>
	);
}
