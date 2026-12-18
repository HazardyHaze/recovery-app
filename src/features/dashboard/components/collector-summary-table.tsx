"use client";

import { useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Search } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { getSummaryCollected } from "@/features/dashboard/api";
import {
	collectedPeriodBounds,
	formatRM,
	type CollectedPeriod,
	type CollectorSummary,
} from "@/features/dashboard/data";

type CollectorSummaryTableProps = {
	/** One row per collector; undefined when the call failed. */
	rows?: CollectorSummary[];
	/** Entity columns, in the order the backend sends them. */
	entities?: string[];
};

const PERIOD_LABELS: Record<CollectedPeriod["kind"], string> = {
	all: "All time",
	month: "Month",
	range: "Date range",
};

/** "yyyy-MM" for the current month, the Month option's starting value. */
function thisMonth(): string {
	const now = new Date();
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/** "yyyy-MM-dd" for today. */
function today(): string {
	const now = new Date();
	return `${thisMonth()}-${String(now.getDate()).padStart(2, "0")}`;
}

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
	const { data: session } = useSession();
	const [search, setSearch] = useState("");

	// Amount Collected's period. All time comes with the summary itself; a month
	// or range fetches just that column's figures.
	const [period, setPeriod] = useState<CollectedPeriod>({ kind: "all" });
	const [rangeCollected, setRangeCollected] = useState<Record<string, number> | null>(null);
	const [collectedState, setCollectedState] = useState<"idle" | "loading" | "error">("idle");

	// Only the latest request's answer is kept, so a slow month can't overwrite
	// the one picked after it.
	const latestRequest = useRef(0);

	const changePeriod = async (next: CollectedPeriod) => {
		const request = ++latestRequest.current;
		setPeriod(next);
		const bounds = collectedPeriodBounds(next);
		if (!bounds) {
			// All time, or a range with only one end picked so far.
			setRangeCollected(null);
			setCollectedState("idle");
			return;
		}
		setCollectedState("loading");
		try {
			const collected = await getSummaryCollected(bounds.from, bounds.to, session?.accessToken);
			if (request !== latestRequest.current) return;
			setRangeCollected(collected);
			setCollectedState("idle");
		} catch (error) {
			if (request !== latestRequest.current) return;
			console.error("Could not load amount collected", bounds, error);
			setRangeCollected(null);
			setCollectedState("error");
		}
	};

	// A collector with no payments in the period is absent from the response:
	// that is RM 0.00, not unknown. Undefined only while the figure is unknown.
	const collectedFor = (row: CollectorSummary): number | undefined => {
		if (period.kind === "all") return row.collected;
		if (collectedState !== "idle" || !rangeCollected) return undefined;
		return rangeCollected[row.id] ?? 0;
	};
	const collectedKnown = period.kind === "all" || (collectedState === "idle" && rangeCollected !== null);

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
		let amountCollected = 0;
		for (const row of visible) {
			amountCollected +=
				period.kind === "all" ? row.collected : (rangeCollected?.[row.id] ?? 0);
			cases += row.cases;
			borrowers += row.borrowers;
			outstanding += row.outstanding;
			for (const entity of entities) {
				byEntity[entity] = (byEntity[entity] ?? 0) + (row.byEntity[entity] ?? 0);
			}
		}
		return { byEntity, cases, borrowers, outstanding, amountCollected };
	}, [visible, entities, period.kind, rangeCollected]);

	const periodLabel =
		period.kind === "all"
			? "all time"
			: (() => {
					const bounds = collectedPeriodBounds(period);
					return bounds ? `${bounds.from} to ${bounds.to}` : "the chosen dates";
				})();

	const columnCount = entities.length + 5;

	return (
		<Card className="flex h-full flex-col gap-0 py-0">
			<CardHeader className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<CardTitle className="text-base">Summary Cases of Collector</CardTitle>
					<p className="text-sm text-muted-foreground">
						Active cases, borrowers, arrears and amount collected per collector
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					{/* Amount Collected's period — the other columns are current state. */}
					<span className="text-xs text-muted-foreground">Collected:</span>
					<Select
						value={period.kind}
						onValueChange={(value) => {
							const kind = value as CollectedPeriod["kind"];
							void changePeriod(
								kind === "month"
									? { kind: "month", month: thisMonth() }
									: kind === "range"
										? { kind: "range", from: `${thisMonth()}-01`, to: today() }
										: { kind: "all" },
							);
						}}
					>
						<SelectTrigger size="sm" className="w-32" aria-label="Amount collected period">
							<SelectValue>
								{(value: string) => PERIOD_LABELS[value as CollectedPeriod["kind"]] ?? value}
							</SelectValue>
						</SelectTrigger>
						<SelectContent>
							{(Object.keys(PERIOD_LABELS) as CollectedPeriod["kind"][]).map((kind) => (
								<SelectItem key={kind} value={kind}>
									{PERIOD_LABELS[kind]}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					{period.kind === "month" ? (
						<Input
							type="month"
							aria-label="Month"
							value={period.month}
							onChange={(event) => {
								if (event.target.value) void changePeriod({ kind: "month", month: event.target.value });
							}}
							className="h-8 w-40"
						/>
					) : null}
					{period.kind === "range" ? (
						<>
							<Input
								type="date"
								aria-label="From"
								value={period.from}
								max={period.to || undefined}
								onChange={(event) => void changePeriod({ ...period, from: event.target.value })}
								className="h-8 w-36"
							/>
							<span className="text-xs text-muted-foreground">to</span>
							<Input
								type="date"
								aria-label="To"
								value={period.to}
								min={period.from || undefined}
								onChange={(event) => void changePeriod({ ...period, to: event.target.value })}
								className="h-8 w-36"
							/>
						</>
					) : null}
					<div className="relative">
						<Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
						<Input
							placeholder="Search collector..."
							value={search}
							onChange={(event) => setSearch(event.target.value)}
							className="h-8 w-44 pl-8"
						/>
					</div>
				</div>
			</CardHeader>
			<CardContent className="min-h-0 flex-1 px-0 pb-2">
				{/* The cap goes on Table's own scroll container so the pinned header
				    and total row resolve against it. */}
				<Table containerClassName="scrollbar-thin max-h-[28rem] overflow-auto">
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
							<TableHead className="text-right">Outstanding</TableHead>
							<TableHead
								className="pr-6 text-right"
								title={`Confirmed manual payments on the collector's accounts, ${periodLabel}`}
							>
								Amount Collected
								{collectedState === "loading" ? (
									<span className="ml-1 font-normal text-muted-foreground">…</span>
								) : null}
							</TableHead>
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
									<TableCell className="text-right font-medium tabular-nums">
										{formatRM(row.outstanding)}
									</TableCell>
									{(() => {
										const amount = collectedFor(row);
										return (
											<TableCell
												className={cn(
													"pr-6 text-right font-medium tabular-nums",
													(amount === undefined || amount === 0) && "text-muted-foreground",
												)}
												title={collectedState === "error" ? "Couldn't load the amount collected" : undefined}
											>
												{amount === undefined ? "—" : formatRM(amount)}
											</TableCell>
										);
									})()}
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
								<TableCell className="text-right font-semibold tabular-nums">
									{formatRM(totals.outstanding)}
								</TableCell>
								<TableCell className="pr-6 text-right font-semibold tabular-nums">
									{collectedKnown ? formatRM(totals.amountCollected) : "—"}
								</TableCell>
							</TableRow>
						</TableBody>
					) : null}
				</Table>
			</CardContent>
		</Card>
	);
}
