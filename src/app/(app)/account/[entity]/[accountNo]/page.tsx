import { getSession } from "@/lib/session";
import type { Metadata } from "next";
import { AccountDetailPage } from "@/features/home";
import {
	getCaseClassificationOptions,
	getCasePage,
} from "@/features/home/api";
import { casePageRequest } from "@/features/home/data";

/** The page endpoint's cap — room for every partial match on the account no. */
const MATCH_PAGE_SIZE = 200;

/**
 * A case's detail pane as a whole page.
 *
 * Lives in `app/` rather than under a feature because several features link
 * here — New Case, and the accounts list in time. A feature may not import
 * another, but `app/` may import any of them, so this route is the shared seam.
 *
 * The URL carries everything the pane needs to fetch itself:
 *   /account/JP/250-000854?nric=900101015555
 *
 * Entity and account number are path segments; the NRIC rides as a query
 * parameter. Both halves are needed — the detail endpoints are keyed by NRIC
 * plus D_NO — but the NRIC stays out of the path so the readable part of the
 * URL is the account, not the customer's identity number.
 */

type PageProps = {
	params: Promise<{ entity: string; accountNo: string }>;
	searchParams: Promise<{
		nric?: string;
		rowId?: string;
		reason?: string;
		acctType?: string;
	}>;
};

export async function generateMetadata({
	params,
}: PageProps): Promise<Metadata> {
	const { accountNo } = await params;
	// Names the tab after the account: this route opens in a new tab, so several
	// can be open at once and "Recovery App" on all of them is unusable.
	return { title: `${decodeURIComponent(accountNo)} · Account` };
}

export default async function AccountPage({ params, searchParams }: PageProps) {
	const [{ entity, accountNo }, query, session] = await Promise.all([
		params,
		searchParams,
		getSession(),
	]);

	const accessToken = session?.accessToken;

	// Segments arrive percent-encoded — account numbers are safe, but decoding
	// keeps a value with a slash or space from reaching the API mangled.
	const decodedEntity = decodeURIComponent(entity);
	const decodedAccountNo = decodeURIComponent(accountNo);

	// Parsed here rather than in the client: an absent or junk rowId must land as
	// null, which disables the writes rather than posting NaN.
	const parsedRowId = Number(query.rowId);

	// Independent calls — run them together rather than waterfalling.
	// A failure degrades that one piece instead of blanking the page.
	const [classificationOptions, match] = await Promise.all([
		// Empty lists rather than undefined: the chips fall back to read-only when
		// there is nothing to pick.
		getCaseClassificationOptions(accessToken).catch((error) => {
			console.error("Could not load classification options", error);
			return { reasons: [], acctTypes: [] };
		}),
		// The classification lives on the case row, not on any detail endpoint —
		// so a link that didn't carry it (a pasted URL, a bookmark, a page that
		// doesn't pass it) would leave the chips reading "Set reason" for a case
		// that already has one. This is where /home reads it from too.
		//
		// Also the only source of the case's phone list, which the call picker
		// needs — the loan record carries a single number at best.
		//
		// Searched for on the backend (list-of-cases/page) rather than picked out
		// of the whole caseload: the search matches the account no as a
		// substring, narrowed to the entity, so this is a handful of rows rather
		// than ~3,500.
		getCasePage(
			{
				...casePageRequest({
					page: 1,
					search: decodedAccountNo,
					filters: { entity: decodedEntity },
				}),
				size: MATCH_PAGE_SIZE,
			},
			accessToken,
		)
			.then(({ cases }) =>
				cases.find(
					(item) =>
						item.accountNo === decodedAccountNo && item.entity === decodedEntity,
				),
			)
			.catch((error) => {
				// Degrades to the prompting chips rather than failing the page — the
				// loan detail below is unaffected and is most of what's here.
				console.error(
					`Could not resolve the case behind ${decodedEntity}/${decodedAccountNo}`,
					error,
				);
				return undefined;
			}),
	]);

	// The URL wins where it carried a value: it reflects what the user was
	// looking at, and may be fresher than a list fetched seconds later.
	const rowId = Number.isFinite(parsedRowId)
		? parsedRowId
		: (match?.rowId ?? null);
	const reason = query.reason ?? match?.reason ?? null;
	const acctType = query.acctType ?? match?.acctType ?? null;

	return (
		<>
			<AccountDetailPage
				nric={query.nric ?? ""}
				accountNo={decodedAccountNo}
				entity={decodedEntity}
				rowId={rowId}
				reason={reason}
				acctType={acctType}
				mobileNumbers={match?.mobileNumbers}
				numberRemarks={match?.numberRemarks}
				classificationOptions={classificationOptions}
			/>
		</>
	);
}
