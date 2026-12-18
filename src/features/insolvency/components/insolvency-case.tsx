"use client";

import {
	useEffect,
	useState,
	type Dispatch,
	type SetStateAction,
} from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
	AlertCircle,
	ArrowLeft,
	ArrowRight,
	Banknote,
	CalendarDays,
	CheckCircle2,
	CloudUpload,
	Eye,
	FileText,
	Gavel,
	IdCard,
	Loader2,
	Lock,
	Trash2,
	TriangleAlert,
	User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
	deleteUploadedDocument,
	documentViewPath,
	getUploadedDocuments,
	RemarksTooLongError,
	updateInsolvency,
	uploadDocument,
} from "@/features/insolvency/api";
import {
	choiceLabel,
	missingForStage,
	normalizeChoice,
	openStage,
	DOCUMENT_TYPES,
	formatRM,
	STAGES,
	type InsolvencyField,
	type InsolvencyRecord,
	type InsolvencyUpdate,
	type StageField,
	type UploadedDocument,
} from "@/features/insolvency/data";

/** Largest document accepted, in bytes. */
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

type InsolvencyCaseProps = {
	entity: string;
	dNo: string;
	/** The account's record; null when it couldn't be loaded or isn't listed. */
	record: InsolvencyRecord | null;
	/** Why there's no record, shown above the workflow. */
	loadError?: string | null;
};

/**
 * Fields whose input is for a new entry the backend appends, not the saved
 * value — so their form value starts empty and the history shows separately.
 */
const LOG_FIELDS = new Set<InsolvencyField>(
	STAGES.flatMap((stage) => stage.fields)
		.filter((field) => field.type === "log")
		.map((field) => field.key),
);

/** A record field as a form value: "" for none, and 0 counts as none. */
function asFormValue(value: string | number | null): string {
	if (typeof value === "number") return value > 0 ? String(value) : "";
	return value ?? "";
}

/**
 * One account's insolvency workflow: the account header, the five stages on
 * the left, and the selected stage's documents or form on the right.
 *
 * Each stage saves only the fields changed on it — update-insolvency keeps
 * every field left out, so stages save independently.
 */
export function InsolvencyCaseView({
	entity,
	dNo,
	record: initialRecord,
	loadError,
}: InsolvencyCaseProps) {
	const { data: session } = useSession();
	const [record, setRecord] = useState(initialRecord);
	// Stage 1 opens first: whether it's complete depends on the documents,
	// which load after the page does.
	const [selected, setSelected] = useState(1);
	// Unsaved changes, by record field. Fields are unique across stages.
	const [edits, setEdits] = useState<Partial<Record<InsolvencyField, string>>>({});
	const [saving, setSaving] = useState(false);
	const [saveMessage, setSaveMessage] = useState<
		{ tone: "success" | "error"; text: string } | null
	>(null);

	// Stage 1's documents in S3, by type — held here, not in the document
	// table, because they decide whether Stage 1 is complete. Null until loaded.
	const loanId = record?.loanId ?? "";
	const [uploaded, setUploaded] = useState<Record<string, UploadedDocument> | null>(null);
	const [docsLoadFailed, setDocsLoadFailed] = useState(false);

	// setState only in the promise's callbacks, once the request settles.
	useEffect(() => {
		if (!loanId) return;
		let active = true;
		getUploadedDocuments(loanId)
			.then((docs) => {
				if (active) {
					setUploaded(Object.fromEntries(docs.map((doc) => [doc.documentType, doc])));
				}
			})
			.catch((cause) => {
				console.error("Could not load insolvency documents", cause);
				if (active) setDocsLoadFailed(true);
			});
		return () => {
			active = false;
		};
	}, [loanId]);

	const uploadedTypes = uploaded ? new Set(Object.keys(uploaded)) : null;
	// Stages complete in order: everything before `open` is done, `open` is
	// being worked on, and everything after it is locked. Null once all are done.
	const open = openStage(record, uploadedTypes);
	const isComplete = (number: number) => open === null || number < open;
	const isLocked = (number: number) => open !== null && number > open;

	const stage = STAGES.find((entry) => entry.number === selected) ?? STAGES[0];
	const locked = isLocked(stage.number);
	// What this stage still needs, from what's saved.
	const missing = missingForStage(stage, record, uploadedTypes);

	const savedValue = (key: InsolvencyField) =>
		LOG_FIELDS.has(key) ? "" : asFormValue(record ? record[key] : null);
	const valueOf = (key: InsolvencyField) => edits[key] ?? savedValue(key);

	/** This stage's fields that differ from what's saved. */
	const changed = stage.fields.filter(
		(field) => edits[field.key] !== undefined && edits[field.key] !== savedValue(field.key),
	);
	// Emptying a saved field can't be saved: the API treats a missing or null
	// field as "leave as it is", so there's no way to clear one.
	const cleared = changed.filter((field) => !valueOf(field.key).trim());
	const toSave = changed.filter((field) => valueOf(field.key).trim());

	const setValue = (key: InsolvencyField, value: string) => {
		setSaveMessage(null);
		setEdits((all) => ({ ...all, [key]: value }));
	};

	const isLastStage = stage.number === STAGES.length;

	/** Opens the next stage. */
	const goNext = () => {
		if (!isLastStage) setSelected(stage.number + 1);
	};

	/**
	 * Saves this stage's changed fields. Resolves to the record as it stands
	 * afterwards, or null when nothing could be saved (the message says why).
	 */
	const save = async (): Promise<InsolvencyRecord | null> => {
		if (!record || saving || locked || toSave.length === 0) return null;

		const update: InsolvencyUpdate = { userId: record.userId || dNo, entity: record.entity || entity };
		for (const field of toSave) {
			const raw = valueOf(field.key).trim();
			if (field.type === "money") {
				const amount = Number(raw.replace(/,/g, ""));
				if (!Number.isFinite(amount) || amount < 0) {
					setSaveMessage({ tone: "error", text: `${field.label} must be an amount, e.g. 14000.00.` });
					return null;
				}
				update[field.key] = amount;
			} else {
				update[field.key] = raw;
			}
		}

		setSaving(true);
		setSaveMessage(null);
		try {
			const result = await updateInsolvency(update, session?.accessToken);
			const saved = result.record ?? record;
			if (result.record) setRecord(result.record);
			setEdits((all) => {
				const next = { ...all };
				for (const field of toSave) delete next[field.key];
				return next;
			});
			setSaveMessage({
				tone: "success",
				text: `Stage ${stage.number} saved. ${result.loansUpdated.toLocaleString()} ${
					result.loansUpdated === 1 ? "loan" : "loans"
				} marked STOP PAYMENT - INSOLVENCY${
					result.loansSettledSkipped
						? `, ${result.loansSettledSkipped.toLocaleString()} already settled and left alone`
						: ""
				}.`,
			});
			return saved;
		} catch (cause) {
			console.error("Could not save insolvency stage", stage.number, cause);
			setSaveMessage({
				tone: "error",
				text:
					cause instanceof RemarksTooLongError
						? `${cause.message} Shorten it, then save again.`
						: "Couldn't save this stage. Check the dates and amounts, then try again.",
			});
			return null;
		} finally {
			setSaving(false);
		}
	};

	/**
	 * Save & Next: saves any changes, then opens the next stage — but only once
	 * this one is complete, since stages unlock in order. With nothing changed
	 * on an already complete stage it just moves on.
	 */
	const saveAndNext = async () => {
		const saved = toSave.length > 0 ? await save() : record;
		if (!saved || isLastStage) return;

		const stillMissing = missingForStage(stage, saved, uploadedTypes);
		if (stillMissing.length === 0) {
			goNext();
		} else {
			setSaveMessage({
				tone: "error",
				text: `Saved, but Stage ${stage.number} isn't complete yet — fill in and save: ${stillMissing.join(", ")}.`,
			});
		}
	};

	// Save & Next has something to do: changes to save, or a complete stage
	// to move on from. The last stage only saves.
	const canSaveAndNext =
		Boolean(record) &&
		!locked &&
		!saving &&
		(toSave.length > 0 || (!isLastStage && isComplete(stage.number)));


	return (
		<div className="flex min-h-0 flex-1 flex-col gap-4">
			<Link
				href="/insolvency"
				className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
			>
				<ArrowLeft className="size-4" />
				Back to Insolvency
			</Link>

			{loadError ? (
				<p className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
					<AlertCircle className="mt-px size-3.5 shrink-0" />
					{loadError}
				</p>
			) : null}

			{/* Account header */}
			<Card className="flex-row flex-wrap items-center gap-x-8 gap-y-3 bg-blue-500/5 px-5 py-4">
				<div className="border-r pr-8">
					<p className="text-[0.6875rem] font-medium tracking-wider text-muted-foreground uppercase">
						Case Reference
					</p>
					<p className="text-xl font-semibold tabular-nums">{record?.userId || dNo}</p>
					<p className="text-xs text-muted-foreground">{record?.entity || entity}</p>
				</div>
				<HeaderItem icon={User} label="Customer Name" value={record?.name} />
				<HeaderItem icon={IdCard} label="IC Number" value={record?.ic} />
				<HeaderItem icon={CalendarDays} label="Bankrupt Date" value={record?.bankruptcyDate} />
				<HeaderItem icon={Gavel} label="Bankrupt Ref No" value={record?.bankruptcyRef} />
				<HeaderItem
					icon={Banknote}
					label="Loan Amount"
					value={
						typeof record?.offeredAmount === "number"
							? formatRM(record.offeredAmount)
							: null
					}
				/>
			</Card>

			<div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
				{/* Workflow stepper */}
				<Card className="h-fit gap-0 p-5">
					<p className="text-[0.6875rem] font-medium tracking-wider text-muted-foreground uppercase">
						Case Workflow
					</p>
					<p className="mt-1 text-sm font-medium">
						{open === null
							? "All stages complete"
							: `Stage ${open} of ${STAGES.length}`}
					</p>
					<div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
						<div
							className="h-full rounded-full bg-blue-700 transition-[width]"
							style={{
								width: `${((open === null ? STAGES.length : open - 1) / STAGES.length) * 100}%`,
							}}
						/>
					</div>

					<ol className="mt-5">
						{STAGES.map((entry, index) => {
							const complete = isComplete(entry.number);
							const stageLocked = isLocked(entry.number);
							const isSelected = entry.number === selected;
							const last = index === STAGES.length - 1;
							return (
								<li key={entry.number} className="relative flex gap-3 pb-5 last:pb-0">
									{/* The rail to the next marker, stopping short of both dots.
									    The marker spans 2px–22px of this row and the next one
									    starts 2px into the next row, so the line runs from
									    26px down to 2px above the row's end — a 4px gap each
									    side. Solid once this stage is complete. */}
									{!last ? (
										<span
											aria-hidden
											className={cn(
												"absolute top-[1.625rem] bottom-0.5 left-[0.5625rem] w-0.5 rounded-full",
												complete ? "bg-blue-700" : "bg-border",
											)}
										/>
									) : null}
									{/* Marker: a small dot for the stage on screen, a full dot
									    once complete, a blue ring for the stage being worked
									    on, a grey ring for one still locked. */}
									<span
										aria-hidden
										className="relative z-10 mt-0.5 flex size-5 shrink-0 items-center justify-center"
									>
										<span
											className={cn(
												"rounded-full",
												isSelected
													? "size-3 bg-blue-700"
													: complete
														? "size-5 bg-blue-700"
														: stageLocked
															? "size-5 border-2 border-muted-foreground/40 bg-card"
															: "size-5 border-2 border-blue-700 bg-card",
											)}
										/>
									</span>
									<button
										type="button"
										onClick={() => {
											setSelected(entry.number);
											setSaveMessage(null);
										}}
										aria-current={isSelected ? "step" : undefined}
										className="min-w-0 rounded-sm text-left focus-visible:ring-2 focus-visible:ring-(--sidebar-accent) focus-visible:outline-none"
									>
										<span className="flex items-center gap-1 text-xs text-muted-foreground">
											Stage {entry.number}
											{stageLocked ? (
												<Lock className="size-3" aria-label="Locked" />
											) : null}
										</span>
										<span
											className={cn(
												"block text-sm",
												isSelected
													? "font-semibold text-(--sidebar-accent) dark:text-blue-400"
													: stageLocked
														? "text-muted-foreground"
														: "text-foreground/80 hover:text-foreground",
											)}
										>
											{entry.title}
										</span>
									</button>
								</li>
							);
						})}
					</ol>
				</Card>

				{/* Selected stage */}
				<Card className="min-h-0 gap-0 overflow-hidden py-0">
					<div className="border-b bg-muted/40 px-5 py-4">
						<p className="text-[0.6875rem] font-medium tracking-wider text-muted-foreground uppercase">
							Stage {stage.number}
						</p>
						<h2 className="text-base font-semibold">{stage.title}</h2>
						<p className="text-xs text-muted-foreground">{stage.subtitle}</p>
					</div>

					<div className="space-y-5 overflow-y-auto p-5">
						{/* Stages complete in order: a later stage can be looked at, but
						    not changed until the ones before it are done. */}
						{locked ? (
							<p className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
								<Lock className="mt-px size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
								Locked — complete Stage {open} ({STAGES.find((s) => s.number === open)?.title}) first.
								Stages are completed in order.
							</p>
						) : missing.length > 0 && stage.number === open ? (
							<p className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
								<AlertCircle className="mt-px size-3.5 shrink-0" />
								{stage.number === 1 && uploaded === null && !docsLoadFailed && loanId
									? "Checking which documents are uploaded…"
									: `To complete this stage${
											isLastStage ? "" : ` and unlock Stage ${stage.number + 1}`
										}, ${stage.number === 1 ? "upload and save" : "fill in and save"}: ${missing.join(", ")}.`}
							</p>
						) : isComplete(stage.number) ? (
							<p className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-400">
								<CheckCircle2 className="mt-px size-3.5 shrink-0" />
								Stage {stage.number} is complete.
							</p>
						) : null}

						{stage.number === 1 ? (
							<DocumentMatrix
								loanId={loanId}
								uploaded={uploaded}
								onUploadedChange={setUploaded}
								loadFailed={docsLoadFailed}
								disabled={locked}
							/>
						) : null}

						{/* A stage with panels shows them side by side — Stage 5's
						    Insolvency Status on the left, Juara Status on the right —
						    stacking on narrower screens. */}
						{stage.panels ? (
							<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
								{stage.panels.map((panel) => (
									<section key={panel.title} className="rounded-xl border bg-muted/30 p-4">
										<h3 className="text-sm font-semibold">{panel.title}</h3>
										<p className="mb-4 text-xs text-muted-foreground">{panel.subtitle}</p>
										<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
											{panel.fields.map((field) => (
												<FieldInput
													key={field.key}
													field={field}
													value={valueOf(field.key)}
													saved={record ? record[field.key] : null}
													disabled={!record || locked}
													narrow
													onChange={(value) => setValue(field.key, value)}
												/>
											))}
										</div>
									</section>
								))}
							</div>
						) : stage.fields.length > 0 ? (
							<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
								{stage.fields.map((field) => (
									<FieldInput
										key={field.key}
										field={field}
										value={valueOf(field.key)}
										saved={record ? record[field.key] : null}
										disabled={!record || locked}
										onChange={(value) => setValue(field.key, value)}
									/>
								))}
							</div>
						) : null}

						{stage.fields.length > 0 ? (
							<div className="space-y-3 border-t pt-4">
								{saveMessage ? (
									<p
										role={saveMessage.tone === "error" ? "alert" : "status"}
										className={cn(
											"flex items-start gap-2 rounded-lg border p-3 text-xs",
											saveMessage.tone === "success"
												? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
												: "border-destructive/30 bg-destructive/10 text-destructive",
										)}
									>
										{saveMessage.tone === "success" ? (
											<CheckCircle2 className="mt-px size-3.5 shrink-0" />
										) : (
											<AlertCircle className="mt-px size-3.5 shrink-0" />
										)}
										{saveMessage.text}
									</p>
								) : null}
								{cleared.length > 0 ? (
									<p className="text-xs text-amber-700 dark:text-amber-400">
										{cleared.map((field) => field.label).join(", ")} can&apos;t be
										cleared — the API only saves new values, so the saved value
										stays.
									</p>
								) : null}
								<div className="flex flex-wrap items-center justify-end gap-3">
									<Button
										onClick={saveAndNext}
										disabled={!canSaveAndNext}
										className="bg-(--sidebar-accent) text-(--sidebar-accent-foreground) hover:bg-(--sidebar-accent)/90"
									>
										{saving ? "Saving…" : isLastStage ? "Save" : "Save & Next"}
										{!saving && !isLastStage ? <ArrowRight /> : null}
									</Button>
								</div>
							</div>
						) : null}
					</div>
				</Card>
			</div>
		</div>
	);
}

function HeaderItem({
	icon: Icon,
	label,
	value,
}: {
	icon: typeof User;
	label: string;
	value?: string | null;
}) {
	return (
		<div className="flex items-center gap-2.5">
			<div className="flex size-8 items-center justify-center rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400">
				<Icon className="size-4" />
			</div>
			<div>
				<p className="text-[0.6875rem] font-medium tracking-wider text-muted-foreground uppercase">
					{label}
				</p>
				<p className="text-sm font-medium tabular-nums">
					{value || <span className="text-muted-foreground">—</span>}
				</p>
			</div>
		</div>
	);
}

/**
 * Stage 1's document intake: one row per required document, uploaded to S3
 * as htdocs/insolvency/{loanId}/{Document Type}.pdf the moment a file is
 * picked. Re-uploading a type replaces it.
 *
 * Needs the loan id: without one the backend found no loan for the account,
 * so there's no folder to file under and uploads stay off.
 *
 * The page holds the list of uploads, since it decides whether Stage 1 is
 * complete; this table shows it and reports every change.
 */
function DocumentMatrix({
	loanId,
	uploaded,
	onUploadedChange: setUploaded,
	loadFailed,
	disabled,
}: {
	loanId: string;
	/** What's in S3, by document type; null while the first load runs. */
	uploaded: Record<string, UploadedDocument> | null;
	onUploadedChange: Dispatch<SetStateAction<Record<string, UploadedDocument> | null>>;
	loadFailed: boolean;
	/** True when the stage is locked. */
	disabled: boolean;
}) {
	// The type an upload or delete is running for, and the last thing that failed.
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

	const upload = async (type: string, file: File | undefined) => {
		setError(null);
		if (!file) return;
		const isPdf =
			file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
		if (!isPdf) return setError(`${type} must be a PDF.`);
		if (file.size > MAX_DOCUMENT_BYTES) return setError(`${type} must be 10 MB or smaller.`);

		setBusy(type);
		try {
			const saved = await uploadDocument(loanId, type, file);
			setUploaded((all) => ({ ...all, [type]: saved }));
		} catch (cause) {
			console.error("Could not upload insolvency document", type, cause);
			setError(`${type} didn't upload. ${cause instanceof Error ? cause.message : ""}`.trim());
		} finally {
			setBusy(null);
		}
	};

	const remove = async (type: string) => {
		setError(null);
		setBusy(type);
		try {
			await deleteUploadedDocument(loanId, type);
			setUploaded((all) => {
				const next = { ...all };
				delete next[type];
				return next;
			});
			setConfirmDelete(null);
		} catch (cause) {
			console.error("Could not delete insolvency document", type, cause);
			setError(`${type} couldn't be deleted. Try again.`);
		} finally {
			setBusy(null);
		}
	};

	const ready = Boolean(loanId) && uploaded !== null && !loadFailed && !disabled;

	return (
		<div className="rounded-xl border bg-muted/30 p-4">
			<h3 className="mb-3 text-center text-sm font-semibold">Document Intake Matrix</h3>

			{!loanId ? (
				<p className="mb-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
					<TriangleAlert className="mt-px size-3.5 shrink-0 text-amber-500" />
					No loan was found for this account, so there&apos;s no folder to file
					documents under. Uploads are off until the backend returns its LOAN_ID.
				</p>
			) : loadFailed ? (
				<p className="mb-3 text-xs text-destructive">
					Couldn&apos;t load the documents already uploaded. Refresh to try again.
				</p>
			) : null}

			<div className="hidden grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_8rem_5rem] gap-3 border-b px-3 pb-2 text-xs text-muted-foreground md:grid">
				<span>Document Type</span>
				<span>File</span>
				<span>Date Uploaded</span>
				<span className="text-right">Actions</span>
			</div>
			<ul className="mt-2 space-y-2">
				{DOCUMENT_TYPES.map((type, index) => {
					const doc = uploaded?.[type];
					const working = busy === type;
					return (
						<li
							key={type}
							className="grid grid-cols-1 items-center gap-3 rounded-lg border bg-background px-3 py-2.5 text-sm md:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_8rem_5rem]"
						>
							<span className="font-medium">
								{index + 1}. {type}
							</span>

							{confirmDelete === type ? (
								<span className="flex flex-wrap items-center gap-2 text-xs">
									Delete {type}.pdf?
									<Button
										type="button"
										size="xs"
										variant="ghost"
										disabled={working}
										onClick={() => setConfirmDelete(null)}
									>
										Cancel
									</Button>
									<Button
										type="button"
										size="xs"
										variant="destructive"
										disabled={working}
										onClick={() => remove(type)}
									>
										{working ? "Deleting…" : "Delete"}
									</Button>
								</span>
							) : working ? (
								<span className="flex items-center gap-2 text-xs text-muted-foreground">
									<Loader2 className="size-4 animate-spin" />
									Uploading…
								</span>
							) : (
								<span className="flex min-w-0 flex-wrap items-center gap-2">
									{doc ? (
										<span className="flex min-w-0 items-center gap-2" title={`${type}.pdf`}>
											<FileText className="size-4 shrink-0 text-muted-foreground" />
											<span className="truncate">{type}.pdf</span>
										</span>
									) : null}
									<label
										className={cn(
											"inline-flex w-fit items-center gap-1.5 rounded-md border border-emerald-600/40 px-2.5 py-1 text-xs font-medium text-emerald-700 transition-colors focus-within:ring-2 focus-within:ring-emerald-500 dark:text-emerald-400",
											ready
												? "cursor-pointer hover:bg-emerald-500/10"
												: "cursor-not-allowed opacity-50",
										)}
									>
										<CloudUpload className="size-4" />
										{doc ? "Replace" : "Upload PDF"}
										<input
											type="file"
											accept="application/pdf,.pdf"
											className="sr-only"
											disabled={!ready || busy !== null}
											onChange={(event) => {
												upload(type, event.target.files?.[0]);
												event.target.value = "";
											}}
										/>
									</label>
								</span>
							)}

							<span className="text-xs text-muted-foreground tabular-nums">
								{doc?.uploadedAt
									? new Date(doc.uploadedAt).toLocaleDateString("en-MY")
									: "—"}
							</span>
							<span className="flex justify-end gap-1">
								<Button
									type="button"
									size="icon-xs"
									variant="ghost"
									disabled={!doc}
									aria-label={`View ${type}`}
									nativeButton={false}
									render={
										<a
											href={doc ? documentViewPath(loanId, type) : undefined}
											target="_blank"
											rel="noopener noreferrer"
										/>
									}
								>
									<Eye />
								</Button>
								<Button
									type="button"
									size="icon-xs"
									variant="ghost"
									disabled={!doc || busy !== null || disabled}
									aria-label={`Delete ${type}`}
									className="hover:text-destructive"
									onClick={() => setConfirmDelete(type)}
								>
									<Trash2 />
								</Button>
							</span>
						</li>
					);
				})}
			</ul>
			{error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
		</div>
	);
}

/** One stage field, by type. */
function FieldInput({
	field,
	value,
	saved,
	disabled,
	narrow = false,
	onChange,
}: {
	field: StageField;
	value: string;
	/** The saved value — a log field shows it as its history. */
	saved: string | number | null;
	disabled: boolean;
	/** In a half-width panel: choices stack instead of sitting three across. */
	narrow?: boolean;
	onChange: (value: string) => void;
}) {
	const id = `field-${field.key}`;
	const label = (
		<label
			htmlFor={field.type === "choice" ? undefined : id}
			className="block text-[0.6875rem] font-medium tracking-wider text-muted-foreground uppercase"
		>
			{field.label}
		</label>
	);

	if (field.type === "choice") {
		// The statuses are free text in the database, so a saved value outside
		// the usual options is still shown and selected rather than lost.
		// Compared normalized, so "Received MDI Receipt" and
		// RECEIVED_MDI_RECEIPT count as the same option, not two.
		const same = (a: string, b: string) => normalizeChoice(a) === normalizeChoice(b);
		const options =
			value && !field.options.some((option) => same(option, value))
				? [...field.options, value]
				: field.options;
		return (
			<div className="space-y-2 md:col-span-2">
				{label}
				<div
					role="radiogroup"
					aria-label={field.label}
					className={cn(
						"grid grid-cols-1 gap-2 sm:grid-cols-3",
						// Panels sit side by side from lg up, too narrow for three.
						narrow && "lg:grid-cols-1",
					)}
				>
					{options.map((option) => {
						const checked = Boolean(value) && same(value, option);
						return (
							<button
								key={option}
								type="button"
								role="radio"
								aria-checked={checked}
								disabled={disabled}
								onClick={() => onChange(option)}
								className={cn(
									"flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50",
									checked
										? "border-(--sidebar-accent) bg-(--sidebar-accent)/10 font-medium dark:border-blue-500 dark:bg-blue-500/15"
										: "hover:bg-muted",
								)}
							>
								<span
									aria-hidden
									className={cn(
										"flex size-4 shrink-0 items-center justify-center rounded-full border",
										checked
											? "border-(--sidebar-accent) dark:border-blue-400"
											: "border-muted-foreground/50",
									)}
								>
									{checked ? (
										<span className="size-2 rounded-full bg-(--sidebar-accent) dark:bg-blue-400" />
									) : null}
								</span>
								{choiceLabel(option)}
							</button>
						);
					})}
				</div>
			</div>
		);
	}

	if (field.type === "log") {
		// Saving appends the new entry on its own line, so the room left is the
		// column's size less what's there and that line break.
		const history = typeof saved === "string" ? saved : "";
		const entries = history.split("\n").filter((entry) => entry.trim());
		const roomLeft = Math.max(
			field.maxLength - (history ? history.length + 1 : 0),
			0,
		);
		return (
			<div className="space-y-2 md:col-span-2">
				{label}
				{entries.length > 0 ? (
					<ol
						aria-label={`Saved ${field.label.toLowerCase()}`}
						className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border bg-background p-3 text-sm"
					>
						{entries.map((entry, index) => (
							<li key={index} className="flex gap-2">
								<span className="shrink-0 text-xs text-muted-foreground tabular-nums">
									{index + 1}.
								</span>
								<span className="min-w-0 break-words whitespace-pre-wrap">{entry}</span>
							</li>
						))}
					</ol>
				) : null}
				<Textarea
					id={id}
					rows={3}
					maxLength={roomLeft}
					placeholder={roomLeft > 0 ? field.placeholder : "No room left for more remarks"}
					value={value}
					disabled={disabled || roomLeft === 0}
					onChange={(event) => onChange(event.target.value)}
				/>
				<p className="text-xs text-muted-foreground">
					{entries.length > 0
						? "Saving adds this as a new remark; earlier ones are kept. "
						: ""}
					{Math.max(roomLeft - value.length, 0)} characters left.
				</p>
			</div>
		);
	}

	if (field.type === "textarea") {
		return (
			<div className="space-y-2 md:col-span-2">
				{label}
				<Textarea
					id={id}
					rows={3}
					maxLength={field.maxLength}
					placeholder={field.placeholder}
					value={value}
					disabled={disabled}
					onChange={(event) => onChange(event.target.value)}
				/>
			</div>
		);
	}

	return (
		<div className="space-y-2">
			{label}
			{field.type === "money" ? (
				<div className="relative">
					<span className="absolute top-1/2 left-3 -translate-y-1/2 text-xs text-muted-foreground">
						RM
					</span>
					<Input
						id={id}
						inputMode="decimal"
						placeholder="0.00"
						className="pl-10 tabular-nums"
						value={value}
						disabled={disabled}
						onChange={(event) => onChange(event.target.value)}
					/>
				</div>
			) : (
				<Input
					id={id}
					type={field.type === "date" ? "date" : "text"}
					placeholder={field.type === "text" ? field.placeholder : undefined}
					maxLength={field.type === "text" ? field.maxLength : undefined}
					value={value}
					disabled={disabled}
					onChange={(event) => onChange(event.target.value)}
				/>
			)}
		</div>
	);
}
