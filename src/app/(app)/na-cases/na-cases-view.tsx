"use client";

import { AccountDetailPage } from "@/features/home";
import { NaCases, type NaCase } from "@/features/na-cases";

/**
 * Joins the NA case list to the home feature's detail pane.
 *
 * Lives in app/ because features don't import each other; the route is the
 * one place allowed to compose them. Client-side, since the pane is handed to
 * the list as a render function, which can't cross from a server component.
 */
export function NaCasesView({
	cases,
	loadError,
}: {
	cases: NaCase[] | null;
	loadError?: string | null;
}) {
	return (
		<NaCases
			cases={cases}
			loadError={loadError}
			renderDetail={(row) => (
				<AccountDetailPage
					nric={row.nric}
					accountNo={row.accountNo}
					entity={row.entity}
					rowId={row.rowId}
					reason={row.reason}
					acctType={row.acctType}
					// The NA list carries no phone numbers; the pane falls back to
					// the loan record's number for the call picker.
				/>
			)}
		/>
	);
}
