import type { DefaultSession } from "next-auth";

declare module "next-auth" {
	interface Session {
		accessToken?: string;
		user: DefaultSession["user"] & {
			roles?: string[];
		};
	}

	/** What the credentials provider's authorize() returns on a successful Keycloak login. */
	interface User {
		accessToken?: string;
		refreshToken?: string;
		/** Unix seconds. */
		expiresAt?: number;
	}
}

declare module "next-auth/jwt" {
	interface JWT {
		accessToken?: string;
		refreshToken?: string;
		/** Unix seconds, as returned by Keycloak. */
		expiresAt?: number;
		roles?: string[];
		error?: "RefreshAccessTokenError";
	}
}
