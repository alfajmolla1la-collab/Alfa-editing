import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Plus,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { DEFAULT_GLOW, TEXT_TEMPLATES } from '../../data/presets';
import { FONT_STYLE_CATALOG, FontStyleItem } from '../../data/storeCatalog';
import { TextStyleConfig, TimelineClip } from '../../types/editor';

interface TextStudioPanelProps {
  selectedClip: TimelineClip | null;
  onAddTextClip: (text: string, isCaption?: boolean, overrideStyle?: Partial<TextStyleConfig>) => void;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip, commit?: boolean) => void;
}

export const TextStudioPanel: React.FC<TextStudioPanelProps> = ({
  selectedClip,
  onAddTextClip,
  onUpdateClip,
}) => {
  const [section, setSection] = useState<'fonts' | 'style' | 'animate' | 'templates'>('fonts');
  const [fontSearch, setFontSearch] = useState('');
  const [fontCat, setFontCat] = useState<'All' | FontStyleItem['category']>('All');
  const [customFonts, setCustomFonts] = useState<string[]>([]);
  const [animTab, setAnimTab] = useState<'in' | 'out' | 'loop'>('in');

  const fontUploadRef = useRef<HTMLInputElement>(null);

  const handleCustomFontUpload = async (file: File) => {
    try {
      const fontName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9 _-]/g, '');
      const buf = await file.arrayBuffer();
      const face = new FontFace(fontName, buf);
      await face.load();
      document.fonts.add(face);
      setCustomFonts((prev) => (prev.includes(fontName) ? prev : [fontName, ...prev]));
      if (selectedClip?.type === 'text' && selectedClip.textStyle) {
        onUpdateClip(
          selectedClip.id,
          (c) => ({ ...c, textStyle: { ...c.textStyle!, fontFamily: fontName } }),
          true
        );
      }
    } catch {
      // Ignore malformed font files
    }
  };

  const textClip = selectedClip?.type === 'text' && selectedClip.textStyle ? selectedClip : null;

  const updateText = (patch: Partial<TextStyleConfig>, commit = false) => {
    if (!textClip) return;
    onUpdateClip(
      textClip.id,
      (c) => ({
        ...c,
        name: patch.text !== undefined ? patch.text.slice(0, 22) || 'Text' : c.name,
        textStyle: { ...c.textStyle!, ...patch },
      }),
      commit
    );
  };

  const q = fontSearch.trim().toLowerCase();
  const visibleFonts = FONT_STYLE_CATALOG.filter((f) => {
    const cOk = fontCat === 'All' || f.category === fontCat;
    const qOk = !q || f.label.toLowerCase().includes(q) || f.fontFamily.toLowerCase().includes(q);
    return cOk && qOk;
  });

  return (
    <div className="space-y-4">
      <input
        ref={fontUploadRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            await handleCustomFontUpload(f);
            e.target.value = '';
          }
        }}
      />

      <button
        type="button"
        onClick={() => onAddTextClip('YOUR HEADLINE', false)}
        className="min-h-[42px] w-full px-4 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        <span>Add New Text Layer</span>
      </button>

      {!textClip ? (
        <div className="space-y-3">
          <div className="text-xs text-zinc-400">Or pick a quick Text Template:</div>
          <div className="grid grid-cols-2 gap-2">
            {TEXT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onAddTextClip(tpl.preview, false, tpl.style)}
                className="p-3 rounded-xl bg-[#161822] hover:border-purple-500 border border-zinc-800 text-center cursor-pointer"
              >
                <div className="font-display font-bold text-sm text-white truncate">{tpl.preview}</div>
                <div className="text-[10px] text-purple-300 mt-1">{tpl.name}</div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Text Content Box */}
          <textarea
            rows={2}
            value={textClip.textStyle!.text}
            onChange={(e) => updateText({ text: e.target.value })}
            className="w-full rounded-xl bg-[#161822] border border-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
          />

          {/* 4 Studio Sub-Tabs */}
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: 'fonts', label: '100+ Fonts' },
                { id: 'style', label: 'Style & 3D' },
                { id: 'animate', label: 'Animate' },
                { id: 'templates', label: 'Templates' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id)}
                className={`py-2 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                  section === t.id
                    ? 'bg-purple-500/20 border-purple-500 text-white'
                    : 'bg-[#161822] border-zinc-800 text-zinc-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* SUB-TAB 1: 100+ FONT STYLES + CUSTOM FONT UPLOAD */}
          {section === 'fonts' && (
            <div className="space-y-3">
              <div className="flex gap-1.5">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fontSearch}
                    onChange={(e) => setFontSearch(e.target.value)}
                    placeholder={`Search ${FONT_STYLE_CATALOG.length}+ font styles...`}
                    className="w-full h-9 pl-8 pr-2.5 rounded-lg bg-[#161822] border border-zinc-800 text-xs text-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => fontUploadRef.current?.click()}
                  title="Upload Custom Font (.ttf/.otf/.woff2)"
                  className="h-9 px-2.5 rounded-lg bg-purple-600/25 border border-purple-500/40 text-purple-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Font</span>
                </button>
              </div>

              <div className="flex gap-1 overflow-x-auto no-scrollbar">
                {(['All', 'Modern', 'Display', 'Editorial', 'Hand', 'Tech'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setFontCat(c)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] border whitespace-nowrap cursor-pointer ${
                      fontCat === c ? 'bg-blue-500/20 border-blue-500 text-white' : 'bg-[#161822] border-zinc-800 text-zinc-400'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              {customFonts.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {customFonts.map((cf) => (
                    <button
                      key={cf}
                      type="button"
                      style={{ fontFamily: cf }}
                      onClick={() => updateText({ fontFamily: cf }, true)}
                      className="px-2.5 py-1.5 rounded-lg bg-purple-600/20 border border-purple-500 text-xs text-white cursor-pointer"
                    >
                      {cf}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                {visibleFonts.map((f) => {
                  const selected =
                    textClip.textStyle?.fontFamily === f.fontFamily &&
                    Boolean(textClip.textStyle?.bold) === f.bold &&
                    Boolean(textClip.textStyle?.italic) === f.italic &&
                    Boolean(textClip.textStyle?.uppercase) === f.uppercase;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      style={{
                        fontFamily: `'${f.fontFamily}', sans-serif`,
                        fontWeight: f.bold ? 700 : 400,
                        fontStyle: f.italic ? 'italic' : 'normal',
                      }}
                      onClick={() =>
                        updateText(
                          {
                            fontFamily: f.fontFamily,
                            bold: f.bold,
                            italic: f.italic,
                            uppercase: f.uppercase,
                            letterSpacing: f.letterSpacing,
                          },
                          true
                        )
                      }
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs truncate text-left cursor-pointer ${
                        selected
                          ? 'bg-purple-500/20 border-purple-500 text-white'
                          : 'bg-[#161822] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUB-TAB 2: STYLE, NEON, 3D, GRADIENT, OUTLINE, SHADOW, SPACING */}
          {section === 'style' && (
            <div className="space-y-3">
              {/* Format Row */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateText({ bold: !textClip.textStyle!.bold }, true)}
                  className={`h-9 w-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                    textClip.textStyle!.bold ? 'bg-purple-600 text-white border-purple-500' : 'bg-[#161822] border-zinc-800 text-zinc-400'
                  }`}
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateText({ italic: !textClip.textStyle!.italic }, true)}
                  className={`h-9 w-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                    textClip.textStyle!.italic ? 'bg-purple-600 text-white border-purple-500' : 'bg-[#161822] border-zinc-800 text-zinc-400'
                  }`}
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateText({ uppercase: !textClip.textStyle!.uppercase }, true)}
                  className={`h-9 px-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                    textClip.textStyle!.uppercase ? 'bg-purple-600 text-white border-purple-500' : 'bg-[#161822] border-zinc-800 text-zinc-400'
                  }`}
                >
                  AA
                </button>
                <div className="flex-1" />
                {(['left', 'center', 'right'] as const).map((al) => {
                  const Icon = al === 'left' ? AlignLeft : al === 'center' ? AlignCenter : AlignRight;
                  return (
                    <button
                      key={al}
                      type="button"
                      onClick={() => updateText({ align: al }, true)}
                      className={`h-9 w-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                        textClip.textStyle!.align === al ? 'bg-blue-600 text-white border-blue-500' : 'bg-[#161822] border-zinc-800 text-zinc-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>

              {/* Colors & Gradient */}
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400">Text</span>
                  <input
                    type="color"
                    value={textClip.textStyle!.color}
                    onChange={(e) => updateText({ color: e.target.value })}
                    className="w-full h-8 rounded-lg bg-[#161822] border border-zinc-800 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400">Gradient End</span>
                  <input
                    type="color"
                    value={textClip.textStyle!.gradientColorEnd || '#8B5CF6'}
                    onChange={(e) => updateText({ gradientEnabled: true, gradientColorEnd: e.target.value })}
                    className="w-full h-8 rounded-lg bg-[#161822] border border-zinc-800 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400">Outline</span>
                  <input
                    type="color"
                    value={textClip.textStyle!.strokeColor}
                    onChange={(e) => updateText({ strokeColor: e.target.value })}
                    className="w-full h-8 rounded-lg bg-[#161822] border border-zinc-800 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updateText({ gradientEnabled: !textClip.textStyle!.gradientEnabled }, true)}
                  className={`py-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    textClip.textStyle!.gradientEnabled
                      ? 'bg-gradient-to-r from-purple-600 to-blue-600 border-transparent text-white'
                      : 'bg-[#161822] border-zinc-800 text-zinc-300'
                  }`}
                >
                  Gradient Fill
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateClip(
                      textClip.id,
                      (c) => ({
                        ...c,
                        glow: {
                          ...(c.glow ?? DEFAULT_GLOW),
                          enabled: !c.glow?.enabled,
                          presetId: 'text-glow',
                          color: c.glow?.color || '#A855F7',
                        },
                      }),
                      true
                    )
                  }
                  className={`py-2 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    textClip.glow?.enabled
                      ? 'bg-purple-500/25 border-purple-500 text-purple-200'
                      : 'bg-[#161822] border-zinc-800 text-zinc-300'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Neon Glow</span>
                </button>
              </div>

              {/* Numeric Sliders */}
              {[
                { label: 'Font Size', val: textClip.textStyle!.fontSize, min: 20, max: 160, step: 1, key: 'fontSize' },
                { label: '3D Extrude Depth', val: textClip.textStyle!.depth3d ?? 0, min: 0, max: 24, step: 1, key: 'depth3d' },
                { label: 'Outline Width', val: textClip.textStyle!.strokeWidth, min: 0, max: 16, step: 1, key: 'strokeWidth' },
                { label: 'Shadow Blur', val: textClip.textStyle!.shadowBlur ?? 10, min: 0, max: 40, step: 1, key: 'shadowBlur' },
                { label: 'Letter Spacing', val: textClip.textStyle!.letterSpacing, min: -4, max: 24, step: 1, key: 'letterSpacing' },
                { label: 'Line Spacing', val: textClip.textStyle!.lineSpacing ?? 1.25, min: 0.9, max: 2.2, step: 0.05, key: 'lineSpacing' },
                { label: 'Text Blur', val: textClip.textStyle!.textBlur ?? 0, min: 0, max: 14, step: 0.5, key: 'textBlur' },
              ].map((s) => (
                <div key={s.key} className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-zinc-300">{s.label}</span>
                    <span className="font-mono-tabular text-zinc-400">
                      {Number.isInteger(s.step) ? s.val : Number(s.val).toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={s.val}
                    onChange={(e) => updateText({ [s.key]: Number(e.target.value) })}
                    className="w-full studio-slider"
                  />
                </div>
              ))}

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-300">Opacity</span>
                  <span className="font-mono-tabular text-zinc-400">{Math.round(textClip.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={Math.round(textClip.opacity * 100)}
                  onChange={(e) => onUpdateClip(textClip.id, (c) => ({ ...c, opacity: Number(e.target.value) / 100 }))}
                  className="w-full studio-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-300">Backdrop Box Opacity</span>
                  <span className="font-mono-tabular text-zinc-400">{Math.round(textClip.textStyle!.backgroundOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(textClip.textStyle!.backgroundOpacity * 100)}
                  onChange={(e) => updateText({ backgroundOpacity: Number(e.target.value) / 100 })}
                  className="w-full studio-slider"
                />
              </div>
            </div>
          )}

          {/* SUB-TAB 3: IN / OUT / LOOP ANIMATIONS */}
          {section === 'animate' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-1.5">
                {(['in', 'out', 'loop'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setAnimTab(t)}
                    className={`py-1.5 rounded-lg border text-xs uppercase font-semibold cursor-pointer ${
                      animTab === t ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#161822] border-zinc-800 text-zinc-400'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {animTab === 'in' && (
                <div className="grid grid-cols-2 gap-1.5">
                  {(['none', 'fade', 'pop', 'slideUp', 'typewriter', 'bounce', 'flicker'] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => updateText({ animation: a }, true)}
                      className={`py-2 rounded-lg border text-xs capitalize cursor-pointer ${
                        textClip.textStyle!.animation === a
                          ? 'bg-purple-500/20 border-purple-500 text-white font-semibold'
                          : 'bg-[#161822] border-zinc-800 text-zinc-300'
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              )}

              {animTab === 'out' && (
                <div className="grid grid-cols-2 gap-1.5">
                  {(['none', 'fadeOut', 'slideDown', 'zoomOut'] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => updateText({ animationOut: a }, true)}
                      className={`py-2 rounded-lg border text-xs capitalize cursor-pointer ${
                        (textClip.textStyle!.animationOut || 'none') === a
                          ? 'bg-purple-500/20 border-purple-500 text-white font-semibold'
                          : 'bg-[#161822] border-zinc-800 text-zinc-300'
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              )}

              {animTab === 'loop' && (
                <div className="grid grid-cols-2 gap-1.5">
                  {(['none', 'pulse', 'float', 'flicker', 'shake'] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => updateText({ animationLoop: a }, true)}
                      className={`py-2 rounded-lg border text-xs capitalize cursor-pointer ${
                        (textClip.textStyle!.animationLoop || 'none') === a
                          ? 'bg-purple-500/20 border-purple-500 text-white font-semibold'
                          : 'bg-[#161822] border-zinc-800 text-zinc-300'
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 4: TEXT TEMPLATES */}
          {section === 'templates' && (
            <div className="grid grid-cols-2 gap-2">
              {TEXT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => updateText(tpl.style, true)}
                  className="p-3 rounded-xl bg-[#161822] hover:border-purple-500 border border-zinc-800 text-center cursor-pointer"
                >
                  <div className="font-display font-bold text-sm text-white truncate">{tpl.preview}</div>
                  <div className="text-[10px] text-purple-300 mt-1">{tpl.name}</div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
