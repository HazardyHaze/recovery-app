"use client";

// This file replaces the root layout when it fires, so nothing from layout.tsx
// applies: no fonts, no ThemeProvider, no globals.css unless imported here.
import "./globals.css";

/**
 * Last-resort boundary for errors thrown by the root layout itself.
 *
 * app/error.tsx handles everything below the layout and should catch nearly
 * all real failures; if this renders, the shell is broken, so it stays
 * dependency-free — no Logo, no Button, no theme tokens that assume a
 * provider. Deliberately plain markup that cannot itself throw.
 */
export default function GlobalError({
	error,
	unstable_retry,
}: {
	error: Error & { digest?: string };
	unstable_retry: () => void;
}) {
	return (
		<html lang="en">
			<body className="min-h-svh bg-white text-neutral-900 antialiased dark:bg-neutral-950 dark:text-neutral-50">
				<title>Something went wrong</title>
				<main className="flex min-h-svh flex-col items-center justify-center px-8">
					<div className="w-full max-w-md space-y-4">
						<h1 className="font-bold text-2xl tracking-wide">
							Something went wrong
						</h1>
						<p className="text-neutral-500 dark:text-neutral-400">
							The application failed to start. Please try again, and contact
							your administrator if this keeps happening.
						</p>
						<button
							className="rounded-lg bg-neutral-900 px-4 py-2 font-medium text-sm text-white dark:bg-neutral-50 dark:text-neutral-900"
							onClick={() => unstable_retry()}
							type="button"
						>
							Try again
						</button>
						{error.digest && (
							<p className="font-mono text-neutral-500 text-xs dark:text-neutral-400">
								Reference: {error.digest}
							</p>
						)}
					</div>
				</main>
			</body>
		</html>
	);
}
