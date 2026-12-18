/**
 * A minimal, dependency-free .xlsx writer for list exports.
 *
 * One sheet, a bold header row, text and money columns, and an optional
 * TOTAL row. Text cells are written as strings, so IC numbers, account numbers
 * and phone numbers keep their leading zeros and dashes — which CSV loses the
 * moment Excel opens it. Money cells are real numbers formatted "RM #,##0.00",
 * so they still sort and sum in Excel.
 *
 * An .xlsx file is a zip of a few XML parts; this writes them uncompressed
 * ("stored"), which every spreadsheet app reads and keeps the code small. Fine
 * for list sizes here (a few thousand rows).
 */

export type XlsxColumn = {
	header: string;
	/** "money" cells are numbers in RM format, and are totalled. */
	kind: "text" | "money";
	/** Column width in characters. */
	width?: number;
};

export type XlsxCell = string | number | null | undefined;

const encoder = new TextEncoder();

function escapeXml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		// Control characters other than tab / newline aren't allowed in XML 1.0.
		.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

/** 0 → "A", 25 → "Z", 26 → "AA". */
function columnName(index: number): string {
	let name = "";
	for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
		name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
	}
	return name;
}

// Style indexes into styles.xml's cellXfs, below.
const STYLE_TEXT = 0;
const STYLE_HEADER = 1;
const STYLE_MONEY = 2;
const STYLE_TOTAL_LABEL = 3;
const STYLE_TOTAL_MONEY = 4;

function textCell(ref: string, value: string, style: number): string {
	return `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

function numberCell(ref: string, value: number, style: number): string {
	return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
}

function sheetXml(columns: XlsxColumn[], rows: XlsxCell[][], withTotals: boolean): string {
	const cols = columns
		.map((column, i) => {
			const width = column.width ?? Math.min(Math.max(column.header.length + 4, 12), 50);
			return `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`;
		})
		.join("");

	const lines: string[] = [];
	lines.push(
		`<row r="1">${columns.map((c, i) => textCell(`${columnName(i)}1`, c.header, STYLE_HEADER)).join("")}</row>`,
	);

	const totals = columns.map(() => 0);
	rows.forEach((row, r) => {
		const rowNumber = r + 2;
		const cells = columns.map((column, c) => {
			const ref = `${columnName(c)}${rowNumber}`;
			const value = row[c];
			if (value === null || value === undefined || value === "") return "";
			if (column.kind === "money") {
				const amount = typeof value === "number" ? value : Number(value);
				if (!Number.isFinite(amount)) return textCell(ref, String(value), STYLE_TEXT);
				totals[c] += amount;
				return numberCell(ref, amount, STYLE_MONEY);
			}
			return textCell(ref, String(value), STYLE_TEXT);
		});
		lines.push(`<row r="${rowNumber}">${cells.join("")}</row>`);
	});

	if (withTotals && columns.some((column) => column.kind === "money")) {
		const rowNumber = rows.length + 2;
		const cells = columns.map((column, c) => {
			const ref = `${columnName(c)}${rowNumber}`;
			if (column.kind === "money") {
				return numberCell(ref, Math.round(totals[c] * 100) / 100, STYLE_TOTAL_MONEY);
			}
			return c === 0 ? textCell(ref, "TOTAL", STYLE_TOTAL_LABEL) : "";
		});
		lines.push(`<row r="${rowNumber}">${cells.join("")}</row>`);
	}

	return (
		'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
		'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
		// The header row stays in view while scrolling.
		'<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
		`<cols>${cols}</cols>` +
		`<sheetData>${lines.join("")}</sheetData>` +
		"</worksheet>"
	);
}

const STYLES =
	'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
	'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
	'<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;RM&quot; #,##0.00"/></numFmts>' +
	'<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
	'<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
	'<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
	'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
	'<cellXfs count="5">' +
	'<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' + // text
	'<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' + // header
	'<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' + // money
	'<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' + // TOTAL label
	'<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' + // total
	"</cellXfs>" +
	'<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
	"</styleSheet>";

function packageParts(sheetName: string, sheet: string): [string, string][] {
	// Sheet names: at most 31 characters, none of : \ / ? * [ ].
	const name = escapeXml(sheetName.replace(/[:\\/?*[\]]/g, " ").slice(0, 31) || "Sheet1");
	return [
		[
			"[Content_Types].xml",
			'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
				'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
				'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
				'<Default Extension="xml" ContentType="application/xml"/>' +
				'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
				'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
				'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
				"</Types>",
		],
		[
			"_rels/.rels",
			'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
				'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
				'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
				"</Relationships>",
		],
		[
			"xl/workbook.xml",
			'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
				'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
				`<sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets>` +
				"</workbook>",
		],
		[
			"xl/_rels/workbook.xml.rels",
			'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
				'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
				'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
				'<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
				"</Relationships>",
		],
		["xl/styles.xml", STYLES],
		["xl/worksheets/sheet1.xml", sheet],
	];
}

// --- zip (stored, no compression) -------------------------------------------

const CRC_TABLE = (() => {
	const table = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		table[n] = c >>> 0;
	}
	return table;
})();

function crc32(bytes: Uint8Array): number {
	let crc = 0xffffffff;
	for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
	return (crc ^ 0xffffffff) >>> 0;
}

function zip(files: [string, Uint8Array][], date: Date): Uint8Array {
	// MS-DOS date/time, as zip headers keep it.
	const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
	const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();

	const chunks: Uint8Array[] = [];
	const central: Uint8Array[] = [];
	let offset = 0;

	for (const [name, data] of files) {
		const nameBytes = encoder.encode(name);
		const crc = crc32(data);

		const local = new DataView(new ArrayBuffer(30));
		local.setUint32(0, 0x04034b50, true);
		local.setUint16(4, 20, true); // version needed
		local.setUint16(6, 0x0800, true); // UTF-8 names
		local.setUint16(8, 0, true); // stored
		local.setUint16(10, time, true);
		local.setUint16(12, day, true);
		local.setUint32(14, crc, true);
		local.setUint32(18, data.length, true);
		local.setUint32(22, data.length, true);
		local.setUint16(26, nameBytes.length, true);
		local.setUint16(28, 0, true);
		chunks.push(new Uint8Array(local.buffer), nameBytes, data);

		const entry = new DataView(new ArrayBuffer(46));
		entry.setUint32(0, 0x02014b50, true);
		entry.setUint16(4, 20, true); // version made by
		entry.setUint16(6, 20, true); // version needed
		entry.setUint16(8, 0x0800, true);
		entry.setUint16(10, 0, true);
		entry.setUint16(12, time, true);
		entry.setUint16(14, day, true);
		entry.setUint32(16, crc, true);
		entry.setUint32(20, data.length, true);
		entry.setUint32(24, data.length, true);
		entry.setUint16(28, nameBytes.length, true);
		entry.setUint32(42, offset, true);
		central.push(new Uint8Array(entry.buffer), nameBytes);

		offset += 30 + nameBytes.length + data.length;
	}

	const centralSize = central.reduce((sum, part) => sum + part.length, 0);
	const end = new DataView(new ArrayBuffer(22));
	end.setUint32(0, 0x06054b50, true);
	end.setUint16(8, files.length, true);
	end.setUint16(10, files.length, true);
	end.setUint32(12, centralSize, true);
	end.setUint32(16, offset, true);

	const parts = [...chunks, ...central, new Uint8Array(end.buffer)];
	const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
	let at = 0;
	for (const part of parts) {
		out.set(part, at);
		at += part.length;
	}
	return out;
}

/** The .xlsx file's bytes: one sheet, header row, rows, and a TOTAL row when asked. */
export function buildXlsx(options: {
	sheetName: string;
	columns: XlsxColumn[];
	rows: XlsxCell[][];
	totals?: boolean;
	date?: Date;
}): Uint8Array {
	const sheet = sheetXml(options.columns, options.rows, options.totals ?? false);
	const parts = packageParts(options.sheetName, sheet).map(
		([name, xml]) => [name, encoder.encode(xml)] as [string, Uint8Array],
	);
	return zip(parts, options.date ?? new Date());
}

/** Saves bytes as a file through the browser's download. */
export function downloadFile(bytes: Uint8Array, fileName: string, type: string): void {
	const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
	const link = document.createElement("a");
	link.href = url;
	link.download = fileName;
	document.body.appendChild(link);
	link.click();
	link.remove();
	// Revoked after the click has been handled, so the download has its URL.
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
