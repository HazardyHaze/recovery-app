import { getSession } from "@/lib/session";
import { HomeTemp } from "@/features/home";
import { loadNewCaseData } from "../home/load-home-data";

/**
 * New Case: the Home (Temporary) list — the same 17 columns, filters, column
 * totals and case side panel — opened on the cases assigned today, newest
 * first. Its Today / Last 7 days / … window and Assigned At column are its own.
 */
export default async function NewCasePage() {
	const session = await getSession();
	const data = await loadNewCaseData(session?.accessToken);

	return (
		<>
			<HomeTemp variant="newCase" {...data} />
		</>
	);
}
