"use client";
import { motion } from "motion/react";

export function FloatingPaths({ position }: { position: number }) {
	const paths = Array.from({ length: 36 }, (_, i) => ({
		id: i,
		d: `M-${380 - i * 5 * position} -${189 + i * 6}C-${
			380 - i * 5 * position
		} -${189 + i * 6} -${312 - i * 5 * position} ${216 - i * 6} ${
			152 - i * 5 * position
		} ${343 - i * 6}C${616 - i * 5 * position} ${470 - i * 6} ${
			684 - i * 5 * position
		} ${875 - i * 6} ${684 - i * 5 * position} ${875 - i * 6}`,
		color: `rgba(0,0,128,${0.1 + i * 0.03})`,
		width: 0.5 + i * 0.03,
		baseOpacity: Math.min(1, 0.1 + i * 0.03),
	}));

	return (
		<div className="pointer-events-none absolute inset-0">
			<svg
				className="h-full w-full text-blue-600 dark:text-blue-400"
				fill="none"
				viewBox="0 0 696 316"
			>
				<title>Background Paths</title>
				{paths.map((path) => (
					<motion.path
						// Every keyframe list starts and ends on the same value, and `initial`
						// matches the first frame, so there is no jump on hydration or on loop.
						// Pulse strokeOpacity, not opacity: motion hands opacity to native WAAPI,
						// and 72 of those on SVG children made Chromium blink the whole page.
						// strokeOpacity is written per frame as a plain attribute instead.
						animate={{
							pathLength: [0.3, 1, 0.3],
							strokeOpacity: [
								path.baseOpacity * 0.3,
								path.baseOpacity * 0.6,
								path.baseOpacity * 0.3,
							],
							pathOffset: [0, 1, 0],
						}}
						d={path.d}
						initial={{
							pathLength: 0.3,
							strokeOpacity: path.baseOpacity * 0.3,
							pathOffset: 0,
						}}
						key={path.id}
						stroke="currentColor"
						strokeWidth={path.width}
						transition={{
							// Deterministic 20–30s spread; Math.random() here re-rolled every render.
							duration: 20 + ((path.id * 37) % 100) / 10,
							repeat: Number.POSITIVE_INFINITY,
							ease: "linear",
						}}
					/>
				))}
			</svg>
		</div>
	);
}