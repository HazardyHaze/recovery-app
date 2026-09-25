/**
 * URL builders for routes that take parameters.
 *
 * Domain-agnostic and dependency-free, like `lib/utils.ts`: a caller passes
 * plain strings. Keeping the shape here means the route and everything linking
 * to it move together — a param renamed in `app/` is one edit, not a search
 * across every table that links there.
 */

/**
 * Playable URL for a call recording: `/api/recordings?key=...`.
 *
 * The route signs a short-lived S3 link and redirects, since the bucket is
 * private. Encoded as a query parameter because recording keys contain slashes,
 * which a path segment would split.
 */
export function recordingPath(key: string): string {
	return `/api/recordings?key=${encodeURIComponent(key)}`;
}

/** The pieces `/account/[entity]/[accountNo]` needs to render a case. */
export type AccountRouteParams = {
	/** Lending entity, e.g. "JP". */
	entity: string;
	/** Account number (D_NO). */
	accountNo: string;
	/** Customer NRIC — the detail endpoints are keyed by this plus D_NO. */
	nric: string;
	/** Collection row id, when the linking page has one. Enables writes. */
	rowId?: number | null;
	reason?: string | null;
	acctType?: string | null;
};

/**
 * Full-page account detail: `/account/JP/250-000854?nric=900101015555`.
 *
 * Entity and account number are path segments; everything else rides as query
 * parameters. The NRIC is required by the endpoints but kept out of the path so
 * the readable part of the URL is the account rather than the customer's
 * identity number.
 *
 * Every segment is encoded — account numbers are safe today, but a value
 * carrying a slash would otherwise silently become two segments.
 */
export function accountDetailPath({
	entity,
	accountNo,
	nric,
	rowId,
	reason,
	acctType,
}: AccountRouteParams): string {
	const query = new URLSearchParams();
	if (nric) query.set("nric", nric);
	// Only when known: the page treats an absent rowId as "not editable", which
	// is the right default — better than posting against a guessed id.
	if (rowId !== null && rowId !== undefined && Number.isFinite(rowId)) {
		query.set("rowId", String(rowId));
	}
	// Passed through so the header chips render immediately rather than empty
	// while the detail loads; the pane takes over once a save changes them.
	if (reason) query.set("reason", reason);
	if (acctType) query.set("acctType", acctType);

	const search = query.toString();
	const path = `/account/${encodeURIComponent(entity)}/${encodeURIComponent(accountNo)}`;

	return search ? `${path}?${search}` : path;
}
