import React from 'react';
import { Printer, X, FileText, Layers } from 'lucide-react';
import {
  BedRecord,
  PageDateInfo,
  PrintCalibration,
  PrintMode,
  PrintPagesOption,
} from '../types/billing';

interface PrintModalProps {
  isOpen: boolean;
  bed: BedRecord;
  dateInfo: PageDateInfo;
  calibration: PrintCalibration;
  printMode: PrintMode;
  printPages: PrintPagesOption;
  onChangePrintMode: (mode: PrintMode) => void;
  onChangePrintPages: (pages: PrintPagesOption) => void;
  onExecutePrint: () => void;
  onClose: () => void;
  onGoCalibration: () => void;
}

export const PrintModal: React.FC<PrintModalProps> = ({
  isOpen,
  bed,
  dateInfo,
  calibration,
  printMode,
  printPages,
  onChangePrintMode,
  onChangePrintPages,
  onExecutePrint,
  onClose,
  onGoCalibration,
}) => {
  if (!isOpen) return null;

  const p1Count = Object.keys(bed.pages.page1.marks).length;
  const p2Count = Object.keys(bed.pages.page2.marks).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-[540px] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 id="print-modal-title" className="text-base font-semibold text-slate-900">
              列印計價單
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              床號：{bed.bedNumber || '未填寫'} · {dateInfo.rangeLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100 transition-colors"
            aria-label="關閉視窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* Print Mode Selection */}
          <div>
            <div className="text-xs font-semibold text-slate-700 mb-2">1. 選擇列印模式</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onChangePrintMode('overprint')}
                className={`text-left p-3.5 rounded-md border transition-colors ${
                  printMode === 'overprint'
                    ? 'border-teal-700 bg-teal-50/60'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <Layers className="w-4 h-4 text-teal-700 shrink-0" />
                  原紙張套印（建議）
                </div>
                <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
                  僅列印左上日期、床號、約束勾選與正字／打勾／數字記號，直接套印於醫院空白計價紙張。
                </p>
              </button>

              <button
                type="button"
                onClick={() => onChangePrintMode('full')}
                className={`text-left p-3.5 rounded-md border transition-colors ${
                  printMode === 'full'
                    ? 'border-teal-700 bg-teal-50/60'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <FileText className="w-4 h-4 text-slate-700 shrink-0" />
                  完整表單列印
                </div>
                <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
                  連同醫院抬頭、完整格線與全部項目名稱一併列印於空白 A4 紙張或存成 PDF。
                </p>
              </button>
            </div>
          </div>

          {/* Page Range Selection */}
          <div>
            <div className="text-xs font-semibold text-slate-700 mb-2">2. 選擇列印頁次（雙面計價單）</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'both',
                    title: '雙面（1＋2頁）',
                    sub: `${dateInfo.page1.label} / ${dateInfo.page2.label}`,
                  },
                  {
                    id: 'page1',
                    title: '僅第 1 頁（正面）',
                    sub: `${dateInfo.page1.label} · ${p1Count} 格`,
                  },
                  {
                    id: 'page2',
                    title: '僅第 2 頁（反面）',
                    sub: `${dateInfo.page2.label} · ${p2Count} 格`,
                  },
                ] as { id: PrintPagesOption; title: string; sub: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangePrintPages(opt.id)}
                  className={`p-2.5 text-left rounded-md border transition-colors ${
                    printPages === opt.id
                      ? 'border-teal-700 bg-teal-50/60'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900 whitespace-nowrap">
                    {opt.title}
                  </div>
                  <div className="text-[11px] font-form-code text-slate-500 mt-1 truncate">
                    {opt.sub}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Browser print settings checklist */}
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 text-xs text-slate-600 space-y-1.5">
            <div className="font-semibold text-slate-800">原紙張套印必檢印表機設定</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
              <span>• 紙張大小：A4（直向）</span>
              <span>• 邊界設定：無（None / 0mm）</span>
              <span>• 縮放比例：100%（實際大小）</span>
              <span>• 頁首與頁尾：取消勾選</span>
            </div>
            <div className="pt-1.5 flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-200/80 mt-2">
              <span className="font-form-code tabular-nums">
                目前偏移設定：X {calibration.offsetX}mm · Y {calibration.offsetY}mm · {calibration.scaleX}%×{calibration.scaleY}%
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoCalibration();
                }}
                className="text-teal-700 hover:text-teal-900 font-medium underline underline-offset-2 whitespace-nowrap shrink-0"
              >
                微調校正
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onExecutePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            {printMode === 'overprint' ? '開始套印原紙張' : '開始列印完整表單'}
          </button>
        </div>
      </div>
    </div>
  );
};
