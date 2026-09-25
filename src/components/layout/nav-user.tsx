"use client";

import { signOut, useSession } from "next-auth/react";
import { UserIcon, SettingsIcon, CreditCardIcon, LogOutIcon } from "lucide-react";
import {
	Avatar,
	AvatarFallback,
	AvatarImage,
} from "@/components/ui/avatar";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * "jp_recovery_3" → "JP Recovery 3".
 *
 * Keycloak returns the raw username as `name` — there is no display name on the
 * profile — so it is formatted here rather than shown with underscores.
 */
function displayName(name: string) {
	return name
		.split(/[_\s]+/)
		.filter(Boolean)
		.map((part) =>
			// "jp" → "JP": short segments are initialisms, not words.
			part.length <= 2
				? part.toUpperCase()
				: part.charAt(0).toUpperCase() + part.slice(1),
		)
		.join(" ");
}

/**
 * "JP Recovery 3" → "JR3", "Amirul Hazim" → "AH".
 *
 * A trailing number is kept whole: it distinguishes officers who would
 * otherwise share initials.
 */
function initials(name: string) {
	const parts = name.split(/\s+/).filter(Boolean);
	const trailingNumber = /^\d+$/.test(parts.at(-1) ?? "")
		? parts.pop()
		: undefined;

	const letters = parts
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("");

	return `${letters}${trailingNumber ?? ""}`;
}

export function NavUser() {
	const { data: session } = useSession();
	const name = displayName(session?.user?.name ?? "User");
	const email = session?.user?.email ?? "";
	const avatar = session?.user?.image ?? undefined;

	// The server-side signOut event in lib/auth.ts also ends the Keycloak session.
	const handleLogout = () => {
		void signOut({ callbackUrl: "/signin" });
	};

	return (
		<DropdownMenu>
			{/* Avatar renders a <span>, so tell Base UI not to expect a native <button>. */}
			<DropdownMenuTrigger nativeButton={false} render={<Avatar className="size-8" />}><AvatarImage src={avatar} /><AvatarFallback>{initials(name)}</AvatarFallback></DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-60">
				{/* DropdownMenuLabel is Base UI's GroupLabel and crashes outside a Group. */}
				<DropdownMenuGroup>
					<DropdownMenuLabel className="flex items-center gap-3">
						<Avatar className="size-10">
							<AvatarImage src={avatar} />
							<AvatarFallback>{initials(name)}</AvatarFallback>
						</Avatar>
						<div className="min-w-0">
							<span className="font-medium text-foreground">{name}</span>{" "}
							<br />
							<div className="max-w-full overflow-hidden overflow-ellipsis whitespace-nowrap text-muted-foreground text-xs">
								{email}
							</div>
						</div>
					</DropdownMenuLabel>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<DropdownMenuGroup>
					<DropdownMenuItem>
						<UserIcon
						/>
						Account
					</DropdownMenuItem>
					<DropdownMenuItem>
						<SettingsIcon
						/>
						Settings
					</DropdownMenuItem>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<DropdownMenuGroup>
					<DropdownMenuItem>
						<CreditCardIcon
						/>
						Plan & Billing
					</DropdownMenuItem>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<DropdownMenuGroup>
					<DropdownMenuItem
						className="w-full cursor-pointer"
						onClick={handleLogout}
						variant="destructive"
					>
						<LogOutIcon
						/>
						Log out
					</DropdownMenuItem>
				</DropdownMenuGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
