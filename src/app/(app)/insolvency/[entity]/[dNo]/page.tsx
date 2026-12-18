import { getSession } from "@/lib/session";
import { InsolvencyCaseView } from "@/features/insolvency";
import { getInsolvencyRecord } from "@/features/insolvency/api";

/**
 * One account's insolvency workflow, opened from the DNo on the list.
 *
 * Addressed by entity and D_NO in the URL: one account number can exist
 * under two entities, and the entity picks the right record.
 */
export default async function InsolvencyCasePage({
	params,
}: {
	params: Promise<{ entity: string; dNo: string }>;
}) {
	const { entity: rawEntity, dNo: rawDNo } = await params;
	const entity = decodeURIComponent(rawEntity);
	const dNo = decodeURIComponent(rawDNo);

	const session = await getSession();

	const { record, error } = await getInsolvencyRecord(dNo, entity, session?.accessToken)
		.then((found) => ({
			record: found,
			error: found ? null : "This account isn't on the insolvency list.",
		}))
		.catch((cause) => {
			console.error("Could not load insolvency record", entity, dNo, cause);
			return {
				record: null,
				error: cause instanceof Error ? cause.message : String(cause),
			};
		});

	return (
		<>
			<InsolvencyCaseView
				entity={entity}
				dNo={dNo}
				record={record}
				loadError={error}
			/>
		</>
	);
}
