import { getSession } from "@/lib/session";
import { CaseTabs } from "@/components/layout/case-tabs";
import { getPaymentsByMonth } from "@/features/payments/api";
import { PAYMENT_ENTITIES } from "@/features/payments/data";
import { MonthlyCollection } from "@/features/payments/components/monthly-collection";

export default async function PaymentsPage() {
	const session = await getSession();
	const accessToken = session?.accessToken;

	// Opens on the current month, both entities; other months load on demand.
	const now = new Date();
	const month = now.getMonth() + 1;
	const year = now.getFullYear();

	const { payments, error } = await Promise.all(
		PAYMENT_ENTITIES.map((entity) => getPaymentsByMonth(entity, month, year, accessToken)),
	)
		.then((lists) => ({ payments: lists.flat(), error: null as string | null }))
		.catch((cause) => {
			const status = (cause as { status?: number })?.status;
			const message = cause instanceof Error ? cause.message : String(cause);
			console.error("Could not load payments", message, status);
			return { payments: null, error: status ? `${status} — ${message}` : message };
		});

	const loadError = accessToken
		? error
		: "No access token on the session — sign out and back in.";

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-4">
			<CaseTabs />
			<MonthlyCollection payments={payments} month={month} year={year} loadError={loadError} />
		</div>
	);
}
