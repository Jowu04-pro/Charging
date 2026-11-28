import React, { useState } from 'react';
import { Copy, Check, Trash2, Printer } from 'lucide-react';
import {
  BedRecord,
  CellMark,
  DaySlot,
  PageDateInfo,
  PageKey,
  PrintCalibration,
} from '../types/billing';
import { ALL_FORM_ROWS } from '../data/formCatalog';
import { TallyMark } from './TallyMark';

interface SummaryViewProps {
  bed: BedRecord;
  dateInfo: PageDateInfo;
  calibration: PrintCalibration;
  onSetCellMark: (pageKey: PageKey, rowId: string, daySlot: DaySlot, mark: CellMark | null) => void;
  onJumpToSheet: (pageKey: PageKey) => void;
  onOpenPrint: () => void;
  onClearBedCycle: () => void;
}

interface SummaryRow {
  rowId: string;
  code: string;
  name: string;
  p1d1?: CellMark;
  p1d2?: CellMark;
  p2d1?: CellMark;
  p2d2?: CellMark;
  total: number;
}

export const SummaryView: React.FC<SummaryViewProps> = ({
  bed,
  dateInfo,
  calibration,
  onSetCellMark,
  onJumpToSheet,
  onOpenPrint,
  onClearBedCycle,
}) => {
  const [copied, setCopied] = useState(false);

  const summaryRows: SummaryRow[] = [];

  for (const row of ALL_FORM_ROWS) {
    if (row.kind !== 'item' && row.kind !== 'blank') continue;
    const p1d1 = bed.pages.page1.marks[`${row.id}:0`];
    const p1d2 = bed.pages.page1.marks[`${row.id}:1`];
    const p2d1 = bed.pages.page2.marks[`${row.id}:0`];
    const p2d2 = bed.pages.page2.marks[`${row.id}:1`];

    if (!p1d1 && !p1d2 && !p2d1 && !p2d2) continue;

    const custom1 = bed.pages.page1.customLabels[row.id];
    const custom2 = bed.pages.page2.customLabels[row.id];
    const code = row.kind === 'blank' ? custom1?.code || custom2?.code || '自訂' : row.code || '';
    const name = row.kind === 'blank' ? custom1?.name || custom2?.name || '自訂項目' : row.name || '';

    const total =
      (p1d1?.count || 0) + (p1d2?.count || 0) + (p2d1?.count || 0) + (p2d2?.count || 0);

    summaryRows.push({
      rowId: row.id,
      code,
      name,
      p1d1,
      p1d2,
      p2d1,
      p2d2,
      total,
    });
  }

  const grandTotalCount = summaryRows.reduce((acc, r) => acc + r.total, 0);

  const handleCopyText = async () => {
    const headerDays = [
      dateInfo.page1.day1,
      dateInfo.page1.day2,
      dateInfo.page2.day1,
      ...(dateInfo.page2.hasDay2 && dateInfo.page2.day2 ? [dateInfo.page2.day2] : []),
    ];

    const lines = [
      `床號：${bed.bedNumber || '未填寫'}  週期：${dateInfo.rangeLabel}`,
      `代碼\t項目\t${headerDays.join('\t')}\t合計`,
      ...summaryRows.map((r) => {
        const vals = [
          r.p1d1?.count || 0,
          r.p1d2?.count || 0,
          r.p2d1?.count || 0,
          ...(dateInfo.page2.hasDay2 ? [r.p2d2?.count || 0] : []),
        ];
        return `${r.code}\t${r.name}\t${vals.join('\t')}\t${r.total}`;
      }),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard blocked
    }
  };

  const adjustCell = (pageKey: PageKey, rowId: string, daySlot: DaySlot, current: CellMark | undefined, delta: number) => {
    const nextCount = (current?.count || 0) + delta;
    if (nextCount <= 0) {
      onSetCellMark(pageKey, rowId, daySlot, null);
    } else {
      onSetCellMark(pageKey, rowId, daySlot, {
        type: current?.type === 'check' && nextCount > 1 ? 'tally' : current?.type || 'tally',
        count: nextCount,
      });
    }
  };

  const renderInteractiveDayCell = (
    pageKey: PageKey,
    rowId: string,
    daySlot: DaySlot,
    mark: CellMark | undefined
  ) => {
    return (
      <div className="flex items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => adjustCell(pageKey, rowId, daySlot, mark, -1)}
          disabled={!mark}
          className="w-5 h-5 rounded border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 disabled:cursor-default text-xs leading-none flex items-center justify-center"
          aria-label="減少 1"
        >
          −
        </button>
        <div className="min-w-[44px] flex items-center justify-center gap-1">
          {mark ? (
            <>
              <TallyMark mark={mark} inkColor={calibration.inkColor} scale={0.9} />
              <span className="text-xs font-form-code text-slate-500">({mark.count})</span>
            </>
          ) : (
            <span className="text-xs text-slate-300 font-form-code">—</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => adjustCell(pageKey, rowId, daySlot, mark, 1)}
          className="w-5 h-5 rounded border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 text-xs leading-none flex items-center justify-center"
          aria-label="增加 1"
        >
          +
        </button>
      </div>
    );
  };

  return (
    <div className="max-w-[1140px] mx-auto px-6 py-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            計價項目彙總核對
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1.5 tabular-nums">
            <span>床號：{bed.bedNumber || '未填寫'}</span>
            {bed.patientNote && (
              <>
                <span aria-hidden="true">·</span>
                <span>備註：{bed.patientNote}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>週期：{dateInfo.rangeLabel}</span>
            <span aria-hidden="true">·</span>
            <span>已計 {summaryRows.length} 項</span>
            <span aria-hidden="true">·</span>
            <span>總次數 {grandTotalCount}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyText}
            disabled={summaryRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-teal-700" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? '已複製清單' : '複製文字清單'}
          </button>
          <button
            type="button"
            onClick={onClearBedCycle}
            disabled={summaryRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-md hover:bg-red-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            清空本週期
          </button>
          <button
            type="button"
            onClick={onOpenPrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            前往套印
          </button>
        </div>
      </div>

      {/* Restraint status summary line if checked */}
      {(bed.pages.page1.restraintChecked || bed.pages.page2.restraintChecked) && (
        <div className="mt-4 px-4 py-2.5 bg-amber-50/70 border border-amber-200 rounded-md flex items-center justify-between text-xs text-amber-900">
          <span>
            約束紀錄：
            {bed.pages.page1.restraintChecked &&
              ` 第 1 頁已勾選「是」${
                bed.pages.page1.restraintReleaseDate
                  ? `（解約日期：${bed.pages.page1.restraintReleaseDate}）`
                  : ''
              }`}
            {bed.pages.page2.restraintChecked &&
              ` 第 2 頁已勾選「是」${
                bed.pages.page2.restraintReleaseDate
                  ? `（解約日期：${bed.pages.page2.restraintReleaseDate}）`
                  : ''
              }`}
          </span>
        </div>
      )}

      {/* Table or Empty State */}
      {summaryRows.length === 0 ? (
        <div className="mt-8 bg-white border border-slate-200 rounded-lg py-16 px-6 text-center">
          <p className="text-sm font-medium text-slate-900">本週期尚未點選任何計價項目</p>
          <p className="text-xs text-slate-500 mt-1.5">
            請返回表單點選畫面，點擊各項目之「數量」格即可使用正字、打勾或數字計價。
          </p>
          <button
            type="button"
            onClick={() => onJumpToSheet('page1')}
            className="mt-5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors"
          >
            回到第 1 頁開始點選
          </button>
        </div>
      ) : (
        <div className="mt-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-[110px]">衛材／處置代碼</th>
                  <th className="py-3 px-4">項目名稱</th>
                  <th className="py-3 px-3 text-center w-[132px]">
                    <div>第 1 頁</div>
                    <div className="font-form-code text-[11px] font-medium text-teal-700 mt-0.5">
                      {dateInfo.page1.day1Full}
                    </div>
                  </th>
                  <th className="py-3 px-3 text-center w-[132px]">
                    <div>第 1 頁</div>
                    <div className="font-form-code text-[11px] font-medium text-teal-700 mt-0.5">
                      {dateInfo.page1.day2Full}
                    </div>
                  </th>
                  <th className="py-3 px-3 text-center w-[132px]">
                    <div>第 2 頁</div>
                    <div className="font-form-code text-[11px] font-medium text-slate-700 mt-0.5">
                      {dateInfo.page2.day1Full}
                    </div>
                  </th>
                  {dateInfo.page2.hasDay2 && dateInfo.page2.day2Full && (
                    <th className="py-3 px-3 text-center w-[132px]">
                      <div>第 2 頁</div>
                      <div className="font-form-code text-[11px] font-medium text-slate-700 mt-0.5">
                        {dateInfo.page2.day2Full}
                      </div>
                    </th>
                  )}
                  <th className="py-3 px-4 text-right w-[84px]">週期合計</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {summaryRows.map((row) => (
                  <tr key={row.rowId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4 font-form-code text-xs text-slate-600">
                      {row.code}
                    </td>
                    <td className="py-2.5 px-4 text-slate-900 font-medium text-[13px]">
                      {row.name}
                    </td>
                    <td className="py-2.5 px-3">
                      {renderInteractiveDayCell('page1', row.rowId, 0, row.p1d1)}
                    </td>
                    <td className="py-2.5 px-3">
                      {renderInteractiveDayCell('page1', row.rowId, 1, row.p1d2)}
                    </td>
                    <td className="py-2.5 px-3">
                      {renderInteractiveDayCell('page2', row.rowId, 0, row.p2d1)}
                    </td>
                    {dateInfo.page2.hasDay2 && (
                      <td className="py-2.5 px-3">
                        {renderInteractiveDayCell('page2', row.rowId, 1, row.p2d2)}
                      </td>
                    )}
                    <td className="py-2.5 px-4 text-right font-form-code font-semibold text-slate-900 tabular-nums">
                      {row.total}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50/60 text-xs font-semibold text-slate-700">
                  <td colSpan={dateInfo.page2.hasDay2 ? 6 : 5} className="py-3 px-4 text-right">
                    本週期總計次數（共 {summaryRows.length} 項）
                  </td>
                  <td className="py-3 px-4 text-right font-form-code text-sm text-teal-800 tabular-nums">
                    {grandTotalCount}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
