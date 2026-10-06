import { getServerSession } from "next-auth";
import { AppShell } from "@/components/layout/app-shell";
import { authOptions } from "@/lib/auth";
import { HomeTemp } from "@/features/home";
import { loadHomeData } from "../home/load-home-data";

/** Home (Temporary): the same data as /home, in the NA Cases layout. */
export default async function HomeTempPage() {
	const session = await getServerSession(authOptions);
	const data = await loadHomeData(session?.accessToken);

	return (
		<AppShell>
			<HomeTemp {...data} />
		</AppShell>
	);
}
