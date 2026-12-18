import { useEffect, useRef, useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Globe, Loader2, Send, Square, Trash2 } from 'lucide-react';
import { STAGE_PRESETS } from '../data/fighters';

interface GenieWorldArtifactProps {
  seedImageUrl: string | null;
  seedPrompt: string | null;
  onClearSeed: () => void;
  onActiveChange: (active: boolean) => void;
}

type GenieKeyInput =
  | 'key_w'
  | 'key_a'
  | 'key_s'
  | 'key_d'
  | 'arrow_up'
  | 'arrow_down'
  | 'arrow_left'
  | 'arrow_right';

interface ActiveGenieHandle {
  sendKey: (action: 'key_down' | 'key_up', input: GenieKeyInput) => Promise<void>;
  steerWorld: (text: string) => Promise<void>;
  stop: () => Promise<void>;
}

const KEY_TO_GENIE: Record<string, GenieKeyInput> = {
  w: 'key_w',
  a: 'key_a',
  s: 'key_s',
  d: 'key_d',
  ArrowUp: 'arrow_up',
  ArrowDown: 'arrow_down',
  ArrowLeft: 'arrow_left',
  ArrowRight: 'arrow_right',
};

const QUICK_STEERS = [
  'Sudden burst of glowing crimson embers drifting across the arena floor',
  'Icy mountain wind kicks up shimmering frost crystals across the stone',
  'Crackling violet lightning illuminates the sky above the temple roof',
  'Seismic dust rises from cracks splitting the obsidian floor ahead',
];

/** Compresses any image data URL or path to a 16:9 JPEG strictly under ~44 KB for Genie 4 WebRTC DataChannel. */
async function compressImageToGenieJpeg(src: string): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Seed image load failed'));
      img.src = src;
    });

    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 270;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const targetRatio = 16 / 9;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    let sx = 0;
    let sy = 0;
    if (imgRatio > targetRatio) {
      sw = img.naturalHeight * targetRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / targetRatio;
      sy = (img.naturalHeight - sh) / 2;
    }

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.68, 0.55, 0.42]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      const base64 = dataUrl.split(',')[1] ?? '';
      const rawBytes = Math.floor((base64.length * 3) / 4);
      if (rawBytes < 44_000) {
        return base64;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function GenieWorldArtifact({
  seedImageUrl,
  seedPrompt,
  onClearSeed,
  onActiveChange,
}: GenieWorldArtifactProps) {
  const [selectedPresetId, setSelectedPresetId] = useState(STAGE_PRESETS[0].id);
  const [worldPrompt, setWorldPrompt] = useState(STAGE_PRESETS[0].geniePrompt);
  const [steerInput, setSteerInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [steeringBusy, setSteeringBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const handleRef = useRef<ActiveGenieHandle | null>(null);
  const pressedKeysRef = useRef<Set<GenieKeyInput>>(new Set());

  // Sync incoming Art Forge seed prompt
  useEffect(() => {
    if (seedPrompt) {
      setWorldPrompt(
        `First-person POV walking steadily into ${seedPrompt}, bold cel-shaded graphic novel ink art style, continuous forward camera motion, footsteps on stone and ambient natural wind.`,
      );
    }
  }, [seedPrompt]);

  // Countdown timer during live 120s session
  useEffect(() => {
    if (status !== 'live') return;
    setSecondsLeft(120);
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  // Real-time WASD + Arrow keyboard steering while Genie 4 is live
  useEffect(() => {
    if (status !== 'live') {
      onActiveChange(false);
      return;
    }
    onActiveChange(true);

    const isInputFocused = (t: EventTarget | null) =>
      t instanceof HTMLElement &&
      (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || isInputFocused(e.target)) return;
      const mapped = KEY_TO_GENIE[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!mapped) return;
      if (mapped.startsWith('arrow_')) e.preventDefault();
      pressedKeysRef.current.add(mapped);
      void handleRef.current?.sendKey('key_down', mapped);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = KEY_TO_GENIE[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!mapped || !pressedKeysRef.current.has(mapped)) return;
      pressedKeysRef.current.delete(mapped);
      void handleRef.current?.sendKey('key_up', mapped);
    };

    const releaseAll = () => {
      for (const k of pressedKeysRef.current) {
        void handleRef.current?.sendKey('key_up', k);
      }
      pressedKeysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseAll);
    return () => {
      releaseAll();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAll);
      onActiveChange(false);
    };
  }, [status, onActiveChange]);

  // Strict teardown: ALWAYS call session.complete() on unmount so billing stops immediately!
  useEffect(() => {
    return () => {
      const active = handleRef.current;
      handleRef.current = null;
      if (active) {
        void active.stop();
      }
    };
  }, []);

  const handleStopWorld = async () => {
    const active = handleRef.current;
    handleRef.current = null;
    setStatus('idle');
    onActiveChange(false);
    if (active) {
      await active.stop();
    }
  };

  const handleLaunchWorld = async () => {
    if (status !== 'idle' || !worldPrompt.trim()) return;
    setError(null);
    setStatus('connecting');

    try {
      // 1. Mint Genie 4 interaction & short-lived ephemeral auth token on server
      const res = await fetch('/api/genie/session', { method: 'POST' });
      const data = (await res.json()) as {
        interactionId?: string;
        authToken?: string;
        error?: string;
      };
      if (!res.ok || !data.interactionId || !data.authToken) {
        throw new Error(data.error || 'Could not initialize Genie 4 session.');
      }

      const videoEl = videoRef.current;
      if (!videoEl) {
        throw new Error('Video viewport unavailable.');
      }

      // 2. Connect directly from browser via WebRTC using ONLY the ephemeral token
      const clientAi = new GoogleGenAI({
        apiKey: data.authToken,
        apiVersion: 'v1beta',
      });

      const session = await clientAi.interactions.connect(data.interactionId, {
        transport: 'webrtc',
      });
      session.transport.setVideoElement(videoEl);

      // 3. Always drain server events for errors and 120s completion
      const ended = (async () => {
        try {
          for await (const event of session.receive()) {
            const ev = event as { event_type?: string; error?: { message?: string } };
            if (ev.event_type === 'error') {
              setError(ev.error?.message ?? 'Genie 4 session error.');
              setStatus('idle');
              handleRef.current = null;
            } else if (ev.event_type === 'interaction.completed') {
              setStatus('idle');
              handleRef.current = null;
            }
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
          setStatus('idle');
          handleRef.current = null;
        }
      })();

      // 4. Send mandatory first world_setup event (strict protobuf JSON, no "type" inside world_prompt or reference_image)
      const setupPayload: {
        event_type: 'world_setup';
        world_prompt: { text: string };
        reference_image?: { mime_type: string; data: string };
      } = {
        event_type: 'world_setup',
        world_prompt: { text: worldPrompt.trim() },
      };

      if (seedImageUrl) {
        const compressed = await compressImageToGenieJpeg(seedImageUrl);
        if (compressed) {
          setupPayload.reference_image = {
            mime_type: 'image/jpeg',
            data: compressed,
          };
        }
      }

      await session.send(setupPayload as never);

      const sendKey = async (action: 'key_down' | 'key_up', input: GenieKeyInput) => {
        await session.send({ event_type: 'user_action', action, input } as never);
      };

      let cooldownUntil = 0;
      const steerWorld = async (text: string) => {
        if (!text.trim() || Date.now() < cooldownUntil) return;
        cooldownUntil = Date.now() + 2000;
        setSteeringBusy(true);
        try {
          for (let i = 0; i < 10; i++) {
            if (!handleRef.current) break;
            await session.send(text.trim() as never);
            await new Promise((r) => setTimeout(r, 150));
          }
        } finally {
          setSteeringBusy(false);
        }
      };

      const stop = async () => {
        try {
          await session.complete();
          await ended;
        } catch {
          session.detach();
        }
      };

      handleRef.current = { sendKey, steerWorld, stop };
      setStatus('live');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start playable world.');
      setStatus('idle');
      handleRef.current = null;
    }
  };

  const triggerSteer = async (text: string) => {
    if (!handleRef.current || status !== 'live' || steeringBusy) return;
    await handleRef.current.steerWorld(text);
    setSteerInput('');
  };

  return (
    <div className="flex flex-col h-full min-h-0 overflow-y-auto p-4 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-3xl leading-none tracking-wide text-[#F4F1EA]">
            PLAYABLE REALM EXPLORER
          </h2>
          <p className="mt-1 text-xs text-[#9BA3B8]">
            Step inside live interactive tournament realms with WASD + Arrow navigation and real-time
            world steering.
          </p>
        </div>

        {status === 'live' && (
          <div className="font-mono text-xs tabular-nums text-[#F59E0B] whitespace-nowrap shrink-0">
            {secondsLeft}s left
          </div>
        )}
      </div>

      {/* Live WebRTC 720p Video Viewport */}
      <div className="relative aspect-video w-full overflow-hidden bg-[#090B10] border-2 border-[#07080B]">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="h-full w-full object-cover"
        />
        {status !== 'live' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0D0F14]/90 p-4 text-center">
            {status === 'connecting' ? (
              <>
                <Loader2 className="w-7 h-7 text-[#E11D48] animate-spin mb-2" />
                <p className="text-sm font-semibold text-[#F4F1EA]">
                  Connecting to Genie 4 live realm...
                </p>
                <p className="mt-1 text-xs text-[#9BA3B8]">
                  Minting ephemeral session token and opening WebRTC stream
                </p>
              </>
            ) : (
              <>
                <Globe className="w-8 h-8 text-[#38BDF8] mb-2" />
                <p className="text-sm font-semibold text-[#F4F1EA]">
                  Interactive 720p World Ready
                </p>
                <p className="mt-1 text-xs text-[#9BA3B8] max-w-xs">
                  Choose a tournament realm below or seed from Art Forge, then launch to walk around
                  in real time (120s max per session).
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {/* Active Session Controls */}
      {status === 'live' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs text-[#CBD5E1] bg-[#0D0F14] px-3 py-2 border border-[#2B3245]">
            <span>Use WASD to walk · Arrow keys to steer camera</span>
            <button
              type="button"
              onClick={handleStopWorld}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#E11D48] text-white font-semibold hover:bg-[#BE123C] transition-colors whitespace-nowrap"
            >
              <Square className="w-3 h-3 fill-current" />
              Stop World
            </button>
          </div>

          {/* Clickable On-Screen Movement Pad */}
          <div className="grid grid-cols-4 gap-1.5 font-mono text-xs">
            {(
              [
                ['Forward (W)', 'key_w'],
                ['Back (S)', 'key_s'],
                ['Turn Left', 'arrow_left'],
                ['Turn Right', 'arrow_right'],
              ] as const
            ).map(([label, keyCode]) => (
              <button
                key={keyCode}
                type="button"
                onMouseDown={() => void handleRef.current?.sendKey('key_down', keyCode)}
                onMouseUp={() => void handleRef.current?.sendKey('key_up', keyCode)}
                onMouseLeave={() => void handleRef.current?.sendKey('key_up', keyCode)}
                className="py-2 bg-[#0D0F14] text-[#F4F1EA] border border-[#2B3245] hover:border-[#38BDF8] active:bg-[#1D2230]"
              >
                {label}
              </button>
            ))}
          </div>

          {/* Mid-Session World Steering */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#9BA3B8]">
              Steer Live World Event
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={steerInput}
                onChange={(e) => setSteerInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void triggerSteer(steerInput);
                }}
                placeholder="e.g. A glowing flame portal opens ahead..."
                className="flex-1 px-3 py-2 text-xs bg-[#0D0F14] text-[#F4F1EA] border border-[#2B3245] focus:outline-none focus:border-[#38BDF8]"
              />
              <button
                type="button"
                disabled={steeringBusy || !steerInput.trim()}
                onClick={() => void triggerSteer(steerInput)}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0284C7] text-white text-xs font-semibold hover:bg-[#0369A1] disabled:opacity-50 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                Steer
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_STEERS.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={steeringBusy}
                  onClick={() => void triggerSteer(q)}
                  className="px-2 py-1 text-[11px] bg-[#0D0F14] text-[#CBD5E1] border border-[#2B3245] hover:border-[#F59E0B] disabled:opacity-50 text-left"
                >
                  {q.slice(0, 38)}...
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Realm Presets */}
          <div>
            <label className="block text-xs font-medium text-[#9BA3B8] mb-1.5">
              Tournament Realm Preset
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {STAGE_PRESETS.map((st) => {
                const active = selectedPresetId === st.id && !seedImageUrl;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      onClearSeed();
                      setSelectedPresetId(st.id);
                      setWorldPrompt(st.geniePrompt);
                    }}
                    className={`p-2 text-left text-xs border transition-colors ${
                      active
                        ? 'bg-[#1D2230] border-[#E11D48] text-[#F4F1EA]'
                        : 'bg-[#0D0F14] border-[#2B3245] text-[#CBD5E1] hover:border-[#F4F1EA]/40'
                    }`}
                  >
                    <div className="font-semibold truncate">{st.name}</div>
                    <div className="text-[11px] text-[#9BA3B8] truncate">{st.realm}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Seed Image from Art Forge */}
          {seedImageUrl && (
            <div className="flex items-center justify-between gap-3 p-2.5 bg-[#0D0F14] border border-[#38BDF8]/50">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={seedImageUrl}
                  alt="Art Forge world seed"
                  referrerPolicy="no-referrer"
                  className="w-16 h-9 object-cover border border-[#07080B] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F4F1EA]">
                    Art Forge Seed Attached
                  </div>
                  <div className="text-[11px] text-[#9BA3B8] truncate">
                    Auto-compressed to 16:9 JPEG for Genie 4
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClearSeed}
                className="p-1.5 text-[#9BA3B8] hover:text-[#E11D48]"
                aria-label="Remove seed image"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* World Prompt */}
          <div>
            <label htmlFor="world-prompt" className="block text-xs font-medium text-[#9BA3B8] mb-1.5">
              First-Person World Description
            </label>
            <textarea
              id="world-prompt"
              rows={3}
              value={worldPrompt}
              onChange={(e) => setWorldPrompt(e.target.value)}
              className="w-full p-3 text-xs bg-[#0D0F14] text-[#F4F1EA] border border-[#2B3245] focus:outline-none focus:border-[#38BDF8] resize-none"
            />
          </div>

          <button
            type="button"
            disabled={status === 'connecting' || !worldPrompt.trim()}
            onClick={handleLaunchWorld}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#E11D48] text-white text-sm font-semibold hover:bg-[#BE123C] disabled:opacity-50 transition-colors"
          >
            <Globe className="w-4 h-4" />
            Launch Playable World
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 bg-[#2A1219] border border-[#E11D48]/60 text-xs text-[#FDA4AF]">
          {error}
        </div>
      )}
    </div>
  );
}
