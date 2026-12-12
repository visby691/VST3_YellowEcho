import React, { useMemo, useState } from 'react';

interface StaffVisualizerProps {
  delayMs: number;
  feedbackPct: number;
  bpm: number;
  isSync: boolean;
  rateLabel: string;
  isHostBpm: boolean;
  onToggleHostBpm: () => void;
  onChangeManualBpm: (deltaBpm: number) => void;
  onSetManualBpm: (bpm: number) => void;
}

export const StaffVisualizer: React.FC<StaffVisualizerProps> = ({
  delayMs,
  feedbackPct,
  bpm,
  isSync,
  rateLabel,
  isHostBpm,
  onToggleHostBpm,
  onChangeManualBpm,
  onSetManualBpm,
}) => {
  const [isEditingBpm, setIsEditingBpm] = useState(false);
  const [bpmInput, setBpmInput] = useState('');

  const safeBpm = Math.max(20, bpm);
  const barMs = (60000 / safeBpm) * 4;
  const fb = feedbackPct / 100;
  const isOscillating = fb >= 1.0;

  const startEditingBpm = () => {
    if (isHostBpm) return;
    setBpmInput(safeBpm.toFixed(1));
    setIsEditingBpm(true);
  };

  const commitBpmInput = () => {
    const parsed = parseFloat(bpmInput);
    if (!Number.isNaN(parsed)) {
      onSetManualBpm(parsed);
    }
    setIsEditingBpm(false);
  };

  // 音符の種類を判定（SYNC OFF時は4分音符ベース）
  const isDotted = isSync && rateLabel.endsWith('D');
  const isTriplet = isSync && rateLabel.endsWith('T');
  const baseNote = isSync ? rateLabel.replace(/[DT]$/, '') : '1/4';
  const isHollow = baseNote === '1/1' || baseNote === '1/2';
  const hasStem = baseNote !== '1/1';
  const flagCount =
    baseNote === '1/64' ? 4 :
    baseNote === '1/32' ? 3 :
    baseNote === '1/16' ? 2 :
    baseNote === '1/8' ? 1 : 0;

  // 実効残響長とタップ位置を計算
  const { decayBarsText, displayBars, taps } = useMemo(() => {
    const threshold = 0.004;
    let totalBars = 0;

    if (fb <= 0.001) {
      totalBars = delayMs / barMs;
    } else if (isOscillating) {
      totalBars = Infinity;
    } else {
      const numTaps = Math.ceil(Math.log(threshold) / Math.log(fb));
      totalBars = (numTaps * delayMs) / barMs;
    }

    const barsToShow = totalBars > 2.0 ? 4 : 2;
    const windowMs = barsToShow * barMs;

    const tapList: { timeMs: number; gain: number; isDry: boolean }[] = [
      { timeMs: 0, gain: 1.0, isDry: true },
    ];

    if (delayMs > 0) {
      let currentMs = delayMs;
      let currentGain = fb;
      let count = 0;

      while (currentMs <= windowMs && count < 64) {
        if (!isOscillating && currentGain < 0.02) break;
        tapList.push({
          timeMs: currentMs,
          gain: isOscillating ? 1.0 : Math.min(1.0, currentGain),
          isDry: false,
        });
        currentMs += delayMs;
        currentGain *= fb;
        count++;
      }
    }

    const text = isOscillating ? '∞ (OSC)' : `${totalBars.toFixed(1)} Bars`;
    return { decayBarsText: text, displayBars: barsToShow, taps: tapList };
  }, [delayMs, fb, barMs, isOscillating]);

  // SVG座標定数
  const width = 440;
  const height = 118;
  const padLeft = 64;
  const padRight = 18;
  const usableW = width - padLeft - padRight;
  const staffTop = 38;
  const lineGap = 11;
  const staffBottom = staffTop + lineGap * 4;
  const noteY = staffTop + lineGap * 2;

  const totalBeats = displayBars * 4;
  const windowMs = displayBars * barMs;

  // 3連符ブラケット用の3音グループ
  const tripletGroups = useMemo(() => {
    if (!isTriplet) return [];
    const groups: { x1: number; x2: number; opacity: number }[] = [];
    for (let i = 0; i + 2 < taps.length; i += 3) {
      const first = taps[i];
      const last = taps[i + 2];
      const x1 = padLeft + (first.timeMs / windowMs) * usableW;
      const x2 = padLeft + (last.timeMs / windowMs) * usableW;
      const opacity = first.isDry ? 0.9 : Math.max(0.2, first.gain);
      groups.push({ x1, x2, opacity });
    }
    return groups;
  }, [isTriplet, taps, padLeft, windowMs, usableW]);

  return (
    <div className="bg-white border-2 border-zinc-900 rounded-md px-3 py-2 shadow-inner select-none">
      {/* 上部ステータスバー */}
      <div className="flex items-center justify-between text-[11px] font-mono text-zinc-700 mb-1">
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-zinc-900">
            {isSync ? rateLabel : `${delayMs.toFixed(0)} ms`}
          </span>
          <span className="text-zinc-300">|</span>

          {isEditingBpm && !isHostBpm ? (
            <input
              type="text"
              value={bpmInput}
              autoFocus
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setBpmInput(e.target.value)}
              onBlur={commitBpmInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitBpmInput();
                if (e.key === 'Escape') setIsEditingBpm(false);
              }}
              className="w-16 px-1 text-[11px] font-mono font-bold text-zinc-900 bg-yellow-100 border border-zinc-900 rounded outline-none tabular-nums"
            />
          ) : (
            <span
              onClick={startEditingBpm}
              onWheel={(e) => {
                if (isHostBpm) return;
                e.preventDefault();
                const step = e.shiftKey ? 0.1 : 1.0;
                onChangeManualBpm(e.deltaY < 0 ? step : -step);
              }}
              title={isHostBpm ? 'DAW BPMに同期中' : 'クリックで直接入力 / ホイールで変更'}
              className={`font-bold tabular-nums px-1 rounded ${
                isHostBpm
                  ? 'text-zinc-600'
                  : 'text-zinc-900 bg-yellow-200 cursor-text'
              }`}
            >
              {safeBpm.toFixed(1)} BPM
            </span>
          )}

          <button
            type="button"
            onClick={onToggleHostBpm}
            className={`px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider uppercase cursor-pointer transition ${
              isHostBpm
                ? 'bg-blue-600 text-white'
                : 'bg-zinc-200 text-zinc-600 hover:bg-zinc-300'
            }`}
          >
            HOST
          </button>
        </div>
        <div className="font-semibold text-zinc-900 tabular-nums">
          TAIL: {decayBarsText}
        </div>
      </div>

      {/* 五線譜 */}
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block">
        {/* 5本線 */}
        {[0, 1, 2, 3, 4].map((i) => (
          <line
            key={`line-${i}`}
            x1={10}
            y1={staffTop + i * lineGap}
            x2={width - 8}
            y2={staffTop + i * lineGap}
            stroke="#18181B"
            strokeWidth={1}
            opacity={0.35}
          />
        ))}

        {/* ト音記号 */}
        <text
          x={12}
          y={staffBottom - 7}
          fontSize={48}
          fill="#18181B"
          opacity={0.88}
          fontFamily="serif"
        >
          𝄞
        </text>

        {/* 4/4 拍子記号 */}
        <g
          fill="#18181B"
          opacity={0.85}
          fontFamily="serif"
          fontWeight="bold"
          textAnchor="middle"
        >
          <text x={45} y={staffTop + lineGap * 2 - 2} fontSize={20}>
            4
          </text>
          <text x={45} y={staffBottom - 1} fontSize={20}>
            4
          </text>
        </g>

        {/* 拍・小節グリッド */}
        {Array.from({ length: totalBeats + 1 }).map((_, beatIdx) => {
          const x = padLeft + (beatIdx / totalBeats) * usableW;
          const isBarLine = beatIdx % 4 === 0;
          const barNum = beatIdx / 4;

          return (
            <g key={`beat-${beatIdx}`}>
              <line
                x1={x}
                y1={staffTop}
                x2={x}
                y2={staffBottom}
                stroke="#18181B"
                strokeWidth={isBarLine ? 1.5 : 0.75}
                strokeDasharray={isBarLine ? undefined : '2 3'}
                opacity={isBarLine ? 0.6 : 0.2}
              />
              {isBarLine && barNum > 0 && (
                <text
                  x={x}
                  y={staffBottom + 16}
                  textAnchor="middle"
                  fontSize={10}
                  fontFamily="monospace"
                  fill="#52525B"
                >
                  {barNum} bar
                </text>
              )}
            </g>
          );
        })}

        {/* 3連符ブラケット（┌── 3 ──┐） */}
        {tripletGroups.map((g, idx) => {
          const bracketY = noteY - 33;
          const midX = (g.x1 + g.x2) / 2;
          return (
            <g key={`triplet-${idx}`} opacity={g.opacity}>
              <path
                d={`M ${g.x1} ${bracketY + 4} L ${g.x1} ${bracketY} L ${midX - 6} ${bracketY} M ${midX + 6} ${bracketY} L ${g.x2} ${bracketY} L ${g.x2} ${bracketY + 4}`}
                fill="none"
                stroke="#18181B"
                strokeWidth={1.1}
              />
              <text
                x={midX}
                y={bracketY + 3.5}
                textAnchor="middle"
                fontSize={10}
                fontFamily="serif"
                fontStyle="italic"
                fontWeight="bold"
                fill="#18181B"
              >
                3
              </text>
            </g>
          );
        })}

        {/* ディレイタップ（音符） */}
        {taps.map((tap, idx) => {
          const x = padLeft + (tap.timeMs / windowMs) * usableW;
          const opacity = tap.isDry ? 1.0 : Math.max(0.12, tap.gain);
          const stemHeight = 25;
          const stemX = x + 4.2;

          return (
            <g key={`tap-${idx}`} opacity={opacity}>
              {/* 符幹 */}
              {hasStem && (
                <line
                  x1={stemX}
                  y1={noteY}
                  x2={stemX}
                  y2={noteY - stemHeight}
                  stroke="#18181B"
                  strokeWidth={1.4}
                />
              )}

              {/* 旗（8分・16分・32分・64分） */}
              {hasStem &&
                Array.from({ length: flagCount }).map((_, fIdx) => {
                  const fy = noteY - stemHeight + fIdx * 4.0;
                  return (
                    <path
                      key={`flag-${fIdx}`}
                      d={`M ${stemX} ${fy} Q ${stemX + 6} ${fy + 3} ${stemX + 4.5} ${fy + 8}`}
                      fill="none"
                      stroke="#18181B"
                      strokeWidth={1.25}
                      strokeLinecap="round"
                    />
                  );
                })}

              {/* 符頭 */}
              <ellipse
                cx={x}
                cy={noteY}
                rx={5}
                ry={3.8}
                transform={`rotate(-20, ${x}, ${noteY})`}
                fill={isHollow ? '#FFFFFF' : '#18181B'}
                stroke="#18181B"
                strokeWidth={isHollow ? 1.5 : 0}
              />

              {/* 付点 */}
              {isDotted && (
                <circle cx={x + 8.5} cy={noteY - 2} r={1.7} fill="#18181B" />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};