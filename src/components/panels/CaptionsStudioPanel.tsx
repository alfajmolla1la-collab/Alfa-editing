import React, { useRef, useState } from 'react';
import { AlertCircle, Captions, Download, Plus, Trash2, Upload } from 'lucide-react';
import { formatTimecode } from '../../services/renderEngine';
import { Project, TextStyleConfig, TimelineClip } from '../../types/editor';

interface CaptionsStudioPanelProps {
  project: Project;
  selectedClip: TimelineClip | null;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
  onAddTextClip: (text: string, isCaption?: boolean, overrideStyle?: Partial<TextStyleConfig>) => void;
  onRunAutoCaptions: (
    language: string,
    preset: 'classic' | 'boldPop' | 'minimal' | 'cinema'
  ) => Promise<{ count: number; error?: string }>;
  onImportSrtText: (srtContent: string) => void;
  onClearCaptions?: () => void;
  onSeek: (time: number) => void;
}

const CAPTION_FONTS = [
  'Outfit',
  'Plus Jakarta Sans',
  'Montserrat',
  'Playfair Display',
  'Bebas Neue',
  'System UI',
];

function toSrtTimestamp(sec: number): string {
  const s = Math.max(0, sec);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.round((s - Math.floor(s)) * 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`;
}

export const CaptionsStudioPanel: React.FC<CaptionsStudioPanelProps> = ({
  project,
  selectedClip,
  onUpdateClip,
  onAddTextClip,
  onRunAutoCaptions,
  onImportSrtText,
  onClearCaptions,
  onSeek,
}) => {
  const [captionLang, setCaptionLang] = useState('auto-detect');
  const [captionStyle, setCaptionStyle] = useState<'classic' | 'boldPop' | 'minimal' | 'cinema'>('boldPop');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError: boolean } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const srtFileRef = useRef<HTMLInputElement>(null);

  const captionClips = project.clips
    .filter((c) => c.type === 'text' && c.textStyle?.isCaption)
    .sort((a, b) => a.startTime - b.startTime);

  const activeCaption =
    selectedClip?.type === 'text' && selectedClip.textStyle?.isCaption
      ? selectedClip
      : captionClips[0] ?? null;

  const handleExportSrt = () => {
    if (captionClips.length === 0) return;
    const content = captionClips
      .map((c, i) => {
        const start = toSrtTimestamp(c.startTime);
        const end = toSrtTimestamp(c.startTime + c.duration);
        return `${i + 1}\n${start} --> ${end}\n${c.textStyle?.text || ''}\n`;
      })
      .join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(project.name || 'subtitles').replace(/\s+/g, '_')}.srt`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const applyStyleToAllCaptions = (patch: Partial<TextStyleConfig>, yOffset?: number) => {
    for (const c of captionClips) {
      onUpdateClip(c.id, (prev) => ({
        ...prev,
        transform:
          typeof yOffset === 'number'
            ? { ...prev.transform, y: yOffset }
            : prev.transform,
        textStyle: prev.textStyle ? { ...prev.textStyle, ...patch } : prev.textStyle,
      }));
    }
  };

  return (
    <div className="space-y-4">
      <input
        ref={srtFileRef}
        type="file"
        accept=".srt,.vtt,.txt"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            const text = await f.text();
            onImportSrtText(text);
            setStatusMsg({ text: `Imported subtitles from ${f.name}`, isError: false });
            e.target.value = '';
          }
        }}
      />

      {/* AI Speech Recognition Captions */}
      <div className="p-3.5 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
        <div className="text-xs font-semibold text-white">Auto Captions (Real Speech Recognition)</div>
        <p className="text-[11px] text-zinc-400 leading-relaxed">
          Extracts spoken audio from your timeline in English, Hindi, Bengali, and more with synced timestamps.
        </p>

        <div className="space-y-1">
          <label className="text-xs text-zinc-400">Spoken Language</label>
          <select
            value={captionLang}
            onChange={(e) => setCaptionLang(e.target.value)}
            className="w-full h-10 rounded-xl bg-[#0D0E14] border border-zinc-800 px-3 text-xs text-white"
          >
            <option value="auto-detect">Auto Detect (Recommended)</option>
            <option value="English">English</option>
            <option value="Hindi">Hindi (हिन्दी)</option>
            <option value="Bengali">Bengali (বাংলা)</option>
            <option value="Spanish">Spanish</option>
            <option value="French">French</option>
            <option value="Japanese">Japanese</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: 'boldPop', label: 'Bold Pop' },
              { id: 'classic', label: 'Classic Box' },
              { id: 'minimal', label: 'Minimal' },
              { id: 'cinema', label: 'Cinema Serif' },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setCaptionStyle(st.id)}
              className={`min-h-[36px] rounded-lg text-xs border cursor-pointer ${
                captionStyle === st.id
                  ? 'bg-purple-500/20 border-purple-500 text-white font-semibold'
                  : 'bg-[#0D0E14] border-zinc-800 text-zinc-300'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setStatusMsg(null);
            const res = await onRunAutoCaptions(captionLang, captionStyle);
            setBusy(false);
            if (res.error) {
              setStatusMsg({ text: res.error, isError: true });
            } else {
              setStatusMsg({ text: `Generated ${res.count} synchronized subtitle cue(s).`, isError: false });
            }
          }}
          className="min-h-[42px] w-full px-4 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 disabled:opacity-60 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
        >
          <Captions className="w-4 h-4" />
          <span>{busy ? 'Extracting & Transcribing Audio...' : 'Auto Generate Captions'}</span>
        </button>

        {statusMsg && (
          <div
            className={`text-xs rounded-lg p-2.5 flex items-start gap-2 border ${
              statusMsg.isError
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                : 'bg-purple-500/15 border-purple-500/30 text-purple-200'
            }`}
          >
            {statusMsg.isError && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />}
            <span>{statusMsg.text}</span>
          </div>
        )}
      </div>

      {/* Manual Cue + SRT Import/Export + Clear */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onAddTextClip('Subtitle line here', true)}
          className="min-h-[38px] px-3 rounded-xl bg-[#161822] border border-zinc-800 hover:border-zinc-700 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Manual Cue</span>
        </button>
        <button
          type="button"
          onClick={() => srtFileRef.current?.click()}
          className="min-h-[38px] px-3 rounded-xl bg-[#161822] border border-zinc-800 hover:border-zinc-700 text-xs font-medium text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Import .SRT</span>
        </button>
        <button
          type="button"
          disabled={captionClips.length === 0}
          onClick={handleExportSrt}
          className="min-h-[38px] px-3 rounded-xl bg-[#161822] border border-zinc-800 hover:border-blue-500/50 disabled:opacity-40 text-xs font-medium text-blue-200 flex items-center justify-center gap-1 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export .SRT</span>
        </button>
        {onClearCaptions && (
          <button
            type="button"
            disabled={captionClips.length === 0}
            onClick={() => {
              if (!confirmClear) {
                setConfirmClear(true);
                window.setTimeout(() => setConfirmClear(false), 3000);
              } else {
                onClearCaptions();
                setConfirmClear(false);
              }
            }}
            className={`min-h-[38px] px-3 rounded-xl border disabled:opacity-40 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer ${
              confirmClear
                ? 'bg-rose-600 border-rose-500 text-white'
                : 'bg-[#161822] border-zinc-800 text-rose-400 hover:border-rose-500/40'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{confirmClear ? 'Confirm Clear' : 'Clear Cues'}</span>
          </button>
        )}
      </div>

      {/* Live Subtitle Styling (Applies to all cues cleanly) */}
      {activeCaption?.textStyle && (
        <div className="p-3 rounded-xl bg-[#161822] border border-zinc-800 space-y-3">
          <div className="text-xs font-semibold text-white">Subtitle Style (All Cues)</div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={activeCaption.textStyle.fontFamily}
              onChange={(e) => applyStyleToAllCaptions({ fontFamily: e.target.value })}
              className="h-9 rounded-lg bg-[#0D0E14] border border-zinc-800 px-2 text-xs text-white"
            >
              {CAPTION_FONTS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>

            <select
              value={activeCaption.textStyle.animation}
              onChange={(e) =>
                applyStyleToAllCaptions({
                  animation: e.target.value as TextStyleConfig['animation'],
                })
              }
              className="h-9 rounded-lg bg-[#0D0E14] border border-zinc-800 px-2 text-xs text-white"
            >
              <option value="pop">Anim: Pop</option>
              <option value="fade">Anim: Fade</option>
              <option value="slideUp">Anim: Slide Up</option>
              <option value="bounce">Anim: Bounce</option>
              <option value="typewriter">Anim: Typewriter</option>
              <option value="none">Anim: None</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-zinc-400">Text &amp; Outline Color</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={activeCaption.textStyle.color}
                onChange={(e) => applyStyleToAllCaptions({ color: e.target.value })}
                className="w-8 h-7 rounded bg-[#0D0E14] border border-zinc-700 cursor-pointer"
                title="Caption Color"
              />
              <input
                type="color"
                value={activeCaption.textStyle.strokeColor}
                onChange={(e) => applyStyleToAllCaptions({ strokeColor: e.target.value })}
                className="w-8 h-7 rounded bg-[#0D0E14] border border-zinc-700 cursor-pointer"
                title="Outline Color"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-zinc-400">Font Size</span>
              <span className="font-mono-tabular text-zinc-300">{activeCaption.textStyle.fontSize}px</span>
            </div>
            <input
              type="range"
              min={24}
              max={84}
              value={activeCaption.textStyle.fontSize}
              onChange={(e) => applyStyleToAllCaptions({ fontSize: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-zinc-400">Outline Width</span>
              <span className="font-mono-tabular text-zinc-300">{activeCaption.textStyle.strokeWidth}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              value={activeCaption.textStyle.strokeWidth}
              onChange={(e) => applyStyleToAllCaptions({ strokeWidth: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-zinc-400">Drop Shadow</span>
              <span className="font-mono-tabular text-zinc-300">{activeCaption.textStyle.shadowBlur ?? 0}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              value={activeCaption.textStyle.shadowBlur ?? 0}
              onChange={(e) =>
                applyStyleToAllCaptions({
                  shadowBlur: Number(e.target.value),
                  shadowColor: '#000000',
                })
              }
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-zinc-400">Background Box</span>
              <span className="font-mono-tabular text-zinc-300">
                {Math.round(activeCaption.textStyle.backgroundOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(activeCaption.textStyle.backgroundOpacity * 100)}
              onChange={(e) =>
                applyStyleToAllCaptions({ backgroundOpacity: Number(e.target.value) / 100 })
              }
              className="w-full studio-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-zinc-400">Vertical Position</span>
              <span className="font-mono-tabular text-zinc-300">
                {Math.round(activeCaption.transform.y * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={-45}
              max={45}
              value={Math.round(activeCaption.transform.y * 100)}
              onChange={(e) => applyStyleToAllCaptions({}, Number(e.target.value) / 100)}
              className="w-full studio-slider"
            />
          </div>
        </div>
      )}

      {/* Editable Timed Cues List */}
      <div className="space-y-2">
        {captionClips.map((cap) => (
          <div key={cap.id} className="p-2 rounded-xl bg-[#161822] border border-zinc-800 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono-tabular text-zinc-400">
              <button
                type="button"
                onClick={() => onSeek(cap.startTime)}
                className="hover:text-purple-300 cursor-pointer"
              >
                {formatTimecode(cap.startTime)} → {formatTimecode(cap.startTime + cap.duration)}
              </button>
            </div>
            <input
              type="text"
              value={cap.textStyle?.text || ''}
              onChange={(e) =>
                onUpdateClip(cap.id, (c) => ({
                  ...c,
                  name: e.target.value,
                  textStyle: { ...c.textStyle!, text: e.target.value },
                }))
              }
              className="w-full rounded-lg bg-[#0D0E14] border border-zinc-800 px-2.5 py-1.5 text-xs text-white"
            />
          </div>
        ))}
      </div>
    </div>
  );
};
