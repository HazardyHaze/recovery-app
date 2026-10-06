import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/**
 * Avatar tints, picked by hashing the officer id so one collector keeps the
 * same colour on every row, page and table — the Assign Case dropdown, Home
 * (Temporary), NA Cases and Unassigned Case all read from here.
 */
const TONES = [
	{ bg: "bg-blue-500/15", text: "text-blue-600 dark:text-blue-400" },
	{ bg: "bg-emerald-500/15", text: "text-emerald-600 dark:text-emerald-400" },
	{ bg: "bg-amber-500/15", text: "text-amber-600 dark:text-amber-400" },
	{ bg: "bg-violet-500/15", text: "text-violet-600 dark:text-violet-400" },
	{ bg: "bg-rose-500/15", text: "text-rose-600 dark:text-rose-400" },
	{ bg: "bg-cyan-500/15", text: "text-cyan-600 dark:text-cyan-400" },
];

/**
 * Fixed colours for named collectors, overriding the automatic pick — for when
 * two collectors' ids land on the same colour. Matched on a word in the name,
 * case-insensitively, since every badge and coloured name has the name to hand
 * while the id format differs between the case lists and the call log.
 *
 * Uses tones outside TONES, so no automatically coloured collector can share
 * them.
 */
const NAME_TONES: { match: string; tone: (typeof TONES)[number] }[] = [
	// Was blue, the same as NUR SHAHIRA.
	{
		match: "HAZLIYANA",
		tone: { bg: "bg-lime-500/15", text: "text-lime-600 dark:text-lime-400" },
	},
];

/**
 * Picks an officer's tone — stable, so a collector is always one colour.
 *
 * A name in NAME_TONES gets its fixed colour. Otherwise it's keyed by the part
 * of the id before any "@", lowercased: the call log records the officer as
 * their login email while the case lists use the collection id, and both must
 * land on the same colour.
 */
function toneOf(id: string, name?: string | null) {
	const upperName = name?.toUpperCase() ?? "";
	const fixed = NAME_TONES.find((entry) => upperName.includes(entry.match));
	if (fixed) return fixed.tone;

	const key = id.trim().split("@")[0].toLowerCase();
	let hash = 0;
	for (let i = 0; i < key.length; i++) {
		hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
	}
	return TONES[hash % TONES.length];
}

/** Background and text classes for an officer's badge. */
export function collectorTone(id: string, name?: string | null): string {
	const tone = toneOf(id, name);
	return `${tone.bg} ${tone.text}`;
}

/**
 * Just the text colour, for an officer's name shown without a badge — e.g.
 * the Calls per Officer card — in the same colour as their badge elsewhere.
 * Empty for a blank id, leaving the text its default colour.
 */
export function collectorTextTone(id: string, name?: string | null): string {
	return id.trim() ? toneOf(id, name).text : "";
}

/** "NOR ATIQAH BINTI ISHAK" → "NA". */
function initialsOf(name: string): string {
	const parts = name.trim().split(/\s+/);
	return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase();
}

/**
 * A collector's initials in their colour, so an admin scanning a list can see
 * whose case each row is. A case with no collector shows a dashed "?".
 *
 * Hover shows the collector's name, so the badge also works on its own beside
 * a customer's name.
 */
export function CollectorAvatar({
	id,
	name,
	className,
}: {
	/** Officer id — what the colour is keyed by. "" for an unassigned case. */
	id: string;
	/** Display name, for the initials and the tooltip; falls back to the id. */
	name?: string | null;
	className?: string;
}) {
	const officerId = id.trim();
	const label = name?.trim() || officerId;

	if (!officerId) {
		return (
			<Avatar
				className={cn("size-5 shrink-0", className)}
				title="Unassigned"
				aria-label="Unassigned"
			>
				<AvatarFallback className="border border-dashed border-muted-foreground/40 bg-transparent text-[0.625rem] text-muted-foreground">
					?
				</AvatarFallback>
			</Avatar>
		);
	}

	return (
		<Avatar
			className={cn("size-5 shrink-0", className)}
			title={label}
			aria-label={`Collector: ${label}`}
		>
			<AvatarFallback
				className={cn(
					"text-[0.625rem] font-semibold",
					collectorTone(officerId, label),
				)}
			>
				{initialsOf(label) || "?"}
			</AvatarFallback>
		</Avatar>
	);
}
