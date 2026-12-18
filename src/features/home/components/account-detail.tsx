"use client";

import * as React from "react";
import { useState } from "react";
import { useSession } from "next-auth/react";
import {
	Phone,
	Mail,
	MapPin,
	Plus,
	PhoneCall,
	HandCoins,
	Banknote,
	StickyNote,
	Flag,
	User,
	X,
	Check,
	Loader2,
	type LucideIcon,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
	formatRM,
	formatUpdatedAt,
	initials,
	type Account,
	type AccountSummaryRow,
	type AmortisationRowLive,
	type ActivityKind,
	type CaseClassificationOptions,
	type CaseKey,
	type NumberRemarks,
	type CaseDetail,
	type CaseFigures,
	type CustomerInfoSection,
	type DetailField,
	type LoanApplicationRow,
	type LoanDetailSectionData,
	type LoanOverviewEntry,
	type LoanStatus,
	type Settlement,
	type LoanOverviewRow,
} from "@/features/home/data";
import { EmptyState } from "@/components/ui/empty-state";
import { useAmortisation } from "@/features/home/use-amortisation";
import { useCaseRemarks } from "@/features/home/use-case-remarks";
import { CallPopup } from "@/features/home/components/call-popup";
import { CallNumberPicker } from "@/features/home/components/call-number-picker";
import { ClassificationChip } from "@/features/home/components/classification-chip";
import { saveCaseClassification } from "@/features/home/api";
import { AddUpdateDrawer } from "@/features/home/components/add-update-drawer";
import { CustomerCallLogs } from "@/features/home/components/customer-call-logs";

const TABS = [
	"Overview",
	"Application History",
	"Loan Overview",
	"Customer Info",
	"Call Logs",
];

/** Icon per activity kind, for the Updates & Activity timeline. */
const ACTIVITY_ICONS: Record<ActivityKind, LucideIcon> = {
	call: PhoneCall,
	promise: HandCoins,
	payment: Banknote,
	note: StickyNote,
	remark: Flag,
};

/** Matching tint for each kind's icon chip. */
const ACTIVITY_TONES: Record<ActivityKind, string> = {
	call: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
	promise: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
	payment: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
	note: "bg-muted text-muted-foreground",
	remark: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
};

const LOAN_STATUS_STYLES: Record<LoanStatus, string> = {
	DISBURSED:
		"border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
	APPROVED:
		"border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400",
	PENDING:
		"border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
	REJECTED:
		"border-destructive/30 bg-destructive/10 text-destructive",
};

/**
 * Application History from the live loan list.
 *
 * Keyed by NRIC, so it spans every loan the customer holds — not just the
 * selected case. The mock table has a Submission Date column the endpoint
 * doesn't return, so this one starts at the disbursement date.
 */
function LoanApplicationsTable({ rows }: { rows: LoanApplicationRow[] }) {
	if (rows.length === 0) {
		return (
			<EmptyState
				variant="boxed"
				message="No loan applications found for this customer."
			/>
		);
	}

	return (
		<div className="overflow-x-auto rounded-lg border">
			<Table className="w-full table-fixed">
				<TableHeader>
					{/* No "Loan No" column: keyId is identical to referralCode on every
					    row in this dataset, so it would just repeat the date. */}
					<TableRow>
						<TableHead className="w-[16%] pl-4">Date</TableHead>
						<TableHead className="w-[18%] pr-6 text-right">
							Loan Amount
						</TableHead>
						<TableHead className="w-[16%]">Status</TableHead>
						<TableHead className="w-[10%]">Entity</TableHead>
						<TableHead className="w-[17%]">IC</TableHead>
						<TableHead className="w-[23%] pr-4">Name</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.map((row) => (
						<TableRow key={row.id}>
							<TableCell className="pl-4 tabular-nums">{row.date}</TableCell>
							<TableCell className="pr-6 text-right tabular-nums">
								{formatRM(row.amount)}
							</TableCell>
							<TableCell>
								<Badge
									variant="secondary"
									className={LOAN_STATUS_STYLES[row.status as LoanStatus] ?? ""}
								>
									{row.status || "—"}
								</Badge>
							</TableCell>
							<TableCell>{row.entity}</TableCell>
							<TableCell className="tabular-nums">{row.nric}</TableCell>
							<TableCell className="truncate pr-4">{row.name}</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}

function LiveLoanDetailSections({
	sections,
}: {
	sections: LoanDetailSectionData;
}) {
	const blocks: { title: string; fields: DetailField[]; tone?: "emerald" }[] = [
		{ title: "Request Info", fields: sections.requestInfo },
		{
			title: "Eligible / Approved Loan Details",
			fields: sections.approvedLoan,
			tone: "emerald",
		},
		{ title: "Borrower Detail", fields: sections.borrower },
		{ title: "Employment Detail", fields: sections.employment },
	];

	return (
		<div className="space-y-4">
			{blocks.map((block) => (
				<div key={block.title} className="overflow-hidden rounded-lg border">
					<div
						className={cn(
							"border-b px-4 py-2 text-sm font-semibold",
							block.tone === "emerald"
								? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
								: "bg-muted"
						)}
					>
						{block.title}
					</div>
					<dl className="grid grid-cols-1 gap-x-6 gap-y-3 p-4 sm:grid-cols-2">
						{block.fields.map((field) => (
							<div
								key={field.label}
								// Addresses run long; give them the full row.
								className={cn(
									field.label.includes("Address") && "sm:col-span-2"
								)}
							>
								<dt className="text-xs text-muted-foreground">{field.label}</dt>
								<dd className="mt-0.5 text-sm font-medium">{field.value}</dd>
							</div>
						))}
					</dl>
				</div>
			))}
		</div>
	);
}

function LiveAmortisationPanel({
	loan,
	rows,
	isLoading,
	customerName,
	customerNric,
	onClose,
}: {
	loan: LoanOverviewEntry;
	rows: AmortisationRowLive[];
	isLoading: boolean;
	customerName: string;
	customerNric: string;
	onClose: () => void;
}) {
	// Total interest isn't returned as a field — it's the last row's running
	// total, so it only exists once the schedule has loaded.
	const totalInterest = rows.length
		? rows[rows.length - 1].cumulativeInterest
		: null;
	const monthlyInstallment = rows[0]?.monthlyInstallment ?? null;

	const summary = [
		{ label: "Loan Source", value: loan.entity || "—" },
		{ label: "DNo", value: loan.dno },
		{
			label: "Total Interest",
			value: totalInterest === null ? "—" : formatRM(totalInterest),
		},
		{ label: "Customer Name", value: customerName || "—" },
		{ label: "Loan Amount", value: formatRM(loan.loanAmount) },
		{
			label: "Monthly Installment",
			value:
				monthlyInstallment === null ? "—" : formatRM(monthlyInstallment),
		},
		{ label: "NRIC No", value: customerNric || "—" },
		{
			label: "Tenure",
			value: loan.tenure === null ? "—" : `${loan.tenure} months`,
		},
		{ label: "End Date", value: loan.endDate || "—" },
	];

	return (
		<div className="overflow-hidden rounded-lg border">
			<div className="flex items-center justify-between gap-2 border-b bg-muted px-4 py-2.5">
				<h4 className="text-sm font-semibold">Loan Amortisation Schedule</h4>
				<Button size="xs" variant="outline" onClick={onClose}>
					<X />
					Close
				</Button>
			</div>

			<div className="p-4">
				<dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
					{summary.map((row) => (
						<div key={row.label}>
							<dt className="text-xs text-muted-foreground">{row.label}</dt>
							<dd className="mt-0.5 text-sm font-medium">{row.value}</dd>
						</div>
					))}
				</dl>

				<Separator className="my-4" />

				<div className="mb-2 flex items-center justify-between gap-2">
					<h5 className="text-sm font-semibold">Details</h5>
					{rows.length > 0 ? (
						<Badge variant="secondary">{rows.length} Installments</Badge>
					) : null}
				</div>

				{isLoading ? (
					<p className="text-sm text-muted-foreground">Loading schedule…</p>
				) : rows.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						No schedule found for this loan.
					</p>
				) : (
					// 120 rows for a 10-year loan — cap the height and scroll.
					<div className="max-h-96 overflow-auto rounded-lg border">
					<Table>
						<TableHeader className="sticky top-0 bg-background">
							<TableRow>
								<TableHead className="pl-4">No</TableHead>
								<TableHead>Date</TableHead>
								<TableHead className="text-right">Opening Principal</TableHead>
								<TableHead className="text-right">Installment</TableHead>
								<TableHead className="text-right">Interest</TableHead>
								<TableHead className="text-right">Principal</TableHead>
								<TableHead className="text-right">Closing Principal</TableHead>
								<TableHead className="pr-4 text-right">
									Cumulative Interest
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map((row) => (
								<TableRow key={row.no}>
									<TableCell className="pl-4 tabular-nums">{row.no}</TableCell>
									<TableCell className="whitespace-nowrap">
										{row.date || "—"}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatRM(row.openingPrincipal)}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatRM(row.monthlyInstallment)}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatRM(row.interest)}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatRM(row.principal)}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatRM(row.closingPrincipal)}
									</TableCell>
									<TableCell className="pr-4 text-right tabular-nums">
										{formatRM(row.cumulativeInterest)}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
					</div>
				)}
			</div>
		</div>
	);
}

function LiveLoanOverview({
	loans,
	customerName,
	customerNric,
}: {
	loans: LoanOverviewEntry[];
	customerName: string;
	customerNric: string;
}) {
	const [openDno, setOpenDno] = useState<string | null>(null);
	const openLoan = loans.find((loan) => loan.dno === openDno) ?? null;
	const { rows: schedule, isLoading: scheduleLoading } = useAmortisation(
		openLoan?.dno,
		openLoan?.blCode,
	);

	// Group by lending entity — the "JP" banner row in the design.
	const groups = loans.reduce<Record<string, LoanOverviewEntry[]>>(
		(acc, loan) => {
			(acc[loan.entity || "Unknown"] ??= []).push(loan);
			return acc;
		},
		{}
	);

	if (loans.length === 0) {
		return (
			<EmptyState
				variant="boxed"
				message="No loans found for this customer."
			/>
		);
	}

	return (
		<div className="space-y-4">
		<div className="overflow-x-auto rounded-lg border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead className="pl-4">DNo</TableHead>
						<TableHead>Loan No</TableHead>
						<TableHead>BL Code</TableHead>
						<TableHead className="text-right">Loan Amount (RM)</TableHead>
						<TableHead>Disbursed Date</TableHead>
						<TableHead>Start Date</TableHead>
						<TableHead>End Date</TableHead>
						<TableHead className="text-right">Tenure</TableHead>
						<TableHead className="text-right">
							Total Manual Payment (OR)
						</TableHead>
						<TableHead className="pr-4">Loan Status</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{Object.entries(groups).map(([entity, entityLoans]) => (
						<React.Fragment key={entity}>
							<TableRow className="bg-(--sidebar-accent) hover:bg-(--sidebar-accent)">
								<TableCell
									colSpan={10}
									className="py-2 text-center text-sm font-semibold text-(--sidebar-accent-foreground)"
								>
									{entity}
								</TableCell>
							</TableRow>
							{entityLoans.map((loan) => (
								<TableRow key={loan.dno}>
									<TableCell className="pl-4">
										<button
											type="button"
											onClick={() =>
												setOpenDno((current) =>
													current === loan.dno ? null : loan.dno,
												)
											}
											className={cn(
												"font-medium tabular-nums text-primary underline-offset-4 hover:underline",
												openDno === loan.dno && "underline"
											)}
											aria-expanded={openDno === loan.dno}
										>
											{loan.dno}
										</button>
									</TableCell>
									<TableCell className="tabular-nums">{loan.loanNo}</TableCell>
									<TableCell>{loan.blCode}</TableCell>
									<TableCell className="text-right tabular-nums">
										{loan.loanAmount.toLocaleString("en-MY", {
											minimumFractionDigits: 2,
											maximumFractionDigits: 2,
										})}
									</TableCell>
									<TableCell className="whitespace-nowrap">
										{loan.disbursedDate || "—"}
									</TableCell>
									<TableCell className="whitespace-nowrap">
										{loan.startDate || "—"}
									</TableCell>
									<TableCell className="whitespace-nowrap">
										{loan.endDate || "—"}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{loan.tenure ?? "—"}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{loan.totalManualPayment === null
											? "—"
											: formatRM(loan.totalManualPayment)}
									</TableCell>
									<TableCell className="pr-4 whitespace-nowrap text-muted-foreground">
										{loan.status || "—"}
									</TableCell>
								</TableRow>
							))}
						</React.Fragment>
					))}
				</TableBody>
			</Table>
		</div>

			{openLoan ? (
				<LiveAmortisationPanel
					loan={openLoan}
					rows={schedule}
					isLoading={scheduleLoading}
					customerName={customerName}
					customerNric={customerNric}
					onClose={() => setOpenDno(null)}
				/>
			) : null}
		</div>
	);
}

function TableSkeleton({
	rows = 5,
	columns = 6,
}: {
	rows?: number;
	columns?: number;
}) {
	return (
		<div className="overflow-hidden rounded-lg border">
			<div className="flex gap-4 border-b bg-muted/50 px-4 py-3">
				{Array.from({ length: columns }, (_, i) => (
					<Skeleton key={i} className="h-3 flex-1" />
				))}
			</div>
			{Array.from({ length: rows }, (_, row) => (
				<div key={row} className="flex gap-4 border-b px-4 py-3 last:border-b-0">
					{Array.from({ length: columns }, (_, col) => (
						<Skeleton key={col} className="h-4 flex-1" />
					))}
				</div>
			))}
		</div>
	);
}

/** Placeholder for a labelled field grid — the detail and info sections. */
function FieldGridSkeleton({
	blocks = 2,
	fields = 6,
}: {
	blocks?: number;
	fields?: number;
}) {
	return (
		<div className="space-y-4">
			{Array.from({ length: blocks }, (_, block) => (
				<div key={block} className="overflow-hidden rounded-lg border">
					<div className="border-b bg-muted px-4 py-2.5">
						<Skeleton className="h-4 w-40" />
					</div>
					<div className="grid grid-cols-1 gap-x-6 gap-y-3 p-4 sm:grid-cols-2">
						{Array.from({ length: fields }, (_, field) => (
							<div key={field} className="space-y-1.5">
								<Skeleton className="h-3 w-24" />
								<Skeleton className="h-4 w-36" />
							</div>
						))}
					</div>
				</div>
			))}
		</div>
	);
}

/**
 * Customer Info — address, employment and next of kin.
 *
 * Vertical tabs, one per block the customer-info endpoint returns. A case can
 * have none of them, so the empty state is a normal outcome rather than an
 * error.
 */
function LiveCustomerInfo({ sections }: { sections: CustomerInfoSection[] }) {
	if (sections.length === 0) {
		return (
			<EmptyState
				variant="boxed"
				message="No customer information on record for this case."
			/>
		);
	}

	return (
		<Tabs
			defaultValue={sections[0].title}
			orientation="vertical"
			className="items-start gap-4"
		>
			<TabsList variant="line" className="w-52 shrink-0 gap-1">
				{sections.map((section) => (
					<TabsTrigger
						key={section.key}
						value={section.title}
						className="justify-start rounded-none border-l-4 border-transparent px-3 py-2 text-[0.95rem] text-foreground/80 after:hidden hover:text-foreground data-active:border-(--sidebar-accent)! data-active:font-medium data-active:text-(--sidebar-accent) dark:data-active:bg-transparent"
					>
						{section.title}
					</TabsTrigger>
				))}
			</TabsList>

			{sections.map((section) => (
				<TabsContent key={section.key} value={section.title}>
					<dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
						{section.fields.map((field) => (
							<div key={field.label}>
								<dt className="text-xs tracking-wide text-muted-foreground uppercase">
									{field.label}
								</dt>
								<dd className="mt-1 text-sm font-medium break-words">
									{field.value}
								</dd>
							</div>
						))}
					</dl>
				</TabsContent>
			))}
		</Tabs>
	);
}

/** A stat card's figure: an ellipsis while loading, a dash when there is none. */
function figureValue(
	amount: number | null | undefined,
	isLoading?: boolean,
): string {
	if (isLoading) return "…";
	return typeof amount === "number" ? formatRM(amount) : "—";
}

function MiniStat({
	label,
	value,
	caption,
	tone,
}: {
	label: string;
	value: string;
	caption: string;
	tone?: "destructive" | "emerald";
}) {
	return (
		<div className="rounded-lg border p-3">
			<p className="text-xs text-muted-foreground">{label}</p>
			<p
				className={cn(
					"mt-1 text-lg font-semibold tabular-nums",
					tone === "destructive" && "text-destructive",
					tone === "emerald" && "text-emerald-600 dark:text-emerald-400"
				)}
			>
				{value}
			</p>
			<p className="mt-0.5 text-xs text-muted-foreground">{caption}</p>
		</div>
	);
}

type AccountDetailProps = {
	/** Live loan for the selected case. */
	detail?: CaseDetail | null;
	/** Every loan this customer holds — Application History. */
	applications?: LoanApplicationRow[];
	/** Request Info, Approved Loan, Borrower and Employment blocks. */
	sections?: LoanDetailSectionData | null;
	/** Every loan the customer holds, with manual-payment totals. */
	loanOverview?: LoanOverviewEntry[];
	isLoading?: boolean;
	/** False until a row is clicked — the pane prompts rather than guessing. */
	hasSelection?: boolean;
	/** Collection row id of the selected case, for writing updates against it. */
	rowId?: number | null;
	/** Bubbles a saved update's remark up so the accounts list can restyle. */
	onRemarkChange?: (remark: string | null) => void;
	/** Address, employment and next-of-kin — the Customer Info tab. */
	customerInfo?: CustomerInfoSection[];
	/** What it would cost to close the case; null when there is no figure. */
	settlement?: Settlement | null;
	/** Outstanding, settlement and manual-payment figures — the stat cards. */
	figures?: CaseFigures | null;
	/** True while the stat-card figures are in flight; they load separately. */
	figuresLoading?: boolean;
	/** Why the account fell into collections — the first header chip. */
	reason?: string | null;
	/** How the account is failing — the second header chip. */
	acctType?: string | null;
	/** Values the two classification chips offer. */
	classificationOptions?: CaseClassificationOptions;
	/** Receives a saved reason/acct type so the case updates without a refetch. */
	onClassificationChange?: (patch: {
		reason?: string;
		acctType?: string;
	}) => void;
	/** Numbers on record for the selected case — the call picker's list. */
	mobileNumbers?: string[];
	/** Remarks on those numbers, by number. */
	numberRemarks?: NumberRemarks;
	/**
	 * Bubbles saved numbers and their remarks up so the case keeps them without
	 * a refetch.
	 */
	onNumbersChange?: (numbers: string[], remarks: NumberRemarks) => void;
};

export function AccountDetail({
	detail,
	applications = [],
	sections,
	loanOverview = [],
	isLoading,
	hasSelection,
	rowId,
	onRemarkChange,
	customerInfo = [],
	settlement,
	figures,
	figuresLoading,
	reason,
	acctType,
	classificationOptions,
	onClassificationChange,
	mobileNumbers = [],
	numberRemarks,
	onNumbersChange,
}: AccountDetailProps) {
	const { data: session } = useSession();
	const [pickerOpen, setPickerOpen] = useState(false);
	// The number the picker settled on; "" means no call is in progress.
	const [dialling, setDialling] = useState("");
	// Outlives the call window — `dialling` clears when it closes — so Add
	// Update can preselect the number the officer just called.
	const [lastDialled, setLastDialled] = useState("");
	const [updateOpen, setUpdateOpen] = useState(false);

	// Staged classification picks, held until Save. Reset when the selected case
	// changes — compared against `rowId` during render rather than synced by an
	// effect, which would show the previous case's draft for one frame.
	const [draft, setDraft] = useState<{
		rowId?: number | null;
		reason: string | null;
		acctType: string | null;
	}>({ rowId, reason: reason ?? null, acctType: acctType ?? null });
	const [savingClassification, setSavingClassification] = useState(false);

	if (draft.rowId !== rowId) {
		setDraft({ rowId, reason: reason ?? null, acctType: acctType ?? null });
	}

	const draftReason = draft.rowId === rowId ? draft.reason : (reason ?? null);
	const draftAcctType =
		draft.rowId === rowId ? draft.acctType : (acctType ?? null);

	const setDraftReason = (next: string) =>
		setDraft((current) => ({ ...current, rowId, reason: next }));
	const setDraftAcctType = (next: string) =>
		setDraft((current) => ({ ...current, rowId, acctType: next }));

	// assign-case/update finds the case by D_NO and entity: without a D_NO
	// there is nothing to write to, and with no options nothing to pick.
	const caseKey: CaseKey | null = detail?.accountNo
		? { dNo: detail.accountNo, ...(detail.entity && { entity: detail.entity }) }
		: null;
	const canClassify =
		caseKey !== null &&
		((classificationOptions?.reasons.length ?? 0) > 0 ||
			(classificationOptions?.acctTypes.length ?? 0) > 0);

	const classificationDirty =
		draftReason !== (reason ?? null) || draftAcctType !== (acctType ?? null);

	/** Posts both fields at once, but only those that actually changed. */
	const saveClassification = async () => {
		if (!caseKey || !classificationDirty) return;

		const patch: { reason?: string; acctType?: string } = {};
		if (draftReason && draftReason !== (reason ?? null)) {
			patch.reason = draftReason;
		}
		if (draftAcctType && draftAcctType !== (acctType ?? null)) {
			patch.acctType = draftAcctType;
		}

		setSavingClassification(true);
		try {
			await saveCaseClassification({ ...caseKey, ...patch }, session?.accessToken);
			onClassificationChange?.(patch);
		} catch (error) {
			console.error("Could not save classification", error);
		} finally {
			setSavingClassification(false);
		}
	};

	// Read back from the backend, so the timeline survives a reload.
	const { activity, isLoading: activityLoading, refresh: refreshActivity } =
		useCaseRemarks(rowId);

	// Everything comes from the API; a field it doesn't carry stays blank rather
	// than falling back to invented data.
	const name = detail?.name ?? "";
	const accountNo = detail?.accountNo ?? "";
	const nric = detail?.nric ?? "";
	const phone = detail?.phone ?? "";
	const email = detail?.email ?? null;
	const address = detail?.address ?? "";


	// Built from the loan search when it has data.
	const summaryRows: AccountSummaryRow[] = detail
		? [
				{ label: "Entity", value: detail.entity || "—" },
				{ label: "BL Code", value: detail.blCode || "—" },
				{ label: "Loan Amount", value: formatRM(detail.loanAmount) },
				{ label: "Disbursed Amount", value: formatRM(detail.disbursedAmount) },
				{
					label: "Monthly Repayment",
					value: formatRM(detail.monthlyRepayment),
				},
				{
					label: "Interest Rate",
					value:
						detail.interestRate === null
							? "—"
							: `${detail.interestRate.toFixed(2)}%`,
				},
				{
					label: "Tenure",
					value:
						detail.tenureMonths === null
							? "—"
							: `${detail.tenureMonths} months`,
				},
				{ label: "Disbursed Date", value: detail.disbursedDate || "—" },
				{
					label: "Repayment Period",
					value:
						detail.repaymentStartDate && detail.repaymentEndDate
							? `${detail.repaymentStartDate} – ${detail.repaymentEndDate}`
							: "—",
				},
			]
		: [];

	// Nothing clicked yet — prompt rather than render an empty shell of tabs.
	if (!hasSelection) {
		return (
			<Card className="flex h-full flex-col items-center justify-center gap-2 py-0">
				<User className="size-8 text-muted-foreground/60" />
				<p className="text-sm font-medium">Select an account</p>
				<p className="text-xs text-muted-foreground">
					Choose a case from the list to see its details.
				</p>
			</Card>
		);
	}

	return (
		<Card className="flex h-full flex-col gap-0 py-0">
			{/* Header */}
			<div className="flex items-start justify-between gap-3 p-4 md:p-5">
				<div className="flex items-start gap-3">
					<Avatar className="size-11">
						<AvatarFallback>{isLoading ? "" : initials(name)}</AvatarFallback>
					</Avatar>
					<div>
						{isLoading ? (
							<div className="space-y-2 py-1">
								<Skeleton className="h-4 w-56" />
								<Skeleton className="h-3 w-44" />
								<Skeleton className="h-3 w-72" />
							</div>
						) : (
							<>
						{/* Two chips from the case, not one from the loan: why the account
						    fell into collections, and how it is failing. Picking a value
						    stages it; the Save button beside them posts both at once, so
						    a mis-click costs nothing. */}
						<div className="flex flex-wrap items-center gap-2">
							<h2 className="text-base font-semibold">{name}</h2>
							<ClassificationChip
								field="reason"
								value={draftReason ?? null}
								options={classificationOptions?.reasons ?? []}
								dirty={draftReason !== (reason ?? null)}
								disabled={savingClassification}
								readOnly={!canClassify}
								onSelect={(next) => setDraftReason(next)}
							/>
							<ClassificationChip
								field="acctType"
								value={draftAcctType ?? null}
								options={classificationOptions?.acctTypes ?? []}
								dirty={draftAcctType !== (acctType ?? null)}
								disabled={savingClassification}
								readOnly={!canClassify}
								onSelect={(next) => setDraftAcctType(next)}
							/>
							{classificationDirty ? (
								<Button
									size="xs"
									disabled={savingClassification}
									onClick={saveClassification}
									className="bg-(--sidebar-accent) text-(--sidebar-accent-foreground) hover:bg-(--sidebar-accent)/90"
								>
									{savingClassification ? (
										<Loader2 className="animate-spin" />
									) : (
										<Check />
									)}
									Save
								</Button>
							) : null}
						</div>
						<p className="mt-0.5 text-xs text-muted-foreground">
							{accountNo} &nbsp;•&nbsp; {nric}
						</p>
						<div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
							{phone ? (
								<span className="flex items-center gap-1.5">
									<Phone className="size-3.5" />
									{phone}
								</span>
							) : null}
							{email ? (
								<span className="flex items-center gap-1.5">
									<Mail className="size-3.5" />
									{email}
								</span>
							) : null}
							{address ? (
								<span className="flex items-center gap-1.5">
									<MapPin className="size-3.5" />
									{address}
								</span>
							) : null}
						</div>
							</>
						)}
					</div>
				</div>
				{/* Opens the number picker rather than dialling straight away: a case
				    can carry several numbers, and the officer may have a newer one.
				    Not disabled on a missing number — that is exactly when manual
				    entry is needed. */}
				<Button
					size="sm"
					className="bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
					disabled={!hasSelection}
					onClick={() => setPickerOpen(true)}
				>
					<PhoneCall />
					Call
				</Button>
			</div>

			<Tabs defaultValue="Overview" className="flex min-h-0 flex-1 flex-col">
				<div className="px-4 md:px-5">
					<TabsList className="w-full justify-start overflow-x-auto">
						{TABS.map((tab) => (
							<TabsTrigger key={tab} value={tab}>
								{tab}
							</TabsTrigger>
						))}
					</TabsList>
				</div>

				<TabsContent
					value="Overview"
					className="flex-1 space-y-4 overflow-y-auto p-4 md:p-5"
				>
					{/* Mini stats */}
					{/* A dash rather than RM 0.00 where the case has no figure: the
					    outstanding endpoint only knows active cases, and zero would read
					    as "nothing owed". No settled card — the Settlement Amount box
					    below already shows that figure. */}
					<div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
						<MiniStat
							label="Outstanding Amount"
							value={figureValue(figures?.outstanding, figuresLoading)}
							caption="After confirmed payments"
							tone="destructive"
						/>
						<MiniStat
							label="Manual Confirmed"
							value={figureValue(figures?.manualConfirmed, figuresLoading)}
							caption="Manual payments"
							tone="emerald"
						/>
						<MiniStat
							label="Manual Pending"
							value={figureValue(figures?.manualPending, figuresLoading)}
							caption="Pending finance"
						/>
						<MiniStat
							label="Manual Rejected"
							value={figureValue(figures?.manualRejected, figuresLoading)}
							caption="Manual payments"
							tone="destructive"
						/>
						<MiniStat
							label="Manual Total"
							value={figureValue(figures?.manualTotal, figuresLoading)}
							caption="All statuses"
						/>
					</div>

					<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
						{/* Left: Settlement Amount + Account Summary */}
						<div className="space-y-4">
							{isLoading ? (
								<Skeleton className="h-12 rounded-lg" />
							) : settlement?.amount === null ||
								settlement?.amount === undefined ? (
								<EmptyState
									variant="boxed"
									message="No settlement figure for this case."
								/>
							) : (
								// Label inside the box, matching the Remark block this
								// replaced — the figure reads as one statement.
								<div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
									<p>
										Settlement Amount :{" "}
										<span className="font-semibold tabular-nums">
											{formatRM(settlement.amount)}
										</span>
									</p>
								</div>
							)}

							<div>
								<h3 className="mb-2 text-sm font-semibold">
									Account Summary
								</h3>
								{isLoading ? (
									<div className="space-y-2 rounded-lg border p-3">
										{Array.from({ length: 6 }, (_, i) => (
											<div key={i} className="flex justify-between gap-4">
												<Skeleton className="h-4 w-28" />
												<Skeleton className="h-4 w-24" />
											</div>
										))}
									</div>
								) : (
								<dl className="rounded-lg border">
									{summaryRows.map((row, i) => (
										<div key={row.label}>
											<div className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
												<dt className="text-muted-foreground">
													{row.label}
												</dt>
												<dd
													className={cn(
														"text-right font-medium",
														row.overdue && "text-destructive"
													)}
												>
													{row.value}
												</dd>
											</div>
											{i < summaryRows.length - 1 ? (
												<Separator />
											) : null}
										</div>
									))}
								</dl>
								)}
							</div>
						</div>

						{/* Right: Updates & Activity timeline */}
						<div>
							<div className="rounded-lg border p-3">
								{/* Button sits on the heading's row — the action belongs to
								    this panel, not to the tab. */}
								<div className="mb-3 flex items-center justify-between gap-2">
									<h3 className="text-sm font-semibold">
										Updates &amp; Activity
									</h3>
									<Button
										size="xs"
										className="bg-(--sidebar-accent) text-(--sidebar-accent-foreground) hover:bg-(--sidebar-accent)/90"
										onClick={() => setUpdateOpen(true)}
									>
										<Plus />
										Add Update
									</Button>
								</div>
							{activityLoading ? (
								<div className="space-y-4 py-2">
									{Array.from({ length: 3 }, (_, i) => (
										<div key={i} className="flex gap-3">
											<Skeleton className="size-7 shrink-0 rounded-full" />
											<div className="flex-1 space-y-1.5">
												<Skeleton className="h-4 w-48" />
												<Skeleton className="h-3 w-64" />
											</div>
										</div>
									))}
								</div>
							) : activity.length === 0 ? (
								<EmptyState />
							) : (
							<ol>
								{activity.map((item, index) => {
									const Icon = ACTIVITY_ICONS[item.kind];
									const isLast = index === activity.length - 1;
									return (
										<li key={item.id} className="relative flex gap-3 pb-5 last:pb-0">
											{/* Connector line between activities */}
											{!isLast ? (
												<span
													aria-hidden
													className="absolute top-7 left-3.5 -ml-px h-[calc(100%-1.75rem)] w-px bg-border"
												/>
											) : null}
											<div
												className={cn(
													"relative flex size-7 shrink-0 items-center justify-center rounded-full",
													ACTIVITY_TONES[item.kind]
												)}
											>
												<Icon className="size-3.5" />
											</div>
											<div className="min-w-0 flex-1">
												<p className="text-sm">
													<span className="font-medium">
													{formatUpdatedAt(item.when) || item.when}
												</span>
													<span className="text-muted-foreground">
														{" "}
														• {item.title}
													</span>
												</p>
												<p className="text-sm text-muted-foreground">
													{item.description}
												</p>
												<p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
													<User className="size-3.5" />
													{item.by}
												</p>
											</div>
										</li>
									);
								})}
							</ol>
							)}
						</div>
					</div>
				</div>
				</TabsContent>

				<TabsContent
					value="Application History"
					className="flex-1 space-y-3 overflow-y-auto p-4 md:p-5"
				>
					<h3 className="text-sm font-semibold">Application History</h3>
					{isLoading ? (
						<>
							<TableSkeleton rows={4} columns={6} />
							<FieldGridSkeleton blocks={2} fields={6} />
						</>
					) : (
						<>
							<LoanApplicationsTable rows={applications} />
							{sections ? (
								<LiveLoanDetailSections sections={sections} />
							) : null}
						</>
					)}
				</TabsContent>

				<TabsContent
					value="Loan Overview"
					className="flex-1 space-y-3 overflow-y-auto p-4 md:p-5"
				>
					<h3 className="text-sm font-semibold">Loan Overview</h3>
					{isLoading ? (
						<TableSkeleton rows={4} columns={8} />
					) : (
						<LiveLoanOverview
							loans={loanOverview}
							customerName={name}
							customerNric={nric}
						/>
					)}
				</TabsContent>

				<TabsContent
					value="Customer Info"
					className="flex-1 overflow-y-auto p-4 md:p-5"
				>
					{isLoading ? (
						<FieldGridSkeleton blocks={1} fields={9} />
					) : (
						<LiveCustomerInfo sections={customerInfo} />
					)}
				</TabsContent>

				<TabsContent
					value="Call Logs"
					className="flex-1 overflow-y-auto p-4 md:p-5"
				>
					{isLoading ? (
						<Skeleton className="h-[40rem] rounded-xl" />
					) : nric ? (
						<CustomerCallLogs nric={nric} />
					) : (
						<EmptyState
							variant="boxed"
							message="No IC on this case, so its calls can't be matched."
						/>
					)}
				</TabsContent>
			</Tabs>

			<AddUpdateDrawer
				open={updateOpen}
				onOpenChange={setUpdateOpen}
				author={session?.user?.name ?? ""}
				rowId={rowId}
				// Who a Payment is recorded against: the manual-payment endpoint
				// files it by entity, D_NO, IC and name.
				customer={{
					entity: detail?.entity ?? "",
					accountNo,
					nric,
					name,
				}}
				// Any update can note which of the case's numbers was used.
				contactNumbers={mobileNumbers}
				numberRemarks={numberRemarks}
				lastDialled={lastDialled}
				// Re-read rather than prepend the optimistic entry: the endpoint is
				// the source of truth for what was actually stored.
				onSubmit={() => refreshActivity()}
				onRemarkChange={onRemarkChange}
			/>

			{/* Keyed by case so the default selection re-derives from that case's
			    numbers, rather than an effect syncing props into state. */}
			<CallNumberPicker
				key={nric}
				open={pickerOpen}
				onOpenChange={setPickerOpen}
				numbers={mobileNumbers}
				remarks={numberRemarks}
				contactName={name}
				caseKey={caseKey}
				onCall={(phoneNumber) => {
					setDialling(phoneNumber);
					setLastDialled(phoneNumber);
				}}
				onNumbersChange={onNumbersChange}
			/>

			{/* Keyed by customer and number so each call mounts fresh — avoids a
			    reset effect that would setState synchronously on close, and lets a
			    second call to a different number start cleanly. */}
			<CallPopup
				key={`${nric}:${dialling}`}
				open={Boolean(dialling)}
				phoneNumber={dialling}
				contactName={name}
				officerId={session?.user?.email ?? ""}
				customerId={nric}
				onClose={() => setDialling("")}
			/>
		</Card>
	);
}
