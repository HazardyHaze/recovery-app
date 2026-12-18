/**
 * Transport layer — knows how to talk to the API, nothing about the domain.
 *
 * Deliberately free of domain types and of "use client": features import this
 * from server components, and keeping it domain-agnostic is what would let it
 * move to a shared package if features are ever split into separate apps.
 */

import { API_BASE_URL } from "@/lib/api/config";
import { ApiError } from "@/lib/api/errors";

/**
 * Every endpoint wraps its payload in `responseDetails`. Callers get the payload
 * alone — unwrapping once here keeps the envelope out of every feature's api.ts.
 */
type Envelope<T> = {
	serverStatus?: string;
	message?: string;
	responseDetails: T;
};

/**
 * Longest any call may take before it fails with a TimeoutError. Generous: the
 * slowest endpoint, list-of-cases, returns ~3,300 rows in one response.
 */
const REQUEST_TIMEOUT_MS = 30_000;

type RequestOptions = {
	/** Forwarded to fetch — use for Next.js caching (`{ revalidate: 60 }`) or `cache: "no-store"`. */
	next?: RequestInit["next"];
	cache?: RequestInit["cache"];
	headers?: Record<string, string>;
	signal?: AbortSignal;
	/**
	 * Keycloak access token. The backend rejects unauthenticated calls with 401.
	 * Server components read it via `getServerSession`; client components via
	 * `useSession`. Left out of this module deliberately — importing next-auth
	 * here would tie the transport to one auth library.
	 */
	accessToken?: string;
};

async function request<T>(
	path: string,
	method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
	body?: unknown,
	options: RequestOptions = {},
): Promise<T> {
	// FormData must not get an explicit Content-Type — the browser sets it with
	// the multipart boundary, and overriding it breaks file uploads.
	const isFormData = body instanceof FormData;

	// A full URL bypasses the shared host — for a service running elsewhere,
	// such as a local backend while an endpoint is being tested.
	const url = /^https?:\/\//.test(path) ? path : `${API_BASE_URL}${path}`;

	const response = await fetch(url, {
		method,
		headers: {
			...(isFormData ? {} : body !== undefined && { "Content-Type": "application/json" }),
			...(options.accessToken && {
				Authorization: `Bearer ${options.accessToken}`,
			}),
			...options.headers,
		},
		body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
		cache: options.cache,
		next: options.next,
		// A backend that accepts the connection and never answers would otherwise
		// hold its caller forever — and the case pane waits on several calls
		// together, so one hung request kept every section on its skeleton.
		signal: options.signal
			? AbortSignal.any([options.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)])
			: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
	});

	if (!response.ok) {
		// Error bodies may be JSON or plain text; keep whichever we get for the caller.
		const raw = await response.text().catch(() => "");
		let parsed: unknown = raw;
		try {
			parsed = raw ? JSON.parse(raw) : undefined;
		} catch {
			// leave as text
		}
		throw new ApiError(
			response.status,
			`${method} ${path} failed with ${response.status}`,
			parsed,
		);
	}

	// 204 and empty bodies are valid successes with nothing to parse.
	if (response.status === 204) return undefined as T;
	const text = await response.text();
	if (!text) return undefined as T;

	const parsed = JSON.parse(text) as Envelope<T> | T;

	// Unwrap the standard envelope. Endpoints that return a bare payload still
	// work, so this stays correct if a service ever skips the wrapper.
	if (parsed && typeof parsed === "object" && "responseDetails" in parsed) {
		return (parsed as Envelope<T>).responseDetails;
	}
	return parsed as T;
}

export const api = {
	get: <T>(path: string, options?: RequestOptions) =>
		request<T>(path, "GET", undefined, options),
	post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
		request<T>(path, "POST", body, options),
	put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
		request<T>(path, "PUT", body, options),
	patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
		request<T>(path, "PATCH", body, options),
	delete: <T>(path: string, options?: RequestOptions) =>
		request<T>(path, "DELETE", undefined, options),
};
