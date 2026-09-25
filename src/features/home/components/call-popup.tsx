"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Grid3x3, PhoneOff, Loader2 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
	getCollectionDialer,
	waitForCollectionDialer,
	type DialerStatus,
} from "@/lib/dialer";
import { initials } from "@/features/home/data";

type CallState = "connecting" | "in-call" | "ended";

/** Maps the dialer's pushed status onto the three states the UI shows. */
function toCallState(status: DialerStatus): CallState {
	switch (status) {
		case "in_progress":
			return "in-call";
		case "completed":
		case "failed":
		case "disconnected":
			return "ended";
		default:
			return "connecting";
	}
}

/** Seconds → "05:42", or "1:02:11" once past an hour. */
function formatDuration(totalSeconds: number): string {
	const hrs = Math.floor(totalSeconds / 3600);
	const mins = Math.floor((totalSeconds % 3600) / 60);
	const secs = totalSeconds % 60;
	const pad = (n: number) => String(n).padStart(2, "0");
	return hrs > 0
		? `${hrs}:${pad(mins)}:${pad(secs)}`
		: `${pad(mins)}:${pad(secs)}`;
}

const STATUS_LABEL: Record<CallState, string> = {
	connecting: "Connecting…",
	"in-call": "In call",
	ended: "Call ended",
};

/** Keypad layout, row by row, as on a phone. */
const DTMF_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];
const DTMF_KEY_PATTERN = /^[0-9*#]$/;

/** True when a keystroke is meant for a text field, not the keypad. */
function isTypingTarget(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	return (
		target.isContentEditable ||
		target.tagName === "INPUT" ||
		target.tagName === "TEXTAREA" ||
		target.tagName === "SELECT"
	);
}

type CallPopupProps = {
	open: boolean;
	phoneNumber: string;
	contactName: string;
	/** Officer placing the call — the signed-in user's email. */
	officerId: string;
	/** Customer's id in our system; sent as customer_id. */
	customerId: string;
	onClose: () => void;
};

/**
 * Floating call panel driven by the vendor CollectionDialer.
 *
 * The vendor script owns JsSIP/WebRTC/audio entirely — this only places the
 * call, hangs up, and renders whatever status the script pushes back.
 */
export function CallPopup({
	open,
	phoneNumber,
	contactName,
	officerId,
	customerId,
	onClose,
}: CallPopupProps) {
	const [callState, setCallState] = useState<CallState>("connecting");
	const [seconds, setSeconds] = useState(0);
	const [error, setError] = useState<string | null>(null);
	const [keypadOpen, setKeypadOpen] = useState(false);
	// Digits sent so far, shown so the officer can see what the IVR received.
	const [sentDigits, setSentDigits] = useState("");

	// Guards against re-dialling if the effect re-runs while the popup is open.
	const startedRef = useRef(false);

	// The call's details captured at mount, rather than tracked as effect deps:
	// a parent re-render must not re-run the effect, because doing so tore down
	// the status subscription mid-call. Safe to freeze because the component is
	// keyed per call, so a different number mounts a fresh popup.
	const callRef = useRef({ officerId, customerId, phoneNumber, contactName });

	// Place the call once per open.
	//
	// Depends on `open` alone. It previously also depended on the four call
	// fields, so any parent re-render re-ran it — the cleanup then flipped
	// `cancelled`, permanently silencing the status callback while `startedRef`
	// blocked re-subscribing, and the popup sat on "Connecting…" for the whole
	// call. The component is keyed per call, so it unmounts between calls and
	// the refs start fresh.
	useEffect(() => {
		if (!open || startedRef.current) return;
		const call = callRef.current;
		if (!call.phoneNumber) return;
		startedRef.current = true;

		(async () => {
			try {
				const dialer = await waitForCollectionDialer();

				// Subscribed before dialling: `dialer.call()` does not resolve until
				// the call is already ringing, so a subscription made afterwards
				// misses "connecting" and "ringing".
				dialer.onStatusChange((status) => {
					setCallState(toCallState(status));
					if (status === "failed") setError("Call failed.");
				});

				await dialer.call(
					call.officerId,
					call.customerId,
					call.phoneNumber,
					call.contactName,
				);
			} catch (err) {
				console.error("[CallPopup] call failed:", err);
				// The dialer script not loading is a distinct failure with its own
				// cause, so it gets its own message.
				const scriptMissing =
					err instanceof Error && err.message.includes("did not load");
				setError(
					scriptMissing
						? "The dialer didn't load. Your account may not have a collector role."
						: "Couldn't start the call. Please try again.",
				);
				setCallState("ended");
			}
		})();
	}, [open]);

	// Stopwatch, ticking locally while connected.
	useEffect(() => {
		if (callState !== "in-call") return;
		const id = setInterval(() => setSeconds((s) => s + 1), 1000);
		return () => clearInterval(id);
	}, [callState]);

	// Let "Call ended" register before the panel disappears.
	useEffect(() => {
		if (callState !== "ended") return;
		const id = setTimeout(onClose, 1200);
		return () => clearTimeout(id);
	}, [callState, onClose]);

	// DTMF only makes sense on a connected call.
	const sendDigit = useCallback(
		(digit: string) => {
			if (callState !== "in-call") return;
			try {
				getCollectionDialer()?.sendDTMF(digit);
				setSentDigits((d) => d + digit);
			} catch (err) {
				console.error("[CallPopup] sendDTMF failed:", err);
			}
		},
		[callState],
	);

	// Physical keyboard: 0-9, * and # send tones while connected, unless the
	// officer is typing into a field elsewhere on the page.
	useEffect(() => {
		if (!open || callState !== "in-call") return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
			if (!DTMF_KEY_PATTERN.test(e.key) || isTypingTarget(e.target)) return;
			sendDigit(e.key);
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, [open, callState, sendDigit]);

	if (!open) return null;

	const handleEndCall = () => {
		setCallState("ended");
		getCollectionDialer()
			?.hangup()
			.catch((err) => console.error("[CallPopup] hangup failed:", err));
	};

	return (
		<Card
			role="dialog"
			aria-label={`Call with ${contactName}`}
			className="fixed right-6 bottom-6 z-50 w-80 gap-0 p-4 shadow-lg"
		>
			<div className="flex items-start gap-3">
				<Avatar className="size-11">
					<AvatarFallback>{initials(contactName)}</AvatarFallback>
				</Avatar>
				<div className="min-w-0 flex-1">
					<p className="truncate text-sm font-semibold">{contactName}</p>
					<p className="text-xs text-muted-foreground tabular-nums">
						{phoneNumber}
					</p>
					<p
						className={cn(
							"mt-1 flex items-center gap-1.5 text-xs font-medium",
							callState === "in-call"
								? "text-emerald-600 dark:text-emerald-400"
								: "text-muted-foreground",
						)}
					>
						{callState === "connecting" ? (
							<Loader2 className="size-3 animate-spin" />
						) : null}
						{STATUS_LABEL[callState]}
						{callState === "in-call" ? (
							<span className="tabular-nums">· {formatDuration(seconds)}</span>
						) : null}
					</p>
				</div>
			</div>

			{error ? (
				<p className="mt-3 rounded-md bg-destructive/10 px-2 py-1.5 text-xs text-destructive">
					{error}
				</p>
			) : null}

			{keypadOpen && callState === "in-call" ? (
				<div className="mt-4">
					<p
						aria-live="polite"
						className="mb-2 h-6 truncate text-center font-mono text-lg tracking-widest tabular-nums"
					>
						{sentDigits}
					</p>
					<div className="numpad grid grid-cols-3 gap-2">
						{DTMF_KEYS.map((digit) => (
							<Button
								key={digit}
								type="button"
								variant="outline"
								className="h-10 text-base font-semibold"
								data-digit={digit}
								onClick={() => sendDigit(digit)}
							>
								{digit}
							</Button>
						))}
					</div>
				</div>
			) : null}

			<div className="mt-4 flex gap-2">
				<Button
					type="button"
					variant={keypadOpen ? "secondary" : "outline"}
					size="sm"
					onClick={() => setKeypadOpen((o) => !o)}
					disabled={callState !== "in-call"}
					aria-pressed={keypadOpen}
					aria-label={keypadOpen ? "Hide keypad" : "Show keypad"}
				>
					<Grid3x3 />
					Keypad
				</Button>
				<Button
					variant="destructive"
					size="sm"
					className="flex-1"
					onClick={handleEndCall}
					disabled={callState === "ended"}
				>
					<PhoneOff />
					End Call
				</Button>
			</div>
		</Card>
	);
}
