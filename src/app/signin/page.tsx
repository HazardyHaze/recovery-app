import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { AuthPage } from "@/components/layout/auth-page";
import { authOptions } from "@/lib/auth";

type SearchParams = Record<string, string | string[] | undefined>;

/** Only same-site paths are honoured, so ?callbackUrl can't send users off-site. */
function safeCallbackUrl(value: string | string[] | undefined) {
	const url = Array.isArray(value) ? value[0] : value;
	return url?.startsWith("/") && !url.startsWith("//") ? url : "/home";
}

export default async function SignInPage({
	searchParams,
}: {
	searchParams: Promise<SearchParams>;
}) {
	const params = await searchParams;
	const callbackUrl = safeCallbackUrl(params.callbackUrl);

	if (await getServerSession(authOptions)) redirect(callbackUrl);

	const error = Array.isArray(params.error) ? params.error[0] : params.error;
	return <AuthPage callbackUrl={callbackUrl} error={error} />;
}
