import { AppShell } from "@/components/layout/app-shell";

/**
 * Every signed-in page shares this layout, so the sidebar and header stay put
 * between clicks — Next keeps a layout mounted while its pages change — and
 * only the content area below swaps, through loading.tsx while the next page's
 * data loads. The "(app)" folder groups the routes without adding to the URL.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
	return <AppShell>{children}</AppShell>;
}
