import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPage } from "@/components/layout/status-page";

export default function NotFound() {
	return (
		<StatusPage
			code="404"
			title="Page not found"
			description="That page doesn't exist, or the case it pointed to is no longer assigned to you."
		>
			<Button render={<Link href="/home" />} nativeButton={false}>
				<ArrowLeftIcon data-icon="inline-start" />
				Back to accounts
			</Button>
		</StatusPage>
	);
}
