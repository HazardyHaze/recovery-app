"use client";

import { useState, type FormEvent } from "react";
import { useSession } from "next-auth/react";
import { Phone, PhoneCall } from "lucide-react";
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
	/** The case's new number list, once a typed number has been saved. */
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
	const { data: session } = useSession();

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
							numbers.map((number) => (
								<button
									key={number}
									type="button"
									onClick={() => setSelected(number)}
									aria-pressed={selected === number}
									className={cn(
										"flex w-full items-center gap-2.5 rounded-lg border p-3 text-left text-sm transition-colors",
										selected === number
											? "border-(--sidebar-accent) bg-(--sidebar-accent)/10 font-medium text-(--sidebar-accent) dark:bg-(--sidebar-accent)/20 dark:text-white"
											: "text-muted-foreground hover:bg-muted",
									)}
								>
									<Phone className="size-4 shrink-0" />
									<span className="tabular-nums">{number}</span>
								</button>
							))
						)}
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
