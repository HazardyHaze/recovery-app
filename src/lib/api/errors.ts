/**
 * Shared error contract for every API call.
 *
 * One error type across all services so callers can branch on `status` without
 * knowing which client threw — the alternative is each endpoint inventing its
 * own `throw new Error(...)` and callers string-matching messages.
 */
export class ApiError extends Error {
	constructor(
		readonly status: number,
		message: string,
		/** Raw response body, when the server sent one. Useful for field-level validation errors. */
		readonly body?: unknown,
	) {
		super(message);
		this.name = "ApiError";
	}

	/** Session expired or missing — callers may redirect to sign-in. */
	get isUnauthorized() {
		return this.status === 401 || this.status === 403;
	}
}
