import React from 'react';
import { RotateCcw, Printer, Eye } from 'lucide-react';
import {
  BedRecord,
  InkColor,
  PageDateInfo,
  PageKey,
  PrintCalibration,
} from '../types/billing';
import { DEFAULT_CALIBRATION } from '../data/formCatalog';
import { BillingSheet } from './BillingSheet';

interface CalibrationPanelProps {
  bed: BedRecord;
  activePage: PageKey;
  dateInfo: PageDateInfo;
  calibration: PrintCalibration;
  showPhotoOverlay: boolean;
  photoOverlayOpacity: number;
  onChangeCalibration: (next: PrintCalibration) => void;
  onTogglePhotoOverlay: (show: boolean) => void;
  onChangeOverlayOpacity: (opacity: number) => void;
  onPrintTestPage: () => void;
}

export const CalibrationPanel: React.FC<CalibrationPanelProps> = ({
  bed,
  activePage,
  dateInfo,
  calibration,
  showPhotoOverlay,
  photoOverlayOpacity,
  onChangeCalibration,
  onTogglePhotoOverlay,
  onChangeOverlayOpacity,
  onPrintTestPage,
}) => {
  const update = (patch: Partial<PrintCalibration>) => {
    onChangeCalibration({ ...calibration, ...patch });
  };

  return (
    <div className="max-w-[1380px] mx-auto px-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            原紙張套印校正設定
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            微調印表機進紙偏移（公釐 mm）與縮放比例，設定值會自動儲存於本機瀏覽器。
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onChangeCalibration({ ...DEFAULT_CALIBRATION })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            恢復預設值
          </button>
          <button
            type="button"
            onClick={onPrintTestPage}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            列印校正測試頁（含紅框線）
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
        {/* Left Controls */}
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {/* Position Offset */}
          <div className="p-4 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">進紙位置偏移（公釐 mm）</h2>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="cal-x" className="text-slate-600">
                  水平位移 X（負往左、正往右）
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => update({ offsetX: Number(Math.max(-12, calibration.offsetX - 0.5).toFixed(1)) })}
                    className="px-1.5 py-0.5 text-[11px] font-form-code border border-slate-200 rounded hover:bg-slate-100"
                  >
                    −0.5
                  </button>
                  <span className="font-form-code font-semibold text-slate-900 tabular-nums min-w-[54px] text-center">
                    {calibration.offsetX > 0 ? `+${calibration.offsetX.toFixed(1)}` : calibration.offsetX.toFixed(1)} mm
                  </span>
                  <button
                    type="button"
                    onClick={() => update({ offsetX: Number(Math.min(12, calibration.offsetX + 0.5).toFixed(1)) })}
                    className="px-1.5 py-0.5 text-[11px] font-form-code border border-slate-200 rounded hover:bg-slate-100"
                  >
                    +0.5
                  </button>
                </div>
              </div>
              <input
                id="cal-x"
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={calibration.offsetX}
                onChange={(e) => update({ offsetX: parseFloat(e.target.value) })}
                className="w-full accent-teal-700"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="cal-y" className="text-slate-600">
                  垂直位移 Y（負往上、正往下）
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => update({ offsetY: Number(Math.max(-12, calibration.offsetY - 0.5).toFixed(1)) })}
                    className="px-1.5 py-0.5 text-[11px] font-form-code border border-slate-200 rounded hover:bg-slate-100"
                  >
                    −0.5
                  </button>
                  <span className="font-form-code font-semibold text-slate-900 tabular-nums min-w-[54px] text-center">
                    {calibration.offsetY > 0 ? `+${calibration.offsetY.toFixed(1)}` : calibration.offsetY.toFixed(1)} mm
                  </span>
                  <button
                    type="button"
                    onClick={() => update({ offsetY: Number(Math.min(12, calibration.offsetY + 0.5).toFixed(1)) })}
                    className="px-1.5 py-0.5 text-[11px] font-form-code border border-slate-200 rounded hover:bg-slate-100"
                  >
                    +0.5
                  </button>
                </div>
              </div>
              <input
                id="cal-y"
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={calibration.offsetY}
                onChange={(e) => update({ offsetY: parseFloat(e.target.value) })}
                className="w-full accent-teal-700"
              />
            </div>

            {/* Duplex separate back side offset */}
            <div className="pt-2 border-t border-slate-100">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={calibration.separateBackOffset}
                  onChange={(e) => update({ separateBackOffset: e.target.checked })}
                  className="rounded border-slate-300 accent-teal-700"
                />
                第 2 頁（反面）啟用獨立微調偏移
              </label>

              {calibration.separateBackOffset && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">反面額外 X (mm)</label>
                    <input
                      type="number"
                      step={0.5}
                      min={-10}
                      max={10}
                      value={calibration.backOffsetX}
                      onChange={(e) => update({ backOffsetX: parseFloat(e.target.value) || 0 })}
                      className="w-full h-8 px-2 border border-slate-300 rounded font-form-code text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">反面額外 Y (mm)</label>
                    <input
                      type="number"
                      step={0.5}
                      min={-10}
                      max={10}
                      value={calibration.backOffsetY}
                      onChange={(e) => update({ backOffsetY: parseFloat(e.target.value) || 0 })}
                      className="w-full h-8 px-2 border border-slate-300 rounded font-form-code text-xs tabular-nums"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Scaling & Date Position */}
          <div className="p-4 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">比例縮放與日期位置</h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-600">水平縮放</span>
                  <span className="font-form-code font-medium tabular-nums">{calibration.scaleX.toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={95}
                  max={105}
                  step={0.2}
                  value={calibration.scaleX}
                  onChange={(e) => update({ scaleX: parseFloat(e.target.value) })}
                  className="w-full accent-teal-700"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-600">垂直縮放</span>
                  <span className="font-form-code font-medium tabular-nums">{calibration.scaleY.toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={95}
                  max={105}
                  step={0.2}
                  value={calibration.scaleY}
                  onChange={(e) => update({ scaleY: parseFloat(e.target.value) })}
                  className="w-full accent-teal-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">左上日期位移 X (mm)</label>
                <input
                  type="number"
                  step={0.5}
                  min={-15}
                  max={25}
                  value={calibration.dateBoxX}
                  onChange={(e) => update({ dateBoxX: parseFloat(e.target.value) || 0 })}
                  className="w-full h-8 px-2 border border-slate-300 rounded font-form-code text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">左上日期位移 Y (mm)</label>
                <input
                  type="number"
                  step={0.5}
                  min={-8}
                  max={15}
                  value={calibration.dateBoxY}
                  onChange={(e) => update({ dateBoxY: parseFloat(e.target.value) || 0 })}
                  className="w-full h-8 px-2 border border-slate-300 rounded font-form-code text-xs tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Ink Color & Mark Size */}
          <div className="p-4 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">標記樣式設定</h2>

            <div>
              <span className="block text-xs text-slate-600 mb-1.5">列印字色</span>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-md">
                {(
                  [
                    { id: 'black', label: '黑色墨水' },
                    { id: 'blue', label: '深藍筆色' },
                    { id: 'red', label: '紅色筆色' },
                  ] as { id: InkColor; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => update({ inkColor: opt.id })}
                    className={`py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      calibration.inkColor === opt.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="cal-mark-scale" className="text-slate-600">
                  正字／打勾／數字大小
                </label>
                <span className="font-form-code font-semibold tabular-nums">
                  {Math.round(calibration.markScale * 100)}%
                </span>
              </div>
              <input
                id="cal-mark-scale"
                type="range"
                min={0.8}
                max={1.25}
                step={0.05}
                value={calibration.markScale}
                onChange={(e) => update({ markScale: parseFloat(e.target.value) })}
                className="w-full accent-teal-700"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={calibration.printBedNumber}
                onChange={(e) => update({ printBedNumber: e.target.checked })}
                className="rounded border-slate-300 accent-teal-700"
              />
              套印時同步印出右上角「床號」
            </label>
          </div>

          {/* Photo Overlay Helper */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-teal-700" />
                原紙張掃描底圖對照
              </span>
              <button
                type="button"
                onClick={() => onTogglePhotoOverlay(!showPhotoOverlay)}
                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                  showPhotoOverlay
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {showPhotoOverlay ? '已開啟對照' : '開啟底圖'}
              </button>
            </div>
            {showPhotoOverlay && (
              <div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                  <span>底圖透明度</span>
                  <span className="font-form-code tabular-nums">{Math.round(photoOverlayOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.7}
                  step={0.05}
                  value={photoOverlayOpacity}
                  onChange={(e) => onChangeOverlayOpacity(parseFloat(e.target.value))}
                  className="w-full accent-teal-700"
                />
              </div>
            )}
            <p className="text-[11px] leading-relaxed text-slate-500">
              校正步驟：放入空白 A4 紙點選「列印校正測試頁」，將印出的紅框線疊在醫院原紙張上對光檢查，再調整上方 X／Y 公釐數值即可。
            </p>
          </div>
        </div>

        {/* Right Live Preview */}
        <div className="bg-slate-200/70 border border-slate-200 rounded-lg p-5 overflow-auto flex flex-col items-center">
          <div className="w-full flex items-center justify-between text-xs text-slate-600 mb-3">
            <span>即時預覽（目前檢視：{activePage === 'page1' ? '第 1 頁正面' : '第 2 頁反面'}）</span>
            <span className="font-form-code tabular-nums">
              偏移 X: {calibration.offsetX}mm · Y: {calibration.offsetY}mm · 縮放 {calibration.scaleX}% × {calibration.scaleY}%
            </span>
          </div>
          <div className="origin-top" style={{ transform: 'scale(0.76)', height: '226mm' }}>
            <BillingSheet
              bedNumber={bed.bedNumber}
              pageKey={activePage}
              pageData={bed.pages[activePage]}
              dateInfo={dateInfo}
              calibration={calibration}
              variant="screen"
              showPhotoOverlay={showPhotoOverlay}
              photoOverlayOpacity={photoOverlayOpacity}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
