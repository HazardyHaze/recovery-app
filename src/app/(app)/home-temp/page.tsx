import { getSession } from "@/lib/session";
import { HomeTemp } from "@/features/home";
import { loadHomeTempData } from "../home/load-home-data";

/**
 * Home (Temporary): Home's actions in the NA Cases layout, with the case list
 * paged on the server — only the first page is loaded here.
 */
export default async function HomeTempPage() {
	const session = await getSession();
	const data = await loadHomeTempData(session?.accessToken);

	return (
		<>
			<HomeTemp {...data} />
		</>
	);
}
