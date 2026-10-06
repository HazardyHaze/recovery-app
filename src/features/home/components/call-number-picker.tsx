"use client";

import { useState, type FormEvent } from "react";
import { useSession } from "next-auth/react";
import { Phone, PhoneCall, Trash2 } from "lucide-react";
import { saveMobileNumbers } from "@/features/home/api";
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

type CallNumberPickerProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Numbers on record for the case. */
	numbers: string[];
	contactName: string;
	/** Collection row the number is saved against; null disables saving. */
	rowId?: number | null;
	/** Receives the number to dial. */
	onCall: (phoneNumber: string) => void;
	/** The case's new number list, once a number has been added or deleted. */
	onNumbersChange?: (numbers: string[]) => void;
};

/**
 * Chooses which number to dial before the call is placed.
 *
 * A case can carry several numbers, and an officer often has a newer one that
 * isn't on record — so the picker offers what is stored plus a free-text entry
 * rather than assuming the first number is right.
 *
 * A typed number is saved to the case before dialling, so the next officer
 * sees it too. The save is best-effort: a failure logs and the call still goes
 * through, because reaching the customer matters more than recording where.
 */
export function CallNumberPicker({
	open,
	onOpenChange,
	numbers,
	contactName,
	rowId,
	onCall,
	onNumbersChange,
}: CallNumberPickerProps) {
	// Defaults to the first number on record, or straight to manual entry when
	// the case carries none.
	const [selected, setSelected] = useState(numbers[0] ?? OTHER);
	const [other, setOther] = useState("");
	const [saving, setSaving] = useState(false);
	// The number awaiting a confirm click, and the one being deleted.
	const [confirming, setConfirming] = useState<string | null>(null);
	const [deleting, setDeleting] = useState<string | null>(null);
	const [deleteError, setDeleteError] = useState<string | null>(null);
	const { data: session } = useSession();

	const canEdit = typeof rowId === "number";

	/**
	 * Removes a number from the case and the database. The backend replaces the
	 * whole list, so the rest is sent back without it; it applies to every case
	 * the borrower holds.
	 */
	const deleteNumber = async (number: string) => {
		if (!canEdit || deleting) return;
		const next = numbers.filter((n) => n !== number);
		setDeleting(number);
		setDeleteError(null);
		try {
			await saveMobileNumbers({ rowId, mobileNumbers: next }, session?.accessToken);
			onNumbersChange?.(next);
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

	const dialled = selected === OTHER ? other.trim() : selected;
	const isNew = selected === OTHER && Boolean(dialled) && !numbers.includes(dialled);

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!dialled || saving) return;

		// Save first so the number is on record even if the call then fails, but
		// never block the call on it.
		if (isNew && typeof rowId === "number") {
			const next = [...numbers, dialled];
			setSaving(true);
			try {
				await saveMobileNumbers(
					{ rowId, mobileNumbers: next },
					session?.accessToken,
				);
				onNumbersChange?.(next);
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
								) : (
									<div key={number} className="flex items-stretch gap-2">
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
											<span className="tabular-nums">{number}</span>
										</button>
										{/* A separate button beside the row, not inside it: a
										    button can't hold another, and a delete must never
										    fire from a click meant to select. */}
										<Button
											type="button"
											variant="ghost"
											size="icon"
											className="h-auto shrink-0 self-stretch text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
											disabled={!canEdit || deleting !== null}
											title={
												canEdit
													? `Delete ${number}`
													: "This case has no row id, so numbers can't be changed"
											}
											aria-label={`Delete ${number}`}
											onClick={() => {
												setDeleteError(null);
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
							<Input
								autoFocus
								inputMode="tel"
								placeholder="60123456789"
								value={other}
								onChange={(event) => setOther(event.target.value)}
							/>
						) : null}
					</div>

					{isNew ? (
						<p className="text-xs text-muted-foreground">
							{typeof rowId === "number"
								? "This number will be saved to the case."
								: "This case has no row id, so the number can't be saved — it will be used for this call only."}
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
