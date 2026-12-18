"use client";

import * as React from "react";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import type { ReasonGroup } from "@/features/dashboard/data";

/** Tone per account type — worst outcome reddest. */
const TYPE_STYLES: Record<string, string> = {
	"NO PAYMENT AT ALL": "border-destructive/30 bg-destructive/10 text-destructive",
	"STOP PAYMENT": "border-destructive/30 bg-destructive/10 text-destructive",
	"MISSING PAYMENT":
		"border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
	"SHORT PAYMENT":
		"border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
};

const ALL_TYPES = "all-types";
const ALL_TYPES_LABEL = "All Account Types";

/** "NO PAYMENT AT ALL" → "No Payment At All". The API sends upper case. */
function titleCase(value: string): string {
	return value
		.toLowerCase()
		.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

type ReasonBreakdownTableProps = {
	groups?: ReasonGroup[];
	/** Entity column order, busiest first. */
	entities?: string[];
};

export function ReasonBreakdownTable({
	groups = [],
	entities = [],
}: ReasonBreakdownTableProps) {
	const [search, setSearch] = useState("");
	const [type, setType] = useState(ALL_TYPES);

	// Types come from the data, so a new account type appears in the filter
	// without a code change.
	const types = useMemo(
		() =>
			[
				...new Set(
					groups.flatMap((group) =>
						group.rows.map((row) => row.accountType),
					),
				),
			].sort(),
		[groups],
	);

	// Filtering recomputes each group's subtotals, so they always describe the
	// rows actually on screen.
	const visible = useMemo(() => {
		const term = search.trim().toLowerCase();

		return groups
			.map((group) => {
				const rows = group.rows.filter((row) => {
					if (type !== ALL_TYPES && row.accountType !== type) return false;
					if (!term) return true;
					return (
						row.group.toLowerCase().includes(term) ||
						row.accountType.toLowerCase().includes(term)
					);
				});
				if (rows.length === 0) return null;

				const byEntity: Record<string, number> = {};
				let total = 0;
				for (const row of rows) {
					total += row.total;
					for (const [entity, count] of Object.entries(row.byEntity)) {
						byEntity[entity] = (byEntity[entity] ?? 0) + count;
					}
				}
				return { group: group.group, rows, byEntity, total };
			})
			.filter((group): group is ReasonGroup => group !== null);
	}, [groups, search, type]);

	// Grand totals across the visible groups.
	const columnTotals = useMemo(() => {
		const perEntity: Record<string, number> = {};
		let grand = 0;
		for (const group of visible) {
			grand += group.total;
			for (const [entity, count] of Object.entries(group.byEntity)) {
				perEntity[entity] = (perEntity[entity] ?? 0) + count;
			}
		}
		return { perEntity, grand };
	}, [visible]);

	return (
		<Card className="flex h-full flex-col gap-0 py-0">
			<CardHeader className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
				<CardTitle className="text-base">
					Reason Breakdown
				</CardTitle>
				<div className="flex flex-wrap items-center gap-2">
					{/* Base UI can emit null when a selection is cleared — fall back to
					    the unfiltered option rather than an empty filter. */}
					<Select
						value={type}
						onValueChange={(value) => setType(value ?? ALL_TYPES)}
					>
						<SelectTrigger size="sm" className="w-48">
							{/* Base UI renders the raw value by default, which would show
							    "all-types" — map it to the same label as the option. */}
							<SelectValue>
								{(value: string) =>
									value === ALL_TYPES ? ALL_TYPES_LABEL : titleCase(value)
								}
							</SelectValue>
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ALL_TYPES}>{ALL_TYPES_LABEL}</SelectItem>
							{types.map((option) => (
								<SelectItem key={option} value={option}>
									{titleCase(option)}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<div className="relative">
						<Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
						<Input
							placeholder="Search group..."
							value={search}
							onChange={(event) => setSearch(event.target.value)}
							className="h-8 w-40 pl-8"
						/>
					</div>
				</div>
			</CardHeader>
			<CardContent className="min-h-0 flex-1 px-0 pb-2">
				{/* Capped height with the header pinned. The cap goes on Table's own
				    container (which is overflow-x-auto) rather than a wrapper div —
				    sticky resolves against the nearest scroll container, so an outer
				    div would leave the header scrolling away inside the inner one. */}
				<Table containerClassName="scrollbar-thin max-h-[22rem] overflow-auto">
						{/* bg-card, not muted: the header just needs to be opaque so rows
						    don't scroll through it — the grey is for the total rows. */}
						<TableHeader className="[&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-card">
							{/* hover:bg-transparent: TableRow's default hover tint paints over
							    the cells' opaque fill, letting scrolled rows show through. */}
							<TableRow className="hover:bg-transparent">
								<TableHead className="pl-6">Reason</TableHead>
								<TableHead>Account Type</TableHead>
								{entities.map((entity) => (
									<TableHead key={entity} className="text-right">
										{entity}
									</TableHead>
								))}
								<TableHead className="pr-6 text-right">Total</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{visible.length === 0 ? (
								<TableRow>
									<TableCell colSpan={entities.length + 3} className="p-0">
										{/* An empty payload and a filter that matched nothing are
										    different problems — say which. */}
										<EmptyState
											message={
												groups.length === 0
													? "No data available yet."
													: "No matching reason groups."
											}
										/>
									</TableCell>
								</TableRow>
							) : (
								visible.map((group) => (
									<React.Fragment key={group.group}>
										{group.rows.map((row, index) => (
											<TableRow key={row.id}>
												{/* Group name printed once, against its first type. */}
												<TableCell className="pl-6 font-medium">
													{index === 0 ? group.group : null}
												</TableCell>
												<TableCell>
													<Badge
														variant="secondary"
														className={TYPE_STYLES[row.accountType] ?? ""}
													>
														{titleCase(row.accountType)}
													</Badge>
												</TableCell>
												{entities.map((entity) => (
													<TableCell
														key={entity}
														className={cn(
															"text-right tabular-nums",
															// A dash reads as "none", unlike a 0 the
															// backend never sent.
															!row.byEntity[entity] &&
																"text-muted-foreground",
														)}
													>
														{row.byEntity[entity] ?? "—"}
													</TableCell>
												))}
												<TableCell className="pr-6 text-right tabular-nums">
													{row.total}
												</TableCell>
											</TableRow>
										))}
										{/* Full muted, not /40: light mode's --muted is near-white
										    (oklch 0.97), so a transparent tint barely registers. */}
										<TableRow className="bg-muted hover:bg-muted dark:bg-muted/40 dark:hover:bg-muted/40">
											<TableCell
												className="pl-6 text-xs font-semibold tracking-wide uppercase"
												colSpan={2}
											>
												{group.group} Total
											</TableCell>
											{entities.map((entity) => (
												<TableCell
													key={entity}
													className={cn(
														"text-right font-semibold tabular-nums",
														!group.byEntity[entity] && "text-muted-foreground",
													)}
												>
													{group.byEntity[entity] ?? "—"}
												</TableCell>
											))}
											<TableCell className="pr-6 text-right font-semibold tabular-nums">
												{group.total}
											</TableCell>
										</TableRow>
									</React.Fragment>
								))
							)}
						</TableBody>
						{visible.length > 0 ? (
							<TableBody>
								{/* Pinned to the bottom so the grand total stays visible while
								    scrolling through the groups. */}
								{/* Sticky on the cells, not the row: a <tr> is not a valid
								    positioning context in every engine. */}
								{/* Opaque muted rather than bg-card: it must hide rows scrolling
								    beneath, and grey separates it from the white card. */}
								<TableRow className="border-t-2 hover:bg-transparent [&_td]:sticky [&_td]:bottom-0 [&_td]:z-10 [&_td]:bg-muted">
									<TableCell className="pl-6 font-semibold" colSpan={2}>
										Total
									</TableCell>
									{entities.map((entity) => (
										<TableCell
											key={entity}
											className="text-right font-semibold tabular-nums"
										>
											{columnTotals.perEntity[entity] ?? "—"}
										</TableCell>
									))}
									<TableCell className="pr-6 text-right font-semibold tabular-nums">
										{columnTotals.grand}
									</TableCell>
								</TableRow>
							</TableBody>
					) : null}
				</Table>
			</CardContent>
		</Card>
	);
}
