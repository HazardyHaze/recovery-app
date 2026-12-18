import type { AuthOptions } from "next-auth";
import type { JWT } from "next-auth/jwt";
import KeycloakProvider from "next-auth/providers/keycloak";

/** Refresh the access token this long before Keycloak says it expires. */
const REFRESH_BUFFER_MS = 2 * 60 * 1000;

type KeycloakAccessTokenPayload = {
	sub: string;
	name?: string;
	preferred_username?: string;
	email?: string;
	realm_access?: { roles?: string[] };
	resource_access?: Record<string, { roles?: string[] }>;
};

function keycloakUrl(endpoint: "token" | "logout") {
	return `${process.env.KEYCLOAK_ISSUER}/protocol/openid-connect/${endpoint}`;
}

function clientCredentials() {
	return {
		client_id: process.env.KEYCLOAK_CLIENT_ID!,
		client_secret: process.env.KEYCLOAK_CLIENT_SECRET!,
	};
}

/**
 * Reads a Keycloak access token's claims. Not signature-verified — the token
 * came straight from Keycloak's token endpoint over TLS, and is only used for
 * display and UI decisions here.
 */
function decodeAccessToken(accessToken: string): KeycloakAccessTokenPayload {
	return JSON.parse(
		Buffer.from(accessToken.split(".")[1], "base64url").toString(),
	) as KeycloakAccessTokenPayload;
}

/** Client roles first, realm roles as fallback. */
function extractRoles(accessToken: string): string[] {
	try {
		const payload = decodeAccessToken(accessToken);
		return (
			payload.resource_access?.[process.env.KEYCLOAK_CLIENT_ID!]?.roles ??
			payload.realm_access?.roles ??
			[]
		);
	} catch (error) {
		console.error("Could not decode Keycloak access token", error);
		return [];
	}
}

async function refreshAccessToken(token: JWT): Promise<JWT> {
	try {
		if (!token.refreshToken) throw new Error("Refresh token is missing");

		const response = await fetch(keycloakUrl("token"), {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({
				...clientCredentials(),
				grant_type: "refresh_token",
				refresh_token: token.refreshToken,
			}),
			cache: "no-store",
		});
		const refreshed = await response.json();
		if (!response.ok) throw refreshed;

		return {
			...token,
			accessToken: refreshed.access_token,
			expiresAt: Math.floor(Date.now() / 1000 + refreshed.expires_in),
			refreshToken: refreshed.refresh_token ?? token.refreshToken,
			roles: extractRoles(refreshed.access_token),
			error: undefined,
		};
	} catch (error) {
		console.error("Error refreshing Keycloak access token", error);
		return { ...token, error: "RefreshAccessTokenError" };
	}
}

/**
 * next-auth config: sign-in happens on Keycloak's own login page (the
 * recal-collection theme). /signin sends the browser to Keycloak — the
 * authorization code flow — Keycloak sends it back to
 * /api/auth/callback/keycloak, and next-auth swaps the code for tokens.
 * Keycloak therefore handles everything about the login itself: password
 * checks, brute-force lockout, and required actions such as "update password"
 * or OTP, which the old password form could not.
 *
 * The client needs "Standard flow" on, client authentication on, and that
 * callback URL in its Valid redirect URIs. Session length, refresh and roles
 * mirror jpweb_microservices.
 */
export const authOptions: AuthOptions = {
	debug: process.env.NODE_ENV === "development",
	providers: [
		KeycloakProvider({
			clientId: process.env.KEYCLOAK_CLIENT_ID!,
			clientSecret: process.env.KEYCLOAK_CLIENT_SECRET!,
			issuer: process.env.KEYCLOAK_ISSUER,
		}),
	],
	pages: {
		// Our page only forwards to Keycloak, and shows sign-in errors.
		signIn: "/signin",
		error: "/signin",
	},
	session: {
		maxAge: 8 * 60 * 60,
		updateAge: 30 * 60,
	},
	callbacks: {
		async jwt({ token, account }) {
			// First sign-in: `account` carries the tokens Keycloak issued. Keep
			// them on the encrypted session cookie.
			if (account?.access_token) {
				token.accessToken = account.access_token;
				token.refreshToken = account.refresh_token;
				token.expiresAt =
					account.expires_at ?? Math.floor(Date.now() / 1000 + 300);
				token.roles = extractRoles(account.access_token);
				token.error = undefined;
			}

			// Same trade-off as jpweb: after a failed refresh, stop retrying and let
			// the 8-hour session run out rather than logging the user out mid-task.
			if (token.error === "RefreshAccessTokenError") return token;

			if (Date.now() < (token.expiresAt ?? 0) * 1000 - REFRESH_BUFFER_MS) {
				return token;
			}
			return refreshAccessToken(token);
		},
		async session({ session, token }) {
			session.accessToken = token.accessToken;
			session.user.roles = token.roles;
			return session;
		},
	},
	events: {
		// Signing in opened a session in Keycloak; end it too, or the next visit
		// to /signin would be let straight back in by Keycloak's own cookie
		// without asking for a password.
		async signOut({ token }) {
			if (!token?.refreshToken) return;
			try {
				await fetch(keycloakUrl("logout"), {
					method: "POST",
					headers: { "Content-Type": "application/x-www-form-urlencoded" },
					body: new URLSearchParams({
						...clientCredentials(),
						refresh_token: token.refreshToken,
					}),
					cache: "no-store",
				});
			} catch (error) {
				console.error("Could not end Keycloak session", error);
			}
		},
	},
};
