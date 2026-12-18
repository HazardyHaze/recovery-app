"use client";

import { useEffect, useRef } from "react";
import { signIn } from "next-auth/react";
import { Loader2Icon, LogInIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FloatingPaths } from "@/components/icons/floating-paths";
import { Logo } from "@/components/layout/logo";

/** next-auth's ?error= codes for a Keycloak (OAuth) sign-in. */
const ERROR_MESSAGES: Record<string, string> = {
	OAuthSignin: "Could not reach the login server. Please try again.",
	OAuthCallback: "Sign-in didn't complete. Please try again.",
	Callback: "Sign-in didn't complete. Please try again.",
	AccessDenied: "You don't have access to the Collection portal. Please contact your administrator.",
	Configuration: "Sign-in isn't set up correctly yet. Please contact your administrator.",
	SessionRequired: "Please sign in to continue.",
	Default: "Something went wrong while signing in. Please try again.",
};

function errorMessage(code: string) {
	return ERROR_MESSAGES[code] ?? ERROR_MESSAGES.Default;
}

type AuthPageProps = {
	/** Where to land after login. Already validated as a same-site path. */
	callbackUrl: string;
	error?: string;
};

/**
 * The sign-in page: sends the browser to Keycloak's login page (the
 * recal-collection theme), which comes back to the app signed in.
 *
 * It forwards straight away unless it is showing an error from a failed
 * attempt — then it waits for the user, so a misconfigured client can't bounce
 * them between here and Keycloak forever. SessionRequired is just "you need to
 * sign in", not a failure, so it forwards too.
 */
export function AuthPage({ callbackUrl, error }: AuthPageProps) {
	const redirect = !error || error === "SessionRequired";
	// Once only: React runs effects twice in development.
	const started = useRef(false);

	useEffect(() => {
		if (!redirect || started.current) return;
		started.current = true;
		void signIn("keycloak", { callbackUrl });
	}, [redirect, callbackUrl]);

	return (
		<main className="relative md:h-screen md:overflow-hidden lg:grid lg:grid-cols-2">
			<div className="relative hidden h-full flex-col border-r bg-secondary p-10 lg:flex dark:bg-secondary/20">
				<div className="absolute inset-0 bg-linear-to-b from-transparent via-transparent to-background" />
				<Logo className="mr-auto h-4.5" />

				<div className="z-10 mt-auto">
					<blockquote className="space-y-2">
						<p className="text-xl">
							&ldquo;A banker is a fellow who lends you his umbrella when the sun is shining, but wants it back the minute it begins to rain.&rdquo;
						</p>
						<footer className="font-mono font-semibold text-sm">
							~ Mark Twain
						</footer>
					</blockquote>
				</div>
				<div className="absolute inset-0">
					<FloatingPaths position={1} />
					<FloatingPaths position={-1} />
				</div>
			</div>
			<div className="relative flex min-h-screen flex-col justify-center px-8">
				{/* Top Shades */}
				<div
					aria-hidden
					className="absolute inset-0 isolate -z-10 opacity-60 contain-strict"
				>
					<div className="absolute top-0 right-0 h-320 w-140 -translate-y-87.5 rounded-full bg-[radial-gradient(68.54%_68.72%_at_55.02%_31.46%,--theme(--color-foreground/.06)_0,hsla(0,0%,55%,.02)_50%,--theme(--color-foreground/.01)_80%)]" />
					<div className="absolute top-0 right-0 h-320 w-60 rounded-full bg-[radial-gradient(50%_50%_at_50%_50%,--theme(--color-foreground/.04)_0,--theme(--color-foreground/.01)_80%,transparent_100%)] [translate:5%_-50%]" />
					<div className="absolute top-0 right-0 h-320 w-60 -translate-y-87.5 rounded-full bg-[radial-gradient(50%_50%_at_50%_50%,--theme(--color-foreground/.04)_0,--theme(--color-foreground/.01)_80%,transparent_100%)]" />
				</div>

				<div className="mx-auto w-full space-y-4 sm:w-sm">
					<Logo className="h-4.5 lg:hidden" />
					<div className="flex flex-col space-y-1">
						<h1 className="font-bold text-2xl tracking-wide">
							Sign In
						</h1>
						<p className="text-base text-muted-foreground">
							{redirect
								? "Taking you to the sign-in page…"
								: "Welcome back! Let's get you signed in"}
						</p>
					</div>

					{!redirect && error && (
						<p
							className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-destructive text-sm"
							role="alert"
						>
							{errorMessage(error)}
						</p>
					)}

					{/* Also the way out if the automatic forward is blocked. */}
					<Button
						className="w-full"
						onClick={() => void signIn("keycloak", { callbackUrl })}
						type="button"
					>
						{redirect ? (
							<Loader2Icon className="animate-spin" data-icon="inline-start" />
						) : (
							<LogInIcon data-icon="inline-start" />
						)}
						{redirect ? "Redirecting…" : "Sign in"}
					</Button>
				</div>
			</div>
		</main>
	);
}
