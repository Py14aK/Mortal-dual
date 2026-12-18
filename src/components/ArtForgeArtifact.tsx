import { useState } from 'react';
import { Download, Globe, Image as ImageIcon, Loader2, Swords } from 'lucide-react';
import { ASPECT_RATIO_OPTIONS } from '../data/fighters';
import type { AspectRatioOption, SavedArtifact } from '../types/game';

interface ArtForgeArtifactProps {
  onEquipStage: (imageUrl: string, title: string) => void;
  onSendToWorld: (imageUrl: string, prompt: string) => void;
  onSaveArtifact: (artifact: SavedArtifact) => void;
}

const STARTER_PROMPTS = [
  {
    label: 'Crimson Pagoda Bridge',
    subject: 'stage' as const,
    ratio: '16:9' as AspectRatioOption,
    prompt:
      'Ancient crimson pagoda bridge suspended over glowing lava falls at dusk, torn silk banners and stone dragon braziers',
  },
  {
    label: 'Frozen Ink Shrine',
    subject: 'stage' as const,
    ratio: '21:9' as AspectRatioOption,
    prompt:
      'Ultrawide glacial mountain temple courtyard encased in jagged blue ice shards under an aurora sky',
  },
  {
    label: 'Comic Clash Poster',
    subject: 'panel' as const,
    ratio: '2:3' as AspectRatioOption,
    prompt:
      'Flame shinobi and glacial ronin clashing mid-air with blazing kunai and frost katana shockwaves',
  },
];

export function ArtForgeArtifact({
  onEquipStage,
  onSendToWorld,
  onSaveArtifact,
}: ArtForgeArtifactProps) {
  const [prompt, setPrompt] = useState(STARTER_PROMPTS[0].prompt);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('16:9');
  const [imageSize, setImageSize] = useState<'1K' | '2K'>('1K');
  const [subjectType, setSubjectType] = useState<'stage' | 'fighter' | 'panel'>('stage');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    imageUrl: string;
    aspectRatio: AspectRatioOption;
    prompt: string;
    caption?: string;
  } | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/studio/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          aspectRatio,
          imageSize,
          subjectType,
        }),
      });
      const data = (await res.json()) as {
        imageUrl?: string;
        aspectRatio?: AspectRatioOption;
        caption?: string;
        error?: string;
      };
      if (!res.ok || !data.imageUrl) {
        throw new Error(data.error || 'Failed to generate artwork.');
      }

      const created = {
        imageUrl: data.imageUrl,
        aspectRatio: data.aspectRatio ?? aspectRatio,
        prompt: prompt.trim(),
        caption: data.caption,
      };
      setResult(created);

      onSaveArtifact({
        id: `art_${Date.now()}`,
        kind: 'image',
        title: prompt.trim().slice(0, 42),
        subtitle: `${subjectType} · ${created.aspectRatio} · ${imageSize}`,
        createdAt: Date.now(),
        imageUrl: created.imageUrl,
        aspectRatio: created.aspectRatio,
        modelUsed: 'gemini-nano-banana-3',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate image.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 overflow-y-auto p-4 space-y-5">
      <div>
        <h2 className="font-display text-3xl leading-none tracking-wide text-[#F4F1EA]">
          COMIC ART &amp; STAGE FORGE
        </h2>
        <p className="mt-1 text-xs text-[#9BA3B8]">
          Generate cel-shaded arenas, fighters, or comic covers with custom aspect ratios and equip
          stages straight into the live 2P fight.
        </p>
      </div>

      {/* Quick Starter Presets */}
      <div className="flex flex-wrap gap-1.5">
        {STARTER_PROMPTS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setPrompt(preset.prompt);
              setAspectRatio(preset.ratio);
              setSubjectType(preset.subject);
            }}
            className="px-2.5 py-1.5 text-xs bg-[#0D0F14] text-[#CBD5E1] border border-[#2B3245] hover:border-[#E11D48] hover:text-[#F4F1EA] transition-colors whitespace-nowrap"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Subject & Resolution Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[#9BA3B8] mb-1.5">Art Subject</label>
          <div className="grid grid-cols-3 bg-[#0D0F14] p-0.5 border border-[#2B3245]">
            {(['stage', 'fighter', 'panel'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSubjectType(t)}
                className={`py-1.5 text-xs font-semibold capitalize transition-colors ${
                  subjectType === t
                    ? 'bg-[#E11D48] text-white'
                    : 'text-[#9BA3B8] hover:text-[#F4F1EA]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#9BA3B8] mb-1.5">Resolution</label>
          <div className="grid grid-cols-2 bg-[#0D0F14] p-0.5 border border-[#2B3245]">
            {(['1K', '2K'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setImageSize(sz)}
                className={`py-1.5 text-xs font-mono font-semibold transition-colors ${
                  imageSize === sz
                    ? 'bg-[#1D2230] text-[#F4F1EA]'
                    : 'text-[#9BA3B8] hover:text-[#F4F1EA]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Explicit 8 Aspect Ratio Controls */}
      <div>
        <div className="flex items-baseline justify-between mb-1.5">
          <label className="text-xs font-medium text-[#9BA3B8]">Aspect Ratio</label>
          <span className="text-[11px] font-mono text-[#CBD5E1]">
            {ASPECT_RATIO_OPTIONS.find((a) => a.value === aspectRatio)?.hint}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {ASPECT_RATIO_OPTIONS.map((opt) => {
            const active = opt.value === aspectRatio;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setAspectRatio(opt.value)}
                className={`py-1.5 px-2 text-xs font-mono font-semibold border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E11D48] border-[#E11D48] text-white'
                    : 'bg-[#0D0F14] border-[#2B3245] text-[#CBD5E1] hover:border-[#F4F1EA]/50'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Prompt Input */}
      <div>
        <label htmlFor="forge-prompt" className="block text-xs font-medium text-[#9BA3B8] mb-1.5">
          Scene or Fighter Prompt
        </label>
        <textarea
          id="forge-prompt"
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe your cel-shaded battle arena, fighter variant, or comic clash..."
          className="w-full p-3 text-sm bg-[#0D0F14] text-[#F4F1EA] border border-[#2B3245] focus:outline-none focus:border-[#E11D48] resize-none"
        />
      </div>

      <button
        type="button"
        onClick={handleGenerate}
        disabled={loading || !prompt.trim()}
        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#E11D48] text-white text-sm font-semibold hover:bg-[#BE123C] disabled:opacity-50 transition-colors"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Generating Artwork ({aspectRatio})...
          </>
        ) : (
          <>
            <ImageIcon className="w-4 h-4" />
            Generate Artwork
          </>
        )}
      </button>

      {error && (
        <div className="p-3 bg-[#2A1219] border border-[#E11D48]/60 text-xs text-[#FDA4AF]">
          {error}
        </div>
      )}

      {/* Generated Artwork Preview & Cross-Artifact Actions */}
      {result && (
        <div className="space-y-3 pt-2 border-t border-[#2B3245]">
          <div className="flex items-center justify-between text-xs text-[#9BA3B8]">
            <span>Generated Preview · {result.aspectRatio}</span>
            <a
              href={result.imageUrl}
              download={`ink-kombat-${result.aspectRatio.replace(':', 'x')}.png`}
              className="inline-flex items-center gap-1 text-[#F4F1EA] hover:text-[#F59E0B] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </a>
          </div>

          <div className="w-full overflow-hidden bg-[#090B10] border-2 border-[#07080B] flex items-center justify-center max-h-[300px]">
            <img
              src={result.imageUrl}
              alt={result.prompt}
              referrerPolicy="no-referrer"
              className="max-h-[300px] w-auto object-contain"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onEquipStage(result.imageUrl, result.prompt.slice(0, 32))}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#1D2230] text-[#F4F1EA] text-xs font-semibold hover:bg-[#2B3245] transition-colors whitespace-nowrap"
            >
              <Swords className="w-3.5 h-3.5 text-[#F59E0B]" />
              Equip as Fight Stage
            </button>
            <button
              type="button"
              onClick={() => onSendToWorld(result.imageUrl, result.prompt)}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#1D2230] text-[#F4F1EA] text-xs font-semibold hover:bg-[#2B3245] transition-colors whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-[#38BDF8]" />
              Explore in World
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
