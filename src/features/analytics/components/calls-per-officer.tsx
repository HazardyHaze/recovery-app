import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { OfficerCalls } from "@/features/analytics/data";

type CallsPerOfficerProps = {
	officers: OfficerCalls[];
};

export function CallsPerOfficer({ officers }: CallsPerOfficerProps) {
	// Scale bars against the busiest officer so relative volume is visible.
	const maxTotal = Math.max(...officers.map((o) => o.total), 1);

	return (
		<Card className="flex h-[21rem] flex-col gap-0 py-0">
			<CardHeader className="py-4">
				<p className="text-xs tracking-wide text-muted-foreground uppercase">
					By Agent
				</p>
				<h3 className="text-sm font-semibold">Calls per Officer</h3>
			</CardHeader>
			<CardContent className="flex flex-1 flex-col gap-4 overflow-y-auto pb-4">
				{officers.length === 0 && (
					<div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
						No data
					</div>
				)}
				{officers.map((officer) => {
					const totalPct = (officer.total / maxTotal) * 100;
					const connectedPct =
						officer.total > 0
							? (officer.connected / officer.total) * totalPct
							: 0;
					return (
						<div key={officer.name} className="flex flex-col gap-1.5">
							<div className="flex items-center justify-between gap-2 text-sm">
								<span className="truncate font-medium">{officer.name}</span>
								<span className="shrink-0 text-xs text-muted-foreground tabular-nums">
									{officer.connected}/{officer.total}
								</span>
							</div>
							{/* Light-blue total track with a solid brand-blue connected fill */}
							<div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
								<div
									className="absolute inset-y-0 left-0 rounded-full bg-(--sidebar-accent)/25"
									style={{ width: `${totalPct}%` }}
								/>
								<div
									className="absolute inset-y-0 left-0 rounded-full bg-(--sidebar-accent)"
									style={{ width: `${connectedPct}%` }}
								/>
							</div>
						</div>
					);
				})}

				<div className="mt-auto flex items-center justify-center gap-4 pt-2 text-xs text-muted-foreground">
					<span className="flex items-center gap-1.5">
						<span className="size-2 rounded-full bg-(--sidebar-accent)" />
						Connected
					</span>
					<span className="flex items-center gap-1.5">
						<span className="size-2 rounded-full bg-(--sidebar-accent)/25" />
						Total
					</span>
				</div>
			</CardContent>
		</Card>
	);
}
