import { withAuth } from "next-auth/middleware";

/** Every page needs a session; visitors without one are sent to /signin. */
export const proxy = withAuth({
	pages: {
		signIn: "/signin",
	},
});

export const config = {
	// Skip API routes, the sign-in page, Next internals, and files with an
	// extension (public assets), so they never redirect to /signin.
	matcher: ["/((?!api|signin|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
