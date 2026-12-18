import { getSession } from "@/lib/session";
import { AccountsDashboard } from "@/features/home";
import { loadHomeData } from "./load-home-data";

export default async function HomePage() {
	const session = await getSession();
	const data = await loadHomeData(session?.accessToken);

	return (
		<>
			<AccountsDashboard {...data} />
		</>
	);
}
