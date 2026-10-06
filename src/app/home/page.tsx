import { getServerSession } from "next-auth";
import { AppShell } from "@/components/layout/app-shell";
import { authOptions } from "@/lib/auth";
import { AccountsDashboard } from "@/features/home";
import { loadHomeData } from "./load-home-data";

export default async function HomePage() {
	const session = await getServerSession(authOptions);
	const data = await loadHomeData(session?.accessToken);

	return (
		<AppShell>
			<AccountsDashboard {...data} />
		</AppShell>
	);
}
