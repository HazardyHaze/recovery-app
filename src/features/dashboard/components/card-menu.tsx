import { MoreVertical, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** The "..." card menu with Share / Update / Refresh. */
export function CardMenu({
	orientation = "vertical",
}: {
	orientation?: "vertical" | "horizontal";
}) {
	const Icon = orientation === "horizontal" ? MoreHorizontal : MoreVertical;
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button size="icon-sm" variant="ghost" aria-label="More options">
						<Icon />
					</Button>
				}
			/>
			<DropdownMenuContent align="end">
				<DropdownMenuItem>Share</DropdownMenuItem>
				<DropdownMenuItem>Update</DropdownMenuItem>
				<DropdownMenuItem>Refresh</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
