"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import {
	getCaseDetail,
	getCaseFigures,
	getCustomerInfo,
	getLoanApplications,
	getLoanDetailSections,
	getLoanOverview,
	getTotalSettlement,
} from "@/features/home/api";
import type {
	CaseDetail,
	CaseFigures,
	CustomerInfoSection,
	Settlement,
	LoanApplicationRow,
	LoanDetailSectionData,
	LoanOverviewEntry,
} from "@/features/home/data";

/**
 * Loads the loan behind the selected case.
 *
 * Client-side rather than server-side because selection lives in component
 * state — the row is clicked without a navigation, so there is no server render
 * to fetch in.
 */
export function useCaseDetail(
	nric?: string,
	accountNo?: string,
	/** Lending entity — customer-info is keyed by entity + D_NO. */
	entity?: string,
) {
	const { data: session } = useSession();
	const accessToken = session?.accessToken;

	// Keyed by case so a stale response can't overwrite a newer selection, and
	// so the previous case's detail is never shown against the current row.
	const [state, setState] = useState<{
		key: string;
		detail: CaseDetail | null;
		applications: LoanApplicationRow[];
		sections: LoanDetailSectionData | null;
		loanOverview: LoanOverviewEntry[];
		customerInfo: CustomerInfoSection[];
		settlement: Settlement | null;
	} | null>(null);

	// Held apart from the rest: four calls across two hosts, one of them a
	// local dev backend, so they must not hold up the whole pane.
	const [figuresState, setFiguresState] = useState<{
		key: string;
		figures: CaseFigures | null;
	} | null>(null);

	const key = nric && accountNo ? `${nric}:${accountNo}` : "";

	useEffect(() => {
		if (!key || !nric || !accountNo || !accessToken) return;

		let active = true;

		// Independent services — run together, and let either fail on its own.
		Promise.all([
			getCaseDetail(nric, accountNo, accessToken).catch((error) => {
				console.error("Could not load case detail", error);
				return null;
			}),
			getLoanApplications(nric, accessToken)
				.then(async (applications) => {
					// The detail sections are keyed by productId, which only the loan
					// list carries — so this call has to wait on it. Newest loan first.
					const productId = applications[0]?.id;
					if (!productId) return { applications, sections: null };

					const sections = await getLoanDetailSections(
						productId,
						accessToken,
					).catch((error) => {
						console.error("Could not load loan detail sections", error);
						return null;
					});
					return { applications, sections };
				})
				.catch((error) => {
					console.error("Could not load loan applications", error);
					return {
						applications: [] as LoanApplicationRow[],
						sections: null,
					};
				}),
			getLoanOverview(nric, accessToken).catch((error) => {
				console.error("Could not load loan overview", error);
				return [] as LoanOverviewEntry[];
			}),
			// Keyed by entity + D_NO rather than NRIC, so it needs both. Without an
			// entity there is nothing to ask for.
			entity
				? getCustomerInfo({ entity, dNo: accountNo }, accessToken).catch(
						(error) => {
							console.error("Could not load customer info", error);
							return [] as CustomerInfoSection[];
						},
					)
				: Promise.resolve([] as CustomerInfoSection[]),
			// Also keyed by entity + D_NO, so it needs both.
			entity
				? getTotalSettlement({ entity, dNo: accountNo }, accessToken).catch(
						(error) => {
							console.error("Could not load settlement amount", error);
							return null;
						},
					)
				: Promise.resolve(null),
		]).then(
			([
				detail,
				{ applications, sections },
				loanOverview,
				customerInfo,
				settlement,
			]) => {
				if (active)
					setState({
						key,
						detail,
						applications,
						sections,
						loanOverview,
						customerInfo,
						settlement,
					});
			},
		);

		return () => {
			active = false;
		};
	}, [key, nric, accountNo, entity, accessToken]);

	// The Overview stat cards, loaded on their own so a slow or unreachable
	// figures host only leaves those six cards waiting.
	useEffect(() => {
		// Keyed by entity + D_NO; without an entity there is nothing to ask for.
		if (!key || !accountNo || !entity || !accessToken) return;

		let active = true;
		getCaseFigures({ entity, dNo: accountNo }, accessToken)
			.catch((error) => {
				console.error("Could not load case figures", error);
				return null;
			})
			.then((figures) => {
				if (active) setFiguresState({ key, figures });
			});

		return () => {
			active = false;
		};
	}, [key, accountNo, entity, accessToken]);

	// Derived, not stored: anything not matching the current key is in flight.
	const isSettled = state?.key === key;
	return {
		detail: isSettled ? state.detail : null,
		applications: isSettled ? state.applications : [],
		sections: isSettled ? state.sections : null,
		loanOverview: isSettled ? state.loanOverview : [],
		customerInfo: isSettled ? state.customerInfo : [],
		settlement: isSettled ? state.settlement : null,
		figures: figuresState?.key === key ? figuresState.figures : null,
		figuresLoading: Boolean(key && entity) && figuresState?.key !== key,
		isLoading: Boolean(key) && !isSettled,
	};
}
