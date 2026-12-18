"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/components/ui/sheet";
import { CallsPerOfficer } from "@/features/analytics/components/calls-per-officer";
import type { CallsPerOfficer as CallsPerOfficerData } from "@/features/analytics/data";

/**
 * Calls per Officer, opened from a button on the call log's header into a
 * side panel — so it's a click away without taking room from the list.
 */
export function CallsPerOfficerSheet({ data }: { data?: CallsPerOfficerData }) {
	const [open, setOpen] = useState(false);

	return (
		<>
			<Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
				<Users />
				Calls per Officer
			</Button>
			<Sheet open={open} onOpenChange={setOpen}>
				<SheetContent side="right" className="gap-0 sm:max-w-md">
					<SheetHeader className="border-b">
						<SheetTitle>Calls per Officer</SheetTitle>
						<SheetDescription>Connected and total calls by agent.</SheetDescription>
					</SheetHeader>
					{/* The card's own header carries the Day/Total toggle and day
					    picker; it fills the panel rather than its usual fixed height. */}
					<CallsPerOfficer
						data={data}
						className="h-auto min-h-0 flex-1 rounded-none border-0 bg-transparent shadow-none ring-0"
					/>
				</SheetContent>
			</Sheet>
		</>
	);
}
