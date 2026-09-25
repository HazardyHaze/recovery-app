"use client";

import { Fragment, useState } from "react";
import { useSession } from "next-auth/react";
import { Check, Loader2, Plus, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { updateAssignCase } from "@/features/assign-case/api";
import {
	formatRM,
	initials,
	type AssignCase,
	type AssignCaseOptions,
	type AssignCaseUpdateRequest,
} from "@/features/assign-case/data";

/** Stands in for "leave unset" — Base UI has no empty-string option value. */
const UNSET = "__unset__";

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

/** Ringgit, or a muted "None" — distinct from RM 0.00, which is a real figure. */
function moneyOrNone(value: number | null) {
	if (value === null || value === undefined) {
		return <span className="text-muted-foreground">{NONE}</span>;
	}
	return formatRM(value);
}

/** Collector avatar + name, as the Assigned To trigger and options render it. */
function CollectorOption({ name, id }: { name: string; id: string }) {
	return (
		<span className="flex items-center gap-2">
			<Avatar className="size-5 shrink-0">
				<AvatarFallback className={cn("text-[0.625rem]", toneFor(id))}>
					{initials(name)}
				</AvatarFallback>
			</Avatar>
			<span className="truncate">{name}</span>
		</span>
	);
}

/** Brief tick after a save, so a change that posts silently still registers. */
const SAVED_MS = 1600;

/**
 * Tints a cell holding an unsaved edit.
 *
 * On a 24-column table the Save button can be scrolled out of view, so the
 * changed cells have to carry the signal themselves.
 */
const DIRTY_CELL = "bg-(--sidebar-accent)/10";

/**
 * True when a staged value matches what is already stored.
 *
 * Lets a field that is edited and then set back drop out of the draft, so the
 * row stops reading as dirty and Save does not post a no-op.
 */
function sameAsStored(
	row: AssignCase,
	key: keyof Omit<AssignCaseUpdateRequest, "rowId">,
	value: unknown,
): boolean {
	if (key === "mobileNumbers" || key === "officeNumbers") {
		const stored = row[key];
		const next = value as string[];
		return (
			stored.length === next.length &&
			stored.every((entry, i) => entry === next[i])
		);
	}
	// The row carries null for unset; the draft carries the picked string.
	return (row[key] ?? null) === (value ?? null);
}

type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * Phone list for one column: existing numbers are read-only, and the cell only
 * appends.
 *
 * Numbers on record came from the source system, so they are shown but never
 * edited in place — a typo'd correction would silently replace a good number,
 * and the update endpoint overwrites the whole array rather than merging. The
 * new number is appended to the existing list, which is then sent complete.
 */
function PhoneCell({
	numbers,
	disabled,
	onCommit,
}: {
	numbers: string[];
	disabled: boolean;
	onCommit: (numbers: string[]) => void;
}) {
	const [adding, setAdding] = useState(false);
	const [draft, setDraft] = useState("");

	const close = () => {
		setAdding(false);
		setDraft("");
	};

	const commit = () => {
		const value = draft.trim();
		if (!value) return close();
		// Appending, never replacing: the stored numbers pass through untouched.
		if (!numbers.includes(value)) onCommit([...numbers, value]);
		close();
	};

	return (
		<div className="flex min-w-32 items-start gap-1">
			<div className="min-w-0 flex-1">
				{numbers.length === 0 && !adding ? (
					<span className="text-muted-foreground">{NONE}</span>
				) : (
					// No per-number icon: the column header already says which kind
					// these are, and 25 rows of repeated glyphs is noise.
					<ul className="tabular-nums">
						{numbers.map((number) => (
							<li key={number} className="truncate leading-6">
								{number}
							</li>
						))}
					</ul>
				)}

				{adding ? (
					<Input
						autoFocus
						inputMode="tel"
						className="mt-1 h-6 text-xs"
						placeholder="60123456789"
						value={draft}
						onChange={(event) => setDraft(event.target.value)}
						onBlur={commit}
						onKeyDown={(event) => {
							if (event.key === "Enter") commit();
							if (event.key === "Escape") close();
						}}
					/>
				) : null}
			</div>

			{/* Revealed on row hover (and kept visible for keyboard focus) so the
			    column reads as data at rest rather than a stack of buttons. */}
			{!adding && !disabled ? (
				<Button
					size="icon-sm"
					variant="ghost"
					aria-label="Add number"
					className="size-6 shrink-0 text-muted-foreground opacity-0 transition-opacity focus-visible:opacity-100 group-hover/row:opacity-100"
					onClick={() => setAdding(true)}
				>
					<Plus className="size-3.5" />
				</Button>
			) : null}
		</div>
	);
}

/** Inline select styled to sit flush in a table cell. */
function CellSelect({
	value,
	options,
	placeholder,
	disabled,
	onChange,
	renderOption,
}: {
	value: string;
	options: string[];
	placeholder: string;
	disabled: boolean;
	onChange: (value: string) => void;
	/** Renders an option's label; plain text when omitted. */
	renderOption?: (value: string) => React.ReactNode;
}) {
	return (
		<Select
			value={value}
			onValueChange={(next) => onChange((next as string) ?? value)}
			disabled={disabled}
		>
			<SelectTrigger
				size="sm"
				className="w-full min-w-36 border-transparent bg-transparent shadow-none hover:bg-muted dark:bg-transparent dark:hover:bg-muted"
			>
				<SelectValue>
					{(current: string) =>
						current === UNSET ? (
							<span className="text-muted-foreground">{placeholder}</span>
						) : (
							(renderOption?.(current) ?? current)
						)
					}
				</SelectValue>
			</SelectTrigger>
			{/* alignItemWithTrigger={false}: the default pins the selected item over
			    the trigger, so a long list opened from a row near the top of the
			    table runs out of room and clips — the last options were unreachable.
			    Anchoring below the trigger lets it use the full viewport height and
			    flip upward when it is nearer the bottom. */}
			<SelectContent alignItemWithTrigger={false}>
				<SelectItem value={UNSET}>
					<span className="text-muted-foreground">{placeholder}</span>
				</SelectItem>
				{options.map((option) => (
					<SelectItem key={option} value={option}>
						{renderOption?.(option) ?? option}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

type AssignCaseRowProps = {
	row: AssignCase;
	/** 1-based position across the whole list, not just this page. */
	index: number;
	options: AssignCaseOptions;
	/** Receives the saved case so the table can patch its row in place. */
	onSaved: (updated: AssignCase) => void;
	/** Column keys to render, in order — the table's visible set. */
	columnKeys: string[];
};

/**
 * One case, edited in place.
 *
 * Every field saves on change rather than behind a drawer: the endpoint is a
 * partial update, so a single changed column is a valid write on its own.
 * Each row owns its own save state, so one failing never blocks another.
 */
export function AssignCaseRow({
	row,
	index,
	options,
	onSaved,
	columnKeys,
}: AssignCaseRowProps) {
	const { data: session } = useSession();
	const [state, setState] = useState<SaveState>("idle");

	// Edits staged until Save, rather than posted per field: a row is usually
	// classified in one pass, and a mis-click on a dropdown should cost nothing.
	// Only keys present here have been touched.
	type Draft = Omit<AssignCaseUpdateRequest, "rowId">;
	const [draft, setDraft] = useState<Draft>({});

	// Without a ROW_ID there is nothing to address a write to.
	const canEdit = Number.isFinite(row.rowId);

	/**
	 * Stages one field. Re-picking the stored value drops it from the draft.
	 *
	 * Picking the "None" placeholder reverts the field to what is stored rather
	 * than staging anything: UNSET is a UI sentinel, and sending it would write
	 * the literal "__unset__" as the value. `assign-case/update` has no
	 * documented way to clear a field — an omitted one is left unchanged — so
	 * there is nothing to send.
	 */
	const stage = <K extends keyof Draft>(key: K, value: Draft[K]) => {
		setDraft((current) => {
			const next = { ...current, [key]: value };
			if (value === UNSET || sameAsStored(row, key, value)) delete next[key];
			return next;
		});
		// A fresh edit clears the outcome of the last save, so the row does not
		// keep claiming "saved" while holding unsaved changes.
		setState("idle");
	};

	const dirty = Object.keys(draft).length > 0;

	const save = async () => {
		if (!canEdit || !dirty) return;
		setState("saving");
		try {
			const updated = await updateAssignCase(
				{ rowId: row.rowId, ...draft },
				session?.accessToken,
			);
			onSaved(updated);
			setDraft({});
			setState("saved");
			setTimeout(() => setState("idle"), SAVED_MS);
		} catch (error) {
			console.error(`Could not update case ${row.rowId}`, error);
			setState("error");
		}
	};

	/** What a cell shows: the staged pick when there is one, else what is stored. */
	const shown = {
		reason: draft.reason ?? row.reason,
		acctType: draft.acctType ?? row.acctType,
		officerId: draft.officerId ?? row.officerId,
		mobileNumbers: draft.mobileNumbers ?? row.mobileNumbers,
		officeNumbers: draft.officeNumbers ?? row.officeNumbers,
	};

	const renderCollector = (officerId: string) => (
		<CollectorOption
			id={officerId}
			name={
				options.collectors.find((c) => c.officerId === officerId)?.name ??
				officerId
			}
		/>
	);

	// Keyed by column rather than written out in order, so the table can hide
	// any of them without the cells falling out of step with the header.
	const cells: Record<string, React.ReactNode> = {
		// Saving and failure now report in the Action column, which holds the
		// button that caused them; this cell keeps only the locked marker, which
		// is a property of the row rather than of a write.
		no: (
			<TableCell className="pl-4 text-right text-muted-foreground tabular-nums">
				{canEdit ? (
					index
				) : (
					// Explains itself on hover — there is no column label carrying the
					// word "Locked".
					<span
						className="flex justify-end"
						title="This case has no ROW_ID, so it cannot be edited."
					>
						<TriangleAlert className="size-3.5" aria-label="Locked" />
					</span>
				)}
			</TableCell>
		),
		accountNo: (
			<TableCell className="truncate font-medium tabular-nums">
				{row.accountNo}
			</TableCell>
		),
		customer: (
			<TableCell className="max-w-56">
				<p className="truncate">{row.name}</p>
			</TableCell>
		),
		ic: <TableCell className="tabular-nums">{row.nric}</TableCell>,
		entity: <TableCell>{orNone(row.entity)}</TableCell>,
		aging: (
			<TableCell className="whitespace-nowrap tabular-nums">
				{orNone(row.agingMonth)}
			</TableCell>
		),
		outstanding: (
			<TableCell className="text-right tabular-nums">
				{moneyOrNone(row.outstanding)}
			</TableCell>
		),
		manualPaid: (
			<TableCell className="text-right tabular-nums">
				{moneyOrNone(row.manualPaidConfirm)}
			</TableCell>
		),
		totalOutstanding: (
			<TableCell className="text-right tabular-nums">
				{moneyOrNone(row.totalOutstanding)}
			</TableCell>
		),

		mobile: (
			<TableCell className={cn(draft.mobileNumbers && DIRTY_CELL)}>
				<PhoneCell
					numbers={shown.mobileNumbers}
					disabled={!canEdit || state === "saving"}
					onCommit={(mobileNumbers) => stage("mobileNumbers", mobileNumbers)}
				/>
			</TableCell>
		),
		office: (
			<TableCell className={cn(draft.officeNumbers && DIRTY_CELL)}>
				<PhoneCell
					numbers={shown.officeNumbers}
					disabled={!canEdit || state === "saving"}
					onCommit={(officeNumbers) => stage("officeNumbers", officeNumbers)}
				/>
			</TableCell>
		),

		reason: (
			<TableCell className={cn(draft.reason && DIRTY_CELL)}>
				<CellSelect
					value={shown.reason ?? UNSET}
					options={options.reasons}
					placeholder={NONE}
					disabled={!canEdit || state === "saving"}
					onChange={(reason) => stage("reason", reason)}
				/>
			</TableCell>
		),
		acctType: (
			<TableCell className={cn(draft.acctType && DIRTY_CELL)}>
				<CellSelect
					value={shown.acctType ?? UNSET}
					options={options.acctTypes}
					placeholder={NONE}
					disabled={!canEdit || state === "saving"}
					onChange={(acctType) => stage("acctType", acctType)}
				/>
			</TableCell>
		),
		assignedTo: (
			<TableCell className={cn(draft.officerId && DIRTY_CELL)}>
				<CellSelect
					value={shown.officerId || UNSET}
					options={options.collectors.map((c) => c.officerId)}
					placeholder="Unassigned"
					disabled={!canEdit || state === "saving"}
					onChange={(officerId) => stage("officerId", officerId)}
					renderOption={renderCollector}
				/>
			</TableCell>
		),

		// Read-only from here: assign-case/update accepts only the officer,
		// reason, acct type and the two phone lists.
		recentOutcome: <TableCell>{orNone(row.recentCallOutcome)}</TableCell>,
		job: (
			<TableCell className="max-w-40">
				<span className="block truncate">{orNone(row.job)}</span>
			</TableCell>
		),
		grade: <TableCell>{orNone(row.grade)}</TableCell>,
		employer: (
			<TableCell className="max-w-56">
				<span className="block truncate" title={row.employerName ?? undefined}>
					{orNone(row.employerName)}
				</span>
			</TableCell>
		),
		employerAddress: (
			<TableCell className="max-w-64">
				<span
					className="block truncate"
					title={row.employerAddress ?? undefined}
				>
					{orNone(row.employerAddress)}
				</span>
			</TableCell>
		),
		city: <TableCell>{orNone(row.employerCity)}</TableCell>,
		poscode: (
			<TableCell className="tabular-nums">
				{orNone(row.employerPoscode)}
			</TableCell>
		),
		state: <TableCell>{orNone(row.employerState)}</TableCell>,
		// Always present, disabled until something changes: a button that appears
		// only on edit is easy to miss, and a permanently visible one tells the
		// officer up front that changes need committing.
		action: (
			<TableCell className="pr-4">
				{state === "saved" ? (
					<span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
						<Check className="size-3.5" />
						Saved
					</span>
				) : (
					<Button
						size="xs"
						// Outline until there is something to save: a row of filled
						// buttons down the page would read as 25 pending actions.
						variant={dirty ? "default" : "outline"}
						disabled={!canEdit || !dirty || state === "saving"}
						onClick={save}
						// Destructive after a failure: the edits are still staged, so the
						// button stays and reads as "try again".
						className={cn(
							"w-full",
							state === "error"
								? "bg-destructive text-white hover:bg-destructive/90"
								: dirty &&
										"bg-(--sidebar-accent) text-(--sidebar-accent-foreground) hover:bg-(--sidebar-accent)/90",
						)}
					>
						{state === "saving" ? (
							<Loader2 className="animate-spin" />
						) : state === "error" ? (
							<X />
						) : (
							<Check />
						)}
						{state === "error" ? "Retry" : "Save"}
					</Button>
				)}
			</TableCell>
		),
	};

	return (
		// group/row drives the hover-revealed Add buttons in the phone cells.
		<TableRow
			className={cn("group/row", state === "error" && "bg-destructive/5")}
		>
			{columnKeys.map((key) => (
				<Fragment key={key}>{cells[key]}</Fragment>
			))}
		</TableRow>
	);
}
