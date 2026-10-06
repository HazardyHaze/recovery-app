"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatRM, type CollectorSummary } from "@/features/dashboard/data";

type CollectorSummaryTableProps = {
	/** One row per collector; undefined when the call failed. */
	rows?: CollectorSummary[];
	/** Entity columns, in the order the backend sends them. */
	entities?: string[];
};

/**
 * Summary Cases of Collector: each collector's cases split by entity, then
 * their totals — cases, distinct borrowers and arrears — with a grand total
 * pinned beneath.
 *
 * Collectors run down the rows and entities across, rather than the reverse:
 * the borrower and arrears figures exist per collector only, so a collector
 * per column would leave most of those cells empty.
 */
export function CollectorSummaryTable({
	rows,
	entities = [],
}: CollectorSummaryTableProps) {
	const [search, setSearch] = useState("");

	// Biggest arrears first: who is carrying the most is what this is read for.
	const visible = useMemo(() => {
		const term = search.trim().toLowerCase();
		return (rows ?? [])
			.filter(
				(row) =>
					!term ||
					row.name.toLowerCase().includes(term) ||
					row.id.toLowerCase().includes(term),
			)
			.sort((a, b) => b.outstanding - a.outstanding);
	}, [rows, search]);

	// Recomputed from the visible rows, so the total always describes what is
	// on screen while a search is narrowing it.
	const totals = useMemo(() => {
		const byEntity: Record<string, number> = {};
		let cases = 0;
		let borrowers = 0;
		let outstanding = 0;
		for (const row of visible) {
			cases += row.cases;
			borrowers += row.borrowers;
			outstanding += row.outstanding;
			for (const entity of entities) {
				byEntity[entity] = (byEntity[entity] ?? 0) + (row.byEntity[entity] ?? 0);
			}
		}
		return { byEntity, cases, borrowers, outstanding };
	}, [visible, entities]);

	const columnCount = entities.length + 4;

	return (
		<Card className="flex h-full flex-col gap-0 py-0">
			<CardHeader className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<CardTitle className="text-base">Summary Cases of Collector</CardTitle>
					<p className="text-sm text-muted-foreground">
						Active cases, borrowers and arrears per collector
					</p>
				</div>
				<div className="relative">
					<Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
					<Input
						placeholder="Search collector..."
						value={search}
						onChange={(event) => setSearch(event.target.value)}
						className="h-8 w-44 pl-8"
					/>
				</div>
			</CardHeader>
			<CardContent className="min-h-0 flex-1 px-0 pb-2">
				{/* The cap goes on Table's own scroll container so the pinned header
				    and total row resolve against it, as in Reason Breakdown. */}
				<Table containerClassName="scrollbar-thin max-h-[22rem] overflow-auto">
					<TableHeader className="[&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-card">
						<TableRow className="hover:bg-transparent">
							<TableHead className="pl-6">Collector</TableHead>
							{entities.map((entity) => (
								<TableHead key={entity} className="text-right">
									{entity}
								</TableHead>
							))}
							<TableHead className="text-right">Cases</TableHead>
							<TableHead className="text-right" title="Distinct D_NO">
								Borrowers
							</TableHead>
							<TableHead className="pr-6 text-right">Outstanding</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{visible.length === 0 ? (
							<TableRow>
								<TableCell colSpan={columnCount} className="p-0">
									<EmptyState
										message={
											rows === undefined
												? "Couldn't load the collector summary."
												: (rows?.length ?? 0) === 0
													? "No data available yet."
													: "No collector matches the search."
										}
									/>
								</TableCell>
							</TableRow>
						) : (
							visible.map((row) => (
								<TableRow key={row.id}>
									<TableCell
										className={cn(
											"max-w-48 truncate pl-6 font-medium",
											row.id === "unassigned" && "text-muted-foreground italic",
										)}
										title={row.id === "unassigned" ? undefined : row.id}
									>
										{row.name}
									</TableCell>
									{entities.map((entity) => {
										const count = row.byEntity[entity] ?? 0;
										return (
											<TableCell
												key={entity}
												className={cn(
													"text-right tabular-nums",
													// A dash reads as "none" faster than a column of zeros.
													count === 0 && "text-muted-foreground",
												)}
											>
												{count === 0 ? "—" : count.toLocaleString()}
											</TableCell>
										);
									})}
									<TableCell className="text-right font-medium tabular-nums">
										{row.cases.toLocaleString()}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{row.borrowers.toLocaleString()}
									</TableCell>
									<TableCell className="pr-6 text-right font-medium tabular-nums">
										{formatRM(row.outstanding)}
									</TableCell>
								</TableRow>
							))
						)}
					</TableBody>
					{visible.length > 0 ? (
						<TableBody>
							{/* Sticky on the cells, not the row: a <tr> is not a valid
							    positioning context in every engine. */}
							<TableRow className="border-t-2 hover:bg-transparent [&_td]:sticky [&_td]:bottom-0 [&_td]:z-10 [&_td]:bg-muted">
								<TableCell className="pl-6 font-semibold">Total</TableCell>
								{entities.map((entity) => (
									<TableCell
										key={entity}
										className="text-right font-semibold tabular-nums"
									>
										{(totals.byEntity[entity] ?? 0).toLocaleString()}
									</TableCell>
								))}
								<TableCell className="text-right font-semibold tabular-nums">
									{totals.cases.toLocaleString()}
								</TableCell>
								<TableCell className="text-right font-semibold tabular-nums">
									{totals.borrowers.toLocaleString()}
								</TableCell>
								<TableCell className="pr-6 text-right font-semibold tabular-nums">
									{formatRM(totals.outstanding)}
								</TableCell>
							</TableRow>
						</TableBody>
					) : null}
				</Table>
			</CardContent>
		</Card>
	);
}
