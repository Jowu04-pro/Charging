import React, { useState, useRef, useEffect } from 'react';
import {
  ActiveTool,
  CellMark,
  DaySlot,
  FormRowDefinition,
  MarkType,
  PageDateInfo,
  PageKey,
  PageSheetData,
  PrintCalibration,
  PrintMode,
} from '../types/billing';
import { COLUMN_1_ROWS, COLUMN_2_ROWS, COLUMN_3_ROWS } from '../data/formCatalog';
import { TallyMark } from './TallyMark';

interface BillingSheetProps {
  bedNumber: string;
  pageKey: PageKey;
  pageData: PageSheetData;
  dateInfo: PageDateInfo;
  calibration: PrintCalibration;
  /** 'screen' = interactive editing; 'print' = pure output inside @media print */
  variant: 'screen' | 'print';
  printMode?: PrintMode;
  activeTool?: ActiveTool;
  searchQuery?: string;
  showPhotoOverlay?: boolean;
  photoOverlayOpacity?: number;
  allowSundayDay2?: boolean;
  onCellClick?: (rowId: string, daySlot: DaySlot, event: React.MouseEvent) => void;
  onCellContextMenu?: (rowId: string, daySlot: DaySlot, event: React.MouseEvent) => void;
  onSetCellMark?: (rowId: string, daySlot: DaySlot, mark: CellMark | null) => void;
  onUpdatePageMeta?: (patch: Partial<PageSheetData>) => void;
  onUpdateBedNumber?: (bedNumber: string) => void;
  onUpdateCustomLabel?: (rowId: string, field: 'code' | 'name', value: string) => void;
}

interface PopoverState {
  rowId: string;
  rowName: string;
  daySlot: DaySlot;
  dayLabel: string;
  x: number;
  y: number;
}

const INK_TEXT_COLOR: Record<PrintCalibration['inkColor'], string> = {
  black: '#111827',
  blue: '#1D4ED8',
  red: '#DC2626',
};

const QUICK_NUMBERS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 24];

export const BillingSheet: React.FC<BillingSheetProps> = ({
  bedNumber,
  pageKey,
  pageData,
  dateInfo,
  calibration,
  variant,
  printMode = 'full',
  activeTool = 'tally',
  searchQuery = '',
  showPhotoOverlay = false,
  photoOverlayOpacity = 0.25,
  allowSundayDay2 = false,
  onCellClick,
  onCellContextMenu,
  onSetCellMark,
  onUpdatePageMeta,
  onUpdateBedNumber,
  onUpdateCustomLabel,
}) => {
  const isPrint = variant === 'print';
  const isOverprint = isPrint && printMode === 'overprint';
  const pageDates = pageKey === 'page1' ? dateInfo.page1 : dateInfo.page2;
  const day2Disabled = !pageDates.hasDay2 && !allowSundayDay2;

  const sheetRef = useRef<HTMLDivElement>(null);
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const [popoverNumInput, setPopoverNumInput] = useState<string>('');
  const [popoverMode, setPopoverMode] = useState<MarkType>('number');
  const numInputRef = useRef<HTMLInputElement>(null);

  const inkColorHex = INK_TEXT_COLOR[calibration.inkColor];

  // Calculate active X/Y offset for print mode (supporting independent front/back offset)
  const effectiveOffsetX = isPrint
    ? calibration.offsetX + (pageKey === 'page2' && calibration.separateBackOffset ? calibration.backOffsetX : 0)
    : 0;
  const effectiveOffsetY = isPrint
    ? calibration.offsetY + (pageKey === 'page2' && calibration.separateBackOffset ? calibration.backOffsetY : 0)
    : 0;

  const transformStyle: React.CSSProperties = isPrint
    ? {
        transform: `translate(${effectiveOffsetX}mm, ${effectiveOffsetY}mm) scale(${calibration.scaleX / 100}, ${
          calibration.scaleY / 100
        })`,
        transformOrigin: 'top left',
      }
    : {};

  const normalizedQuery = searchQuery.trim().toLowerCase();

  useEffect(() => {
    if (popover && numInputRef.current) {
      numInputRef.current.focus();
      numInputRef.current.select();
    }
  }, [popover]);

  useEffect(() => {
    if (!popover) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPopover(null);
      }
    };
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-cell-popover="true"]')) {
        setPopover(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleOutsideClick);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [popover]);

  const openCellEditor = (row: FormRowDefinition, daySlot: DaySlot, e: React.MouseEvent) => {
    if (isPrint || row.discontinued) return;
    if (daySlot === 1 && day2Disabled) return;
    const rect = sheetRef.current?.getBoundingClientRect();
    const cellRect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (!rect) return;

    const currentMark = pageData.marks[`${row.id}:${daySlot}`];
    setPopoverMode(currentMark?.type || (activeTool === 'erase' ? 'number' : activeTool));
    setPopoverNumInput(currentMark ? String(currentMark.count) : '1');

    // Clamp popover inside sheet bounds
    const rawX = cellRect.right - rect.left + 6;
    const rawY = cellRect.top - rect.top - 10;
    const clampedX = Math.min(rawX, rect.width - 240);
    const clampedY = Math.max(12, Math.min(rawY, rect.height - 220));

    setPopover({
      rowId: row.id,
      rowName: row.name || pageData.customLabels[row.id]?.name || '自訂項目',
      daySlot,
      dayLabel: daySlot === 0 ? pageDates.day1Full : pageDates.day2Full || '第 2 日',
      x: clampedX,
      y: clampedY,
    });
  };

  const handleCellLeftClick = (row: FormRowDefinition, daySlot: DaySlot, e: React.MouseEvent) => {
    if (isPrint || row.discontinued) return;
    if (daySlot === 1 && day2Disabled) return;

    // If nurse is in 'number' tool mode, open the fast numeric entry popover right at the cell
    if (activeTool === 'number') {
      openCellEditor(row, daySlot, e);
      return;
    }

    onCellClick?.(row.id, daySlot, e);
  };

  const handlePopoverSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!popover || !onSetCellMark) return;
    if (popoverMode === 'check') {
      onSetCellMark(popover.rowId, popover.daySlot, { type: 'check', count: 1 });
    } else {
      const parsed = parseInt(popoverNumInput, 10);
      if (isNaN(parsed) || parsed <= 0) {
        onSetCellMark(popover.rowId, popover.daySlot, null);
      } else {
        onSetCellMark(popover.rowId, popover.daySlot, {
          type: popoverMode,
          count: Math.min(parsed, 999),
        });
      }
    }
    setPopover(null);
  };

  const displayDateLabel = pageData.customDateLabel ?? pageDates.label;

  // Exact per-column sub-column widths measured from the 240 DPI 1:1 flatbed scan (mm)
  const COL_GEOMETRY = {
    1: { colW: '62.06mm', qtyW: '11.65mm', day1W: '5.99mm', codeW: '11.71mm' },
    2: { colW: '62.42mm', qtyW: '11.75mm', day1W: '5.93mm', codeW: '11.74mm' },
    3: { colW: '62.22mm', qtyW: '11.80mm', day1W: '6.03mm', codeW: '11.70mm' },
  } as const;

  const renderSingleRow = (
    row: FormRowDefinition,
    colNum: 1 | 2 | 3,
    fixedHeightMm?: number,
    isLastRow = false
  ) => {
    const geom = COL_GEOMETRY[colNum];
    const rowStyle: React.CSSProperties | undefined = fixedHeightMm
      ? { height: `${fixedHeightMm}mm` }
      : undefined;
    const heightClass = fixedHeightMm ? 'shrink-0' : 'flex-1 min-h-0';

    if (row.kind === 'header') {
      return (
        <div
          key={row.id}
          style={rowStyle}
          className={`flex items-stretch border-b border-black preprinted-border ${heightClass}`}
        >
          {/* 數量 Header */}
          <div
            style={{ width: geom.qtyW }}
            className="shrink-0 border-r border-black preprinted-border flex flex-col items-center justify-center relative preprinted-only"
          >
            <span className="font-form-serif text-[8.8pt] font-bold tracking-[0.12em] leading-none text-black">
              數量
            </span>
            {!isPrint && (
              <div className="absolute inset-x-0 -bottom-[0.5px] flex text-[6.5px] font-form-code text-teal-700/90 leading-none pointer-events-none bg-teal-50/75">
                <span className="w-1/2 text-center truncate">{pageDates.day1}</span>
                <span className="w-1/2 text-center truncate border-l border-teal-200">
                  {pageDates.day2 ?? '—'}
                </span>
              </div>
            )}
          </div>
          {/* 代碼 Header */}
          <div
            style={{ width: geom.codeW }}
            className="shrink-0 border-r border-black preprinted-border flex items-center justify-center preprinted-only"
          >
            <span className="font-form-serif text-[8.8pt] font-bold tracking-[0.12em] leading-none text-black">
              代碼
            </span>
          </div>
          {/* 項目 Header */}
          <div className="flex-1 flex items-center justify-center preprinted-only">
            <span className="font-form-serif text-[8.8pt] font-bold tracking-[1.1em] pl-[1.1em] leading-none text-black">
              項目
            </span>
          </div>
        </div>
      );
    }

    if (row.kind === 'section') {
      return (
        <div
          key={row.id}
          style={rowStyle}
          className={`flex items-center justify-center border-b border-black preprinted-border ${heightClass} bg-neutral-100/60 print:bg-transparent preprinted-only`}
        >
          <span className="font-form-serif text-[8.8pt] font-bold tracking-wider leading-none text-black whitespace-nowrap">
            {row.name}
          </span>
        </div>
      );
    }

    // Item or Blank row
    const markDay1 = pageData.marks[`${row.id}:0`];
    const markDay2 = pageData.marks[`${row.id}:1`];
    const customLabel = pageData.customLabels[row.id];
    const effectiveCode = row.kind === 'blank' ? customLabel?.code || '' : row.code || '';
    const effectiveName = row.kind === 'blank' ? customLabel?.name || '' : row.name || '';

    const isMatchedSearch =
      !isPrint &&
      normalizedQuery.length > 0 &&
      (effectiveName.toLowerCase().includes(normalizedQuery) ||
        effectiveCode.toLowerCase().includes(normalizedQuery));

    const hasAnyMark = Boolean(markDay1 || markDay2);

    // Compute horizontal condensation for long codes / names (mimics Excel "Shrink to fit" in original form)
    const codeScaleX =
      effectiveCode.length >= 9 ? 0.68 : effectiveCode.length === 8 ? 0.76 : effectiveCode.length === 7 ? 0.86 : 1;

    const nameWeightedLen = Array.from(effectiveName).reduce(
      (sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 1 : 0.55),
      0
    );
    const nameScaleX =
      nameWeightedLen > 14.5
        ? 0.7
        : nameWeightedLen > 12.5
        ? 0.8
        : nameWeightedLen > 11
        ? 0.9
        : 1;

    return (
      <div
        key={row.id}
        data-row-id={row.id}
        style={rowStyle}
        className={`flex items-stretch ${isLastRow ? '' : 'border-b'} border-black preprinted-border ${heightClass} transition-colors ${
          !isPrint && isMatchedSearch
            ? 'bg-amber-100/90 ring-1 ring-inset ring-amber-500'
            : !isPrint && hasAnyMark
            ? 'bg-teal-50/45 hover:bg-teal-50/80'
            : !isPrint && !row.discontinued
            ? 'hover:bg-slate-100/80'
            : ''
        }`}
      >
        {/* Quantity 2 sub-columns matching exact physical paper sub-widths */}
        {row.discontinued ? (
          <div
            style={{ width: geom.qtyW }}
            className="shrink-0 border-r border-black preprinted-border flex items-center justify-center preprinted-only"
          >
            <span className="font-form-serif text-[8.8pt] font-bold tracking-widest text-black leading-none">
              停用
            </span>
          </div>
        ) : (
          <div
            style={{ width: geom.qtyW }}
            className="shrink-0 border-r border-black preprinted-border flex items-stretch"
          >
            {/* Day 1 sub-cell */}
            <button
              type="button"
              disabled={isPrint}
              style={{ width: geom.day1W }}
              onClick={(e) => handleCellLeftClick(row, 0, e)}
              onDoubleClick={(e) => openCellEditor(row, 0, e)}
              onContextMenu={(e) => {
                if (isPrint) return;
                e.preventDefault();
                onCellContextMenu?.(row.id, 0, e);
              }}
              title={
                isPrint
                  ? undefined
                  : `${effectiveName || '自訂項目'}｜${pageDates.day1Full}\n左鍵：標記｜右鍵：減1/清除｜雙擊：輸入數字或切換符號`
              }
              className={`shrink-0 border-r border-black preprinted-border flex items-center justify-center p-0 m-0 focus:outline-none ${
                !isPrint
                  ? 'cursor-pointer hover:bg-teal-100/75 focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-teal-700'
                  : ''
              }`}
            >
              {markDay1 && (
                <TallyMark mark={markDay1} inkColor={calibration.inkColor} scale={calibration.markScale} />
              )}
            </button>

            {/* Day 2 sub-cell */}
            <button
              type="button"
              disabled={isPrint || day2Disabled}
              onClick={(e) => handleCellLeftClick(row, 1, e)}
              onDoubleClick={(e) => openCellEditor(row, 1, e)}
              onContextMenu={(e) => {
                if (isPrint || day2Disabled) return;
                e.preventDefault();
                onCellContextMenu?.(row.id, 1, e);
              }}
              title={
                isPrint
                  ? undefined
                  : day2Disabled
                  ? '週日僅計一天（左格）'
                  : `${effectiveName || '自訂項目'}｜${pageDates.day2Full || '第 2 日'}\n左鍵：標記｜右鍵：減1/清除｜雙擊：輸入數字或切換符號`
              }
              className={`flex-1 flex items-center justify-center p-0 m-0 focus:outline-none ${
                !isPrint && day2Disabled
                  ? 'bg-slate-200/70 cursor-not-allowed'
                  : !isPrint
                  ? 'cursor-pointer hover:bg-teal-100/75 focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-teal-700'
                  : ''
              }`}
            >
              {markDay2 && (
                <TallyMark mark={markDay2} inkColor={calibration.inkColor} scale={calibration.markScale} />
              )}
            </button>
          </div>
        )}

        {/* Code column (11.7mm exact) */}
        <div
          style={{ width: geom.codeW }}
          className={`shrink-0 border-r border-black preprinted-border flex items-center justify-center px-[0.15mm] overflow-hidden ${
            row.kind === 'blank' ? '' : 'preprinted-only'
          }`}
        >
          {row.kind === 'blank' ? (
            isPrint ? (
              <span
                style={{ color: inkColorHex }}
                className="font-form-kai-code text-[8.2pt] leading-none truncate"
              >
                {effectiveCode}
              </span>
            ) : (
              <input
                type="text"
                value={effectiveCode}
                onChange={(e) => onUpdateCustomLabel?.(row.id, 'code', e.target.value)}
                placeholder=""
                aria-label="自訂項目代碼"
                className="w-full h-full bg-transparent text-center font-form-kai-code text-[8pt] text-blue-800 focus:outline-none focus:bg-blue-50/70 px-0.5"
              />
            )
          ) : (
            <span
              style={
                codeScaleX < 1
                  ? { transform: `scaleX(${codeScaleX})`, transformOrigin: 'center' }
                  : undefined
              }
              className="font-form-kai-code text-[8.8pt] font-medium leading-none text-black whitespace-nowrap"
            >
              {effectiveCode}
            </span>
          )}
        </div>

        {/* Item Name column */}
        <div
          className={`flex-1 flex items-center px-[0.65mm] overflow-hidden ${
            row.kind === 'blank' ? '' : 'preprinted-only'
          }`}
        >
          {row.kind === 'blank' ? (
            isPrint ? (
              <span
                style={{ color: inkColorHex }}
                className="font-form-serif text-[8.5pt] leading-none truncate"
              >
                {effectiveName}
              </span>
            ) : (
              <input
                type="text"
                value={effectiveName}
                onChange={(e) => onUpdateCustomLabel?.(row.id, 'name', e.target.value)}
                placeholder="（空白列，可手填新增項目）"
                aria-label="自訂項目名稱"
                className="w-full h-full bg-transparent font-form-serif text-[8.2pt] text-blue-800 placeholder:text-slate-300 focus:outline-none focus:bg-blue-50/70"
              />
            )
          ) : (
            <span
              style={
                nameScaleX < 1
                  ? { transform: `scaleX(${nameScaleX})`, transformOrigin: 'left center' }
                  : undefined
              }
              className="font-form-serif text-[8.8pt] leading-none text-black whitespace-nowrap"
            >
              {effectiveName}
            </span>
          )}
        </div>
      </div>
    );
  };

  // Top 4 unified row heights measured from 240 DPI flatbed scan (sum = 15.03mm; rows 5..68 share remaining 247.95mm)
  const TOP_ROW_HEIGHTS_MM = [4.08, 3.71, 3.66, 3.58] as const;

  return (
    <div
      ref={sheetRef}
      className={`a4-sheet ${isOverprint ? 'overprint-mode' : ''} ${
        !isPrint ? 'shadow-sm border border-slate-300/90' : ''
      }`}
    >
      {/* Optional Reference Flatbed Scan Overlay (1:1 A4) for Screen Verification */}
      {!isPrint && showPhotoOverlay && (
        <img
          src="./assets/aistudio/scan_overlay.jpg"
          alt="原醫院計價單 1:1 掃描底圖對照"
          referrerPolicy="no-referrer"
          style={{ opacity: photoOverlayOpacity }}
          className="absolute inset-0 w-full h-full object-fill pointer-events-none z-20 mix-blend-multiply"
        />
      )}

      {/* Transformable Content Layer (applies mm calibration offset & scaling on print) */}
      <div className="w-full h-full relative" style={transformStyle}>
        {/* Optional Calibration Alignment Crosshairs for Printer Setup */}
        {isPrint && calibration.showTestGrid && (
          <div className="absolute inset-0 pointer-events-none z-30">
            {/* Exact table outer boundary (18.59..205.29mm, 25.60..288.58mm) */}
            <div className="absolute top-[25.60mm] left-[18.59mm] w-[186.70mm] h-[262.98mm] border border-dashed border-red-500/80" />
            <div className="absolute top-[22.8mm] left-[18.59mm] text-[6pt] text-red-600 font-form-code">
              + 校正框線 (X:{calibration.offsetX}mm Y:{calibration.offsetY}mm SX:{calibration.scaleX}% SY:{calibration.scaleY}%)
            </div>
            {/* Exact column dividers */}
            <div className="absolute top-[25.60mm] left-[80.65mm] h-[262.98mm] border-l border-dashed border-red-400/60" />
            <div className="absolute top-[25.60mm] left-[143.07mm] h-[262.98mm] border-l border-dashed border-red-400/60" />
            {/* Exact top-zone horizontal guides (Restraint bottom 37.05mm & Row 4 bottom 40.63mm) */}
            <div className="absolute top-[37.05mm] left-[18.59mm] w-[186.70mm] border-t border-dashed border-red-400/50" />
            <div className="absolute top-[40.63mm] left-[18.59mm] w-[186.70mm] border-t border-dashed border-red-400/50" />
          </div>
        )}

        {/* ================= HEADER AREA (0mm to 25.60mm) ================= */}
        {/* Top-Left Billing Dates (Printed in BOTH overprint & full mode!) */}
        <div
          style={{
            left: `${18.6 + calibration.dateBoxX}mm`,
            top: `${10.0 + calibration.dateBoxY}mm`,
          }}
          className="absolute z-10 flex flex-col"
        >
          {isPrint ? (
            <div
              style={{ color: inkColorHex }}
              className="font-form-kai-code font-bold text-[13pt] tracking-tight leading-tight whitespace-nowrap"
            >
              {displayDateLabel}
            </div>
          ) : (
            <div className="group relative flex flex-col">
              <span className="text-[7px] text-teal-700 font-medium leading-none mb-0.5 select-none">
                {pageKey === 'page1' ? '第 1 頁日期（左上角套印）' : '第 2 頁日期（左上角套印）'}
              </span>
              <input
                type="text"
                value={displayDateLabel}
                onChange={(e) => onUpdatePageMeta?.({ customDateLabel: e.target.value })}
                aria-label="左上角計價日期"
                style={{ color: inkColorHex }}
                className="w-[46mm] font-form-kai-code font-bold text-[12.5pt] leading-tight bg-teal-50/70 hover:bg-teal-50 focus:bg-white border border-dashed border-teal-400/80 focus:border-teal-700 rounded px-1.5 py-0.5 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Top-Center Hospital Title (Pre-printed — exact scan center x=109.5mm) */}
        <div
          style={{ top: '8.6mm', left: '16.0mm', width: '187.0mm' }}
          className="absolute flex flex-col items-center pointer-events-none preprinted-only"
        >
          <div className="font-form-serif text-[14.5pt] font-bold tracking-[0.2em] text-black leading-tight">
            衛生福利部臺南醫院
          </div>
          <div className="font-form-serif text-[16.8pt] font-bold tracking-[0.06em] text-black leading-tight mt-[1.0mm]">
            內科病房治療費用及衛材使用紀錄單
          </div>
        </div>

        {/* Top-Right Bed Number (exact scan x=174.8mm, y=8.6mm) */}
        <div
          style={{ top: '8.6mm', left: '174.8mm', width: '31.0mm' }}
          className="absolute flex items-baseline gap-0.5"
        >
          <span className="font-form-serif text-[9.5pt] font-bold text-black whitespace-nowrap preprinted-only">
            床號：
          </span>
          {isPrint ? (
            calibration.printBedNumber && (
              <span
                style={{ color: inkColorHex }}
                className="font-form-kai-code font-bold text-[10.5pt] leading-none"
              >
                {bedNumber}
              </span>
            )
          ) : (
            <input
              type="text"
              value={bedNumber}
              onChange={(e) => onUpdateBedNumber?.(e.target.value)}
              placeholder="輸入床號"
              aria-label="床號"
              style={{ color: inkColorHex }}
              className="w-[19mm] font-form-kai-code font-bold text-[10pt] bg-transparent border-b border-dashed border-slate-400 focus:border-teal-700 focus:bg-teal-50/50 focus:outline-none px-0.5 leading-tight"
            />
          )}
        </div>

        {/* Top-Right Patient Sticker Box (exact scan x=173.25..204.60mm, y=14.1..24.8mm) */}
        <div
          style={{ top: '14.1mm', left: '173.25mm', width: '31.35mm', height: '10.7mm' }}
          className="absolute border border-black rounded-[2mm] flex items-center justify-center pointer-events-none preprinted-only"
        >
          <span className="font-form-serif text-[8pt] font-bold text-black tracking-wide">
            病患名條貼紙黏貼處
          </span>
        </div>

        {/* Left outer margin label `約束→` (exact scan x=6.35..18.0mm, y=29.35..33.38mm) */}
        <div
          style={{ top: '29.0mm', left: '6.3mm' }}
          className="absolute font-form-serif text-[9.2pt] font-bold text-black pointer-events-none preprinted-only"
        >
          約束→
        </div>

        {/* ================= MAIN 3-COLUMN TABLE (1:1 Flatbed Scan: inner 18.59..205.29mm, 25.60..288.58mm) ================= */}
        <div
          style={{
            top: '25.47mm',
            left: '18.46mm',
            width: '186.96mm',
            height: '263.24mm',
          }}
          className="absolute border border-black preprinted-border flex items-stretch"
        >
          {/* COLUMN 1 (Left — 62.06mm: Restraint Box 11.45mm + Header 3.58mm + 64 rows = 68 unified rows) */}
          <div
            style={{ width: COL_GEOMETRY[1].colW }}
            className="shrink-0 h-full border-r border-black preprinted-border flex flex-col"
          >
            {/* Top Restraint Box — exact height of top 3 rows (11.45mm = 4.08 + 3.71 + 3.66mm) */}
            <div
              style={{ height: '11.45mm' }}
              className="shrink-0 border-b border-black preprinted-border relative"
            >
              {/* ※約束： */}
              <span
                style={{ left: '0.6mm', top: '3.5mm' }}
                className="absolute font-form-serif text-[9.5pt] font-bold text-black whitespace-nowrap leading-none preprinted-only"
              >
                ※約束：
              </span>

              {/* Exact □ checkbox position (scan x=34.5..38.9mm => local 15.9..20.3mm, y=29.1..33.3mm => local 3.5..7.7mm) */}
              <button
                type="button"
                disabled={isPrint}
                onClick={() =>
                  onUpdatePageMeta?.({ restraintChecked: !pageData.restraintChecked })
                }
                aria-label="約束是"
                style={{ left: '15.9mm', top: '3.4mm', width: '4.4mm', height: '4.2mm' }}
                className={`absolute border border-black preprinted-border flex items-center justify-center ${
                  !isPrint ? 'cursor-pointer hover:bg-teal-100' : ''
                }`}
              >
                {pageData.restraintChecked && (
                  <TallyMark
                    mark={{ type: 'check', count: 1 }}
                    inkColor={calibration.inkColor}
                    scale={calibration.markScale * 1.05}
                  />
                )}
              </button>

              {/* 是 */}
              <span
                style={{ left: '21.0mm', top: '3.5mm' }}
                className="absolute font-form-serif text-[9.5pt] font-bold text-black leading-none preprinted-only"
              >
                是
              </span>

              {/* 解約： / 日期 */}
              <div
                style={{ left: '28.5mm', top: '1.8mm' }}
                className="absolute flex flex-col text-[8.5pt] font-form-serif font-bold text-black leading-[1.22] preprinted-only"
              >
                <span>解約：</span>
                <span>日期</span>
              </div>

              {/* Release date text / input aligned over the pre-printed underline space */}
              {isPrint ? (
                <span
                  style={{ left: '37.4mm', top: '3.4mm', width: '23.4mm', color: inkColorHex }}
                  className="absolute font-form-kai-code text-[8.8pt] font-bold text-center truncate"
                >
                  {pageData.restraintReleaseDate}
                </span>
              ) : (
                <input
                  type="text"
                  value={pageData.restraintReleaseDate}
                  onChange={(e) =>
                    onUpdatePageMeta?.({ restraintReleaseDate: e.target.value })
                  }
                  placeholder="MM/DD"
                  aria-label="解約日期"
                  style={{ left: '37.4mm', top: '3.1mm', width: '23.4mm', color: inkColorHex }}
                  className="absolute font-form-kai-code text-[8.5pt] font-bold border-b border-black/60 bg-transparent focus:bg-teal-50/70 focus:outline-none text-center"
                />
              )}
            </div>

            {/* Row 4: Column 1 Header (3.58mm exact, aligned with Col 2/3 Row 4) */}
            {renderSingleRow(COLUMN_1_ROWS[0], 1, TOP_ROW_HEIGHTS_MM[3], false)}

            {/* Rows 5..68: Remaining 64 rows sharing 247.95mm equally */}
            <div className="flex-1 flex flex-col min-h-0">
              {COLUMN_1_ROWS.slice(1).map((row, idx, arr) =>
                renderSingleRow(row, 1, undefined, idx === arr.length - 1)
              )}
            </div>
          </div>

          {/* COLUMN 2 (Middle — 62.42mm: 4 fixed top rows + 64 equal rows = 68 unified rows) */}
          <div
            style={{ width: COL_GEOMETRY[2].colW }}
            className="shrink-0 h-full border-r border-black preprinted-border flex flex-col"
          >
            {COLUMN_2_ROWS.slice(0, 4).map((row, idx) =>
              renderSingleRow(row, 2, TOP_ROW_HEIGHTS_MM[idx], false)
            )}
            <div className="flex-1 flex flex-col min-h-0">
              {COLUMN_2_ROWS.slice(4).map((row, idx, arr) =>
                renderSingleRow(row, 2, undefined, idx === arr.length - 1)
              )}
            </div>
          </div>

          {/* COLUMN 3 (Right — 62.22mm: 4 fixed top rows + 64 equal rows = 68 unified rows) */}
          <div
            style={{ width: COL_GEOMETRY[3].colW }}
            className="shrink-0 h-full flex flex-col"
          >
            {COLUMN_3_ROWS.slice(0, 4).map((row, idx) =>
              renderSingleRow(row, 3, TOP_ROW_HEIGHTS_MM[idx], false)
            )}
            <div className="flex-1 flex flex-col min-h-0">
              {COLUMN_3_ROWS.slice(4).map((row, idx, arr) =>
                renderSingleRow(row, 3, undefined, idx === arr.length - 1)
              )}
            </div>
          </div>
        </div>

        {/* ================= FOOTER AREA (exact scan y=289.8mm) ================= */}
        <span
          style={{ top: '289.8mm', left: '18.9mm' }}
          className="absolute text-[8.5pt] font-form-kai-code font-bold text-black tracking-tight preprinted-only"
        >
          115.08.50本　C01126
        </span>

        <div
          style={{ top: '289.8mm', left: '135.5mm' }}
          className="absolute flex items-center gap-1 text-[8.5pt] font-form-serif font-bold text-black"
        >
          <span className="preprinted-only">日期序號：</span>
          {isPrint ? (
            <span style={{ color: inkColorHex }} className="font-form-kai-code text-[8.8pt] font-bold">
              {pageData.dateSerial}
            </span>
          ) : (
            <input
              type="text"
              value={pageData.dateSerial}
              onChange={(e) => onUpdatePageMeta?.({ dateSerial: e.target.value })}
              placeholder="選填"
              aria-label="日期序號"
              style={{ color: inkColorHex }}
              className="w-[28mm] font-form-kai-code text-[8.5pt] border-b border-dashed border-slate-400 focus:border-teal-700 bg-transparent focus:outline-none px-1"
            />
          )}
        </div>
      </div>

      {/* ================= FLOATING CELL EDITOR POPOVER (Screen Only) ================= */}
      {!isPrint && popover && (
        <div
          data-cell-popover="true"
          style={{ left: popover.x, top: popover.y }}
          className="absolute z-40 w-[232px] bg-white border border-slate-300 shadow-lg rounded-lg p-3 text-slate-900 select-text"
        >
          <div className="flex items-start justify-between gap-2 pb-2 mb-2 border-b border-slate-100">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">{popover.rowName}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">{popover.dayLabel}</div>
            </div>
            <button
              type="button"
              onClick={() => setPopover(null)}
              className="text-slate-400 hover:text-slate-700 text-xs px-1 leading-none"
              aria-label="關閉"
            >
              ✕
            </button>
          </div>

          {/* Mark style segmented control */}
          <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-100 rounded-md mb-2.5">
            {(
              [
                { id: 'tally', label: '正字' },
                { id: 'check', label: '打勾 ✓' },
                { id: 'number', label: '數字' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPopoverMode(opt.id)}
                className={`py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  popoverMode === opt.id
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {popoverMode !== 'check' && (
            <form onSubmit={handlePopoverSubmit} className="space-y-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setPopoverNumInput(String(Math.max(0, (parseInt(popoverNumInput, 10) || 0) - 1)))
                  }
                  className="w-8 h-8 rounded border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700"
                >
                  −
                </button>
                <input
                  ref={numInputRef}
                  type="number"
                  min={0}
                  max={999}
                  value={popoverNumInput}
                  onChange={(e) => setPopoverNumInput(e.target.value)}
                  className="flex-1 h-8 border border-slate-300 rounded px-2 text-center font-form-code font-semibold text-sm focus:outline-none focus:border-teal-600"
                />
                <button
                  type="button"
                  onClick={() =>
                    setPopoverNumInput(String(Math.min(999, (parseInt(popoverNumInput, 10) || 0) + 1)))
                  }
                  className="w-8 h-8 rounded border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700"
                >
                  +
                </button>
              </div>

              <div className="grid grid-cols-5 gap-1">
                {QUICK_NUMBERS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      onSetCellMark?.(popover.rowId, popover.daySlot, {
                        type: popoverMode,
                        count: n,
                      });
                      setPopover(null);
                    }}
                    className="py-1 text-[11px] font-form-code font-medium rounded border border-slate-200 hover:border-teal-600 hover:bg-teal-50 hover:text-teal-800 transition-colors"
                  >
                    {n}
                  </button>
                ))}
              </div>
            </form>
          )}

          <div className="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                onSetCellMark?.(popover.rowId, popover.daySlot, null);
                setPopover(null);
              }}
              className="text-xs text-red-600 hover:text-red-700 font-medium px-2 py-1 rounded hover:bg-red-50 transition-colors"
            >
              清除此格
            </button>
            <button
              type="button"
              onClick={() => handlePopoverSubmit()}
              className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded transition-colors"
            >
              套用
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
