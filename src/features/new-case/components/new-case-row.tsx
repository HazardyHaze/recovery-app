"use client";

import { Fragment } from "react";
import { ExternalLink } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { accountDetailPath } from "@/lib/routes";
import {
	formatTimestamp,
	initials,
	type NewCase,
} from "@/features/new-case/data";

/** Shown wherever the API carries no value. */
const NONE = "None";

/**
 * Avatar tints, picked by hashing the officer id so one collector keeps the
 * same colour across every row and page.
 */
const AVATAR_TONES = [
	"bg-blue-500/15 text-blue-600 dark:text-blue-400",
	"bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
	"bg-amber-500/15 text-amber-600 dark:text-amber-400",
	"bg-violet-500/15 text-violet-600 dark:text-violet-400",
	"bg-rose-500/15 text-rose-600 dark:text-rose-400",
	"bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
];

function toneFor(key: string): string {
	let hash = 0;
	for (let i = 0; i < key.length; i++) {
		hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
	}
	return AVATAR_TONES[hash % AVATAR_TONES.length];
}

/** Renders a value, or a muted "None" when the API carries nothing. */
function orNone(value: string | null | undefined) {
	if (value === null || value === undefined || value === "") {
		return <span className="text-muted-foreground">{NONE}</span>;
	}
	return value;
}

type NewCaseRowProps = {
	row: NewCase;
	/** 1-based position across the whole list, not just this page. */
	index: number;
	/** Column keys to render, in order — the table's visible set. */
	columnKeys: string[];
};

/**
 * One case, read-only.
 *
 * `list-of-cases` marks ROW_ID optional, so a write could not reliably be
 * addressed from here — editing lives on Assign Case, where every row has one.
 */
export function NewCaseRow({ row, index, columnKeys }: NewCaseRowProps) {
	// Keyed by column rather than written out in order, so the table can hide
	// any of them without the cells falling out of step with the header.
	const cells: Record<string, React.ReactNode> = {
		no: (
			<TableCell className="pl-4 text-right text-muted-foreground tabular-nums">
				{index}
			</TableCell>
		),
		accountNo: (
			<TableCell className="truncate font-medium tabular-nums">
				{/* A plain anchor, not next/link: this opens a new tab, so there is no
				    client-side navigation to prefetch — and prefetching every visible
				    row would fire 25 detail fetches nobody asked for.

				    noopener/noreferrer because target=_blank otherwise hands the new
				    tab a window.opener handle back to this one. */}
				<a
					href={accountDetailPath({
						entity: row.entity,
						accountNo: row.accountNo,
						nric: row.nric,
						rowId: row.rowId,
						// Carried so the detail page's classification chips render the
						// case's real values — nothing there re-reads list-of-cases.
						reason: row.reason,
						acctType: row.acctType,
					})}
					target="_blank"
					rel="noopener noreferrer"
					title={`Open ${row.accountNo} in a new tab`}
					className="inline-flex max-w-full items-center gap-1 rounded-sm text-(--sidebar-accent) underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-(--sidebar-accent) focus-visible:outline-none"
				>
					<span className="truncate">{row.accountNo}</span>
					{/* Marks the row as leaving the page — revealed on hover so 25 rows
					    of arrows don't compete with the numbers themselves. */}
					<ExternalLink
						aria-hidden
						className="size-3 shrink-0 opacity-0 transition-opacity group-hover/row:opacity-70"
					/>
				</a>
			</TableCell>
		),
		customer: (
			<TableCell className="max-w-56">
				<p className="truncate" title={row.name}>
					{row.name}
				</p>
			</TableCell>
		),
		ic: <TableCell className="tabular-nums">{orNone(row.nric)}</TableCell>,
		entity: <TableCell>{orNone(row.entity)}</TableCell>,
		aging: (
			<TableCell className="whitespace-nowrap tabular-nums">
				{orNone(row.agingMonth)}
			</TableCell>
		),
		recentOutcome: (
			<TableCell className="max-w-40">
				{/* The long description when there is one — "Promise To Pay" reads
				    without the code table that "PTP" needs. */}
				<span
					className="block truncate"
					title={row.recentCallOutcomeDesc ?? row.recentCallOutcome ?? undefined}
				>
					{orNone(row.recentCallOutcomeDesc ?? row.recentCallOutcome)}
				</span>
			</TableCell>
		),
		assignedTo: (
			<TableCell>
				{row.officerId ? (
					<span className="flex items-center gap-2">
						<Avatar className="size-5 shrink-0">
							<AvatarFallback
								className={cn("text-[0.625rem]", toneFor(row.officerId))}
							>
								{initials(row.officerName)}
							</AvatarFallback>
						</Avatar>
						<span className="truncate" title={row.officerId}>
							{row.officerName}
						</span>
					</span>
				) : (
					<span className="text-muted-foreground">Unassigned</span>
				)}
			</TableCell>
		),
		assignedAt: (
			// Rendered relative ("Today 10:08 AM") with the raw stamp on hover: this
			// is the column the page is sorted by, so recency has to read at a glance.
			<TableCell
				className="whitespace-nowrap text-muted-foreground tabular-nums"
				title={row.assignedAt || undefined}
			>
				{orNone(formatTimestamp(row.assignedAt))}
			</TableCell>
		),
	};

	return (
		// group/row drives the hover-revealed external-link arrow on the account no.
		<TableRow className="group/row">
			{columnKeys.map((key) => (
				<Fragment key={key}>{cells[key]}</Fragment>
			))}
		</TableRow>
	);
}
