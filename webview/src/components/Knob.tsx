import React, { useState, useRef } from 'react';

interface KnobProps {
  label: string;
  valueText: string;
  normValue: number;
  defaultNorm?: number;
  size?: 'lg' | 'sm';
  dangerThreshold?: number;
  steps?: number;
  rawValue?: number;
  onSetScaled?: (val: number) => void;
  onChange: (newNorm: number) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}

const MIN_ANGLE = -135;
const MAX_ANGLE = 135;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180.0;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
}

export const Knob: React.FC<KnobProps> = ({
  label,
  valueText,
  normValue,
  defaultNorm = 0.5,
  size = 'sm',
  dangerThreshold,
  steps,
  rawValue,
  onSetScaled,
  onChange,
  onDragStart,
  onDragEnd,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [inputText, setInputText] = useState('');
  const dragStartY = useRef(0);
  const dragStartNorm = useRef(0);
  const wheelAccum = useRef(0);

  const px = size === 'lg' ? 62 : 46;
  const cx = px / 2;
  const cy = px / 2;
  const trackR = px / 2 - 4;
  const bodyR = px / 2 - 9;

  const clamped = Math.max(0, Math.min(1, normValue));
  const currentAngle = MIN_ANGLE + (MAX_ANGLE - MIN_ANGLE) * clamped;
  const isDanger = dangerThreshold !== undefined && clamped > dangerThreshold;

  const canEdit = onSetScaled !== undefined && rawValue !== undefined;

  const startEditing = () => {
    if (!canEdit) return;
    setInputText(Number(rawValue.toFixed(1)).toString());
    setIsEditing(true);
  };

  const commitInput = () => {
    const trimmed = inputText.trim().toLowerCase();
    const isKilo = trimmed.endsWith('k') || trimmed.endsWith('khz');
    const parsed = parseFloat(trimmed);
    if (!Number.isNaN(parsed) && onSetScaled) {
      onSetScaled(isKilo ? parsed * 1000 : parsed);
    }
    setIsEditing(false);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartY.current = e.clientY;
    dragStartNorm.current = clamped;
    onDragStart?.();
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    const sensitivity = e.shiftKey ? 0.0015 : 0.005;
    const deltaY = dragStartY.current - e.clientY;
    const next = Math.max(0, Math.min(1, dragStartNorm.current + deltaY * sensitivity));
    onChange(next);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    setIsDragging(false);
    onDragEnd?.();
  };

  const handleDoubleClick = () => {
    onDragStart?.();
    onChange(defaultNorm);
    onDragEnd?.();
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();

    if (steps && steps > 1) {
      wheelAccum.current += e.deltaY;
      const threshold = 80;

      if (Math.abs(wheelAccum.current) >= threshold) {
        const direction = wheelAccum.current < 0 ? 1 : -1;
        wheelAccum.current = 0;

        const currentIdx = Math.round(clamped * (steps - 1));
        const nextIdx = Math.max(0, Math.min(steps - 1, currentIdx + direction));
        const nextNorm = nextIdx / (steps - 1);

        onDragStart?.();
        onChange(nextNorm);
        onDragEnd?.();
      }
      return;
    }

    const step = e.shiftKey ? 0.005 : 0.025;
    const direction = e.deltaY < 0 ? 1 : -1;
    const next = Math.max(0, Math.min(1, clamped + direction * step));
    onDragStart?.();
    onChange(next);
    onDragEnd?.();
  };

  const pointerOuter = polarToCartesian(cx, cy, bodyR - 2.5, currentAngle);
  const pointerInner = polarToCartesian(cx, cy, bodyR * 0.35, currentAngle);

  const dangerAngle =
    dangerThreshold !== undefined
      ? MIN_ANGLE + dangerThreshold * (MAX_ANGLE - MIN_ANGLE)
      : MAX_ANGLE;

  return (
    <div className="flex flex-col items-center select-none">
      <span className="text-[10px] font-bold tracking-wider uppercase text-zinc-900 mb-0.5">
        {label}
      </span>

      <svg
        width={px}
        height={px}
        className="cursor-ns-resize touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
      >
        {/* 背景トラック */}
        <path
          d={describeArc(cx, cy, trackR, MIN_ANGLE, MAX_ANGLE)}
          fill="none"
          stroke="rgba(24, 24, 27, 0.2)"
          strokeWidth={2.5}
          strokeLinecap="round"
        />

        {/* 発振ゾーン（赤） */}
        {dangerThreshold !== undefined && (
          <path
            d={describeArc(cx, cy, trackR, dangerAngle, MAX_ANGLE)}
            fill="none"
            stroke="#EF4444"
            strokeWidth={2.5}
            strokeLinecap="round"
            opacity={0.45}
          />
        )}

        {/* 現在値アーク */}
        {clamped > 0.005 && (
          <path
            d={describeArc(cx, cy, trackR, MIN_ANGLE, currentAngle)}
            fill="none"
            stroke={isDanger ? '#EF4444' : '#18181B'}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        )}

        {/* ノブ本体 */}
        <circle
          cx={cx}
          cy={cy}
          r={bodyR}
          fill="#18181B"
          stroke={isDragging ? '#FFFFFF' : '#18181B'}
          strokeWidth={1.5}
        />

        {/* 指針ライン */}
        <line
          x1={pointerInner.x}
          y1={pointerInner.y}
          x2={pointerOuter.x}
          y2={pointerOuter.y}
          stroke={isDanger ? '#EF4444' : '#FACC15'}
          strokeWidth={2.2}
          strokeLinecap="round"
        />
      </svg>

      {isEditing ? (
      <input
        type="text"
        value={inputText}
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setInputText(e.target.value)}
        onBlur={commitInput}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commitInput();
          if (e.key === 'Escape') setIsEditing(false);
        }}
        className="w-14 mt-0.5 px-1 text-center text-[10px] font-mono font-semibold text-zinc-900 bg-yellow-100 border border-zinc-900 rounded outline-none tabular-nums"
      />
    ) : (
      <span
        onClick={startEditing}
        title={canEdit ? 'click to edit' : undefined}
        className={`text-[10px] font-mono font-semibold text-zinc-900 mt-0.5 tabular-nums px-1 rounded ${
          canEdit ? 'cursor-text hover:bg-zinc-900/10' : ''
        }`}
      >
        {valueText}
      </span>
    )}
    </div>
  );
};