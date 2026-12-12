import React from 'react';
import {
  useJuceSlider,
  useJuceToggle,
  useJuceComboBox,
  useHostBpm,
} from './hooks/useJuceParam';
import { Knob } from './components/Knob';
import { StaffVisualizer } from './components/StaffVisualizer';

const RATE_CHOICES = [
  '1/64', '1/32', '1/16', '1/8T', '1/8', '1/8D',
  '1/4T', '1/4', '1/4D', '1/2', '1/1',
];
const BEAT_MULTIPLIERS = [
  0.0625, 0.125, 0.25, 1 / 3, 0.5, 0.75,
  2 / 3, 1.0, 1.5, 2.0, 4.0,
];

const ToggleButton: React.FC<{
  label: string;
  active: boolean;
  onClick: () => void;
}> = ({ label, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center justify-between gap-2 w-full px-2.5 py-1 rounded bg-zinc-900 text-yellow-400 text-[10px] font-bold tracking-wider uppercase cursor-pointer hover:bg-zinc-800 active:translate-y-[1px] transition select-none"
  >
    <span>{label}</span>
    <span
      className={`w-2 h-2 rounded-full transition-all ${
        active ? 'bg-blue-500 shadow-[0_0_8px_#3B82F6]' : 'bg-zinc-700'
      }`}
    />
  </button>
);

export function App() {
  const sync = useJuceToggle('sync', true);
  const time = useJuceSlider('time', 375.0, 0.5);
  const rate = useJuceComboBox('rate', 5, RATE_CHOICES);
  const feedback = useJuceSlider('feedback', 40.0, 40 / 120);
  const hpf = useJuceSlider('hpf', 80.0, 0.25);
  const lpf = useJuceSlider('lpf', 6500.0, 0.65);
  const drive = useJuceSlider('drive', 25.0, 0.25);
  const mod = useJuceSlider('mod', 15.0, 0.15);
  const pingpong = useJuceToggle('pingpong', false);
  const mix = useJuceSlider('mix', 30.0, 0.3);
  const bypass = useJuceToggle('bypass', false);

  // BPM（Host追従 / 手動切替）
  const hostBpm = useHostBpm(120);
  const bpmHost = useJuceToggle('bpm_host', true);
  const bpmManual = useJuceSlider('bpm_manual', 120.0, (120 - 40) / (240 - 40));

  const bpm = bpmHost.value ? hostBpm : bpmManual.scaledValue;
  const isPoweredOn = !bypass.value;
  const isOscillating = feedback.scaledValue >= 100.0;

  const handleManualBpmDelta = (delta: number) => {
    const nextBpm = Math.max(40, Math.min(240, bpmManual.scaledValue + delta));
    bpmManual.setNorm((nextBpm - 40) / (240 - 40));
  };

  const handleSetManualBpm = (nextBpm: number) => {
    const clamped = Math.max(40, Math.min(240, nextBpm));
    bpmManual.setNorm((clamped - 40) / (240 - 40));
  };

  const rateIdx = Math.max(0, Math.min(BEAT_MULTIPLIERS.length - 1, rate.index));
  const currentRateLabel = rate.choices[rateIdx] ?? RATE_CHOICES[rateIdx];
  const effectiveDelayMs = sync.value
    ? Math.min(3000, Math.max(10, (60000 / bpm) * BEAT_MULTIPLIERS[rateIdx]))
    : time.scaledValue;

  const powerLedClass = !isPoweredOn
    ? 'bg-zinc-700'
    : isOscillating
    ? 'bg-red-500 shadow-[0_0_12px_#EF4444]'
    : 'bg-blue-500 shadow-[0_0_12px_#3B82F6]';

  return (
    <div className="w-screen h-screen bg-[#FACC15] text-zinc-900 flex flex-col justify-between p-3.5 select-none overflow-hidden">
      {/* ヘッダー */}
      <header className="flex items-center justify-between border-b-2 border-zinc-900 pb-2">
        <div className="flex items-baseline gap-2">
          <h1 className="text-xl font-black tracking-tight text-zinc-900">
            YellowEcho
          </h1>
          <span className="text-[9px] font-mono font-bold uppercase tracking-widest text-zinc-800/70">
            Analog-Style Delay
          </span>
        </div>

        <button
          type="button"
          onClick={bypass.toggle}
          className="flex items-center gap-2 px-3 py-1 rounded bg-zinc-900 text-yellow-400 text-[11px] font-bold tracking-wider uppercase cursor-pointer hover:bg-zinc-800 active:translate-y-[1px] transition"
        >
          <span className={`w-2.5 h-2.5 rounded-full transition-all ${powerLedClass}`} />
          <span>{isPoweredOn ? 'ACTIVE' : 'BYPASS'}</span>
        </button>
      </header>

      {/* メインエリア（下段なし・3カラム完結） */}
      <main
        className={`flex-1 flex items-center pt-2 transition-opacity ${
          isPoweredOn ? 'opacity-100' : 'opacity-50'
        }`}
      >
        <div className="w-full grid grid-cols-[115px_1fr_115px] gap-3 items-center">
          {/* 左カラム: MIXノブ + トグルスイッチ群 */}
          <div className="flex flex-col items-center gap-3">
            <Knob
              label="MIX"
              valueText={`${mix.scaledValue.toFixed(0)}%`}
              normValue={mix.normValue}
              rawValue={mix.scaledValue}
              onSetScaled={mix.setScaled}
              defaultNorm={0.3}
              size="lg"
              onChange={mix.setNorm}
              onDragStart={mix.dragStart}
              onDragEnd={mix.dragEnd}
            />
            <div className="w-full flex flex-col gap-1.5">
              <ToggleButton
                label="SYNC"
                active={sync.value}
                onClick={sync.toggle}
              />
              <ToggleButton
                label="PING-PONG"
                active={pingpong.value}
                onClick={pingpong.toggle}
              />
            </div>
          </div>

          {/* 中央カラム: 五線譜 + 下部に RATE(左) & HPF/LPF/MOD(右) */}
          <div className="flex flex-col gap-3">
            <div className="w-full">
              <StaffVisualizer
                delayMs={effectiveDelayMs}
                feedbackPct={feedback.scaledValue}
                bpm={bpm}
                isSync={sync.value}
                rateLabel={currentRateLabel}
                isHostBpm={bpmHost.value}
                onToggleHostBpm={bpmHost.toggle}
                onChangeManualBpm={handleManualBpmDelta}
                onSetManualBpm={handleSetManualBpm}
              />
            </div>

            <div className="flex items-center justify-between px-2">
              {/* 左側: RATE / TIME 大ノブ */}
              <div className="flex-1 flex items-center justify-center pl-6">
                {sync.value ? (
                  <Knob
                    label="RATE"
                    valueText={currentRateLabel}
                    normValue={rateIdx / (RATE_CHOICES.length - 1)}
                    defaultNorm={5 / (RATE_CHOICES.length - 1)}
                    size="lg"
                    steps={RATE_CHOICES.length}
                    onChange={(n) =>
                      rate.setIndex(Math.round(n * (RATE_CHOICES.length - 1)))
                    }
                  />
                ) : (
                  <Knob
                    label="TIME"
                    valueText={`${time.scaledValue.toFixed(1)} ms`}
                    normValue={time.normValue}
                    rawValue={time.scaledValue}
                    onSetScaled={time.setScaled}
                    defaultNorm={0.5}
                    size="lg"
                    onChange={time.setNorm}
                    onDragStart={time.dragStart}
                    onDragEnd={time.dragEnd}
                  />
                )}
              </div>

              {/* 右側: HPF / LPF / MOD 小ノブ群 */}
              <div className="flex items-center gap-6 border-l-2 border-zinc-900/15 pl-6">
                <Knob
                  label="HPF"
                  valueText={`${hpf.scaledValue.toFixed(0)} Hz`}
                  normValue={hpf.normValue}
                  rawValue={hpf.scaledValue}
                  onSetScaled={hpf.setScaled}
                  defaultNorm={0.25}
                  size="sm"
                  onChange={hpf.setNorm}
                  onDragStart={hpf.dragStart}
                  onDragEnd={hpf.dragEnd}
                />
                <Knob
                  label="LPF"
                  valueText={
                    lpf.scaledValue >= 1000
                      ? `${(lpf.scaledValue / 1000).toFixed(1)} kHz`
                      : `${lpf.scaledValue.toFixed(0)} Hz`
                  }
                  rawValue={lpf.scaledValue}
                  onSetScaled={lpf.setScaled}
                  normValue={lpf.normValue}
                  defaultNorm={0.65}
                  size="sm"
                  onChange={lpf.setNorm}
                  onDragStart={lpf.dragStart}
                  onDragEnd={lpf.dragEnd}
                />
                <Knob
                  label="MOD"
                  valueText={`${mod.scaledValue.toFixed(0)}%`}
                  normValue={mod.normValue}
                  rawValue={mod.scaledValue}
                  onSetScaled={mod.setScaled}
                  defaultNorm={0.15}
                  size="sm"
                  onChange={mod.setNorm}
                  onDragStart={mod.dragStart}
                  onDragEnd={mod.dragEnd}
                />
              </div>
            </div>
          </div>

          {/* 右カラム: FEEDBACKノブ + DRIVEノブ */}
          <div className="flex flex-col items-center gap-3">
            <Knob
              label="FEEDBACK"
              valueText={`${feedback.scaledValue.toFixed(0)}%`}
              normValue={feedback.normValue}
              rawValue={feedback.scaledValue}
              onSetScaled={feedback.setScaled}
              defaultNorm={40 / 120}
              size="lg"
              dangerThreshold={100 / 120}
              onChange={feedback.setNorm}
              onDragStart={feedback.dragStart}
              onDragEnd={feedback.dragEnd}
            />
            <Knob
              label="DRIVE"
              valueText={`${drive.scaledValue.toFixed(0)}%`}
              normValue={drive.normValue}
              rawValue={drive.scaledValue}
              onSetScaled={drive.setScaled}
              defaultNorm={0.25}
              size="sm"
              onChange={drive.setNorm}
              onDragStart={drive.dragStart}
              onDragEnd={drive.dragEnd}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;