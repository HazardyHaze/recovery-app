"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { EyeIcon, EyeOffIcon, LogInIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@/components/ui/input-group";
import { FloatingPaths } from "@/components/icons/floating-paths";
import { Logo } from "@/components/layout/logo";
import type { SignInErrorCode } from "@/lib/auth";

/** Messages for the codes thrown by lib/auth.ts, plus next-auth's own ?error= codes. */
const ERROR_MESSAGES: Record<SignInErrorCode | "SessionRequired" | "Default", string> = {
	InvalidCredentials: "Invalid username or password.",
	AccountNotReady:
		"Your account needs an update (such as a password change or two-factor setup) before you can sign in. Please contact your administrator.",
	AccountDisabled: "This account is disabled. Please contact your administrator.",
	ClientMisconfigured: "Sign-in isn't set up correctly yet. Please contact your administrator.",
	ServerUnavailable: "Could not reach the login server. Please try again.",
	SessionRequired: "Please sign in to continue.",
	Default: "Something went wrong while signing in. Please try again.",
};

function errorMessage(code: string) {
	return ERROR_MESSAGES[code as keyof typeof ERROR_MESSAGES] ?? ERROR_MESSAGES.Default;
}

type AuthPageProps = {
	/** Where to land after login. Already validated as a same-site path. */
	callbackUrl: string;
	error?: string;
};

export function AuthPage({ callbackUrl, error: initialError }: AuthPageProps) {
	const [error, setError] = useState(initialError);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isPasswordVisible, setIsPasswordVisible] = useState(false);

	const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		// Keep a reference: React clears event.currentTarget after the await.
		const form = event.currentTarget;
		const formData = new FormData(form);

		setIsSubmitting(true);
		setError(undefined);

		const result = await signIn("credentials", {
			username: formData.get("username"),
			password: formData.get("password"),
			redirect: false,
		});

		if (result?.ok && !result.error) {
			// Full navigation so the proxy and session provider both pick up the new cookie.
			window.location.assign(callbackUrl);
			return;
		}

		setError(result?.error ?? "Default");
		setIsSubmitting(false);
		// Match Keycloak's own page: keep the username, clear the password.
		const passwordInput = form.elements.namedItem("password");
		if (passwordInput instanceof HTMLInputElement) passwordInput.value = "";
	};

	const hasCredentialError = error === "InvalidCredentials";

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
							Welcome back! Let&apos;s get you signed in
						</p>
					</div>

					{error && (
						<p
							className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-destructive text-sm"
							role="alert"
						>
							{errorMessage(error)}
						</p>
					)}

					<form className="space-y-4" onSubmit={handleSubmit}>
						<div className="space-y-1.5">
							<label className="font-medium text-sm" htmlFor="username">
								Username
							</label>
							<Input
								aria-invalid={hasCredentialError}
								autoComplete="username"
								autoFocus
								id="username"
								name="username"
								required
								type="text"
							/>
						</div>

						<div className="space-y-1.5">
							<label className="font-medium text-sm" htmlFor="password">
								Password
							</label>
							<InputGroup>
								<InputGroupInput
									aria-invalid={hasCredentialError}
									autoComplete="current-password"
									id="password"
									name="password"
									required
									type={isPasswordVisible ? "text" : "password"}
								/>
								<InputGroupAddon align="inline-end">
									<InputGroupButton
										aria-controls="password"
										aria-label={isPasswordVisible ? "Hide password" : "Show password"}
										onClick={() => setIsPasswordVisible((visible) => !visible)}
										size="icon-xs"
									>
										{isPasswordVisible ? <EyeOffIcon /> : <EyeIcon />}
									</InputGroupButton>
								</InputGroupAddon>
							</InputGroup>
						</div>

						<Button className="w-full" disabled={isSubmitting} type="submit">
							<LogInIcon data-icon="inline-start" />
							{isSubmitting ? "Signing in…" : "Sign in"}
						</Button>
					</form>
				</div>
			</div>
		</main>
	);
}
