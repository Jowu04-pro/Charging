import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Printer,
  Undo2,
  Plus,
  Trash2,
  Search,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Eye,
  Check,
  Hash,
  Eraser,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Droplets,
  ClipboardList,
  Repeat,
} from 'lucide-react';
import {
  ActiveTool,
  BedRecord,
  BedRecurringRules,
  BillingCycleType,
  CellMark,
  DaySlot,
  HistorySnapshot,
  PageKey,
  PageSheetData,
  PrintCalibration,
  PrintMode,
  PrintPagesOption,
} from './types/billing';
import {
  ALL_FORM_ROWS,
  DEFAULT_CALIBRATION,
  ROUTINE_PRESETS,
  RoutinePreset,
  addDays,
  applyRecurringRulesToPages,
  createEmptyPageData,
  diffIsoDays,
  formatShortMD,
  getCycleDateInfo,
  getCycleDaySlots,
  getCycleKey,
  parseIsoDate,
  shiftBillingCycle,
  snapDateToCycle,
  switchCycleWithinWeek,
} from './data/formCatalog';
import { BillingSheet } from './components/BillingSheet';
import { SummaryView } from './components/SummaryView';
import { CalibrationPanel } from './components/CalibrationPanel';
import { PrintModal } from './components/PrintModal';

type AppTab = 'sheet' | 'summary' | 'calibration';

interface SuctionPromptState {
  pageKey: PageKey;
  daySlot: DaySlot;
  triggerCode: '47041C' | '47042C';
  triggerName: string;
  dayLabel: string;
}

const STORAGE_BEDS_KEY = 'tainan_med_billing_beds_v1';
const STORAGE_CAL_KEY = 'tainan_med_billing_cal_v1';

function applySingleRuleToFutureArchive(
  archive: Record<string, Record<PageKey, PageSheetData>> | undefined,
  rulePatch: BedRecurringRules,
  startIso: string
): Record<string, Record<PageKey, PageSheetData>> | undefined {
  if (!archive) return archive;
  const nextArchive: Record<string, Record<PageKey, PageSheetData>> = { ...archive };
  let touched = false;
  for (const [key, archivedPages] of Object.entries(archive)) {
    const sepIdx = key.indexOf(':');
    if (sepIdx === -1) continue;
    const cType = key.slice(0, sepIdx) as BillingCycleType;
    const cStart = key.slice(sepIdx + 1);
    if (cType !== 'mon-thu' && cType !== 'fri-sun') continue;
    nextArchive[key] = applyRecurringRulesToPages(archivedPages, cType, cStart, rulePatch, {
      onlyAfterIso: startIso,
    });
    touched = true;
  }
  return touched ? nextArchive : archive;
}

function getRelevantDueShortMD(startIso: string, intervalDays: number, cycleStartIso: string): string {
  const diff = diffIsoDays(startIso, cycleStartIso);
  const steps = Math.max(1, Math.ceil(diff / intervalDays));
  return formatShortMD(addDays(parseIsoDate(startIso), steps * intervalDays));
}

function createInitialBed(bedNumber = '501-1', refDate = new Date()): BedRecord {
  const { cycleType, cycleStartDate } = snapDateToCycle(refDate);
  return {
    id: `bed-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    bedNumber,
    patientNote: '',
    cycleType,
    cycleStartDate,
    pages: {
      page1: createEmptyPageData(),
      page2: createEmptyPageData(),
    },
    updatedAt: new Date().toISOString(),
  };
}

function loadBeds(): BedRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_BEDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return [createInitialBed('501-1')];
}

function loadCalibration(): PrintCalibration {
  try {
    const raw = localStorage.getItem(STORAGE_CAL_KEY);
    if (raw) {
      return { ...DEFAULT_CALIBRATION, ...JSON.parse(raw) };
    }
  } catch {
    // Ignore storage read errors
  }
  return { ...DEFAULT_CALIBRATION };
}

function countMarksOnPage(page: PageSheetData, hasDay2 = true): number {
  if (hasDay2) return Object.keys(page.marks).length;
  return Object.keys(page.marks).filter((key) => !key.endsWith(':1')).length;
}

export default function App() {
  const [beds, setBeds] = useState<BedRecord[]>(loadBeds);
  const [activeBedId, setActiveBedId] = useState<string>(() => loadBeds()[0].id);
  const [activeTab, setActiveTab] = useState<AppTab>('sheet');
  const [activePage, setActivePage] = useState<PageKey>('page1');
  const [activeTool, setActiveTool] = useState<ActiveTool>('tally');
  const [calibration, setCalibration] = useState<PrintCalibration>(loadCalibration);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [zoom, setZoom] = useState(1.0);
  const [searchQuery, setSearchQuery] = useState('');
  const [showPhotoOverlay, setShowPhotoOverlay] = useState(false);
  const [photoOverlayOpacity, setPhotoOverlayOpacity] = useState(0.28);

  // Add bed inline form
  const [newBedInput, setNewBedInput] = useState('');
  const [newBedNote, setNewBedNote] = useState('');
  const [confirmDeleteBedId, setConfirmDeleteBedId] = useState<string | null>(null);
  const [confirmClearPage, setConfirmClearPage] = useState(false);

  // Print state
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printMode, setPrintMode] = useState<PrintMode>('overprint');
  const [printPages, setPrintPages] = useState<PrintPagesOption>('both');
  const [printingTestGrid, setPrintingTestGrid] = useState(false);

  // Undo stack (max 40 snapshots)
  const [history, setHistory] = useState<HistorySnapshot[]>([]);
  const [presetNotice, setPresetNotice] = useState<string | null>(null);
  const [suctionPrompt, setSuctionPrompt] = useState<SuctionPromptState | null>(null);
  const [suctionQuickBar, setSuctionQuickBar] = useState<SuctionPromptState | null>(null);

  const activeBed = useMemo(() => {
    return beds.find((b) => b.id === activeBedId) || beds[0];
  }, [beds, activeBedId]);

  const dateInfo = useMemo(() => {
    return getCycleDateInfo(activeBed.cycleType, activeBed.cycleStartDate);
  }, [activeBed.cycleType, activeBed.cycleStartDate]);

  // Persist beds and calibration to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BEDS_KEY, JSON.stringify(beds));
    } catch {
      // Ignore quota errors
    }
  }, [beds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CAL_KEY, JSON.stringify(calibration));
    } catch {
      // Ignore quota errors
    }
  }, [calibration]);

  // Clean up test grid flag after print dialog closes
  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintingTestGrid(false);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  // Dismiss floating suction bar if user switches bed or billing cycle
  useEffect(() => {
    setSuctionQuickBar(null);
  }, [activeBed.id, activeBed.cycleType, activeBed.cycleStartDate]);

  const pushHistory = useCallback((bed: BedRecord) => {
    setHistory((prev) => [
      ...prev.slice(-39),
      {
        bedId: bed.id,
        pages: JSON.parse(JSON.stringify(bed.pages)),
        recurringRules: bed.recurringRules ? { ...bed.recurringRules } : undefined,
        cycleArchive: bed.cycleArchive
          ? JSON.parse(JSON.stringify(bed.cycleArchive))
          : undefined,
      },
    ]);
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setBeds((currBeds) =>
        currBeds.map((b) =>
          b.id === last.bedId
            ? {
                ...b,
                pages: last.pages,
                recurringRules: last.recurringRules,
                cycleArchive: last.cycleArchive,
                updatedAt: new Date().toISOString(),
              }
            : b
        )
      );
      return prev.slice(0, -1);
    });
  }, []);

  // Keyboard shortcuts (Escape dismisses modal/bar, 1-4 tool selection, Ctrl+Z undo, Ctrl+P open print modal)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (suctionPrompt || suctionQuickBar)) {
        e.preventDefault();
        setSuctionPrompt(null);
        setSuctionQuickBar(null);
        return;
      }

      const tag = (e.target as HTMLElement)?.tagName;
      const isEditingText = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isEditingText) {
        e.preventDefault();
        handleUndo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setPrintModalOpen(true);
        return;
      }

      if (!isEditingText && !suctionPrompt && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === '1') setActiveTool('tally');
        else if (e.key === '2') setActiveTool('check');
        else if (e.key === '3') setActiveTool('number');
        else if (e.key === '4') setActiveTool('erase');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, suctionPrompt, suctionQuickBar]);

  const updateActiveBed = useCallback(
    (updater: (bed: BedRecord) => BedRecord) => {
      setBeds((prev) =>
        prev.map((b) =>
          b.id === activeBed.id
            ? { ...updater(b), updatedAt: new Date().toISOString() }
            : b
        )
      );
    },
    [activeBed.id]
  );

  const setCellMark = useCallback(
    (pageKey: PageKey, rowId: string, daySlot: DaySlot, mark: CellMark | null) => {
      pushHistory(activeBed);
      updateActiveBed((bed) => {
        const key = `${rowId}:${daySlot}`;
        const nextMarks = { ...bed.pages[pageKey].marks };
        if (mark === null || mark.count <= 0) {
          delete nextMarks[key];
        } else {
          nextMarks[key] = mark;
        }
        return {
          ...bed,
          pages: {
            ...bed.pages,
            [pageKey]: {
              ...bed.pages[pageKey],
              marks: nextMarks,
            },
          },
        };
      });
    },
    [activeBed, pushHistory, updateActiveBed]
  );

  const handleCellClick = useCallback(
    (rowId: string, daySlot: DaySlot) => {
      if (activePage === 'page2' && !dateInfo.page2.hasDay2 && daySlot === 1) {
        return;
      }

      const key = `${rowId}:${daySlot}`;
      const existing = activeBed.pages[activePage].marks[key];

      if (activeTool === 'erase') {
        if (existing) setCellMark(activePage, rowId, daySlot, null);
        return;
      }

      const cycleSlots = getCycleDaySlots(activeBed.cycleType, activeBed.cycleStartDate);
      const clickedSlot = cycleSlots.find(
        (s) => s.pageKey === activePage && s.daySlot === daySlot
      );

      // Rule 1: 39004C-2 (c1-16) — 正字計次，每 3 天自動計價一次
      if (rowId === 'c1-16' && clickedSlot) {
        const nextCount = existing?.type === 'tally' ? Math.min(existing.count + 1, 999) : 1;
        const rulePatch: BedRecurringRules = { ivFluidStartDate: clickedSlot.isoDate };

        pushHistory(activeBed);
        updateActiveBed((bed) => {
          const updatedPages: Record<PageKey, PageSheetData> = {
            page1: { ...bed.pages.page1, marks: { ...bed.pages.page1.marks } },
            page2: { ...bed.pages.page2, marks: { ...bed.pages.page2.marks } },
          };
          updatedPages[activePage].marks[key] = { type: 'tally', count: nextCount };

          const withRecurring = applyRecurringRulesToPages(
            updatedPages,
            bed.cycleType,
            bed.cycleStartDate,
            rulePatch,
            { onlyAfterIso: clickedSlot.isoDate }
          );

          return {
            ...bed,
            pages: withRecurring,
            recurringRules: {
              ...bed.recurringRules,
              ...rulePatch,
            },
            cycleArchive: applySingleRuleToFutureArchive(
              bed.cycleArchive,
              rulePatch,
              clickedSlot.isoDate
            ),
          };
        });

        const nextDue = formatShortMD(addDays(parseIsoDate(clickedSlot.isoDate), 3));
        setPresetNotice(`已帶入 39004C-2（每 3 天自動計價，下次 ${nextDue}）`);
        return;
      }

      // Rule 2: I1 (c1-17) — 正字計次，帶入 E30155PW (c1-26) 及 G301AUPW (c1-41)，每 4 天自動計價一次
      if (rowId === 'c1-17' && clickedSlot) {
        const rulePatch: BedRecurringRules = { ivSetStartDate: clickedSlot.isoDate };

        pushHistory(activeBed);
        updateActiveBed((bed) => {
          const updatedPages: Record<PageKey, PageSheetData> = {
            page1: { ...bed.pages.page1, marks: { ...bed.pages.page1.marks } },
            page2: { ...bed.pages.page2, marks: { ...bed.pages.page2.marks } },
          };

          const incTally = (targetRowId: string) => {
            const targetKey = `${targetRowId}:${daySlot}`;
            const cur = updatedPages[activePage].marks[targetKey];
            updatedPages[activePage].marks[targetKey] = {
              type: 'tally',
              count: cur?.type === 'tally' ? Math.min(cur.count + 1, 999) : 1,
            };
          };

          incTally('c1-17'); // I1 靜脈留置針(插入)
          incTally('c1-26'); // E30155PW 精密免針式輸液套(IV-bag)
          incTally('c1-41'); // G301AUPW Iv注射帽

          const withRecurring = applyRecurringRulesToPages(
            updatedPages,
            bed.cycleType,
            bed.cycleStartDate,
            rulePatch,
            { onlyAfterIso: clickedSlot.isoDate }
          );

          return {
            ...bed,
            pages: withRecurring,
            recurringRules: {
              ...bed.recurringRules,
              ...rulePatch,
            },
            cycleArchive: applySingleRuleToFutureArchive(
              bed.cycleArchive,
              rulePatch,
              clickedSlot.isoDate
            ),
          };
        });

        const nextDue = formatShortMD(addDays(parseIsoDate(clickedSlot.isoDate), 4));
        setPresetNotice(`已帶入 I1 + E30155PW + G301AUPW（每 4 天自動計價，下次 ${nextDue}）`);
        return;
      }

      // Rule 3: 47018C (c2-15) — 打勾，往後天數皆自動勾選
      if (rowId === 'c2-15' && clickedSlot) {
        const nextCount = existing?.type === 'check' ? Math.min(existing.count + 1, 999) : 1;
        const rulePatch: BedRecurringRules = { ngFeedingStartDate: clickedSlot.isoDate };

        pushHistory(activeBed);
        updateActiveBed((bed) => {
          const updatedPages: Record<PageKey, PageSheetData> = {
            page1: { ...bed.pages.page1, marks: { ...bed.pages.page1.marks } },
            page2: { ...bed.pages.page2, marks: { ...bed.pages.page2.marks } },
          };
          updatedPages[activePage].marks[key] = { type: 'check', count: nextCount };

          const withRecurring = applyRecurringRulesToPages(
            updatedPages,
            bed.cycleType,
            bed.cycleStartDate,
            rulePatch,
            { onlyAfterIso: clickedSlot.isoDate }
          );

          return {
            ...bed,
            pages: withRecurring,
            recurringRules: {
              ...bed.recurringRules,
              ...rulePatch,
            },
            cycleArchive: applySingleRuleToFutureArchive(
              bed.cycleArchive,
              rulePatch,
              clickedSlot.isoDate
            ),
          };
        });

        setPresetNotice(`已勾選 47018C 胃灌食（${clickedSlot.shortMD} 起往後天數自動勾選）`);
        return;
      }

      // Rule 4a: 47041C (c2-09, 正字計次) — 不跳窗阻斷連點，顯示底部快捷選取列讓使用者點完筆數再帶入 12Fr./14Fr.
      if (rowId === 'c2-09' && clickedSlot) {
        const nextCount = existing?.type === 'tally' ? Math.min(existing.count + 1, 999) : 1;
        setCellMark(activePage, rowId, daySlot, { type: 'tally', count: nextCount });
        setSuctionQuickBar({
          pageKey: activePage,
          daySlot,
          triggerCode: '47041C',
          triggerName: '呼吸道抽吸(次)',
          dayLabel: clickedSlot.fullLabel,
        });
        return;
      }

      // Rule 4b: 47042C (c2-10, 打勾) — 計價後彈出 12Fr./14Fr. 抽痰管選取框
      if (rowId === 'c2-10' && clickedSlot) {
        const nextCount = existing?.type === 'check' ? Math.min(existing.count + 1, 999) : 1;
        setCellMark(activePage, rowId, daySlot, { type: 'check', count: nextCount });
        setSuctionQuickBar(null);
        setSuctionPrompt({
          pageKey: activePage,
          daySlot,
          triggerCode: '47042C',
          triggerName: '呼吸道抽吸(八次以上/天)',
          dayLabel: clickedSlot.fullLabel,
        });
        return;
      }

      // Rule 5: 56022C (c2-30) — 正字計次或打勾，連動帶入 1905J3GM (c3-29 Y紗4X4) 正字計次 +1
      if (rowId === 'c2-30') {
        const targetType = activeTool === 'check' ? 'check' : 'tally';
        const nextCount =
          existing?.type === targetType ? Math.min(existing.count + 1, 999) : 1;

        pushHistory(activeBed);
        updateActiveBed((bed) => {
          const nextMarks = { ...bed.pages[activePage].marks };
          nextMarks[key] = { type: targetType, count: nextCount };

          const yGauzeKey = `c3-29:${daySlot}`;
          const existingY = nextMarks[yGauzeKey];
          nextMarks[yGauzeKey] = {
            type: 'tally',
            count: existingY?.type === 'tally' ? Math.min(existingY.count + 1, 999) : 1,
          };

          return {
            ...bed,
            pages: {
              ...bed.pages,
              [activePage]: {
                ...bed.pages[activePage],
                marks: nextMarks,
              },
            },
          };
        });

        setPresetNotice('已帶入 56022C 並連動 1905J3GM (Y紗 4X4) +1');
        return;
      }

      if (activeTool === 'check') {
        if (existing && existing.type === 'check') {
          setCellMark(activePage, rowId, daySlot, {
            type: 'check',
            count: Math.min(existing.count + 1, 999),
          });
        } else {
          setCellMark(activePage, rowId, daySlot, { type: 'check', count: 1 });
        }
        return;
      }

      if (activeTool === 'tally') {
        if (existing && existing.type === 'tally') {
          setCellMark(activePage, rowId, daySlot, {
            type: 'tally',
            count: Math.min(existing.count + 1, 999),
          });
        } else {
          setCellMark(activePage, rowId, daySlot, { type: 'tally', count: 1 });
        }
      }
    },
    [activeBed, activePage, activeTool, dateInfo.page2.hasDay2, pushHistory, setCellMark, updateActiveBed]
  );

  const handleSelectSuctionTube = useCallback(
    (size: '12Fr' | '14Fr', target?: SuctionPromptState | null) => {
      const ctx = target ?? suctionPrompt ?? suctionQuickBar;
      if (!ctx) return;
      const targetRowId = size === '12Fr' ? 'c3-49' : 'c3-50';
      const targetCode = size === '12Fr' ? '210811YP' : '210812YP';
      setCellMark(ctx.pageKey, targetRowId, ctx.daySlot, {
        type: 'number',
        count: 8,
      });
      setSuctionPrompt(null);
      setSuctionQuickBar(null);
      setPresetNotice(`已帶入 ${targetCode}（${size}. 抽痰管）數量 8`);
    },
    [setCellMark, suctionPrompt, suctionQuickBar]
  );

  const handleCancelRecurringRule = useCallback(
    (ruleKey: keyof BedRecurringRules, label: string) => {
      pushHistory(activeBed);
      updateActiveBed((bed) => {
        const nextRules: BedRecurringRules = { ...bed.recurringRules };
        delete nextRules[ruleKey];
        const hasAny = Boolean(
          nextRules.ivFluidStartDate || nextRules.ivSetStartDate || nextRules.ngFeedingStartDate
        );
        return {
          ...bed,
          recurringRules: hasAny ? nextRules : undefined,
        };
      });
      setPresetNotice(`已停止「${label}」自動排程`);
    },
    [activeBed, pushHistory, updateActiveBed]
  );

  const handleCellContextMenu = useCallback(
    (rowId: string, daySlot: DaySlot) => {
      const key = `${rowId}:${daySlot}`;
      const existing = activeBed.pages[activePage].marks[key];
      if (!existing) return;

      if (existing.count <= 1) {
        setCellMark(activePage, rowId, daySlot, null);
      } else {
        setCellMark(activePage, rowId, daySlot, {
          ...existing,
          count: existing.count - 1,
        });
      }
    },
    [activeBed, activePage, setCellMark]
  );

  const handleUpdatePageMeta = useCallback(
    (patch: Partial<PageSheetData>) => {
      updateActiveBed((bed) => ({
        ...bed,
        pages: {
          ...bed.pages,
          [activePage]: {
            ...bed.pages[activePage],
            ...patch,
          },
        },
      }));
    },
    [activePage, updateActiveBed]
  );

  const handleUpdateCustomLabel = useCallback(
    (rowId: string, field: 'code' | 'name', value: string) => {
      updateActiveBed((bed) => ({
        ...bed,
        pages: {
          ...bed.pages,
          [activePage]: {
            ...bed.pages[activePage],
            customLabels: {
              ...bed.pages[activePage].customLabels,
              [rowId]: {
                ...bed.pages[activePage].customLabels[rowId],
                [field]: value,
              },
            },
          },
        },
      }));
    },
    [activePage, updateActiveBed]
  );

  // Cycle controls with per-cycle archiving and recurring schedule auto-fill
  const navigateToCycle = useCallback(
    (targetCycleType: BillingCycleType, targetCycleStartDate: string) => {
      if (
        targetCycleType === activeBed.cycleType &&
        targetCycleStartDate === activeBed.cycleStartDate
      ) {
        return;
      }

      updateActiveBed((bed) => {
        const oldKey = getCycleKey(bed.cycleType, bed.cycleStartDate);
        const nextKey = getCycleKey(targetCycleType, targetCycleStartDate);
        const nextArchive: Record<string, Record<PageKey, PageSheetData>> = {
          ...(bed.cycleArchive || {}),
          [oldKey]: {
            page1: bed.pages.page1,
            page2: bed.pages.page2,
          },
        };

        const existingArchived = nextArchive[nextKey];
        const nextPages: Record<PageKey, PageSheetData> = existingArchived
          ? {
              page1: { ...existingArchived.page1, customDateLabel: undefined },
              page2: { ...existingArchived.page2, customDateLabel: undefined },
            }
          : applyRecurringRulesToPages(
              {
                page1: createEmptyPageData(),
                page2: createEmptyPageData(),
              },
              targetCycleType,
              targetCycleStartDate,
              bed.recurringRules
            );

        return {
          ...bed,
          cycleType: targetCycleType,
          cycleStartDate: targetCycleStartDate,
          pages: nextPages,
          cycleArchive: nextArchive,
        };
      });
    },
    [activeBed.cycleStartDate, activeBed.cycleType, updateActiveBed]
  );

  const handleCycleTypeSwitch = (targetType: BillingCycleType) => {
    const next = switchCycleWithinWeek(activeBed.cycleType, activeBed.cycleStartDate, targetType);
    navigateToCycle(next.cycleType, next.cycleStartDate);
  };

  const handleShiftCycle = (direction: 1 | -1) => {
    const next = shiftBillingCycle(activeBed.cycleType, activeBed.cycleStartDate, direction);
    navigateToCycle(next.cycleType, next.cycleStartDate);
  };

  const handlePickAnyDate = (isoDate: string) => {
    if (!isoDate) return;
    const snapped = snapDateToCycle(parseIsoDate(isoDate));
    navigateToCycle(snapped.cycleType, snapped.cycleStartDate);
  };

  const handleAddBed = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newBedInput.trim();
    if (!trimmed) return;
    const created: BedRecord = {
      id: `bed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      bedNumber: trimmed,
      patientNote: newBedNote.trim(),
      cycleType: activeBed.cycleType,
      cycleStartDate: activeBed.cycleStartDate,
      pages: {
        page1: createEmptyPageData(),
        page2: createEmptyPageData(),
      },
      updatedAt: new Date().toISOString(),
    };
    setBeds((prev) => [created, ...prev]);
    setActiveBedId(created.id);
    setNewBedInput('');
    setNewBedNote('');
  };

  const handleDeleteBed = (id: string) => {
    if (beds.length <= 1) {
      // Reset single bed instead of deleting all
      const fresh = createInitialBed('501-1');
      setBeds([fresh]);
      setActiveBedId(fresh.id);
      setConfirmDeleteBedId(null);
      return;
    }
    const nextBeds = beds.filter((b) => b.id !== id);
    setBeds(nextBeds);
    if (activeBedId === id) {
      setActiveBedId(nextBeds[0].id);
    }
    setConfirmDeleteBedId(null);
  };

  const handleClearCurrentPage = () => {
    pushHistory(activeBed);
    updateActiveBed((bed) => ({
      ...bed,
      pages: {
        ...bed.pages,
        [activePage]: createEmptyPageData(),
      },
    }));
    setConfirmClearPage(false);
  };

  const handleApplyRoutinePreset = useCallback(
    (preset: RoutinePreset) => {
      const pageDates = activePage === 'page1' ? dateInfo.page1 : dateInfo.page2;
      const slots: DaySlot[] = pageDates.hasDay2 ? [0, 1] : [0];
      const allPresetRowIds = new Set(
        ROUTINE_PRESETS.flatMap((p) => p.items.map((item) => item.rowId))
      );
      const selectedRowIds = new Set(preset.items.map((item) => item.rowId));

      pushHistory(activeBed);
      updateActiveBed((bed) => {
        const nextMarks = { ...bed.pages[activePage].marks };
        // On Sunday single-day page, ensure the disabled right sub-column (:1) stays strictly blank
        if (!pageDates.hasDay2) {
          for (const key of Object.keys(nextMarks)) {
            if (key.endsWith(':1')) {
              delete nextMarks[key];
            }
          }
        }
        // Remove routine-preset items that are not in the newly selected preset (e.g. 3cc/20cc/19G when switching 有點滴 -> 無點滴)
        for (const rowId of allPresetRowIds) {
          if (!selectedRowIds.has(rowId)) {
            for (const slot of slots) {
              delete nextMarks[`${rowId}:${slot}`];
            }
          }
        }
        // Apply all items in the selected preset
        for (const item of preset.items) {
          for (const slot of slots) {
            nextMarks[`${item.rowId}:${slot}`] = { ...item.mark };
          }
        }
        return {
          ...bed,
          pages: {
            ...bed.pages,
            [activePage]: {
              ...bed.pages[activePage],
              marks: nextMarks,
            },
          },
        };
      });

      setPresetNotice(`已帶入「${preset.label}」`);
    },
    [activeBed, activePage, dateInfo, pushHistory, updateActiveBed]
  );

  useEffect(() => {
    if (!presetNotice) return;
    const timer = window.setTimeout(() => setPresetNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [presetNotice]);

  const handleClearEntireCycle = () => {
    updateActiveBed((bed) => ({
      ...bed,
      pages: {
        page1: createEmptyPageData(),
        page2: createEmptyPageData(),
      },
    }));
  };

  const handleExecutePrint = () => {
    setPrintModalOpen(false);
    setPrintingTestGrid(false);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const handlePrintTestPage = () => {
    setPrintMode('overprint');
    setPrintPages(activePage);
    setPrintingTestGrid(true);
    setTimeout(() => {
      window.print();
    }, 100);
  };

  // Search matches for quick jump
  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return ALL_FORM_ROWS.filter(
      (r) =>
        r.kind === 'item' &&
        !r.discontinued &&
        ((r.name && r.name.toLowerCase().includes(q)) ||
          (r.code && r.code.toLowerCase().includes(q)))
    ).slice(0, 8);
  }, [searchQuery]);

  const scrollToRow = (rowId: string) => {
    setActiveTab('sheet');
    setTimeout(() => {
      const el = document.querySelector(`[data-row-id="${rowId}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);
  };

  const p1MarkCount = countMarksOnPage(activeBed.pages.page1, dateInfo.page1.hasDay2);
  const p2MarkCount = countMarksOnPage(activeBed.pages.page2, dateInfo.page2.hasDay2);

  const effectivePrintCalibration: PrintCalibration = printingTestGrid
    ? { ...calibration, showTestGrid: true }
    : calibration;

  return (
    <>
      {/* ================= SCREEN APPLICATION (hidden when printing) ================= */}
      <div className="min-h-screen flex flex-col bg-[#F4F6F8] text-slate-900 no-print">
        {/* TOP BAR — Strictly 3 zones separated by gap-8 */}
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 sticky top-0 z-30">
          {/* Zone 1: Brand Title */}
          <div className="text-[15px] font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            臺南醫院內科計價單
          </div>

          {/* Zone 2: Clean Text Nav Links */}
          <nav className="flex items-center gap-7 h-full">
            {(
              [
                { id: 'sheet', label: '表單點選' },
                { id: 'summary', label: `計價彙總 (${p1MarkCount + p2MarkCount})` },
                { id: 'calibration', label: '套印校正' },
              ] as { id: AppTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-full inline-flex items-center text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'border-teal-700 text-teal-800'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setPrintModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              列印計價單
            </button>
          </div>
        </header>

        {/* WORKSPACE BODY */}
        <div className="flex-1 flex min-h-0">
          {/* LEFT SIDEBAR (visible on sheet view, collapsible) */}
          {activeTab === 'sheet' && sidebarOpen && (
            <aside className="w-[276px] shrink-0 bg-white border-r border-slate-200 flex flex-col overflow-y-auto">
              {/* 1. Billing Cycle & Double-Sided Page Control */}
              <div className="p-4 border-b border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">計價週期與分頁</span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleShiftCycle(-1)}
                      className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
                      title="上一個計價週期"
                      aria-label="上一個計價週期"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShiftCycle(1)}
                      className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
                      title="下一個計價週期"
                      aria-label="下一個計價週期"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Cycle Type Segmented Toggle */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => handleCycleTypeSwitch('mon-thu')}
                    className={`py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      activeBed.cycleType === 'mon-thu'
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    週一～週四
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCycleTypeSwitch('fri-sun')}
                    className={`py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      activeBed.cycleType === 'fri-sun'
                        ? 'bg-white text-teal-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    週五～週日
                  </button>
                </div>

                {/* Date Picker to jump to any week */}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 shrink-0">起始日期</span>
                  <input
                    type="date"
                    value={activeBed.cycleStartDate}
                    onChange={(e) => handlePickAnyDate(e.target.value)}
                    aria-label="選擇週期日期"
                    className="h-7 px-2 border border-slate-200 rounded font-form-code text-xs text-slate-800 focus:outline-none focus:border-teal-600"
                  />
                </div>

                <div className="text-[11px] font-form-code text-slate-600 tabular-nums">
                  {dateInfo.rangeLabel}
                </div>

                {/* Double-sided Page Buttons */}
                <div className="space-y-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setActivePage('page1')}
                    className={`w-full text-left px-3 py-2.5 rounded-md border transition-colors ${
                      activePage === 'page1'
                        ? 'border-teal-700 bg-teal-50/60'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900">第 1 頁（正面）</span>
                      <span className="text-[11px] font-form-code text-teal-800 font-semibold tabular-nums">
                        {dateInfo.page1.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      左格 {dateInfo.page1.day1} · 右格 {dateInfo.page1.day2} · 已記 {p1MarkCount} 格
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivePage('page2')}
                    className={`w-full text-left px-3 py-2.5 rounded-md border transition-colors ${
                      activePage === 'page2'
                        ? 'border-teal-700 bg-teal-50/60'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900">第 2 頁（反面）</span>
                      <span className="text-[11px] font-form-code text-teal-800 font-semibold tabular-nums">
                        {dateInfo.page2.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      {dateInfo.page2.hasDay2
                        ? `左格 ${dateInfo.page2.day1} · 右格 ${dateInfo.page2.day2}`
                        : `左格 ${dateInfo.page2.day1} · 週日僅計一天`}{' '}
                      · 已記 {p2MarkCount} 格
                    </div>
                  </button>
                </div>
              </div>

              {/* 2. Quick Item Search */}
              <div className="p-4 border-b border-slate-200 space-y-2">
                <label htmlFor="item-search" className="block text-xs font-semibold text-slate-900">
                  快速尋找項目／代碼
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="item-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="輸入如 空針、抽痰、47013C"
                    className="w-full h-8 pl-8 pr-7 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      aria-label="清除搜尋"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {searchMatches.length > 0 && (
                  <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-44 overflow-y-auto">
                    {searchMatches.map((row) => (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => scrollToRow(row.id)}
                        className="w-full text-left px-2.5 py-1.5 hover:bg-amber-50/80 transition-colors flex items-center justify-between gap-2"
                      >
                        <span className="text-xs text-slate-800 truncate">{row.name}</span>
                        <span className="text-[10px] font-form-code text-slate-400 shrink-0">
                          {row.code}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Ward Bed List */}
              <div className="p-4 flex-1 flex flex-col min-h-0">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold text-slate-900">
                    床號紀錄清單（{beds.length}）
                  </span>
                </div>

                {/* Add Bed Form */}
                <form onSubmit={handleAddBed} className="space-y-1.5 mb-3">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newBedInput}
                      onChange={(e) => setNewBedInput(e.target.value)}
                      placeholder="輸入床號（如 502-2）"
                      className="flex-1 h-8 px-2.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                    />
                    <button
                      type="submit"
                      className="h-8 px-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-md text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      新增
                    </button>
                  </div>
                  <input
                    type="text"
                    value={newBedNote}
                    onChange={(e) => setNewBedNote(e.target.value)}
                    placeholder="選填備註（僅螢幕顯示，不印出）"
                    className="w-full h-7 px-2.5 text-[11px] border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                  />
                </form>

                {/* Beds List */}
                <div className="space-y-1 overflow-y-auto">
                  {beds.map((bed) => {
                    const info = getCycleDateInfo(bed.cycleType, bed.cycleStartDate);
                    const totalCells =
                      countMarksOnPage(bed.pages.page1, info.page1.hasDay2) +
                      countMarksOnPage(bed.pages.page2, info.page2.hasDay2);
                    const isSelected = bed.id === activeBed.id;
                    const isDeleting = confirmDeleteBedId === bed.id;

                    return (
                      <div
                        key={bed.id}
                        className={`rounded-md border transition-colors ${
                          isSelected
                            ? 'border-teal-700 bg-teal-50/50'
                            : 'border-slate-200/80 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between px-2.5 py-2 gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveBedId(bed.id);
                              setConfirmDeleteBedId(null);
                            }}
                            className="flex-1 text-left min-w-0"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-form-code font-semibold text-slate-900">
                                {bed.bedNumber || '未命名床號'}
                              </span>
                              {bed.patientNote && (
                                <span className="text-[11px] text-slate-500 truncate">
                                  · {bed.patientNote}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums truncate">
                              {info.page1.day1}–{info.page2.day2 ?? info.page2.day1} · {totalCells} 格
                            </div>
                          </button>

                          {isDeleting ? (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleDeleteBed(bed.id)}
                                className="px-1.5 py-0.5 text-[11px] font-medium bg-red-600 text-white rounded hover:bg-red-700"
                              >
                                刪除
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBedId(null)}
                                className="px-1.5 py-0.5 text-[11px] text-slate-600 hover:text-slate-900"
                              >
                                取消
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBedId(bed.id)}
                              className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors shrink-0"
                              title="刪除此床紀錄"
                              aria-label={`刪除床號 ${bed.bedNumber}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </aside>
          )}

          {/* MAIN VIEWPORT */}
          <main className="flex-1 min-w-0 flex flex-col">
            {activeTab === 'sheet' && (
              <>
                {/* Marking Toolbar */}
                <div className="bg-white border-b border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-3 sticky top-14 z-20">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setSidebarOpen((v) => !v)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
                      title={sidebarOpen ? '收合側欄' : '展開側欄'}
                      aria-label={sidebarOpen ? '收合側欄' : '展開側欄'}
                    >
                      {sidebarOpen ? (
                        <PanelLeftClose className="w-4 h-4" />
                      ) : (
                        <PanelLeftOpen className="w-4 h-4" />
                      )}
                    </button>

                    {/* Active Tool Selector */}
                    <div
                      className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md"
                      role="group"
                      aria-label="計價標記工具"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveTool('tally')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          activeTool === 'tally'
                            ? 'bg-white text-teal-800 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <span className="font-form-serif font-bold text-sm leading-none">正</span>
                        正字計次
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTool('check')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          activeTool === 'check'
                            ? 'bg-white text-teal-800 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        打勾
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTool('number')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          activeTool === 'number'
                            ? 'bg-white text-teal-800 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Hash className="w-3.5 h-3.5" />
                        數字輸入
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTool('erase')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          activeTool === 'erase'
                            ? 'bg-white text-red-700 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Eraser className="w-3.5 h-3.5" />
                        清除
                      </button>
                    </div>

                    {/* Routine Billing Quick Presets */}
                    <div
                      className="inline-flex items-center gap-1.5 pl-2 border-l border-slate-200"
                      role="group"
                      aria-label="常規計價快捷帶入"
                    >
                      {ROUTINE_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleApplyRoutinePreset(preset)}
                          title={`一鍵帶入本頁：${preset.description}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50/80 hover:bg-teal-100/90 border border-teal-200/90 rounded-md transition-colors whitespace-nowrap"
                        >
                          {preset.id === 'with-iv' ? (
                            <Droplets className="w-3.5 h-3.5 text-teal-700" />
                          ) : (
                            <ClipboardList className="w-3.5 h-3.5 text-teal-700" />
                          )}
                          {preset.label}
                        </button>
                      ))}
                      {presetNotice && (
                        <span className="text-[11px] font-medium text-teal-700 whitespace-nowrap pl-0.5">
                          {presetNotice}
                        </span>
                      )}
                    </div>

                    {/* Undo */}
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={history.length === 0}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap"
                      title="復原上一步 (Ctrl+Z)"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      復原
                    </button>

                    {/* Clear current page with inline confirmation */}
                    {confirmClearPage ? (
                      <div className="inline-flex items-center gap-1.5 text-xs bg-red-50 border border-red-200 px-2.5 py-1 rounded-md">
                        <span className="text-red-800">清空本頁全部標記？</span>
                        <button
                          type="button"
                          onClick={handleClearCurrentPage}
                          className="font-semibold text-red-700 hover:underline"
                        >
                          確定
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearPage(false)}
                          className="text-slate-500 hover:text-slate-800"
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearPage(true)}
                        disabled={
                          countMarksOnPage(
                            activeBed.pages[activePage],
                            activePage === 'page1' ? dateInfo.page1.hasDay2 : dateInfo.page2.hasDay2
                          ) === 0
                        }
                        className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-red-700 disabled:opacity-40 transition-colors whitespace-nowrap"
                      >
                        清空本頁
                      </button>
                    )}
                  </div>

                  {/* Right controls: Page indicator + Photo Overlay + Zoom */}
                  <div className="flex items-center gap-3">
                    <span className="hidden xl:inline text-[11px] text-slate-500 whitespace-nowrap">
                      左鍵點選標記 · 右鍵減 1／清除 · 雙擊輸入數字
                    </span>

                    <button
                      type="button"
                      onClick={() => setShowPhotoOverlay((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                        showPhotoOverlay
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                      title="疊合醫院原紙張掃描照片確認位置"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      原紙對照
                    </button>

                    <div className="inline-flex items-center border border-slate-200 rounded-md bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(2))))}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 transition-colors"
                        aria-label="縮小檢視"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoom(1.0)}
                        className="px-2 text-xs font-form-code text-slate-700 tabular-nums hover:bg-slate-50"
                        title="重設為 100%"
                      >
                        {Math.round(zoom * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 transition-colors"
                        aria-label="放大檢視"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Page Context Strip + Scrollable A4 Sheet Desk */}
                <div className="flex-1 overflow-auto p-6 flex flex-col items-center">
                  {/* Clean unboxed page status line above sheet */}
                  <div className="w-full max-w-[210mm] flex flex-wrap items-center justify-between gap-2 mb-3 text-xs text-slate-600">
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="font-semibold text-slate-900">
                        床號 {activeBed.bedNumber || '未填寫'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {activePage === 'page1' ? '第 1 頁（正面）' : '第 2 頁（反面）'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-form-code font-medium text-teal-800">
                        {activePage === 'page1' ? dateInfo.page1.label : dateInfo.page2.label}
                      </span>
                      {activePage === 'page2' && !dateInfo.page2.hasDay2 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 font-medium">週日僅計左格一天</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActivePage(activePage === 'page1' ? 'page2' : 'page1')}
                        className="text-teal-700 hover:text-teal-900 font-medium underline underline-offset-2 whitespace-nowrap"
                      >
                        切換至{activePage === 'page1' ? '第 2 頁（反面）' : '第 1 頁（正面）'}
                      </button>
                    </div>
                  </div>

                  {/* Active Recurring Auto-Billing Schedule Bar */}
                  {(activeBed.recurringRules?.ivFluidStartDate ||
                    activeBed.recurringRules?.ivSetStartDate ||
                    activeBed.recurringRules?.ngFeedingStartDate) && (
                    <div className="w-full max-w-[210mm] mb-3 px-3 py-2 bg-white border border-slate-200 rounded-md flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-teal-800 shrink-0">
                        <Repeat className="w-3.5 h-3.5" />
                        自動計價排程
                      </span>

                      {activeBed.recurringRules?.ivFluidStartDate && (
                        <span className="inline-flex items-center gap-1.5 pl-3 border-l border-slate-200 tabular-nums">
                          <span>
                            <strong className="font-form-code text-slate-900">39004C-2</strong>{' '}
                            每 3 天（起{' '}
                            {formatShortMD(parseIsoDate(activeBed.recurringRules.ivFluidStartDate))}
                            ，下次{' '}
                            {getRelevantDueShortMD(
                              activeBed.recurringRules.ivFluidStartDate,
                              3,
                              activeBed.cycleStartDate
                            )}
                            ）
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCancelRecurringRule('ivFluidStartDate', '39004C-2 每3天')
                            }
                            className="p-0.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                            title="停止 39004C-2 每 3 天自動排程"
                            aria-label="停止 39004C-2 自動排程"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      )}

                      {activeBed.recurringRules?.ivSetStartDate && (
                        <span className="inline-flex items-center gap-1.5 pl-3 border-l border-slate-200 tabular-nums">
                          <span>
                            <strong className="font-form-code text-slate-900">
                              I1 + 輸液套 + 注射帽
                            </strong>{' '}
                            每 4 天（起{' '}
                            {formatShortMD(parseIsoDate(activeBed.recurringRules.ivSetStartDate))}
                            ，下次{' '}
                            {getRelevantDueShortMD(
                              activeBed.recurringRules.ivSetStartDate,
                              4,
                              activeBed.cycleStartDate
                            )}
                            ）
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCancelRecurringRule('ivSetStartDate', 'I1+輸液套+注射帽 每4天')
                            }
                            className="p-0.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                            title="停止 I1 每 4 天自動排程"
                            aria-label="停止 I1 自動排程"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      )}

                      {activeBed.recurringRules?.ngFeedingStartDate && (
                        <span className="inline-flex items-center gap-1.5 pl-3 border-l border-slate-200 tabular-nums">
                          <span>
                            <strong className="font-form-code text-slate-900">47018C</strong>{' '}
                            胃灌食 每日（起{' '}
                            {formatShortMD(
                              parseIsoDate(activeBed.recurringRules.ngFeedingStartDate)
                            )}
                            ）
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCancelRecurringRule('ngFeedingStartDate', '47018C 胃灌食 每日')
                            }
                            className="p-0.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                            title="停止 47018C 每日自動勾選排程"
                            aria-label="停止 47018C 自動排程"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      )}
                    </div>
                  )}

                  {/* Scaled A4 Billing Sheet Container */}
                  <div
                    style={{
                      width: `calc(210mm * ${zoom})`,
                      height: `calc(297mm * ${zoom})`,
                    }}
                    className="relative shrink-0"
                  >
                    <div
                      style={{
                        transform: `scale(${zoom})`,
                        transformOrigin: 'top left',
                      }}
                    >
                      <BillingSheet
                        bedNumber={activeBed.bedNumber}
                        pageKey={activePage}
                        pageData={activeBed.pages[activePage]}
                        dateInfo={dateInfo}
                        calibration={calibration}
                        variant="screen"
                        activeTool={activeTool}
                        searchQuery={searchQuery}
                        showPhotoOverlay={showPhotoOverlay}
                        photoOverlayOpacity={photoOverlayOpacity}
                        onCellClick={(rowId, daySlot) => handleCellClick(rowId, daySlot)}
                        onCellContextMenu={(rowId, daySlot) => handleCellContextMenu(rowId, daySlot)}
                        onSetCellMark={(rowId, daySlot, mark) =>
                          setCellMark(activePage, rowId, daySlot, mark)
                        }
                        onUpdatePageMeta={handleUpdatePageMeta}
                        onUpdateBedNumber={(val) =>
                          updateActiveBed((bed) => ({ ...bed, bedNumber: val }))
                        }
                        onUpdateCustomLabel={handleUpdateCustomLabel}
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'summary' && (
              <div className="flex-1 overflow-auto">
                <SummaryView
                  bed={activeBed}
                  dateInfo={dateInfo}
                  calibration={calibration}
                  onSetCellMark={setCellMark}
                  onJumpToSheet={(page) => {
                    setActivePage(page);
                    setActiveTab('sheet');
                  }}
                  onOpenPrint={() => setPrintModalOpen(true)}
                  onClearBedCycle={handleClearEntireCycle}
                />
              </div>
            )}

            {activeTab === 'calibration' && (
              <div className="flex-1 overflow-auto">
                <CalibrationPanel
                  bed={activeBed}
                  activePage={activePage}
                  dateInfo={dateInfo}
                  calibration={calibration}
                  showPhotoOverlay={showPhotoOverlay}
                  photoOverlayOpacity={photoOverlayOpacity}
                  onChangeCalibration={setCalibration}
                  onTogglePhotoOverlay={setShowPhotoOverlay}
                  onChangeOverlayOpacity={setPhotoOverlayOpacity}
                  onPrintTestPage={handlePrintTestPage}
                />
              </div>
            )}
          </main>
        </div>
      </div>

      {/* ================= NON-BLOCKING FLOATING SUCTION QUICK BAR (47041C) ================= */}
      {suctionQuickBar && activeTab === 'sheet' && (
        <div
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-2rem)] bg-white border border-teal-600/80 shadow-lg rounded-lg px-4 py-2.5 flex flex-wrap items-center gap-3 no-print"
          role="region"
          aria-label="抽痰管快捷帶入"
        >
          <div className="text-xs text-slate-700 tabular-nums">
            <span className="font-bold text-slate-900 font-form-code">
              {suctionQuickBar.triggerCode}
            </span>{' '}
            <span>{suctionQuickBar.dayLabel}</span>
            {(() => {
              const liveMark =
                activeBed.pages[suctionQuickBar.pageKey].marks[
                  `c2-09:${suctionQuickBar.daySlot}`
                ];
              return liveMark ? (
                <span className="text-teal-800 font-semibold">（已點 {liveMark.count} 次）</span>
              ) : null;
            })()}
            <span className="text-slate-400 mx-1.5">·</span>
            <span className="text-slate-600">點完次數後選取抽痰管：</span>
          </div>

          <div className="flex items-center gap-2">
            {(
              [
                { size: '12Fr' as const, rowId: 'c3-49', code: '210811YP' },
                { size: '14Fr' as const, rowId: 'c3-50', code: '210812YP' },
              ] as const
            ).map((opt) => {
              const cur =
                activeBed.pages[suctionQuickBar.pageKey].marks[
                  `${opt.rowId}:${suctionQuickBar.daySlot}`
                ];
              return (
                <button
                  key={opt.size}
                  type="button"
                  onClick={() => handleSelectSuctionTube(opt.size, suctionQuickBar)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap tabular-nums"
                  title={`帶入 ${opt.code} 數量 8`}
                >
                  <span>{opt.size}. 帶入 8</span>
                  <span className="text-[10px] font-form-code text-teal-100 font-normal">
                    {cur ? `(現 ${cur.count})` : opt.code}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setSuctionQuickBar(null)}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded transition-colors"
              title="關閉快捷列 (Esc)"
              aria-label="關閉抽痰管快捷列"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ================= SUCTION TUBE 12Fr / 14Fr SELECTION MODAL ================= */}
      {suctionPrompt && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="suction-modal-title"
          onClick={() => setSuctionPrompt(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-lg border border-slate-200 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
              <div>
                <h2 id="suction-modal-title" className="text-sm font-bold text-slate-900">
                  選取抽痰管尺寸
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {suctionPrompt.triggerCode} {suctionPrompt.triggerName} · {suctionPrompt.dayLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSuctionPrompt(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors"
                aria-label="關閉視窗"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-2.5">
              <p className="text-xs text-slate-600">
                選取後將自動以數字 <strong className="font-form-code text-slate-900">8</strong>{' '}
                帶入對應抽痰包欄位：
              </p>

              {(
                [
                  {
                    size: '12Fr' as const,
                    rowId: 'c3-49',
                    code: '210811YP',
                    name: 'Suction Tube(包)12Fr抽痰包',
                  },
                  {
                    size: '14Fr' as const,
                    rowId: 'c3-50',
                    code: '210812YP',
                    name: 'Suction Tube(包)14Fr抽痰包',
                  },
                ] as const
              ).map((opt) => {
                const currentMark =
                  activeBed.pages[suctionPrompt.pageKey].marks[
                    `${opt.rowId}:${suctionPrompt.daySlot}`
                  ];
                return (
                  <button
                    key={opt.size}
                    type="button"
                    onClick={() => handleSelectSuctionTube(opt.size)}
                    className="w-full text-left px-4 py-3 rounded-md border border-slate-200 hover:border-teal-600 hover:bg-teal-50/50 transition-colors flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 group-hover:text-teal-900">
                          {opt.size}. 抽痰管
                        </span>
                        <span className="text-xs font-form-code text-slate-500">{opt.code}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 truncate">
                        {opt.name}
                        {currentMark ? `（目前已計：${currentMark.count}）` : ''}
                      </div>
                    </div>
                    <span className="text-xs font-semibold font-form-code text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded shrink-0">
                      帶入 8
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setSuctionPrompt(null)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
              >
                略過（暫不帶入）
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= PRINT OPTIONS MODAL ================= */}
      <PrintModal
        isOpen={printModalOpen}
        bed={activeBed}
        dateInfo={dateInfo}
        calibration={calibration}
        printMode={printMode}
        printPages={printPages}
        onChangePrintMode={setPrintMode}
        onChangePrintPages={setPrintPages}
        onExecutePrint={handleExecutePrint}
        onClose={() => setPrintModalOpen(false)}
        onGoCalibration={() => setActiveTab('calibration')}
      />

      {/* ================= DEDICATED 1:1 A4 PRINT OUTPUT CONTAINER ================= */}
      <div className="print-only-container">
        {(printPages === 'page1' || printPages === 'both') && (
          <div className="print-page-break">
            <BillingSheet
              bedNumber={activeBed.bedNumber}
              pageKey="page1"
              pageData={activeBed.pages.page1}
              dateInfo={dateInfo}
              calibration={effectivePrintCalibration}
              variant="print"
              printMode={printMode}
            />
          </div>
        )}
        {(printPages === 'page2' || printPages === 'both') && (
          <div className="print-page-break">
            <BillingSheet
              bedNumber={activeBed.bedNumber}
              pageKey="page2"
              pageData={activeBed.pages.page2}
              dateInfo={dateInfo}
              calibration={effectivePrintCalibration}
              variant="print"
              printMode={printMode}
            />
          </div>
        )}
      </div>
    </>
  );
}
