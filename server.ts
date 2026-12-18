import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const ALLOWED_ASPECT_RATIOS = new Set([
  '1:1',
  '2:3',
  '3:2',
  '3:4',
  '4:3',
  '9:16',
  '16:9',
  '21:9',
]);

function getStandardAi() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check your API key in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getGenieAi() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please select a billing-enabled API key in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/PERMISSION_DENIED|API_KEY_INVALID|403/i.test(raw)) {
    return {
      status: 403,
      message:
        'API key error or permission denied. Please verify your billing-enabled API key in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      message:
        'API quota reached. Please ensure a billing-enabled paid API key is selected in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'Upstream Gemini API request failed.',
  };
}

type CarbonThinkingLevel = 'low' | 'medium' | 'high';

const ALLOWED_CARBON_THINKING = new Set<CarbonThinkingLevel>(['low', 'medium', 'high']);

function normalizeCarbonThinkingLevel(
  raw: unknown,
  fallback: CarbonThinkingLevel,
): CarbonThinkingLevel {
  return typeof raw === 'string' && ALLOWED_CARBON_THINKING.has(raw as CarbonThinkingLevel)
    ? (raw as CarbonThinkingLevel)
    : fallback;
}

async function runCarbonInteraction(params: {
  ai: GoogleGenAI;
  input: string;
  systemInstruction: string;
  thinkingLevel: CarbonThinkingLevel;
  previousInteractionId?: string;
}) {
  const interaction = await params.ai.interactions.create({
    model: 'gemini-4-carbon',
    input: params.input,
    system_instruction: params.systemInstruction,
    previous_interaction_id: params.previousInteractionId || undefined,
    generation_config: {
      thinking_level: params.thinkingLevel,
    },
  });

  let text = interaction.output_text ?? '';
  let thoughtSummary = '';

  for (const step of interaction.steps ?? []) {
    if (step.type === 'thought') {
      const parts = (step as { summary?: Array<{ type?: string; text?: string }> }).summary;
      if (Array.isArray(parts)) {
        thoughtSummary += parts
          .map((c) => (c.type === 'text' && typeof c.text === 'string' ? c.text : ''))
          .join('');
      }
    } else if (!text && step.type === 'model_output') {
      const content = (step as { content?: Array<{ type?: string; text?: string }> }).content;
      if (Array.isArray(content)) {
        text += content
          .map((c) => (c.type === 'text' && typeof c.text === 'string' ? c.text : ''))
          .join('');
      }
    }
  }

  return {
    text: text.trim() || 'No response returned.',
    thoughtSummary: thoughtSummary.trim() || undefined,
    interactionId: interaction.id,
    model: 'gemini-4-carbon' as const,
    thinkingLevel: params.thinkingLevel,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // 1. Deep Tactical Strategist — Gemini 4 Carbon over Interactions API (default thinking_level: "high")
  app.post('/api/gemini/strategist', async (req, res) => {
    try {
      const { prompt, p1Name, p2Name, matchSummary, thinkingLevel, previousInteractionId } =
        req.body as {
          prompt?: string;
          p1Name?: string;
          p2Name?: string;
          matchSummary?: string;
          thinkingLevel?: CarbonThinkingLevel;
          previousInteractionId?: string;
        };

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Please enter a tactical question or matchup request.' });
        return;
      }

      const ai = getStandardAi();
      const level = normalizeCarbonThinkingLevel(thinkingLevel, 'high');
      const contextLines = [
        `Game: Ink Kombat (2-player cel-shaded arcade fighting game, 1000 HP, 3-bar Energy Meter).`,
        `Roster: Ignis (Crimson Flame Ninja — fast rushdown, Hellfire Kunai, Flame Uppercut, Infernal Eclipse), Frostveil (Glacial Cryo Ronin — Ice Lance freeze projectile, Glacial Slide, Absolute Zero Shatter), Volt-Shogun (Storm Monk — Arc Lightning Bolt, Thunder Dive, Heaven's Wrath), Terrakhan (Earth Titan — Seismic Boulder Toss, unblockable Quake Stomp, Continental Crush).`,
        p1Name && p2Name ? `Active Matchup: Player 1 (${p1Name}) vs Player 2 (${p2Name}).` : '',
        matchSummary ? `Recent Match Telemetry: ${matchSummary}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const input = previousInteractionId
        ? `${p1Name && p2Name ? `Active Matchup: ${p1Name} vs ${p2Name}.\n` : ''}${prompt.trim()}`
        : `${contextLines}\n\nPlayer Request:\n${prompt.trim()}`;

      const result = await runCarbonInteraction({
        ai,
        input,
        systemInstruction:
          'You are the Ink Kombat Grandmaster Strategist. Deliver concrete, high-craft fighting-game tactical breakdowns covering neutral spacing, frame-trap setups, meter management (1-bar EX, 2-bar Combo Breaker, 3-bar Super/Finisher), and executable button sequences. Keep formatting crisp with clean headings and bullet points under 320 words.',
        thinkingLevel: level,
        previousInteractionId:
          typeof previousInteractionId === 'string' && previousInteractionId.trim()
            ? previousInteractionId.trim()
            : undefined,
      });

      res.json({
        analysis: result.text,
        thoughtSummary: result.thoughtSummary,
        interactionId: result.interactionId,
        model: result.model,
        thinkingLevel: result.thinkingLevel,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Fast Match Commentary (gemini-3.5-flash-lite) & Combo/Lore Architect (gemini-4-carbon via Interactions API)
  app.post('/api/gemini/commentary', async (req, res) => {
    try {
      const {
        mode,
        prompt,
        p1Name,
        p2Name,
        winnerName,
        roundStats,
        thinkingLevel,
        previousInteractionId,
      } = req.body as {
        mode?: 'pulse' | 'architect' | 'quick_lore';
        prompt?: string;
        p1Name?: string;
        p2Name?: string;
        winnerName?: string;
        roundStats?: string;
        thinkingLevel?: CarbonThinkingLevel;
        previousInteractionId?: string;
      };

      const ai = getStandardAi();

      if (mode === 'pulse') {
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: `Matchup: ${p1Name ?? 'Ignis'} vs ${p2Name ?? 'Frostveil'}. Winner: ${winnerName ?? 'Undecided'}. Stats: ${roundStats ?? 'Active clash'}. Write one punchy 2-sentence comic-book arcade announcer callout plus one sharp 1-sentence tactical tip for the losing player.`,
          config: {
            systemInstruction:
              'You are a high-energy graphic novel fighting-game announcer. Be concise, vivid, and never use markdown code fences.',
          },
        });

        res.json({
          text: response.text ?? '',
          model: 'gemini-3.5-flash-lite',
        });
        return;
      }

      const prevId =
        typeof previousInteractionId === 'string' && previousInteractionId.trim()
          ? previousInteractionId.trim()
          : undefined;

      if (mode === 'quick_lore') {
        const level = normalizeCarbonThinkingLevel(thinkingLevel, 'low');
        const result = await runCarbonInteraction({
          ai,
          input:
            prompt?.trim() ||
            `Write a sharp pre-fight rival clash dialogue (2 lines each) between ${p1Name ?? 'Ignis'} and ${p2Name ?? 'Frostveil'} in a graphic-novel martial arts tournament.`,
          systemInstruction:
            'Write punchy graphic-novel fighting-game intro dialogue and lore blurbs. Under 120 words, dramatic ink-comic tone.',
          thinkingLevel: level,
          previousInteractionId: prevId,
        });

        res.json({
          text: result.text,
          thoughtSummary: result.thoughtSummary,
          interactionId: result.interactionId,
          model: result.model,
          thinkingLevel: result.thinkingLevel,
        });
        return;
      }

      // Default: 'architect' — Gemini 4 Carbon over Interactions API (default thinking_level: "medium")
      const level = normalizeCarbonThinkingLevel(thinkingLevel, 'medium');
      const result = await runCarbonInteraction({
        ai,
        input:
          prompt?.trim() ||
          `Design an advanced 5-hit custom combo route and dramatic graphic-novel Finishing Move choreography for ${p1Name ?? 'Ignis'} against ${p2Name ?? 'Frostveil'}.`,
        systemInstruction:
          'You are a fighting-game combat designer using Ink Kombat mechanics (Light, Heavy, Projectile, Special, 3-bar Energy Meter, directional inputs ↓ → + Attack). Output a crisp, playable combo guide with damage estimates and cinematic Finisher storyboard in under 240 words.',
        thinkingLevel: level,
        previousInteractionId: prevId,
      });

      res.json({
        text: result.text,
        thoughtSummary: result.thoughtSummary,
        interactionId: result.interactionId,
        model: result.model,
        thinkingLevel: result.thinkingLevel,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Comic Art & Arena Forge — gemini-nano-banana-3 with explicit aspect ratios
  app.post('/api/studio/generate-image', async (req, res) => {
    try {
      const { prompt, aspectRatio = '16:9', imageSize = '1K', subjectType = 'stage' } = req.body as {
        prompt?: string;
        aspectRatio?: string;
        imageSize?: '1K' | '2K';
        subjectType?: 'stage' | 'fighter' | 'panel';
      };

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Please provide an art prompt.' });
        return;
      }

      if (!ALLOWED_ASPECT_RATIOS.has(aspectRatio)) {
        res.status(400).json({
          error: `Unsupported aspect ratio "${aspectRatio}". Allowed values: 1:1, 2:3, 3:2, 3:4, 4:3, 9:16, 16:9, 21:9.`,
        });
        return;
      }

      const safeSize = imageSize === '2K' ? '2K' : '1K';
      const styleDirective =
        subjectType === 'stage'
          ? 'Wide 2D side-view fighting game arena backdrop, bold black comic ink outlines, crisp cel-shaded graphic novel colors, atmospheric depth, flat fighting floor along the bottom edge, no characters.'
          : subjectType === 'fighter'
            ? 'Bold-ink cel-shaded graphic novel comic character illustration, crisp hand-drawn black ink linework, halftone shadows, dramatic martial arts pose, intense dark backdrop.'
            : 'Dynamic bold-ink cel-shaded graphic novel comic splash illustration, dramatic kinetic lighting, crisp halftone shading, no speech bubbles.';

      const ai = getStandardAi();
      const response = await ai.models.generateContent({
        model: 'gemini-nano-banana-3',
        contents: {
          parts: [
            {
              text: `${prompt.trim()}. ${styleDirective}`,
            },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio,
            imageSize: safeSize,
          },
        },
      });

      let imageUrl: string | null = null;
      let mimeType = 'image/png';
      let caption = '';

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if ((part as { thought?: boolean }).thought) continue;
        if (part.inlineData?.data) {
          mimeType = part.inlineData.mimeType ?? 'image/png';
          imageUrl = `data:${mimeType};base64,${part.inlineData.data}`;
        } else if (part.text) {
          caption += part.text;
        }
      }

      if (!imageUrl) {
        res.status(502).json({
          error: 'No image was returned by gemini-nano-banana-3. Try adjusting your prompt.',
        });
        return;
      }

      res.json({
        imageUrl,
        mimeType,
        caption: caption.trim() || undefined,
        aspectRatio,
        imageSize: safeSize,
        model: 'gemini-nano-banana-3',
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Genie 4 Playable World Session — mint interaction & short-lived ephemeral auth token (v1beta)
  app.post('/api/genie/session', async (_req, res) => {
    try {
      const genieAi = getGenieAi();
      const interaction = await genieAi.interactions.create({
        model: 'models/genie-4',
        api_version: 'v1beta',
      });
      const tokenResp = await genieAi.interactions.authTokens.create(interaction.id, {
        api_version: 'v1beta',
      });

      res.json({
        interactionId: interaction.id,
        authToken: tokenResp.auth_token,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        allowedHosts: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Ink Kombat server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
