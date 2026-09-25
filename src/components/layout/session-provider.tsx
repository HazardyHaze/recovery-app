"use client";

import * as React from "react";
import { SessionProvider as NextAuthSessionProvider } from "next-auth/react";

/** Client boundary so the server root layout can provide next-auth's session. */
export function SessionProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextAuthSessionProvider>) {
  return <NextAuthSessionProvider {...props}>{children}</NextAuthSessionProvider>;
}
