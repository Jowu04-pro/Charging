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

  const renderColumnRows = (rows: FormRowDefinition[], _isCol1: boolean) => {
    return rows.map((row) => {
      if (row.kind === 'header') {
        return (
          <div
            key={row.id}
            className="flex items-stretch border-b border-black preprinted-border flex-1 min-h-0"
          >
            {/* 數量 Header */}
            <div className="w-[11.8mm] shrink-0 border-r border-black preprinted-border flex flex-col items-center justify-center relative preprinted-only">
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
            <div className="w-[12.6mm] shrink-0 border-r border-black preprinted-border flex items-center justify-center preprinted-only">
              <span className="font-form-serif text-[8.8pt] font-bold tracking-[0.15em] leading-none text-black">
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
            className="flex items-center justify-center border-b border-black preprinted-border flex-1 min-h-0 bg-neutral-100/60 print:bg-transparent preprinted-only"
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
        effectiveCode.length >= 9 ? 0.72 : effectiveCode.length === 8 ? 0.8 : effectiveCode.length === 7 ? 0.9 : 1;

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
          className={`flex items-stretch border-b last:border-b-0 border-black preprinted-border flex-1 min-h-0 transition-colors ${
            !isPrint && isMatchedSearch
              ? 'bg-amber-100/90 ring-1 ring-inset ring-amber-500'
              : !isPrint && hasAnyMark
              ? 'bg-teal-50/45 hover:bg-teal-50/80'
              : !isPrint && !row.discontinued
              ? 'hover:bg-slate-100/80'
              : ''
          }`}
        >
          {/* Quantity 2 sub-columns (11.8mm total -> 5.9mm each, matching physical paper) */}
          {row.discontinued ? (
            <div className="w-[11.8mm] shrink-0 border-r border-black preprinted-border flex items-center justify-center preprinted-only">
              <span className="font-form-serif text-[8.8pt] font-bold tracking-widest text-black leading-none">
                停用
              </span>
            </div>
          ) : (
            <div className="w-[11.8mm] shrink-0 border-r border-black preprinted-border flex items-stretch">
              {/* Day 1 sub-cell */}
              <button
                type="button"
                disabled={isPrint}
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
                className={`w-1/2 border-r border-black preprinted-border flex items-center justify-center p-0 m-0 focus:outline-none ${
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
                className={`w-1/2 flex items-center justify-center p-0 m-0 focus:outline-none ${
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

          {/* Code column (12.6mm) */}
          <div
            className={`w-[12.6mm] shrink-0 border-r border-black preprinted-border flex items-center justify-center px-[0.2mm] overflow-hidden ${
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
            className={`flex-1 flex items-center px-[0.7mm] overflow-hidden ${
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
    });
  };

  return (
    <div
      ref={sheetRef}
      className={`a4-sheet ${isOverprint ? 'overprint-mode' : ''} ${
        !isPrint ? 'shadow-sm border border-slate-300/90' : ''
      }`}
    >
      {/* Optional Reference Photo Overlay for Screen Verification */}
      {!isPrint && showPhotoOverlay && (
        <img
          src="./assets/aistudio/image_b9d9407d.png"
          alt="原醫院計價單掃描底圖對照"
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
            {/* Corner alignment crosshairs at exact table outer boundary */}
            <div className="absolute top-[26.0mm] left-[17.5mm] w-[186.5mm] h-[262.2mm] border border-dashed border-red-500/80" />
            <div className="absolute top-[23.2mm] left-[17.5mm] text-[6pt] text-red-600 font-form-code">
              + 校正框線 (X:{calibration.offsetX}mm Y:{calibration.offsetY}mm SX:{calibration.scaleX}% SY:{calibration.scaleY}%)
            </div>
            {/* Column dividers */}
            <div className="absolute top-[26.0mm] left-[79.1mm] h-[262.2mm] border-l border-dashed border-red-400/60" />
            <div className="absolute top-[26.0mm] left-[141.3mm] h-[262.2mm] border-l border-dashed border-red-400/60" />
          </div>
        )}

        {/* ================= HEADER AREA (0mm to 26.0mm) ================= */}
        {/* Top-Left Billing Dates (Printed in BOTH overprint & full mode!) */}
        <div
          style={{
            left: `${17.5 + calibration.dateBoxX}mm`,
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

        {/* Top-Center Hospital Title (Pre-printed — 標楷體) */}
        <div className="absolute top-[7.5mm] inset-x-0 flex flex-col items-center pointer-events-none preprinted-only">
          <div className="font-form-serif text-[14.5pt] font-bold tracking-[0.2em] text-black leading-tight">
            衛生福利部臺南醫院
          </div>
          <div className="font-form-serif text-[16.5pt] font-bold tracking-[0.06em] text-black leading-tight mt-[0.4mm]">
            內科病房治療費用及衛材使用紀錄單
          </div>
        </div>

        {/* Top-Right Bed Number + Patient Sticker Box */}
        <div className="absolute top-[7.5mm] right-[6.0mm] w-[34mm] flex flex-col items-start">
          <div className="flex items-baseline gap-1 w-full">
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
                className="w-[21mm] font-form-kai-code font-bold text-[10pt] bg-transparent border-b border-dashed border-slate-400 focus:border-teal-700 focus:bg-teal-50/50 focus:outline-none px-0.5 leading-tight"
              />
            )}
          </div>
          <div className="mt-[1.2mm] w-[33mm] h-[8.5mm] border border-black rounded-[1.5mm] flex items-center justify-center preprinted-only">
            <span className="font-form-serif text-[8pt] font-bold text-black tracking-wide">
              病患名條貼紙黏貼處
            </span>
          </div>
        </div>

        {/* Left outer margin label `約束→` */}
        <div className="absolute top-[28.2mm] left-[6.0mm] font-form-serif text-[9pt] font-bold text-black pointer-events-none preprinted-only">
          約束→
        </div>

        {/* ================= MAIN 3-COLUMN TABLE (y = 26.0mm, h = 262.2mm, x = 17.5mm, w = 186.5mm) ================= */}
        <div
          style={{
            top: '26.0mm',
            left: '17.5mm',
            width: '186.5mm',
            height: '262.2mm',
          }}
          className="absolute border-[1.2px] border-black preprinted-border flex items-stretch"
        >
          {/* COLUMN 1 (Left — measured 33.01% of 186.5mm => 17.50..79.06mm) */}
          <div className="w-[33.01%] h-full border-r-[1.2px] border-black preprinted-border flex flex-col">
            {/* Top Restraint Box — exact height of top 3 rows of Col 2/3 (3/67 = 4.4776%) */}
            <div
              style={{ height: 'calc(100% * 3 / 67)' }}
              className="shrink-0 border-b border-black preprinted-border px-[1.2mm] py-[0.5mm] flex items-center justify-between gap-1"
            >
              {/* Left: ※約束：□是 */}
              <div className="flex items-center gap-[0.8mm]">
                <span className="font-form-serif text-[9pt] font-bold text-black whitespace-nowrap preprinted-only">
                  ※約束：
                </span>
                <button
                  type="button"
                  disabled={isPrint}
                  onClick={() =>
                    onUpdatePageMeta?.({ restraintChecked: !pageData.restraintChecked })
                  }
                  aria-label="約束是"
                  className={`w-[3.4mm] h-[3.4mm] border border-black preprinted-border flex items-center justify-center relative ${
                    !isPrint ? 'cursor-pointer hover:bg-teal-100' : ''
                  }`}
                >
                  {pageData.restraintChecked && (
                    <TallyMark
                      mark={{ type: 'check', count: 1 }}
                      inkColor={calibration.inkColor}
                      scale={calibration.markScale * 0.95}
                    />
                  )}
                </button>
                <span className="font-form-serif text-[9pt] font-bold text-black preprinted-only">
                  是
                </span>
              </div>

              {/* Right: 解約：___ / 日期 ___ */}
              <div className="flex items-center gap-[1mm] flex-1 justify-end">
                <div className="flex flex-col text-[7.8pt] font-form-serif font-bold text-black leading-[1.12] preprinted-only shrink-0">
                  <span>解約：</span>
                  <span>日期</span>
                </div>
                {isPrint ? (
                  <span
                    style={{ color: inkColorHex }}
                    className="font-form-kai-code text-[8.5pt] font-bold w-[21mm] text-center truncate"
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
                    style={{ color: inkColorHex }}
                    className="w-[21mm] font-form-kai-code text-[8.5pt] font-bold border-b border-black/60 bg-transparent focus:bg-teal-50/70 focus:outline-none text-center"
                  />
                )}
              </div>
            </div>

            {/* Remaining 65 rows of Column 1 */}
            <div className="flex-1 flex flex-col min-h-0">
              {renderColumnRows(COLUMN_1_ROWS, true)}
            </div>
          </div>

          {/* COLUMN 2 (Middle — 67 rows, measured 33.37% of 186.5mm => 79.06..141.30mm) */}
          <div className="w-[33.37%] h-full border-r-[1.2px] border-black preprinted-border flex flex-col">
            {renderColumnRows(COLUMN_2_ROWS, false)}
          </div>

          {/* COLUMN 3 (Right — 67 rows, measured 33.62% of 186.5mm => 141.30..204.00mm) */}
          <div className="w-[33.62%] h-full flex flex-col">
            {renderColumnRows(COLUMN_3_ROWS, false)}
          </div>
        </div>

        {/* ================= FOOTER AREA (y = 289.2mm) ================= */}
        <div
          style={{ top: '289.2mm', left: '17.5mm', width: '186.5mm' }}
          className="absolute flex items-center justify-between text-[8.5pt] font-form-serif font-bold text-black"
        >
          <span className="font-form-kai-code tracking-tight preprinted-only">
            115.08.50本　C01126
          </span>
          <div className="flex items-center gap-1 pr-[24mm]">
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
