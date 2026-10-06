"use client";

import { Fragment } from "react";
import { Badge } from "@/components/ui/badge";
import { CollectorAvatar } from "@/components/ui/collector-avatar";
import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { recordingPath } from "@/lib/routes";
import { RecordingButton } from "@/features/analytics/components/recording-player";
import {
	formatCallTime,
	formatDuration,
	STATUS_TONES,
	type CallLog,
	type StatusTone,
} from "@/features/analytics/data";

/** Chip colours per status tone. Literal palette values are paired dark/light. */
const TONE_STYLES: Record<StatusTone, string> = {
	good: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
	info: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400",
	warn: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
	bad: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400",
	neutral: "border-border bg-muted text-muted-foreground",
};

/** Renders a value, or a muted dash when the call carries nothing. */
function orDash(value: string | null | undefined) {
	if (value === null || value === undefined || value === "") {
		return <span className="text-muted-foreground">—</span>;
	}
	return value;
}

type CallLogRowProps = {
	row: CallLog;
	/** 1-based position across the whole list, not just this page. */
	index: number;
	/** Column keys to render, in order — the table's visible set. */
	columnKeys: string[];
};

export function CallLogRow({ row, index, columnKeys }: CallLogRowProps) {
	const tone = STATUS_TONES[row.status?.toLowerCase()] ?? "neutral";

	// A bucket key goes through our signing route; a row that already carries a
	// playable URL is linked directly.
	const href = row.recordingKey
		? recordingPath(row.recordingKey)
		: row.recordingUrl;

	// Keyed by column rather than written out in order, so the table can hide
	// any of them without the cells falling out of step with the header.
	const cells: Record<string, React.ReactNode> = {
		no: (
			<TableCell className="pl-4 text-right text-muted-foreground tabular-nums">
				{index}
			</TableCell>
		),
		createdAt: (
			// The exact stamp on hover: the readable form drops the year and seconds,
			// which matter when reconciling a call against the dialer's own log.
			<TableCell
				className="whitespace-nowrap tabular-nums"
				title={row.createdAt || undefined}
			>
				{orDash(formatCallTime(row.createdAt))}
			</TableCell>
		),
		officer: (
			<TableCell title={row.officer || undefined}>
				{/* The collector's badge, in the same colour as on the case lists,
				    so whose call each row is reads at a glance. */}
				{row.officerId || row.officer ? (
					<span className="flex min-w-0 items-center gap-2">
						<CollectorAvatar id={row.officerId} name={row.officer} />
						<span className="truncate">{row.officer}</span>
					</span>
				) : (
					orDash(null)
				)}
			</TableCell>
		),
		phoneNumber: (
			<TableCell className="truncate tabular-nums">
				{orDash(row.phoneNumber)}
			</TableCell>
		),
		customerName: (
			<TableCell className="max-w-56">
				<p className="truncate" title={row.customerName ?? undefined}>
					{orDash(row.customerName)}
				</p>
			</TableCell>
		),
		status: (
			<TableCell>
				{row.status ? (
					<Badge
						variant="secondary"
						className={cn("capitalize", TONE_STYLES[tone])}
					>
						{/* Underscores read as words in a chip: "no_answer" → "no answer". */}
						{row.status.replace(/_/g, " ").toLowerCase()}
					</Badge>
				) : (
					orDash(null)
				)}
			</TableCell>
		),
		duration: (
			<TableCell className="text-right tabular-nums">
				{orDash(formatDuration(row.durationSec))}
			</TableCell>
		),
		answeredAt: (
			<TableCell
				className="whitespace-nowrap text-muted-foreground tabular-nums"
				title={row.answeredAt ?? undefined}
			>
				{orDash(formatCallTime(row.answeredAt))}
			</TableCell>
		),
		endedAt: (
			<TableCell
				className="whitespace-nowrap text-muted-foreground tabular-nums"
				title={row.endedAt ?? undefined}
			>
				{orDash(formatCallTime(row.endedAt))}
			</TableCell>
		),
		hangupCause: (
			<TableCell className="truncate" title={row.hangupCause ?? undefined}>
				{orDash(row.hangupCause)}
			</TableCell>
		),
		recording: (
			<TableCell>
				{href ? (
					// Plays in place. For a bucket key the source is our own route,
					// not S3: the bucket is private, so the route signs a short-lived
					// link and redirects.
					<RecordingButton
						src={href}
						// Names the recording in the player bar.
						label={[row.customerName, formatCallTime(row.createdAt)]
							.filter(Boolean)
							.join(" · ")}
					/>
				) : (
					orDash(null)
				)}
			</TableCell>
		),
	};

	return (
		<TableRow>
			{columnKeys.map((key) => (
				<Fragment key={key}>{cells[key]}</Fragment>
			))}
		</TableRow>
	);
}
