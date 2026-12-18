"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { buildXlsx, downloadFile, XLSX_TYPE, type XlsxCell } from "@/lib/xlsx";

/** One exported column: its header and how its cells are written. */
export type ExportColumn = {
	key: string;
	label: string;
	/** "money" cells are numbers in RM format, and are totalled. */
	kind?: "text" | "money";
	/** Width in characters. */
	width?: number;
};

type ExportButtonProps<T> = {
	/** The columns on screen, in order — what the file's columns follow. */
	columns: ExportColumn[];
	/** Every row matching the search and filters, in the table's order. */
	rows: T[];
	/** The rows on the current page. */
	pageRows: T[];
	/** A cell's value for a column key — text, or a number for money. */
	value: (row: T, key: string) => XlsxCell;
	/** File name without extension or date, e.g. "Assign Case JP". */
	fileName: string;
	className?: string;
};

/** "2026-11-27", the viewer's date, for the file name. */
function today(): string {
	const now = new Date();
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Exports a list as an Excel (.xlsx) file: the columns on screen, in their
 * order, over either every row matching the current search and filters (all
 * pages, in the table's sort) or just the page in view. Money columns stay
 * numbers and get a TOTAL row; IC, account and phone numbers stay text.
 */
export function ExportButton<T>({
	columns,
	rows,
	pageRows,
	value,
	fileName,
	className,
}: ExportButtonProps<T>) {
	const save = (which: T[], suffix: string) => {
		const bytes = buildXlsx({
			sheetName: fileName,
			columns: columns.map((column) => ({
				header: column.label,
				kind: column.kind ?? "text",
				width: column.width,
			})),
			rows: which.map((row) => columns.map((column) => value(row, column.key))),
			totals: true,
		});
		const safeName = fileName.replace(/[\\/:*?"<>|]+/g, " ").trim();
		downloadFile(bytes, `${safeName} ${today()}${suffix}.xlsx`, XLSX_TYPE);
	};

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button size="sm" variant="outline" className={className} disabled={rows.length === 0}>
						<Download />
						Export
					</Button>
				}
			/>
			<DropdownMenuContent align="end" className="w-56">
				<DropdownMenuItem onClick={() => save(rows, "")}>
					All matching rows ({rows.length.toLocaleString()})
				</DropdownMenuItem>
				<DropdownMenuItem onClick={() => save(pageRows, " (page)")}>
					This page only ({pageRows.length.toLocaleString()})
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
