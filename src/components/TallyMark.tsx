import React from 'react';
import { CellMark, InkColor } from '../types/billing';

interface TallyMarkProps {
  mark: CellMark;
  inkColor: InkColor;
  scale?: number;
  /** Render plain checkmark without adjacent count number (e.g. restraint checkbox) */
  plainCheck?: boolean;
}

const INK_HEX: Record<InkColor, string> = {
  black: '#111827',
  blue: '#1D4ED8',
  red: '#DC2626',
};

/**
 * Renders 1..5 strokes of a single Traditional Chinese 「正」 tally glyph.
 * Stroke order:
 * 1: top horizontal
 * 2: center vertical
 * 3: middle right horizontal
 * 4: left vertical
 * 5: bottom horizontal
 */
function SingleZhengGlyph({ strokes, color, size }: { strokes: number; color: string; size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      {strokes === 1 ? (
        <path
          d="M 2.8 10.0 L 17.2 10.0"
          stroke={color}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      ) : (
        <>
          {strokes >= 1 && (
            <path
              d="M 2.4 3.6 L 17.6 3.6"
              stroke={color}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          )}
          {strokes >= 2 && (
            <path
              d="M 10 3.6 L 10 16.4"
              stroke={color}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          )}
          {strokes >= 3 && (
            <path
              d="M 10 9.8 L 16.8 9.8"
              stroke={color}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          )}
          {strokes >= 4 && (
            <path
              d="M 4.6 8.4 L 4.6 16.4"
              stroke={color}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          )}
          {strokes >= 5 && (
            <path
              d="M 1.6 16.4 L 18.4 16.4"
              stroke={color}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          )}
        </>
      )}
    </svg>
  );
}

export const TallyMark: React.FC<TallyMarkProps> = ({
  mark,
  inkColor,
  scale = 1,
  plainCheck = false,
}) => {
  const color = INK_HEX[inkColor];

  if (mark.type === 'check') {
    if (plainCheck || mark.count <= 1) {
      const size = Math.round(13 * scale);
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 20 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0"
          aria-label="打勾"
        >
          <path
            d="M 3.4 10.2 L 8.2 15.0 L 16.8 4.8"
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    }

    const count = mark.count;
    const countText = String(count);
    const svgSize = Number(((countText.length >= 2 ? 9.5 : 10.8) * scale).toFixed(1));
    const numFontSize = Number(((countText.length >= 2 ? 6.8 : 7.8) * scale).toFixed(1));

    return (
      <div
        className="flex items-center justify-center leading-none select-none"
        aria-label={`打勾 ${count}`}
      >
        <svg
          width={svgSize}
          height={svgSize}
          viewBox="0 0 20 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0"
          aria-hidden="true"
        >
          <path
            d="M 3.0 10.4 L 8.0 15.4 L 16.8 4.6"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span
          style={{
            color,
            fontSize: `${numFontSize}px`,
            lineHeight: 1,
            transform: 'translateY(0.35mm)',
          }}
          className="font-form-code font-bold tracking-tighter leading-none -ml-[0.3mm]"
        >
          {countText}
        </span>
      </div>
    );
  }

  if (mark.type === 'number') {
    const text = String(mark.count);
    const baseFontSize = text.length >= 3 ? 8.5 : text.length === 2 ? 10 : 11;
    return (
      <span
        style={{
          color,
          fontSize: `${(baseFontSize * scale).toFixed(1)}px`,
          lineHeight: 1,
          transform: 'translateY(0.18mm)',
        }}
        className="font-form-code font-semibold tracking-tight leading-none select-none block"
      >
        {text}
      </span>
    );
  }

  // Tally mode ('tally'): split count into groups of 5 strokes
  const count = Math.max(1, mark.count);

  // If count > 15, display compact number fallback so it never clips cell bounds
  if (count > 15) {
    return (
      <span
        style={{
          color,
          fontSize: `${(9.5 * scale).toFixed(1)}px`,
          lineHeight: 1,
          transform: 'translateY(0.18mm)',
        }}
        className="font-form-code font-semibold leading-none select-none block"
      >
        {count}
      </span>
    );
  }

  const fullGroups = Math.floor(count / 5);
  const remainder = count % 5;
  const glyphs: number[] = [];
  for (let i = 0; i < fullGroups; i++) {
    glyphs.push(5);
  }
  if (remainder > 0) {
    glyphs.push(remainder);
  }

  // Scale individual glyph size based on how many 正 glyphs share the ~5.8mm × 3.87mm cell
  const baseSize = glyphs.length === 1 ? 12.2 : glyphs.length === 2 ? 9.4 : 7.2;
  const glyphSize = Number((baseSize * scale).toFixed(1));

  return (
    <div className="flex items-center justify-center gap-[0.5px] leading-none">
      {glyphs.map((strokes, idx) => (
        <SingleZhengGlyph key={idx} strokes={strokes} color={color} size={glyphSize} />
      ))}
    </div>
  );
};
