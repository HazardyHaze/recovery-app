"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { useSession } from "next-auth/react";
import { Pencil, Phone, PhoneCall, Trash2 } from "lucide-react";
import { saveMobileNumbers } from "@/features/home/api";
import type { CaseKey, NumberRemarks } from "@/features/home/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

/** Marks the "other number" row, which can't collide with a real number. */
const OTHER = "__other__";

/** Longest remark accepted for one number. */
const REMARK_MAX_LENGTH = 100;

/**
 * One-tap starts for a remark — who the number reaches. "Majikan - " is left
 * open for the employer's name.
 */
const REMARK_SUGGESTIONS = ["Customer", "Reference", "Majikan - "];

type CallNumberPickerProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Numbers on record for the case. */
	numbers: string[];
	/** Remarks on those numbers, by number. */
	remarks?: NumberRemarks;
	contactName: string;
	/** The case the number is saved against; null disables saving. */
	caseKey?: CaseKey | null;
	/** Receives the number to dial. */
	onCall: (phoneNumber: string) => void;
	/**
	 * The case's numbers and remarks as saved, once a number has been added or
	 * deleted or a remark changed.
	 */
	onNumbersChange?: (numbers: string[], remarks: NumberRemarks) => void;
};

/**
 * Chooses which number to dial before the call is placed.
 *
 * A case can carry several numbers, and an officer often has a newer one that
 * isn't on record — so the picker offers what is stored plus a free-text entry
 * rather than assuming the first number is right.
 *
 * Each number can carry a remark saying who it reaches — the customer, a
 * reference, the employer — so the next officer knows before dialling.
 *
 * A typed number is saved to the case before dialling, so the next officer
 * sees it too. The save is best-effort: a failure logs and the call still goes
 * through, because reaching the customer matters more than recording where.
 */
export function CallNumberPicker({
	open,
	onOpenChange,
	numbers,
	remarks = {},
	contactName,
	caseKey,
	onCall,
	onNumbersChange,
}: CallNumberPickerProps) {
	// Defaults to the first number on record, or straight to manual entry when
	// the case carries none.
	const [selected, setSelected] = useState(numbers[0] ?? OTHER);
	const [other, setOther] = useState("");
	const [otherRemark, setOtherRemark] = useState("");
	const [saving, setSaving] = useState(false);
	// The number awaiting a confirm click, and the one being deleted.
	const [confirming, setConfirming] = useState<string | null>(null);
	const [deleting, setDeleting] = useState<string | null>(null);
	const [deleteError, setDeleteError] = useState<string | null>(null);
	// The number whose remark is open for editing, and the text being typed.
	const [editing, setEditing] = useState<string | null>(null);
	const [remarkDraft, setRemarkDraft] = useState("");
	const [savingRemark, setSavingRemark] = useState(false);
	const [remarkError, setRemarkError] = useState<string | null>(null);
	const { data: session } = useSession();

	const canEdit = Boolean(caseKey?.dNo);

	/**
	 * Saves the whole list and its remarks — the backend replaces both, and
	 * writes them to every case the borrower holds. Remarks on numbers no
	 * longer listed are dropped, as are blank ones.
	 */
	const persist = async (nextNumbers: string[], nextRemarks: NumberRemarks) => {
		if (!caseKey?.dNo) return;
		const kept: NumberRemarks = Object.fromEntries(
			nextNumbers
				.map((number) => [number, nextRemarks[number]?.trim() ?? ""] as const)
				.filter(([, remark]) => remark),
		);
		await saveMobileNumbers(
			{ ...caseKey, mobileNumbers: nextNumbers, mobileNumberRemarks: kept },
			session?.accessToken,
		);
		onNumbersChange?.(nextNumbers, kept);
	};

	/** Removes a number, and its remark, from the case and the database. */
	const deleteNumber = async (number: string) => {
		if (!canEdit || deleting) return;
		const next = numbers.filter((n) => n !== number);
		setDeleting(number);
		setDeleteError(null);
		try {
			await persist(next, remarks);
			// The deleted number can't stay selected: fall to the next on record,
			// or to manual entry when none remain.
			if (selected === number) setSelected(next[0] ?? OTHER);
			setConfirming(null);
		} catch (error) {
			console.error("Could not delete the number", error);
			setDeleteError(`Couldn't delete ${number}. Please try again.`);
		} finally {
			setDeleting(null);
		}
	};

	const startEditing = (number: string) => {
		setConfirming(null);
		setRemarkError(null);
		setRemarkDraft(remarks[number] ?? "");
		setEditing(number);
	};

	/** Saves the remark being edited; an empty one removes it. */
	const saveRemark = async () => {
		if (!editing || savingRemark) return;
		setSavingRemark(true);
		setRemarkError(null);
		try {
			await persist(numbers, { ...remarks, [editing]: remarkDraft });
			setEditing(null);
		} catch (error) {
			console.error("Could not save the remark", error);
			setRemarkError("Couldn't save the remark. Please try again.");
		} finally {
			setSavingRemark(false);
		}
	};

	const dialled = selected === OTHER ? other.trim() : selected;
	const isNew = selected === OTHER && Boolean(dialled) && !numbers.includes(dialled);

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!dialled || saving) return;

		// Save first so the number is on record even if the call then fails, but
		// never block the call on it.
		if (isNew && canEdit) {
			setSaving(true);
			try {
				await persist([...numbers, dialled], { ...remarks, [dialled]: otherRemark });
			} catch (error) {
				console.error("Could not save the new number", error);
			} finally {
				setSaving(false);
			}
		}

		onCall(dialled);
		onOpenChange(false);
	};

	return (
		<Sheet open={open} onOpenChange={onOpenChange}>
			<SheetContent side="right" className="w-full sm:max-w-sm">
				<SheetHeader>
					<SheetTitle>Call {contactName || "customer"}</SheetTitle>
					<SheetDescription>
						Choose a number, or enter a different one.
					</SheetDescription>
				</SheetHeader>

				<form
					onSubmit={handleSubmit}
					className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4"
				>
					<div className="space-y-2">
						{numbers.length === 0 ? (
							<p className="text-xs text-muted-foreground">
								No number on record for this case.
							</p>
						) : (
							numbers.map((number) =>
								confirming === number ? (
									// Asked on the row itself, so it's clear which number goes.
									<div
										key={number}
										className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-2 pl-3 text-sm"
									>
										<span className="min-w-0 flex-1 truncate">
											Delete <span className="font-medium tabular-nums">{number}</span>?
										</span>
										<Button
											type="button"
											size="xs"
											variant="ghost"
											disabled={deleting === number}
											onClick={() => setConfirming(null)}
										>
											Cancel
										</Button>
										<Button
											type="button"
											size="xs"
											variant="destructive"
											disabled={deleting === number}
											onClick={() => deleteNumber(number)}
										>
											{deleting === number ? "Deleting…" : "Delete"}
										</Button>
									</div>
								) : editing === number ? (
									<div key={number} className="space-y-2 rounded-lg border p-3">
										<p className="flex items-center gap-2 text-sm font-medium tabular-nums">
											<Phone className="size-4 shrink-0 text-muted-foreground" />
											{number}
										</p>
										<RemarkInput
											autoFocus
											value={remarkDraft}
											onChange={setRemarkDraft}
											disabled={savingRemark}
											onEnter={saveRemark}
											onEscape={() => setEditing(null)}
										/>
										{remarkError ? (
											<p role="alert" className="text-xs text-destructive">
												{remarkError}
											</p>
										) : null}
										<div className="flex justify-end gap-2">
											<Button
												type="button"
												size="xs"
												variant="ghost"
												disabled={savingRemark}
												onClick={() => setEditing(null)}
											>
												Cancel
											</Button>
											<Button
												type="button"
												size="xs"
												disabled={savingRemark}
												onClick={saveRemark}
											>
												{savingRemark ? "Saving…" : "Save remark"}
											</Button>
										</div>
									</div>
								) : (
									<div key={number} className="flex items-stretch gap-1">
										<button
											type="button"
											onClick={() => setSelected(number)}
											aria-pressed={selected === number}
											className={cn(
												"flex min-w-0 flex-1 items-center gap-2.5 rounded-lg border p-3 text-left text-sm transition-colors",
												selected === number
													? "border-(--sidebar-accent) bg-(--sidebar-accent)/10 font-medium text-(--sidebar-accent) dark:bg-(--sidebar-accent)/20 dark:text-white"
													: "text-muted-foreground hover:bg-muted",
											)}
										>
											<Phone className="size-4 shrink-0" />
											<span className="min-w-0">
												<span className="block tabular-nums">{number}</span>
												{remarks[number] ? (
													<span
														className="block truncate text-xs font-normal text-muted-foreground"
														title={remarks[number]}
													>
														{remarks[number]}
													</span>
												) : null}
											</span>
										</button>
										{/* Separate buttons beside the row, not inside it: a
										    button can't hold another, and an edit or delete must
										    never fire from a click meant to select. */}
										<Button
											type="button"
											variant="ghost"
											size="icon"
											className="h-auto shrink-0 self-stretch text-muted-foreground"
											disabled={!canEdit || deleting !== null || savingRemark}
											title={
												canEdit
													? remarks[number]
														? `Edit remark for ${number}`
														: `Add a remark for ${number}`
													: "This case has no account number, so remarks can't be saved"
											}
											aria-label={`Remark for ${number}`}
											onClick={() => startEditing(number)}
										>
											<Pencil />
										</Button>
										<Button
											type="button"
											variant="ghost"
											size="icon"
											className="h-auto shrink-0 self-stretch text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
											disabled={!canEdit || deleting !== null || savingRemark}
											title={
												canEdit
													? `Delete ${number}`
													: "This case has no account number, so numbers can't be changed"
											}
											aria-label={`Delete ${number}`}
											onClick={() => {
												setDeleteError(null);
												setEditing(null);
												setConfirming(number);
											}}
										>
											<Trash2 />
										</Button>
									</div>
								),
							)
						)}
						{deleteError ? (
							<p role="alert" className="text-xs text-destructive">
								{deleteError}
							</p>
						) : null}
					</div>

					{numbers.length > 0 ? <Separator /> : null}

					<div className="space-y-2.5">
						<button
							type="button"
							onClick={() => setSelected(OTHER)}
							aria-pressed={selected === OTHER}
							className={cn(
								"flex w-full items-center gap-2.5 rounded-lg border p-3 text-left text-sm transition-colors",
								selected === OTHER
									? "border-(--sidebar-accent) bg-(--sidebar-accent)/10 font-medium text-(--sidebar-accent) dark:bg-(--sidebar-accent)/20 dark:text-white"
									: "text-muted-foreground hover:bg-muted",
							)}
						>
							<PhoneCall className="size-4 shrink-0" />
							Other number
						</button>

						{selected === OTHER ? (
							<>
								<Input
									autoFocus
									inputMode="tel"
									placeholder="60123456789"
									value={other}
									onChange={(event) => setOther(event.target.value)}
								/>
								{/* Only for a number that will be saved; one already on
								    record has its own remark above. */}
								{isNew && canEdit ? (
									<RemarkInput value={otherRemark} onChange={setOtherRemark} />
								) : null}
							</>
						) : null}
					</div>

					{isNew ? (
						<p className="text-xs text-muted-foreground">
							{canEdit
								? "This number will be saved to the case."
								: "This case has no account number, so the number can't be saved — it will be used for this call only."}
						</p>
					) : null}

					<SheetFooter className="mt-auto flex-row justify-end gap-2 px-0">
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
						>
							Cancel
						</Button>
						<Button
							type="submit"
							disabled={!dialled || saving}
							className="bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
						>
							<PhoneCall />
							{saving ? "Saving…" : "Call"}
						</Button>
					</SheetFooter>
				</form>
			</SheetContent>
		</Sheet>
	);
}

/**
 * A remark box with one-tap starts. Enter and Escape are kept from the form
 * around it, whose submit places the call.
 */
function RemarkInput({
	value,
	onChange,
	disabled,
	autoFocus,
	onEnter,
	onEscape,
}: {
	value: string;
	onChange: (value: string) => void;
	disabled?: boolean;
	autoFocus?: boolean;
	onEnter?: () => void;
	onEscape?: () => void;
}) {
	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.key === "Enter" && onEnter) {
			event.preventDefault();
			onEnter();
		} else if (event.key === "Escape" && onEscape) {
			// Closes the editor, not the whole sheet.
			event.preventDefault();
			event.stopPropagation();
			onEscape();
		}
	};

	return (
		<div className="space-y-1.5">
			<Input
				autoFocus={autoFocus}
				placeholder="Remark — e.g. Customer, Reference, Majikan"
				maxLength={REMARK_MAX_LENGTH}
				value={value}
				disabled={disabled}
				aria-label="Remark for this number"
				onChange={(event) => onChange(event.target.value)}
				onKeyDown={handleKeyDown}
			/>
			<div className="flex flex-wrap gap-1.5">
				{REMARK_SUGGESTIONS.map((suggestion) => (
					<button
						key={suggestion}
						type="button"
						disabled={disabled}
						onClick={() => onChange(suggestion)}
						className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
					>
						{suggestion.replace(/ - $/, "")}
					</button>
				))}
			</div>
		</div>
	);
}
