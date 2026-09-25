import type { AuthOptions } from "next-auth";
import type { JWT } from "next-auth/jwt";
import CredentialsProvider from "next-auth/providers/credentials";

/** Refresh the access token this long before Keycloak says it expires. */
const REFRESH_BUFFER_MS = 2 * 60 * 1000;

/**
 * Codes thrown from the credentials `authorize()` step. next-auth hands the
 * thrown message back to `signIn(..., { redirect: false })` as `error`.
 */
export type SignInErrorCode =
	| "InvalidCredentials"
	| "AccountNotReady"
	| "AccountDisabled"
	| "ClientMisconfigured"
	| "ServerUnavailable";

type KeycloakAccessTokenPayload = {
	sub: string;
	name?: string;
	preferred_username?: string;
	email?: string;
	realm_access?: { roles?: string[] };
	resource_access?: Record<string, { roles?: string[] }>;
};

type KeycloakErrorResponse = {
	error?: string;
	error_description?: string;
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

/** Maps Keycloak's token-endpoint errors onto the codes the sign-in form understands. */
function toSignInError({ error, error_description }: KeycloakErrorResponse): SignInErrorCode {
	const description = error_description?.toLowerCase() ?? "";

	// Required actions (update password, configure OTP, verify email) can't be
	// completed through a password grant — only on Keycloak's own login page.
	if (description.includes("not fully set up")) return "AccountNotReady";
	if (description.includes("disabled")) return "AccountDisabled";
	// Direct access grants off, wrong secret, or unknown client.
	if (error === "unauthorized_client" || error === "invalid_client") return "ClientMisconfigured";
	if (error === "invalid_grant") return "InvalidCredentials";
	return "ServerUnavailable";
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
 * next-auth config: recovery-app's own username/password form, checked against
 * Keycloak with the password grant ("Direct access grants" must be enabled on
 * the client). Session length, refresh and roles mirror jpweb_microservices.
 */
export const authOptions: AuthOptions = {
	debug: process.env.NODE_ENV === "development",
	providers: [
		CredentialsProvider({
			name: "Keycloak",
			credentials: {
				username: { label: "Username or email", type: "text" },
				password: { label: "Password", type: "password" },
			},
			async authorize(credentials) {
				const username = credentials?.username?.trim();
				const password = credentials?.password;
				if (!username || !password) {
					throw new Error("InvalidCredentials" satisfies SignInErrorCode);
				}

				let response: Response;
				try {
					response = await fetch(keycloakUrl("token"), {
						method: "POST",
						headers: { "Content-Type": "application/x-www-form-urlencoded" },
						body: new URLSearchParams({
							...clientCredentials(),
							grant_type: "password",
							scope: "openid",
							username,
							password,
						}),
						cache: "no-store",
					});
				} catch (error) {
					console.error("Could not reach Keycloak token endpoint", error);
					throw new Error("ServerUnavailable" satisfies SignInErrorCode);
				}

				const body = await response.json().catch(() => ({}));
				if (!response.ok) {
					// Log Keycloak's reason for admins; never the submitted password.
					console.warn("Keycloak rejected password sign-in", {
						status: response.status,
						error: body.error,
						description: body.error_description,
					});
					throw new Error(toSignInError(body));
				}

				const claims = decodeAccessToken(body.access_token);
				return {
					id: claims.sub,
					name: claims.name ?? claims.preferred_username,
					email: claims.email,
					accessToken: body.access_token,
					refreshToken: body.refresh_token,
					expiresAt: Math.floor(Date.now() / 1000 + body.expires_in),
				};
			},
		}),
	],
	pages: {
		signIn: "/signin",
	},
	session: {
		maxAge: 8 * 60 * 60,
		updateAge: 30 * 60,
	},
	callbacks: {
		async jwt({ token, user }) {
			// First sign-in: `user` is what authorize() returned. Keep Keycloak's
			// tokens on the encrypted session cookie.
			if (user?.accessToken) {
				token.accessToken = user.accessToken;
				token.refreshToken = user.refreshToken;
				token.expiresAt = user.expiresAt;
				token.roles = extractRoles(user.accessToken);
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
		// The password grant opened a session in Keycloak; end it so the refresh
		// token stops working once the user logs out here.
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
