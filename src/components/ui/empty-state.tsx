import { cn } from "@/lib/utils";

/**
 * Placeholder for a card whose data is absent — no endpoint yet, an empty
 * payload, or a failed call.
 *
 * Centres itself in whatever space the parent gives it, so a card using
 * `flex-1` keeps its height rather than collapsing.
 */
export function EmptyState({
	message = "No data available yet.",
	/**
	 * "boxed" draws a bordered panel — for slots that sit between other bordered
	 * blocks, where a bare line of text would look like a rendering fault.
	 */
	variant = "plain",
	action,
	className,
}: {
	message?: string;
	variant?: "plain" | "boxed";
	/**
	 * Optional control beside the message — for states the user can act their
	 * way out of, such as a filter that matched nothing.
	 */
	action?: React.ReactNode;
	className?: string;
}) {
	if (variant === "boxed") {
		return (
			<div
				className={cn(
					"flex items-center justify-between gap-3 rounded-lg border p-4",
					className,
				)}
			>
				<p className="text-sm text-muted-foreground">{message}</p>
				{action}
			</div>
		);
	}

	return (
		<div
			className={cn(
				"flex flex-1 flex-col items-center justify-center gap-3 py-8",
				className,
			)}
		>
			<p className="text-sm text-muted-foreground">{message}</p>
			{action}
		</div>
	);
}
