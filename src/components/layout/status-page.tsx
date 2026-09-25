import type React from "react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/layout/logo";

/**
 * Full-screen shell for the app's terminal states: 404, 401, crashes.
 *
 * These render outside AppShell on purpose — a page that failed to load has no
 * business showing a sidebar whose own data may be just as broken. The layout
 * echoes the sign-in screen instead, so a signed-out user moving between
 * /signin and a 401 doesn't feel thrown into a different app.
 */
export function StatusPage({
	code,
	title,
	description,
	children,
	className,
}: {
	/** Rendered as oversized ghost type behind the heading. */
	code: string;
	title: string;
	description: React.ReactNode;
	/** Actions — buttons or links. */
	children?: React.ReactNode;
	className?: string;
}) {
	return (
		<main
			className={cn(
				"relative flex min-h-svh flex-col items-center justify-center px-8",
				className
			)}
		>
			{/* Same radial wash as the sign-in panel, kept purely decorative. */}
			<div
				aria-hidden
				className="absolute inset-0 isolate -z-10 opacity-60 contain-strict"
			>
				<div className="absolute top-0 right-0 h-320 w-140 -translate-y-87.5 rounded-full bg-[radial-gradient(68.54%_68.72%_at_55.02%_31.46%,--theme(--color-foreground/.06)_0,hsla(0,0%,55%,.02)_50%,--theme(--color-foreground/.01)_80%)]" />
				<div className="absolute top-0 right-0 h-320 w-60 rounded-full bg-[radial-gradient(50%_50%_at_50%_50%,--theme(--color-foreground/.04)_0,--theme(--color-foreground/.01)_80%,transparent_100%)] [translate:5%_-50%]" />
			</div>

			<div className="w-full max-w-md space-y-6">
				<Logo className="h-4.5" />

				<div className="relative">
					<span
						aria-hidden
						className="-top-8 -left-1 pointer-events-none absolute select-none font-bold text-[7rem] text-foreground/5 leading-none tabular-nums"
					>
						{code}
					</span>
					<div className="relative space-y-2">
						<h1 className="font-bold text-2xl tracking-wide">{title}</h1>
						<p className="text-balance text-base text-muted-foreground">
							{description}
						</p>
					</div>
				</div>

				{children && <div className="flex flex-wrap gap-2">{children}</div>}
			</div>
		</main>
	);
}
