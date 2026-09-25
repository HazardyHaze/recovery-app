"use client";

import { useState, type FormEvent } from "react";
import { useSession } from "next-auth/react";
import { PhoneCall, HandCoins, Banknote, Flag, AlertCircle } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { addCaseUpdate } from "@/features/home/api";
import {
	ADD_UPDATE_TYPES,
	CALL_OUTCOMES,
	PAYMENT_OUTCOMES,
	type ActivityItem,
	type ActivityKind,
	type AddUpdateRequest,
} from "@/features/home/data";

/**
 * Selected styling shared by the type buttons and both outcome chip rows.
 *
 * `--sidebar-accent` is the same dark navy in both themes, so tinting the label
 * with it leaves dark-on-dark text once the fill sits on a dark surface. The
 * border and fill still read there; only the label needs overriding.
 */
const SELECTED_CHIP =
	"border-(--sidebar-accent) bg-(--sidebar-accent)/10 font-medium text-(--sidebar-accent) dark:bg-(--sidebar-accent)/20 dark:text-white";

/** Kinds an officer can log, in the order they come up in practice. */
const KINDS: {
	kind: ActivityKind;
	label: string;
	icon: typeof PhoneCall;
	/** Heading shown once the kind is picked. */
	title: string;
}[] = [
	{ kind: "promise", label: "Promise", icon: HandCoins, title: "Promise Added" },
	{ kind: "call", label: "Call", icon: PhoneCall, title: "Phone Call" },
	{ kind: "payment", label: "Payment", icon: Banknote, title: "Payment Received" },
	{
		kind: "remark",
		label: "Follow up",
		icon: Flag,
		title: "Follow up",
	},
];

type AddUpdateDrawerProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Signed-in officer, recorded as the author. */
	author: string;
	/**
	 * Collection row the update is written against. `list-of-cases` returns
	 * ROW_ID, so this is normally set; null only on an older payload, which
	 * disables the form rather than posting an unaddressable write.
	 */
	rowId?: number | null;
	/** Receives the saved entry, to prepend to the timeline. */
	onSubmit: (item: ActivityItem) => void;
	/**
	 * The remark the write left on the case, so the accounts list can update its
	 * chip without refetching the page.
	 */
	onRemarkChange?: (remark: string | null) => void;
};

/**
 * Drawer for logging an activity against the selected case.
 *
 * A drawer rather than a modal so the account stays visible while writing —
 * an officer agreeing a promise needs the outstanding balance in view.
 *
 * Posts to /collection/modify/case/add-update. The timeline entry is appended
 * only after the write succeeds, so nothing on screen implies a save that
 * didn't happen — there is no read endpoint to reconcile against on reload.
 */
export function AddUpdateDrawer({
	open,
	onOpenChange,
	author,
	rowId,
	onSubmit,
	onRemarkChange,
}: AddUpdateDrawerProps) {
	const { data: session } = useSession();
	const [kind, setKind] = useState<ActivityKind>("promise");
	const [amount, setAmount] = useState("");
	const [date, setDate] = useState("");
	const [outcome, setOutcome] = useState(CALL_OUTCOMES[0].code);
	const [paymentOutcome, setPaymentOutcome] = useState(PAYMENT_OUTCOMES[0].code);
	const [notes, setNotes] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const needsAmount = kind === "promise" || kind === "payment";
	const needsDate = kind === "promise" || kind === "payment" || kind === "remark";
	const active = KINDS.find((entry) => entry.kind === kind)!;

	// Without a row to write against there is nothing to post; say so rather
	// than letting the officer type an update that can't be saved.
	const canSave = typeof rowId === "number";

	const reset = () => {
		setKind("promise");
		setAmount("");
		setDate("");
		setOutcome(CALL_OUTCOMES[0].code);
		setPaymentOutcome(PAYMENT_OUTCOMES[0].code);
		setNotes("");
		setError(null);
	};

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!canSave || saving) return;

		const type = ADD_UPDATE_TYPES[kind];
		if (!type) return;

		// Only the fields this type calls for — the backend ignores the rest, and
		// sending nulls would overwrite values it would otherwise leave alone.
		const body: AddUpdateRequest = { rowId, type };
		if (notes.trim()) body.notes = notes.trim();
		if (needsAmount && amount) body.amount = Number(amount);
		if (kind === "call") body.outcome = outcome;
		if (kind === "payment") {
			body.outcome = paymentOutcome;
			if (date) body.paymentDate = date;
		}
		if (kind === "promise" && date) body.promiseBy = date;
		if (kind === "remark" && date) body.followUpOn = date;

		setSaving(true);
		setError(null);
		try {
			const saved = await addCaseUpdate(body, session?.accessToken);

			// Assemble the one-line description the timeline renders, preferring
			// what the backend echoed back over what was typed.
			const parts: string[] = [];
			if (kind === "call") {
				parts.push(
					saved?.RECENT_CALL_OUTCOME_DESC ||
						CALL_OUTCOMES.find((option) => option.code === outcome)!.label,
				);
			}
			if (kind === "payment") {
				parts.push(
					saved?.RECENT_CALL_OUTCOME_DESC ||
						PAYMENT_OUTCOMES.find((option) => option.code === paymentOutcome)!
							.label,
				);
			}
			if (needsAmount && amount) parts.push(`RM ${amount}`);
			if (needsDate && date) {
				parts.push(kind === "payment" ? `on ${date}` : `by ${date}`);
			}
			if (notes.trim()) parts.push(notes.trim());

			onSubmit({
				// The response carries no per-update id — ROW_ID is the case — so the
				// key stays local.
				id: `local-${kind}-${date || "now"}-${amount || notes.slice(0, 8)}`,
				kind,
				when: "Just now",
				title: active.title,
				description: parts.join(" · "),
				by: saved?.UPDATED_BY || author || "You",
			});

			// The list's chip shows CALL_REMARKS, which holds the update's type
			// ("PROMISE"), so report that rather than the response's call outcome.
			onRemarkChange?.(saved?.TYPE ?? type);

			reset();
			onOpenChange(false);
		} catch (cause) {
			console.error("Could not save update", cause);
			setError("Could not save this update. Try again.");
		} finally {
			setSaving(false);
		}
	};

	return (
		<Sheet
			open={open}
			onOpenChange={(next) => {
				if (!next) reset();
				onOpenChange(next);
			}}
		>
			<SheetContent side="right" className="w-full sm:max-w-md">
				<SheetHeader>
					<SheetTitle>Add Update</SheetTitle>
					<SheetDescription>
						Log an activity against this account.
					</SheetDescription>
				</SheetHeader>

				<form
					onSubmit={handleSubmit}
					className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4"
				>
					{!canSave ? (
						<p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
							This case carries no row id, so an update can&apos;t be saved
							against it. Reload the page and try again.
						</p>
					) : null}

					<div className="space-y-2.5">
						{/* block, not inline — space-y only applies between block siblings */}
						<span className="block text-sm font-medium">Type</span>
						<div className="grid grid-cols-3 gap-2">
							{KINDS.map((entry) => {
								const Icon = entry.icon;
								const selected = entry.kind === kind;
								return (
									<button
										key={entry.kind}
										type="button"
										onClick={() => setKind(entry.kind)}
										aria-pressed={selected}
										className={cn(
											"flex flex-col items-center gap-1 rounded-lg border p-2.5 text-xs transition-colors",
											selected
												? SELECTED_CHIP
												: "text-muted-foreground hover:bg-muted"
										)}
									>
										<Icon className="size-4" />
										{entry.label}
									</button>
								);
							})}
						</div>
					</div>

					{kind === "call" ? (
						<div className="space-y-2.5">
							<label className="block text-sm font-medium" htmlFor="outcome">
								Outcome
							</label>
							<div className="flex flex-wrap gap-2">
								{CALL_OUTCOMES.map((option) => (
									<button
										key={option.code}
										type="button"
										onClick={() => setOutcome(option.code)}
										aria-pressed={outcome === option.code}
										className={cn(
											"rounded-md border px-2.5 py-1 text-xs transition-colors",
											outcome === option.code
												? SELECTED_CHIP
												: "text-muted-foreground hover:bg-muted"
										)}
									>
										{option.label}
									</button>
								))}
							</div>
						</div>
					) : null}

					{kind === "payment" ? (
						<div className="space-y-2.5">
							<span className="block text-sm font-medium">Payment</span>
							<div className="flex flex-wrap gap-2">
								{PAYMENT_OUTCOMES.map((option) => (
									<button
										key={option.code}
										type="button"
										onClick={() => setPaymentOutcome(option.code)}
										aria-pressed={paymentOutcome === option.code}
										className={cn(
											"rounded-md border px-2.5 py-1 text-xs transition-colors",
											paymentOutcome === option.code
												? SELECTED_CHIP
												: "text-muted-foreground hover:bg-muted"
										)}
									>
										{option.label}
									</button>
								))}
							</div>
						</div>
					) : null}

					{needsAmount ? (
						<div className="space-y-2.5">
							<label className="block text-sm font-medium" htmlFor="amount">
								Amount (RM)
							</label>
							<Input
								id="amount"
								inputMode="decimal"
								placeholder="0.00"
								value={amount}
								onChange={(event) => setAmount(event.target.value)}
								required
							/>
						</div>
					) : null}

					{needsDate ? (
						<div className="space-y-2.5">
							<label className="block text-sm font-medium" htmlFor="date">
								{kind === "payment"
									? "Payment date"
									: kind === "promise"
										? "Promised by"
										: "Follow up on"}
							</label>
							<Input
								id="date"
								type="date"
								value={date}
								onChange={(event) => setDate(event.target.value)}
								required={kind !== "remark"}
							/>
						</div>
					) : null}

					<div className="space-y-2.5">
						<label className="block text-sm font-medium" htmlFor="notes">
							Notes
							{kind === "remark" ? null : (
								<span className="ml-1 text-xs font-normal text-muted-foreground">
									(optional)
								</span>
							)}
						</label>
						<Textarea
							id="notes"
							rows={4}
							placeholder="What happened?"
							value={notes}
							onChange={(event) => setNotes(event.target.value)}
							required={kind === "remark"}
						/>
					</div>

					{error ? (
						<p className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
							<AlertCircle className="mt-px size-3.5 shrink-0" />
							{error}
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
						{/* Same accent as the Add Update button that opens this drawer. */}
						<Button
							type="submit"
							disabled={!canSave || saving}
							className="bg-(--sidebar-accent) text-(--sidebar-accent-foreground) hover:bg-(--sidebar-accent)/90"
						>
							{saving ? "Saving…" : "Save update"}
						</Button>
					</SheetFooter>
				</form>
			</SheetContent>
		</Sheet>
	);
}
