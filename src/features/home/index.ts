/**
 * Public surface of the home (accounts) feature.
 * Import from "@/features/home" — never reach into components/ directly.
 *
 * Exported as AccountsDashboard: the component is named Dashboard, which
 * collides with the dashboard feature's Dashboard. The alias keeps call sites
 * unambiguous until this feature is renamed to features/accounts/.
 */

export { Dashboard as AccountsDashboard } from "./components/dashboard";

/** Home's data and actions in the NA Cases layout — the Home (Temporary) tab. */
export { HomeTemp } from "./components/home-temp";

/**
 * The detail pane, for the standalone `/account/[entity]/[accountNo]` route.
 *
 * Public so other features can link a case to its full-page detail without
 * importing across the feature boundary — they link to the route, and `app/`
 * (which may import any feature) renders this.
 */
export { AccountDetail } from "./components/account-detail";
export { AccountDetailPage } from "./components/account-detail-page";
