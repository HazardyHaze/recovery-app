/**
 * API configuration: one host, one path prefix per backend service.
 *
 * Services are distinguished by path, not host — `/service-dashboard/stats`,
 * `/service-collection/list`. Keeping prefixes in this map (rather than inline
 * at each call site) means a renamed service is a one-line edit here.
 */

/** Host + app base path. Every service sits beneath this. */
export const API_BASE_URL =
	process.env.NEXT_PUBLIC_API_URL ?? "https://api.recal.my/recal1_2";

/**
 * Path prefix per backend service.
 *
 * Only `collection` is confirmed against a live endpoint; the others are
 * placeholders to be corrected as their services come online.
 */
export const SERVICE_PATHS = {
	collection: "/service-collection",
	/** Hosts the Elasticsearch-backed loan search (`/search/webjp`). */
	dashboard: "/service-dashboard",
	/** Loan origination records — application history per customer. */
	loans: "/service-loa-angkasa",
} as const;

export type ServiceName = keyof typeof SERVICE_PATHS;
