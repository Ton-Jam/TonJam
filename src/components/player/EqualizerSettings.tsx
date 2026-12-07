import React, { useState, useEffect, useMemo } from "react";
import { Sliders, Volume2, Sparkles, RotateCcw, Zap, X, Power } from "lucide-react";
import { toast } from "sonner";

interface Band {
  label: string;
  freq: string;
  val: number; // -12 to +12 dB
}

const EQ_STORAGE_KEY = "tonjam_eq_settings_v1";

const DEFAULT_BANDS: Band[] = [
  { label: "BASS", freq: "60Hz", val: 0 },
  { label: "LOW", freq: "230Hz", val: 0 },
  { label: "MID", freq: "910Hz", val: 0 },
  { label: "HIGH", freq: "3.6kHz", val: 0 },
  { label: "AIR", freq: "14kHz", val: 0 },
];

const PRESETS: Record<string, number[]> = {
  "Flat": [0, 0, 0, 0, 0],
  "TonJam 3D": [4, 2, 5, 6, 8],
  "Bass Boost": [8, 5, 0, -2, 2],
  "Electronic": [6, 3, 0, 4, 6],
  "Vocal Clarity": [-2, 2, 7, 4, 1],
  "Hip-Hop": [9, 6, 1, 3, 4],
  "Rock": [5, 3, -1, 3, 5],
  "Pop": [2, 4, 5, 2, 3],
};

interface EqualizerSettingsProps {
  onClose?: () => void;
}

function loadSavedEq() {
  try {
    const raw = localStorage.getItem(EQ_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export const EqualizerSettings: React.FC<EqualizerSettingsProps> = React.memo(({ onClose }) => {
  const saved = useMemo(() => loadSavedEq(), []);

  const [isEnabled, setIsEnabled] = useState<boolean>(() =>
    typeof saved?.isEnabled === "boolean" ? saved.isEnabled : true
  );
  const [preamp, setPreamp] = useState<number>(() =>
    typeof saved?.preamp === "number" ? saved.preamp : 0
  );
  const [bands, setBands] = useState<Band[]>(() => {
    if (Array.isArray(saved?.bands) && saved.bands.length === DEFAULT_BANDS.length) {
      return saved.bands;
    }
    return DEFAULT_BANDS;
  });
  const [activePreset, setActivePreset] = useState<string>(() =>
    typeof saved?.activePreset === "string" ? saved.activePreset : "Flat"
  );
  const [bassPunch, setBassPunch] = useState<boolean>(() =>
    typeof saved?.bassPunch === "boolean" ? saved.bassPunch : true
  );
  const [surround3D, setSurround3D] = useState<boolean>(() =>
    typeof saved?.surround3D === "boolean" ? saved.surround3D : false
  );
  const [vocalClarity, setVocalClarity] = useState<boolean>(() =>
    typeof saved?.vocalClarity === "boolean" ? saved.vocalClarity : false
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        EQ_STORAGE_KEY,
        JSON.stringify({ isEnabled, preamp, bands, activePreset, bassPunch, surround3D, vocalClarity })
      );
    } catch {}
  }, [isEnabled, preamp, bands, activePreset, bassPunch, surround3D, vocalClarity]);

  const handleBandChange = (index: number, newVal: number) => {
    setBands((prev) => prev.map((b, i) => (i === index ? { ...b, val: newVal } : b)));
    setActivePreset("Custom");
    if (!isEnabled) setIsEnabled(true);
  };

  const applyPreset = (presetName: string) => {
    const vals = PRESETS[presetName];
    if (!vals) return;
    setBands((prev) => prev.map((b, i) => ({ ...b, val: vals[i] })));
    setActivePreset(presetName);
    setIsEnabled(true);
    toast.success(`EQ Preset set to ${presetName}`);
  };

  const handleReset = () => {
    setPreamp(0);
    setBassPunch(false);
    setSurround3D(false);
    setVocalClarity(false);
    applyPreset("Flat");
  };

  // Compute smooth SVG frequency curve coordinates (viewBox 320x84)
  const { linePath, areaPath, points } = useMemo(() => {
    const w = 320;
    const h = 84;
    const padX = 24;
    const span = w - padX * 2;
    const pts = bands.map((b, idx) => {
      const effectiveDb = isEnabled ? Math.max(-12, Math.min(12, b.val + preamp * 0.4)) : 0;
      const x = padX + (span / (bands.length - 1)) * idx;
      const y = h / 2 - (effectiveDb / 12) * (h / 2 - 10);
      return { x, y };
    });

    if (pts.length === 0) return { linePath: "", areaPath: "", points: [] };

    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cpX = (p0.x + p1.x) / 2;
      d += ` C ${cpX} ${p0.y}, ${cpX} ${p1.y}, ${p1.x} ${p1.y}`;
    }

    const area = `${d} L ${pts[pts.length - 1].x} ${h} L ${pts[0].x} ${h} Z`;
    return { linePath: d, areaPath: area, points: pts };
  }, [bands, isEnabled, preamp]);

  return (
    <div className="w-full bg-zinc-950/90 backdrop-blur-xl rounded-none px-4 sm:px-6 py-4 space-y-4 text-white border-none select-none">
      {/* Header Toolbar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
            isEnabled ? "bg-[#00A3FF]/15 text-[#00A3FF]" : "bg-zinc-900 text-zinc-500"
          }`}>
            <Sliders className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-white leading-tight truncate">
              Sound Equalizer & Audio FX
            </h3>
            <p className="text-[11px] text-zinc-400 truncate">
              {isEnabled ? `${activePreset} profile active` : "EQ bypassed (flat signal)"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsEnabled((prev) => !prev)}
            aria-pressed={isEnabled}
            aria-label={isEnabled ? "Bypass Equalizer" : "Enable Equalizer"}
            className={`min-h-[36px] px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1.5 border-none cursor-pointer transition-colors ${
              isEnabled
                ? "bg-[#00A3FF] text-white"
                : "bg-zinc-900 text-zinc-400 hover:text-white"
            }`}
          >
            <Power className="w-3 h-3" />
            <span>{isEnabled ? "ON" : "OFF"}</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors border-none cursor-pointer"
            title="Reset Equalizer"
            aria-label="Reset Equalizer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Equalizer"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors border-none cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live SVG Frequency Curve Visualizer */}
      <div className="w-full rounded-xl bg-zinc-900/85 px-2 pt-2 pb-1.5 overflow-hidden border-none">
        <svg viewBox="0 0 320 84" className="w-full h-20 overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="tjEqArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isEnabled ? "#00A3FF" : "#71717A"} stopOpacity="0.34" />
              <stop offset="100%" stopColor={isEnabled ? "#00A3FF" : "#71717A"} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {/* 0dB reference centerline */}
          <line x1="12" y1="42" x2="308" y2="42" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" strokeWidth="1" />
          <path d={areaPath} fill="url(#tjEqArea)" />
          <path
            d={linePath}
            fill="none"
            stroke={isEnabled ? "#00A3FF" : "#71717A"}
            strokeWidth="2.25"
            strokeLinecap="round"
          />
          {points.map((pt, i) => (
            <circle
              key={i}
              cx={pt.x}
              cy={pt.y}
              r="3.2"
              fill={isEnabled ? "#FFFFFF" : "#71717A"}
              stroke={isEnabled ? "#00A3FF" : "#52525B"}
              strokeWidth="1.5"
            />
          ))}
        </svg>
      </div>

      {/* Scrollable Genre Presets Strip */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Presets</span>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {Object.keys(PRESETS).map((p) => {
            const isActive = activePreset === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => applyPreset(p)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border-none cursor-pointer ${
                  isActive
                    ? "bg-[#00A3FF] text-white"
                    : "bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white"
                }`}
              >
                {p}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5 Vertical Touch-Friendly Fader Channels */}
      <div className={`grid grid-cols-5 gap-2 transition-opacity ${isEnabled ? "opacity-100" : "opacity-50"}`}>
        {bands.map((b, idx) => {
          const fillPct = ((b.val + 12) / 24) * 100;
          return (
            <div
              key={b.label}
              className="flex flex-col items-center gap-2 bg-zinc-900/80 py-3 px-1.5 rounded-xl border-none"
            >
              <span
                className={`text-[11px] font-mono font-semibold tabular-nums ${
                  b.val > 0 ? "text-[#00A3FF]" : b.val < 0 ? "text-amber-400" : "text-zinc-400"
                }`}
              >
                {b.val > 0 ? `+${b.val}` : b.val}dB
              </span>

              {/* Custom vertical slider container without CSS transform clipping */}
              <div className="relative w-10 h-28 flex items-center justify-center">
                <div className="relative w-2 h-24 rounded-full bg-zinc-800 overflow-hidden pointer-events-none">
                  <div
                    className="absolute bottom-0 left-0 right-0 rounded-full transition-all duration-100 bg-[#00A3FF]"
                    style={{ height: `${fillPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  aria-label={`${b.label} ${b.freq} equalizer band`}
                  min={-12}
                  max={12}
                  step={1}
                  value={b.val}
                  onChange={(e) => handleBandChange(idx, Number(e.target.value))}
                  style={{ writingMode: "vertical-lr", direction: "rtl" }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>

              <div className="text-center leading-tight">
                <span className="text-[10px] font-semibold text-white block">{b.label}</span>
                <span className="text-[9px] text-zinc-400 font-mono block">{b.freq}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Preamp Gain Slider */}
      <div className="bg-zinc-900/80 rounded-xl px-3.5 py-2.5 flex items-center gap-3 border-none">
        <span className="text-xs font-semibold text-zinc-300 shrink-0">Preamp</span>
        <input
          type="range"
          aria-label="Preamp gain"
          min={-6}
          max={6}
          step={1}
          value={preamp}
          onChange={(e) => setPreamp(Number(e.target.value))}
          className="flex-1 h-1.5 bg-zinc-800 accent-[#00A3FF] rounded-full cursor-pointer"
        />
        <span className="text-xs font-mono font-semibold text-[#00A3FF] tabular-nums w-11 text-right shrink-0">
          {preamp > 0 ? `+${preamp}` : preamp} dB
        </span>
      </div>

      {/* 3 Audio FX Mode Tiles */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => {
            setBassPunch((prev) => {
              toast.info(`Bass Punch ${!prev ? "Enabled" : "Disabled"}`);
              return !prev;
            });
          }}
          className={`min-h-[56px] flex flex-col items-center justify-center p-2.5 rounded-xl text-center transition-colors border-none cursor-pointer ${
            bassPunch
              ? "bg-[#00A3FF]/20 text-[#00A3FF]"
              : "bg-zinc-900/80 text-zinc-400 hover:text-white"
          }`}
        >
          <Zap className="w-4 h-4 mb-1" />
          <span className="text-[11px] font-semibold">Bass Punch</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSurround3D((prev) => {
              toast.info(`3D Surround ${!prev ? "Enabled" : "Disabled"}`);
              return !prev;
            });
          }}
          className={`min-h-[56px] flex flex-col items-center justify-center p-2.5 rounded-xl text-center transition-colors border-none cursor-pointer ${
            surround3D
              ? "bg-[#00A3FF]/20 text-[#00A3FF]"
              : "bg-zinc-900/80 text-zinc-400 hover:text-white"
          }`}
        >
          <Sparkles className="w-4 h-4 mb-1" />
          <span className="text-[11px] font-semibold">3D Surround</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setVocalClarity((prev) => {
              toast.info(`Vocal Clarity ${!prev ? "Enabled" : "Disabled"}`);
              return !prev;
            });
          }}
          className={`min-h-[56px] flex flex-col items-center justify-center p-2.5 rounded-xl text-center transition-colors border-none cursor-pointer ${
            vocalClarity
              ? "bg-[#00A3FF]/20 text-[#00A3FF]"
              : "bg-zinc-900/80 text-zinc-400 hover:text-white"
          }`}
        >
          <Volume2 className="w-4 h-4 mb-1" />
          <span className="text-[11px] font-semibold">Vocal Clarity</span>
        </button>
      </div>
    </div>
  );
});

EqualizerSettings.displayName = "EqualizerSettings";

export default EqualizerSettings;
