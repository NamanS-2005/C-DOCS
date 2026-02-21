import { GoogleGenerativeAI } from '@google/generative-ai';
import { CartesiaClient, type Cartesia } from '@cartesia/cartesia-js';
import { Readable } from 'stream';

// ── Types ────────────────────────────────────────────────
export interface AudioDialogue {
  speaker: 'Alex' | 'Sam';
  text: string;
}

export interface AudioOverviewResult {
  dialogue: AudioDialogue[];
  audioUrl?: string;
  script: string;
}

// ── Gemini client (for dialogue generation) ──────────────
function getGenAI(): GoogleGenerativeAI {
  return new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
}

function getChatModel(): string {
  return process.env.GEMINI_CHAT_MODEL || 'gemini-2.5-flash';
}

// ── Cartesia client (for TTS) ────────────────────────────
function getCartesia(): CartesiaClient {
  return new CartesiaClient({
    apiKey: process.env.CARTESIA_API_KEY || '',
  });
}

// Cartesia voice IDs — two distinct voices for the podcast duo
// "Asher - Podcaster" (energetic male) and "Clarence - Newsman" (detail-oriented male)
const ALEX_VOICE_ID = process.env.CARTESIA_ALEX_VOICE || '00967b2f-88a6-4a31-8153-110a92134b9f'; // Asher - Podcaster
const SAM_VOICE_ID  = process.env.CARTESIA_SAM_VOICE  || '41534e16-2966-4c6b-9670-111411def906'; // Clarence - Newsman
const TTS_MODEL_ID  = process.env.CARTESIA_MODEL       || 'sonic-2';

// Per-speaker generation config for distinct personalities
// Alex: Slightly faster, enthusiastic/positive emotion guidance
const ALEX_GENERATION_CONFIG: Cartesia.GenerationConfig = {
  speed: 0.6,
  // emotion: 'positivity:high curiosity',
  emotion: 'excited',
};

// Sam: Normal speed, measured/analytical emotion guidance
const SAM_GENERATION_CONFIG: Cartesia.GenerationConfig = {
  speed: 0.6,
  // emotion: 'curiosity:high',
  emotion: 'calm'
};

// 1-second silent MP3 frame used as a pause between dialogue turns
function createSilentMp3(durationMs: number = 1000): Buffer {
  // Minimal valid MP3 frame (128kbps, 44100Hz) ~ 26ms per frame
  // MPEG1 Layer3 sync word + silent frame
  const silentFrame = Buffer.from(
    'fffb9004000000000000000000000000000000000000000000000000000000000000000000000000' +
    '0000000000000000000000000000000000000000000000000000000000000000000000000000000000' +
    '0000000000000000000000000000000000000000000000000000000000000000000000000000000000' +
    '000000000000000000000000000000000000000000000000000000000000000000000000000000000000' +
    '000000000000000000000000000000000000000000000000000000000000000000000000000000000000' +
    '00000000000000000000000000000000000000000000000000000000000000000000',
    'hex'
  );
  // Each frame is ~26ms at 128kbps/44100Hz; repeat to fill desired duration
  const framesNeeded = Math.ceil(durationMs / 26);
  const frames = Array(framesNeeded).fill(silentFrame);
  return Buffer.concat(frames);
}

// ── Dialogue prompts ─────────────────────────────────────
const PODCAST_SYSTEM_PROMPT = `You are scripting a compelling two-person podcast episode between Alex and Sam, two tech colleagues reviewing a document. The goal is to create an engaging, substantive conversation that a listener could follow along with to deeply understand the document.

CHARACTERS:
• Alex: enthusiastic, big-picture thinker, draws analogies, explains concepts clearly, gets genuinely excited about clever ideas.
• Sam: skeptical but fair, detail-oriented, asks probing questions, pushes back on hand-waving, highlights edge cases and risks.

CONVERSATION STYLE:
• Natural, conversational flow — interruptions, agreements, tangents that loop back.
• They reference SPECIFIC sections, quotes, and details from the document — not vague summaries.
• Each speaker builds on what the other says, creating a real dialogue (not alternating monologues).
• Include moments of genuine insight where one convinces the other, or they reach a new understanding together.
• Vary sentence length. Use filler words occasionally ("right", "yeah", "so basically", "I mean") but not excessively.

FORMAT: Return ONLY a JSON array of dialogue turns:
[{"speaker":"Alex","text":"..."},{"speaker":"Sam","text":"..."}]

RULES:
- 18-30 turns total — enough to cover the document substantively
- Each turn should be 2-5 sentences. Some turns can be longer (6-8 sentences) when explaining a key concept.
- Cover ALL major sections/topics in the document, not just the beginning
- End with a brief wrap-up or forward-looking remark
- NO markdown, NO code fences, ONLY the raw JSON array
- Reference specific details, names, data, and quotes from the document`;

const STANDUP_SYSTEM_PROMPT = `You are scripting a quick standup-style podcast between Alex and Sam reviewing document changes. Make it snappy but informative.

CHARACTERS:
• Alex: enthusiastic, summarizes additions and new content, highlights wins.
• Sam: skeptical, points out gaps, risks, and things that need follow-up.

FORMAT: Return ONLY a JSON array:
[{"speaker":"Alex","text":"..."},{"speaker":"Sam","text":"..."}]

RULES:
- 8-14 turns total
- Each turn: 2-4 sentences
- Focus on what changed (use the diff), but reference the full doc for context
- Be specific about what was added/changed/removed
- End with action items or open questions
- NO markdown, ONLY the raw JSON array`;

// ── Generate dialogue script ─────────────────────────────
export async function generateDialogueScript(
  documentText: string,
  mode: 'full' | 'standup' = 'full',
  diff?: string
): Promise<AudioDialogue[]> {
  const modelName = getChatModel();
  const systemPrompt = mode === 'standup' ? STANDUP_SYSTEM_PROMPT : PODCAST_SYSTEM_PROMPT;

  // Allow more document content for richer dialogue
  const maxChars = mode === 'standup' ? 5000 : 10000;
  const userContent = mode === 'standup' && diff
    ? `Document diff:\n${diff}\n\nFull document:\n${documentText.slice(0, maxChars)}`
    : `Document content:\n${documentText.slice(0, maxChars)}`;

  const genAI = getGenAI();
  const model = genAI.getGenerativeModel({
    model: modelName,
    systemInstruction: systemPrompt,
  });

  const result = await model.generateContent({
    contents: [{ role: 'user', parts: [{ text: userContent }] }],
    generationConfig: {
      temperature: 0.8,
      maxOutputTokens: 4096,
    },
  });

  const raw = result.response.text()?.trim() || '[]';
  const cleaned = raw.replace(/^```(?:json)?\n?/i, '').replace(/\n?```$/i, '').trim();

  try {
    const dialogue = JSON.parse(cleaned) as AudioDialogue[];
    return dialogue.filter(
      (d) =>
        d.speaker &&
        ['Alex', 'Sam'].includes(d.speaker) &&
        typeof d.text === 'string' &&
        d.text.length > 0
    );
  } catch {
    console.error('[AudioGenerator] Failed to parse dialogue JSON');
    return [
      { speaker: 'Alex', text: 'Hey, let me give you a quick rundown of this document. There is quite a lot to cover here and I think you will find it interesting.' },
      { speaker: 'Sam', text: "Sure, I have been meaning to catch up on it. Walk me through the highlights and I will ask questions as we go." },
      { speaker: 'Alex', text: 'The main content covers some interesting points that are worth discussing. It touches on architecture decisions, implementation details, and some forward-looking plans.' },
      { speaker: 'Sam', text: "Sounds good. Let us dive deeper next time when we have the full context, but for now give me the thirty-second version." },
    ];
  }
}

// ── TTS via Cartesia API ─────────────────────────────────
async function readableToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export async function generateTTS(
  text: string,
  voiceId: string,
  generationConfig?: Cartesia.GenerationConfig
): Promise<Buffer> {
  const apiKey = process.env.CARTESIA_API_KEY;
  if (!apiKey) {
    throw new Error('CARTESIA_API_KEY required for TTS');
  }

  const client = getCartesia();

  console.log(`[Cartesia] Generating TTS for voice ${voiceId}, text length: ${text.length}`);

  const audioStream = await client.tts.bytes({
    modelId: TTS_MODEL_ID,
    transcript: text,
    voice: {
      mode: 'id',
      id: voiceId,
    },
    language: 'en',
    outputFormat: {
      container: 'mp3',
      sampleRate: 44100,
      bitRate: 128000,
    },
    ...(generationConfig ? { generationConfig } : {}),
  });

  return readableToBuffer(audioStream);
}

// ── Combine dialogue into audio ──────────────────────────
export async function generateAudioOverview(
  documentText: string,
  mode: 'full' | 'standup' = 'full',
  diff?: string
): Promise<AudioOverviewResult> {
  const dialogue = await generateDialogueScript(documentText, mode, diff);
  const script = dialogue.map((d) => `${d.speaker}: ${d.text}`).join('\n');

  if (!process.env.CARTESIA_API_KEY) {
    console.warn('[AudioGenerator] No CARTESIA_API_KEY set — returning script only');
    return { dialogue, script };
  }

  try {
    const audioBuffers: Buffer[] = [];
    const silentGap = createSilentMp3(1000); // 1-second pause between turns

    for (let i = 0; i < dialogue.length; i++) {
      const turn = dialogue[i];
      const voiceId = turn.speaker === 'Alex' ? ALEX_VOICE_ID : SAM_VOICE_ID;
      const genConfig = turn.speaker === 'Alex' ? ALEX_GENERATION_CONFIG : SAM_GENERATION_CONFIG;
      const buffer = await generateTTS(turn.text, voiceId, genConfig);
      audioBuffers.push(buffer);
      // Add a 1s silent gap after each turn (except the last)
      if (i < dialogue.length - 1) {
        audioBuffers.push(silentGap);
      }
    }

    const combined = Buffer.concat(audioBuffers);
    console.log(`[AudioGenerator] Combined audio: ${(combined.length / 1024).toFixed(1)} KB from ${dialogue.length} turns`);

    return {
      dialogue,
      script,
      audioUrl: `data:audio/mpeg;base64,${combined.toString('base64')}`,
    };
  } catch (err) {
    console.error('[AudioGenerator] Cartesia TTS failed:', err);
    // Return dialogue + script so client can use browser TTS fallback
    return { dialogue, script };
  }
}
