"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
	AlertCircle,
	Loader2,
	PauseCircle,
	PlayCircle,
	RotateCcw,
	RotateCw,
	X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * One audio element for the whole page, so starting a recording stops the one
 * already playing rather than layering two calls over each other.
 *
 * The src is our `/api/recordings` route, which checks the session and
 * redirects to a short-lived signed S3 link; media elements follow that
 * redirect without needing CORS, so nothing is fetched by hand.
 *
 * Row buttons start and pause a recording; <RecordingPlayerBar /> shows the
 * loaded one with a seek slider.
 */
type PlayerState = {
	src: string | null;
	/** What the bar names the recording by, e.g. customer and call time. */
	label: string;
	status: "idle" | "loading" | "playing" | "paused" | "error";
	/** Seconds. */
	currentTime: number;
	/** Seconds; 0 until the file's metadata has loaded. */
	duration: number;
};

const EMPTY: PlayerState = {
	src: null,
	label: "",
	status: "idle",
	currentTime: 0,
	duration: 0,
};

let state: PlayerState = EMPTY;
let audio: HTMLAudioElement | null = null;
const listeners = new Set<() => void>();

function update(patch: Partial<PlayerState>) {
	state = { ...state, ...patch };
	listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

function usePlayer(): PlayerState {
	return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}

/** A finite duration, or 0 — WAVs streamed without a length report Infinity. */
function finite(seconds: number): number {
	return Number.isFinite(seconds) ? seconds : 0;
}

/** Created on first use: there is no Audio during the server render. */
function getAudio(): HTMLAudioElement {
	if (audio) return audio;
	const player = new Audio();
	player.preload = "none";

	// Every handler bails once the player has been closed, so a late event
	// can't resurrect it.
	const when = (event: string, apply: () => Partial<PlayerState> | null) =>
		player.addEventListener(event, () => {
			if (!state.src) return;
			const patch = apply();
			if (patch) update(patch);
		});

	when("playing", () => ({ status: "playing" }));
	// Swapping src pauses the outgoing recording; that must not knock the
	// incoming one out of its loading state.
	when("pause", () => (state.status === "loading" ? null : { status: "paused" }));
	when("waiting", () => ({ status: "loading" }));
	when("error", () => ({ status: "error" }));
	when("ended", () => ({ status: "paused", currentTime: finite(player.duration) }));
	when("timeupdate", () => ({ currentTime: player.currentTime }));
	when("loadedmetadata", () => ({ duration: finite(player.duration) }));
	when("durationchange", () => ({ duration: finite(player.duration) }));

	audio = player;
	return player;
}

function load(src: string, label: string) {
	const player = getAudio();
	update({ src, label, status: "loading", currentTime: 0, duration: 0 });
	// Re-assigning src also re-requests the signing route, so a retry gets a
	// fresh link rather than replaying an expired one.
	player.src = src;
	play(src);
}

function play(src: string) {
	getAudio()
		.play()
		.catch((error: unknown) => {
			// Superseded by another click before it started — not a failure.
			if (error instanceof DOMException && error.name === "AbortError") return;
			console.error("[Recording] playback failed:", error);
			if (state.src === src) update({ status: "error" });
		});
}

/** Play or pause the loaded recording; restarts from the top once it has ended. */
function togglePlayback() {
	const player = getAudio();
	if (!state.src) return;
	if (state.status === "error") return load(state.src, state.label);
	if (!player.paused) return player.pause();
	if (player.ended) player.currentTime = 0;
	play(state.src);
}

/** Row button: a new recording loads; the loaded one toggles. */
function toggle(src: string, label: string) {
	if (state.src === src) togglePlayback();
	else load(src, label);
}

function seek(seconds: number) {
	const player = getAudio();
	const max = finite(player.duration) || state.duration;
	const next = Math.min(Math.max(seconds, 0), max || seconds);
	player.currentTime = next;
	update({ currentTime: next });
}

/** Stops playback and hides the bar. */
function close() {
	if (audio) {
		audio.pause();
		// Drops the connection to the recording rather than leaving it buffered.
		audio.removeAttribute("src");
		audio.load();
	}
	update(EMPTY);
}

/** Seconds → "m:ss", or "h:mm:ss" past an hour. */
function clock(total: number): string {
	const secs = Math.floor(total);
	const h = Math.floor(secs / 3600);
	const m = Math.floor((secs % 3600) / 60);
	const s = secs % 60;
	const pad = (n: number) => String(n).padStart(2, "0");
	return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Inline play/pause for one call recording, in its table row. */
export function RecordingButton({ src, label }: { src: string; label: string }) {
	const player = usePlayer();
	const status = player.src === src ? player.status : "idle";

	const Icon =
		status === "loading"
			? Loader2
			: status === "playing"
				? PauseCircle
				: status === "error"
					? AlertCircle
					: PlayCircle;

	const title =
		status === "playing"
			? "Pause recording"
			: status === "error"
				? "Couldn't play recording — click to retry"
				: "Play recording";

	return (
		<button
			type="button"
			onClick={() => toggle(src, label)}
			title={title}
			aria-label={title}
			aria-pressed={status === "playing"}
			className={cn(
				"inline-flex items-center rounded-sm focus-visible:ring-2 focus-visible:ring-(--sidebar-accent) focus-visible:outline-none",
				// The navy accent is near-invisible on a dark surface; a lighter
				// blue in dark mode keeps the button easy to spot.
				status === "error"
					? "text-destructive"
					: "text-(--sidebar-accent) dark:text-blue-400",
			)}
		>
			<Icon
				className={cn("size-4 shrink-0", status === "loading" && "animate-spin")}
			/>
		</button>
	);
}

/**
 * Floating player for the loaded recording: play/pause, ±10s, a seek slider
 * and the elapsed and total time. Hidden until a recording is started.
 *
 * Render one alongside the table. Unmounting it stops playback, so leaving the
 * table never leaves a recording playing with no way to stop it.
 */
export function RecordingPlayerBar() {
	const player = usePlayer();

	useEffect(() => close, []);

	if (!player.src) return null;

	const { status, currentTime, duration, label } = player;
	const canSeek = duration > 0 && status !== "error";
	const PlayIcon =
		status === "loading" ? Loader2 : status === "playing" ? PauseCircle : PlayCircle;

	return (
		<Card
			role="region"
			aria-label="Recording player"
			className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-2xl flex-row items-center gap-3 px-4 py-3 shadow-lg"
		>
			<Button
				type="button"
				variant="ghost"
				size="icon"
				className="shrink-0"
				onClick={() => seek(currentTime - 10)}
				disabled={!canSeek}
				aria-label="Back 10 seconds"
				title="Back 10 seconds"
			>
				<RotateCcw />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon"
				className="shrink-0 text-(--sidebar-accent) dark:text-blue-400"
				onClick={togglePlayback}
				aria-label={status === "playing" ? "Pause" : "Play"}
				title={status === "playing" ? "Pause" : "Play"}
			>
				<PlayIcon className={cn("size-6", status === "loading" && "animate-spin")} />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon"
				className="shrink-0"
				onClick={() => seek(currentTime + 10)}
				disabled={!canSeek}
				aria-label="Forward 10 seconds"
				title="Forward 10 seconds"
			>
				<RotateCw />
			</Button>

			<div className="flex min-w-0 flex-1 flex-col gap-1">
				<p className="truncate text-xs text-muted-foreground" title={label}>
					{status === "error" ? "Couldn't play this recording." : label}
				</p>
				<div className="flex items-center gap-2">
					<span className="w-10 shrink-0 text-right text-xs tabular-nums">
						{clock(currentTime)}
					</span>
					{/* Native range: keyboard (arrows, Home/End) and screen-reader
					    support come for free. Step 0.1 so dragging feels continuous. */}
					<input
						type="range"
						min={0}
						max={duration || 0}
						step={0.1}
						value={Math.min(currentTime, duration || 0)}
						onChange={(event) => seek(Number(event.target.value))}
						disabled={!canSeek}
						aria-label="Seek recording"
						aria-valuetext={`${clock(currentTime)} of ${clock(duration)}`}
						className="h-1.5 min-w-0 flex-1 cursor-pointer accent-(--sidebar-accent) disabled:cursor-not-allowed disabled:opacity-50 dark:accent-blue-400"
					/>
					<span className="w-10 shrink-0 text-xs text-muted-foreground tabular-nums">
						{duration ? clock(duration) : "--:--"}
					</span>
				</div>
			</div>

			<Button
				type="button"
				variant="ghost"
				size="icon"
				className="shrink-0"
				onClick={close}
				aria-label="Close player"
				title="Close player"
			>
				<X />
			</Button>
		</Card>
	);
}
