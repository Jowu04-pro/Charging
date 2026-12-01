export type MarkType = 'tally' | 'check' | 'number';

export type ActiveTool = 'tally' | 'check' | 'number' | 'erase';

export type BillingCycleType = 'mon-thu' | 'fri-sun';

export type PageKey = 'page1' | 'page2';

export type DaySlot = 0 | 1; // 0 = left sub-column (Day 1 of page), 1 = right sub-column (Day 2 of page)

export interface CellMark {
  type: MarkType;
  count: number; // for 'check', count is 1; for 'tally' or 'number', count >= 1
}

export type FormRowKind = 'header' | 'section' | 'item' | 'blank';

export interface FormRowDefinition {
  id: string;
  column: 1 | 2 | 3;
  kind: FormRowKind;
  code?: string;
  name?: string;
  discontinued?: boolean;
  /** Default suggested mark type if nurse wants smart hints */
  hintType?: MarkType;
}

export interface PageSheetData {
  /** Key format: `${rowId}:${daySlot}` */
  marks: Record<string, CellMark>;
  /** Custom handwritten labels on blank rows (key: rowId) */
  customLabels: Record<string, { code?: string; name?: string }>;
  /** Optional restraint checkbox in top-left box */
  restraintChecked: boolean;
  /** Optional restraint release date text */
  restraintReleaseDate: string;
  /** Optional manual override for top-left date label */
  customDateLabel?: string;
  /** Optional bottom serial/date number (`日期序號：`) */
  dateSerial: string;
}

export interface BedRecurringRules {
  /** 39004C-2 大量液體點滴注射: ISO start date, auto-billed every 3 days (tally) */
  ivFluidStartDate?: string;
  /** I1 + E30155PW + G301AUPW: ISO start date, auto-billed every 4 days (tally) */
  ivSetStartDate?: string;
  /** 47018C 胃灌食(天): ISO start date, auto-checked daily onward (check) */
  ngFeedingStartDate?: string;
}

export interface BedRecord {
  id: string;
  bedNumber: string;
  patientNote: string; // Screen-only identifier (e.g. initials or chart note; not overprinted)
  cycleType: BillingCycleType;
  /** ISO date string (YYYY-MM-DD) for the start date of this cycle (Monday for mon-thu, Friday for fri-sun) */
  cycleStartDate: string;
  pages: Record<PageKey, PageSheetData>;
  /** Optional recurring billing schedules active for this bed */
  recurringRules?: BedRecurringRules;
  /** Archived pages keyed by `${cycleType}:${cycleStartDate}` so switching cycles preserves data */
  cycleArchive?: Record<string, Record<PageKey, PageSheetData>>;
  updatedAt: string;
}

export interface PageDateInfo {
  page1: {
    day1: string; // e.g. "11/23"
    day2: string; // e.g. "11/24"
    day1Full: string; // e.g. "11/23 (一)"
    day2Full: string; // e.g. "11/24 (二)"
    label: string; // e.g. "11/23、11/24"
    hasDay2: true;
  };
  page2: {
    day1: string; // e.g. "11/25" or "11/29"
    day2: string | null; // e.g. "11/26" or null on Sunday
    day1Full: string;
    day2Full: string | null;
    label: string; // e.g. "11/25、11/26" or "11/29"
    hasDay2: boolean;
  };
  rangeLabel: string; // e.g. "11/23(一) – 11/26(四)"
}

export type InkColor = 'black' | 'blue' | 'red';

export type PrintMode = 'overprint' | 'full';

export type PrintPagesOption = 'page1' | 'page2' | 'both';

export interface PrintCalibration {
  /** Global horizontal offset in mm */
  offsetX: number;
  /** Global vertical offset in mm */
  offsetY: number;
  /** Optional separate back-side (Page 2) adjustment for duplex printers */
  separateBackOffset: boolean;
  backOffsetX: number;
  backOffsetY: number;
  /** Horizontal & vertical scaling in % (100 = 1:1) */
  scaleX: number;
  scaleY: number;
  /** Top-left date box position tweak in mm */
  dateBoxX: number;
  dateBoxY: number;
  /** Mark ink color */
  inkColor: InkColor;
  /** Mark visual size scale (0.85 to 1.25) */
  markScale: number;
  /** Whether to print bed number on overprint */
  printBedNumber: boolean;
  /** Print test alignment crosshairs */
  showTestGrid: boolean;
}

export interface HistorySnapshot {
  bedId: string;
  pages: Record<PageKey, PageSheetData>;
  recurringRules?: BedRecurringRules;
  cycleArchive?: Record<string, Record<PageKey, PageSheetData>>;
}
