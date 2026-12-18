import type { DefaultSession } from "next-auth";

declare module "next-auth" {
	interface Session {
		accessToken?: string;
		user: DefaultSession["user"] & {
			roles?: string[];
		};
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
