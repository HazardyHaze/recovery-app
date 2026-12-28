"use client";

import { useState, type FormEvent } from "react";
import { useSession } from "next-auth/react";
import { Dialog } from "@base-ui/react/dialog";
import {
	Phone,
	PhoneCall,
	HandCoins,
	Banknote,
	Flag,
	AlertCircle,
	TriangleAlert,
	FileText,
	Upload,
	X,
} from "lucide-react";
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
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
	addCaseUpdate,
	addManualPayment,
	uploadPaymentReceipt,
} from "@/features/home/api";
import {
	ADD_UPDATE_TYPES,
	CALL_OUTCOMES,
	FOLLOW_UP_OUTCOMES,
	PAYMENT_BANKS,
	PAYMENT_OUTCOMES,
	formatRemarkDate,
	receiptFileName,
	type AddedManualPayment,
	type ActivityItem,
	type ActivityKind,
	type AddUpdateRequest,
	type NumberRemarks,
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
	/**
	 * Who a Payment is recorded against — the manual-payment endpoint files it
	 * by entity, D_NO, IC and name. The entity also decides the bank options.
	 */
	customer?: {
		entity: string;
		accountNo: string;
		nric: string;
		name: string;
	};
	/** The case's numbers on record — any update can note which one was used. */
	contactNumbers?: string[];
	/** Remarks on those numbers, by number — shown beside each. */
	numberRemarks?: NumberRemarks;
	/**
	 * The number last dialled from the call picker, if any: preselected, since
	 * the update being logged usually came out of that call.
	 */
	lastDialled?: string;
};

/** Largest receipt accepted, in bytes. */
const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;

/** Every bank across entities, for a case whose entity has no list of its own. */
const ALL_BANKS = [...new Set(Object.values(PAYMENT_BANKS).flat())];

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
	customer,
	contactNumbers = [],
	numberRemarks = {},
	lastDialled,
}: AddUpdateDrawerProps) {
	const { data: session } = useSession();
	const [kind, setKind] = useState<ActivityKind>("promise");
	const [amount, setAmount] = useState("");
	const [date, setDate] = useState("");
	const [outcome, setOutcome] = useState(CALL_OUTCOMES[0].code);
	// The number the customer was reached on, for any type. Null until the
	// officer chooses — then the last dialled number stands in; "" is an
	// explicit "not noted".
	const [pickedContact, setPickedContact] = useState<string | null>(null);
	const contact =
		pickedContact ??
		(lastDialled && contactNumbers.includes(lastDialled) ? lastDialled : "");
	const [paymentOutcome, setPaymentOutcome] = useState(PAYMENT_OUTCOMES[0].code);
	// No default: an outcome like NA moves the case to NA Cases, so the officer
	// must pick one deliberately.
	const [followUpOutcome, setFollowUpOutcome] = useState("");
	const [notes, setNotes] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	// Set once Save is pressed with fields missing: drives the warning pop-up,
	// and the red outline on the empty fields until they are filled.
	const [missing, setMissing] = useState<string[]>([]);
	const [warningOpen, setWarningOpen] = useState(false);

	// The entity's banks; every bank when the case's entity has no list.
	const banks = PAYMENT_BANKS[customer?.entity?.toUpperCase() ?? ""] ?? ALL_BANKS;
	// Preselected when the entity banks with one bank only — nothing to choose.
	const [pickedBank, setBank] = useState(() =>
		banks.length === 1 ? banks[0] : "",
	);
	// Only a bank valid for this case's entity counts: the drawer outlives a
	// change of case, and a bank picked on a JP case isn't one a KWW case uses.
	const bank = banks.includes(pickedBank)
		? pickedBank
		: banks.length === 1
			? banks[0]
			: "";
	const [receipt, setReceipt] = useState<File | null>(null);
	const [receiptError, setReceiptError] = useState<string | null>(null);
	// Kept between attempts so a retry only redoes the step that failed: the
	// payment row once add-payment succeeds (its createdDatetime names the
	// receipt), then whether the receipt is in S3. Without them a retry would
	// record the payment for Finance twice.
	const [savedPayment, setSavedPayment] = useState<AddedManualPayment | null>(
		null,
	);
	const [receiptUploaded, setReceiptUploaded] = useState(false);

	const needsAmount = kind === "promise" || kind === "payment";
	const needsDate = kind === "promise" || kind === "payment" || kind === "remark";
	const active = KINDS.find((entry) => entry.kind === kind)!;

	const dateLabel =
		kind === "payment"
			? "Receipt Date"
			: kind === "promise"
				? "Promised by"
				: "Follow up on";

	const amountValid = Number(amount) > 0;

	/**
	 * Fields this type can't be saved without. Every type but Call needs its
	 * date, and Promise and Payment their amount; Follow up also needs its
	 * outcome. Notes are optional for every type.
	 */
	const missingFields = (): string[] => {
		const fields: string[] = [];
		if (kind === "payment" && !bank) fields.push("Bank");
		if (needsAmount && !amountValid) fields.push("Amount (RM)");
		if (needsDate && !date) fields.push(dateLabel);
		// Required, so Finance always has proof to check a payment against. Once
		// it's in S3 a retry doesn't need it picked again.
		if (kind === "payment" && !receipt && !receiptUploaded) fields.push("Receipt");
		if (kind === "remark" && !followUpOutcome) fields.push("Outcome");
		return fields;
	};

	/** A field's outline, red once a save was refused with it still empty. */
	const flagged = (label: string, empty: boolean) =>
		empty && missing.includes(label)
			? "border-destructive focus-visible:ring-destructive/40"
			: undefined;

	// Without a row to write against there is nothing to post; say so rather
	// than letting the officer type an update that can't be saved.
	const canSave = typeof rowId === "number";

	const reset = () => {
		setKind("promise");
		setAmount("");
		setDate("");
		setOutcome(CALL_OUTCOMES[0].code);
		setPickedContact(null);
		setPaymentOutcome(PAYMENT_OUTCOMES[0].code);
		setFollowUpOutcome("");
		setNotes("");
		setError(null);
		setMissing([]);
		setWarningOpen(false);
		setBank(banks.length === 1 ? banks[0] : "");
		setReceipt(null);
		setReceiptError(null);
		setSavedPayment(null);
		setReceiptUploaded(false);
	};

	/** Keeps a chosen receipt if it's a PDF within the size limit. */
	const pickReceipt = (file: File | undefined) => {
		setReceiptError(null);
		if (!file) return;
		const isPdf =
			file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
		if (!isPdf) {
			setReceiptError("The receipt must be a PDF.");
			return;
		}
		if (file.size > MAX_RECEIPT_BYTES) {
			setReceiptError("The receipt must be 10 MB or smaller.");
			return;
		}
		setReceipt(file);
	};

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!canSave || saving) return;

		const type = ADD_UPDATE_TYPES[kind];
		if (!type) return;

		// Checked here rather than with the browser's `required`, whose bubble
		// names one field at a time and is easy to miss.
		const stillMissing = missingFields();
		if (stillMissing.length > 0) {
			setMissing(stillMissing);
			setWarningOpen(true);
			return;
		}

		// Only the fields this type calls for — the backend ignores the rest, and
		// sending nulls would overwrite values it would otherwise leave alone.
		const body: AddUpdateRequest = { rowId, type };
		if (notes.trim()) body.notes = notes.trim();
		if (needsAmount && amount) body.amount = Number(amount);
		if (kind === "call") body.outcome = outcome;
		// Any type: which of the case's numbers the customer was reached on.
		if (contact) body.contactNumber = contact;
		if (kind === "payment") {
			body.outcome = paymentOutcome;
			if (date) body.paymentDate = date;
		}
		if (kind === "promise" && date) body.promiseBy = date;
		if (kind === "remark") {
			if (date) body.followUpOn = date;
			body.outcome = followUpOutcome;
		}

		setSaving(true);
		setError(null);

		// A Payment runs three steps, each done once: record it for Finance
		// (status "Pending Finance"), store the receipt in S3 under a name
		// ending in the saved row's createdDatetime, then log it in the
		// timeline. Locals carry progress within this attempt — state set here
		// isn't readable until the next render — and state keeps it for a retry.
		let payment = savedPayment;
		let uploaded = receiptUploaded;

		if (kind === "payment") {
			if (!customer?.entity || !customer.accountNo || !customer.nric) {
				setError(
					"This case is missing its entity, account no or IC, so the payment can't be recorded.",
				);
				setSaving(false);
				return;
			}

			if (!payment) {
				try {
					payment = await addManualPayment(
						{
							entity: customer.entity,
							dno: customer.accountNo,
							ic: customer.nric,
							name: customer.name,
							bank,
							amountPaid: Number(amount),
							receiptDate: `${date}T00:00:00`,
							...(notes.trim() ? { remarks: notes.trim() } : {}),
						},
						session?.accessToken,
					);
					setSavedPayment(payment);
				} catch (cause) {
					console.error("Could not record the payment", cause);
					setError("Could not record this payment. Try again.");
					setSaving(false);
					return;
				}
			}

			if (receipt && !uploaded) {
				const fileName = receiptFileName({
					receiptDate: date,
					amount: Number(amount),
					ic: customer.nric,
					name: customer.name,
					created: payment.createdDatetime,
				});
				try {
					if (!fileName) {
						throw new Error("The saved payment came back without its created time.");
					}
					await uploadPaymentReceipt({
						file: receipt,
						entity: customer.entity,
						dNo: customer.accountNo,
						fileName,
					});
					uploaded = true;
					setReceiptUploaded(true);
				} catch (cause) {
					console.error("Could not upload the receipt", cause);
					setError(
						"The payment was recorded for Finance, but the receipt didn't upload. Save again to retry the receipt only.",
					);
					setSaving(false);
					return;
				}
			}
		}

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
				// Our label first: the backend's description list can lag a
				// rename (e.g. Paid Balance Settlement).
				parts.push(
					PAYMENT_OUTCOMES.find((option) => option.code === paymentOutcome)
						?.label ||
						saved?.RECENT_CALL_OUTCOME_DESC ||
						paymentOutcome,
				);
			}
			if (kind === "remark") {
				parts.push(
					FOLLOW_UP_OUTCOMES.find((option) => option.code === followUpOutcome)?.label ||
						saved?.RECENT_CALL_OUTCOME_DESC ||
						followUpOutcome,
				);
			}
			// After the outcome, as the timeline shows it after a reload.
			if (contact) parts.push(`Called ${contact}`);
			if (kind === "payment" && bank) parts.push(bank);
			if (needsAmount && amount) parts.push(`RM ${amount}`);
			if (needsDate && date) {
				parts.push(`On ${formatRemarkDate(date)}`);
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
			setError(
				kind === "payment" && payment
					? `The payment was recorded for Finance${uploaded ? " and the receipt uploaded" : ""}, but it couldn't be added to the activity log. Save again to retry the log only.`
					: "Could not save this update. Try again.",
			);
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

				{/* noValidate: required fields are checked in handleSubmit, which
				    lists everything missing in one pop-up. */}
				<form
					noValidate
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

					{kind === "remark" ? (
						<div className="space-y-2.5">
							<label className="block text-sm font-medium" htmlFor="follow-up-outcome">
								Outcome
								<span className="ml-0.5 text-destructive">*</span>
							</label>
							<Select
								value={followUpOutcome || null}
								onValueChange={(value) => setFollowUpOutcome((value as string | null) ?? "")}
							>
								<SelectTrigger
									id="follow-up-outcome"
									aria-required
									aria-invalid={missing.includes("Outcome") && !followUpOutcome}
									className={cn("w-full", flagged("Outcome", !followUpOutcome))}
								>
									<SelectValue placeholder="Select an outcome">
										{(value: string | null) =>
											FOLLOW_UP_OUTCOMES.find((option) => option.code === value)?.label ??
											"Select an outcome"
										}
									</SelectValue>
								</SelectTrigger>
								<SelectContent>
									{FOLLOW_UP_OUTCOMES.map((option) => (
										<SelectItem key={option.code} value={option.code}>
											{option.label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					) : null}

					{/* Every type: which of the case's numbers the customer was reached on. */}
					<div className="space-y-2.5">
						<span className="block text-sm font-medium">
							Contact number
							<span className="ml-1 text-xs font-normal text-muted-foreground">
								(optional)
							</span>
						</span>
						{contactNumbers.length === 0 ? (
							<p className="text-xs text-muted-foreground">
								No number on record for this case.
							</p>
						) : (
							<div className="flex flex-col gap-2" role="radiogroup" aria-label="Contact number">
								{contactNumbers.map((number) => {
									const chosen = contact === number;
									return (
										<button
											key={number}
											type="button"
											role="radio"
											aria-checked={chosen}
											// Clicking the chosen number again unpicks it — the field is optional.
											onClick={() => setPickedContact(chosen ? "" : number)}
											className={cn(
												"flex items-center gap-2.5 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors",
												chosen ? SELECTED_CHIP : "text-muted-foreground hover:bg-muted",
											)}
										>
											<Phone className="size-3.5 shrink-0" />
											<span className="tabular-nums">{number}</span>
											{numberRemarks[number] ? (
												<span className="min-w-0 truncate font-normal opacity-80" title={numberRemarks[number]}>
													· {numberRemarks[number]}
												</span>
											) : null}
										</button>
									);
								})}
							</div>
						)}
					</div>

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

					{kind === "payment" ? (
						<div className="space-y-2.5">
							<span
								className={cn(
									"block text-sm font-medium",
									!bank && missing.includes("Bank") && "text-destructive",
								)}
							>
								Bank
								<span className="ml-0.5 text-destructive">*</span>
								{customer?.entity ? (
									<span className="ml-1.5 text-xs font-normal text-muted-foreground">
										({customer.entity})
									</span>
								) : null}
							</span>
							{/* The case's entity decides which banks it can be paid into. */}
							<div className="flex flex-wrap gap-2">
								{banks.map((option) => (
									<button
										key={option}
										type="button"
										onClick={() => setBank(option)}
										aria-pressed={bank === option}
										className={cn(
											"rounded-md border px-2.5 py-1 text-xs transition-colors",
											bank === option
												? SELECTED_CHIP
												: "text-muted-foreground hover:bg-muted",
											!bank &&
												missing.includes("Bank") &&
												"border-destructive",
										)}
									>
										{option}
									</button>
								))}
							</div>
						</div>
					) : null}

					{needsAmount ? (
						<div className="space-y-2.5">
							<label className="block text-sm font-medium" htmlFor="amount">
								Amount (RM)
								<span className="ml-0.5 text-destructive">*</span>
							</label>
							<Input
								id="amount"
								inputMode="decimal"
								placeholder="0.00"
								value={amount}
								onChange={(event) => setAmount(event.target.value)}
								aria-required
								aria-invalid={missing.includes("Amount (RM)") && !amountValid}
								className={flagged("Amount (RM)", !amountValid)}
							/>
						</div>
					) : null}

					{needsDate ? (
						<div className="space-y-2.5">
							<label className="block text-sm font-medium" htmlFor="date">
								{dateLabel}
								<span className="ml-0.5 text-destructive">*</span>
							</label>
							<Input
								id="date"
								type="date"
								value={date}
								onChange={(event) => setDate(event.target.value)}
								aria-required
								aria-invalid={missing.includes(dateLabel) && !date}
								className={flagged(dateLabel, !date)}
							/>
						</div>
					) : null}

					{kind === "payment" ? (
						<div className="space-y-2">
							<span className="block text-sm font-medium">
								Receipt
								<span className="ml-0.5 text-destructive">*</span>
								<span className="ml-1 text-xs font-normal text-muted-foreground">
									(PDF)
								</span>
							</span>
							{receipt ? (
								<div className="flex items-center gap-2 rounded-lg border p-2.5 pl-3 text-sm">
									<FileText className="size-4 shrink-0 text-muted-foreground" />
									<span className="min-w-0 flex-1 truncate" title={receipt.name}>
										{receipt.name}
									</span>
									<Button
										type="button"
										size="icon-xs"
										variant="ghost"
										aria-label="Remove receipt"
										onClick={() => setReceipt(null)}
									>
										<X />
									</Button>
								</div>
							) : (
								// A label wrapping a hidden input, so the whole dashed box
								// opens the file picker and stays keyboard-reachable.
								<label
									className={cn(
										"flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-(--sidebar-accent)/50 p-3 text-sm text-(--sidebar-accent) transition-colors hover:bg-(--sidebar-accent)/5 focus-within:ring-2 focus-within:ring-(--sidebar-accent) dark:text-blue-400",
										// Red once a save was refused without it, like the other fields.
										!receiptUploaded && missing.includes("Receipt") && "border-destructive",
									)}
								>
									<Upload className="size-4" />
									Upload Receipt (PDF)
									<input
										type="file"
										accept="application/pdf,.pdf"
										className="sr-only"
										onChange={(event) => {
											pickReceipt(event.target.files?.[0]);
											// Cleared so picking the same file again still fires.
											event.target.value = "";
										}}
									/>
								</label>
							)}
							{receiptError ? (
								<p className="text-xs text-destructive">{receiptError}</p>
							) : (
								<p className="text-xs text-muted-foreground">
									{receiptUploaded
										? "Receipt uploaded."
										: "Uploaded with the payment, to the same folder as the manual payment page's receipts."}
								</p>
							)}
						</div>
					) : null}

					<div className="space-y-2.5">
						<label className="block text-sm font-medium" htmlFor="notes">
							Notes
							<span className="ml-1 text-xs font-normal text-muted-foreground">
								(optional)
							</span>
						</label>
						<Textarea
							id="notes"
							rows={4}
							placeholder="What happened?"
							value={notes}
							onChange={(event) => setNotes(event.target.value)}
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
							{saving ? "Saving…" : "Save Update"}
						</Button>
					</SheetFooter>
				</form>

				{/* Inside the drawer so it stacks on top of it and returns focus to
				    the form when dismissed. */}
				<Dialog.Root open={warningOpen} onOpenChange={setWarningOpen}>
					<Dialog.Portal>
						<Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
						<Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-popover p-5 text-popover-foreground shadow-lg transition duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
							<div className="flex items-start gap-3">
								<div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
									<TriangleAlert className="size-4.5" />
								</div>
								<div className="min-w-0 space-y-1.5">
									<Dialog.Title className="text-base font-semibold">
										Required fields missing
									</Dialog.Title>
									<Dialog.Description className="text-sm text-muted-foreground">
										Fill in the following before saving this{" "}
										{active.label.toLowerCase()} update:
									</Dialog.Description>
									<ul className="list-disc pl-5 text-sm font-medium">
										{missing.map((field) => (
											<li key={field}>{field}</li>
										))}
									</ul>
								</div>
							</div>
							<div className="mt-5 flex justify-end">
								<Dialog.Close
									render={
										<Button className="bg-(--sidebar-accent) text-(--sidebar-accent-foreground) hover:bg-(--sidebar-accent)/90" />
									}
								>
									OK
								</Dialog.Close>
							</div>
						</Dialog.Popup>
					</Dialog.Portal>
				</Dialog.Root>
			</SheetContent>
		</Sheet>
	);
}
