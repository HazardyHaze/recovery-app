import { cache } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

/**
 * The signed-in session, read once per request.
 *
 * The layout and the page both need it, and `getServerSession` decodes the
 * cookie and runs the jwt callback each time it's called — near token expiry
 * that callback refreshes against Keycloak, so two calls could mean two
 * refreshes. React's `cache` shares the first result for the rest of the
 * request. Use this rather than calling `getServerSession` directly in server
 * components.
 */
export const getSession = cache(() => getServerSession(authOptions));
