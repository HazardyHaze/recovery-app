"use client";

import { useState } from "react";
import { AccountDetail } from "@/features/home/components/account-detail";
import { useCaseDetail } from "@/features/home/use-case-detail";
import type { CaseClassificationOptions, NumberRemarks } from "@/features/home/data";

type AccountDetailPageProps = {
	/** Customer NRIC — half the key every detail endpoint is addressed by. */
	nric: string;
	/** Account number (D_NO). */
	accountNo: string;
	/** Lending entity — customer-info is keyed by entity + D_NO. */
	entity: string;
	/** Collection row id, when the linking page knew it. Enables writes. */
	rowId?: number | null;
	/** Why the account fell into collections — the first header chip. */
	reason?: string | null;
	/** How the account is failing — the second header chip. */
	acctType?: string | null;
	/**
	 * Numbers on record for the case — the call picker's list.
	 *
	 * Resolved by the route from the case row: the loan detail carries a single
	 * number at best, so without this the picker would offer less than /home's.
	 */
	mobileNumbers?: string[];
	/** Remarks on those numbers, by number, from the same case row. */
	numberRemarks?: NumberRemarks;
	/** Values the classification chips offer; empty lists leave them read-only. */
	classificationOptions?: CaseClassificationOptions;
};

/**
 * The account detail pane as a whole page.
 *
 * Standalone counterpart to the split view on /home: same component, fetched
 * the same way, but keyed off the URL instead of a selected row. That is what
 * lets any table link a case here — the route carries everything the pane needs.
 *
 * Client-side fetching, like the split view: `useCaseDetail` fans out across
 * several services and lets each fail on its own, so a dead endpoint costs one
 * block rather than the page.
 */
export function AccountDetailPage({
	nric,
	accountNo,
	entity,
	rowId,
	reason,
	acctType,
	mobileNumbers,
	numberRemarks,
	classificationOptions,
}: AccountDetailPageProps) {
	const {
		detail,
		applications,
		sections,
		loanOverview,
		customerInfo,
		settlement,
		figures,
		figuresLoading,
		isLoading,
	} = useCaseDetail(nric, accountNo, entity);

	// Held locally so a saved classification sticks without a refetch — there is
	// no endpoint to re-read a single case.
	//
	// Seeded once: these props are resolved during the server render and never
	// change for the life of the page, so there is nothing to sync them against.
	// Only a save moves them after this.
	const [classification, setClassification] = useState({
		reason: reason ?? null,
		acctType: acctType ?? null,
	});

	// The list as last saved from the call picker — null until a number is
	// added or deleted, so the route's numbers apply until then. Kept here
	// because there is no list beside this page to patch.
	const [savedNumbers, setSavedNumbers] = useState<string[] | null>(null);
	const [savedRemarks, setSavedRemarks] = useState<NumberRemarks | null>(null);

	return (
		<AccountDetail
			detail={detail}
			applications={applications}
			sections={sections}
			loanOverview={loanOverview}
			customerInfo={customerInfo}
			settlement={settlement}
			figures={figures}
			figuresLoading={figuresLoading}
			isLoading={isLoading}
			// Always true here: arriving at this URL *is* the selection, so the pane
			// should never render its "pick a case" prompt.
			hasSelection
			rowId={rowId}
			reason={classification.reason}
			acctType={classification.acctType}
			classificationOptions={classificationOptions}
			onClassificationChange={(patch) =>
				setClassification((current) => ({ ...current, ...patch }))
			}
			// Once the picker has saved a change, its list is what's on record —
			// even an empty one, after the last number is deleted. Before that,
			// the route's numbers, falling back to the loan record's single number
			// when the route could not resolve the case: one number still beats
			// an empty picker.
			mobileNumbers={
				savedNumbers ??
				(mobileNumbers?.length
					? mobileNumbers
					: detail?.phone
						? [detail.phone]
						: [])
			}
			numberRemarks={savedRemarks ?? numberRemarks}
			onNumbersChange={(numbers, remarks) => {
				setSavedNumbers(numbers);
				setSavedRemarks(remarks);
			}}
		/>
	);
}
