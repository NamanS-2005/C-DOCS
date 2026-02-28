import { Readable } from 'stream';

export interface AudioDialogue {
  speaker: 'Alex' | 'Sam';
  text: string;
}

export interface AudioOverviewResult {
  dialogue: AudioDialogue[];
  audioUrl?: string;
  script: string;
}

const SARVAM_API_URL = 'https://api.sarvam.ai/v1';

function getSarvamKey(): string {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error('SARVAM_API_KEY is not set');
  return key;
}

function createSilentWav(durationMs: number = 1000): Buffer {
  const sampleRate = 22050;
  const numChannels = 1;
  const bytesPerSample = 2; // 16-bit
  const numSamples = Math.floor((durationMs / 1000) * sampleRate);
  const dataSize = numSamples * numChannels * bytesPerSample;

  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF Chunk Descriptor
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // "fmt " sub-chunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // Subchunk1Size
  buffer.writeUInt16LE(1, 20);  // AudioFormat (PCM)
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * bytesPerSample, 28); // ByteRate
  buffer.writeUInt16LE(numChannels * bytesPerSample, 32); // BlockAlign
  buffer.writeUInt16LE(bytesPerSample * 8, 34); // BitsPerSample

  // "data" sub-chunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Data is inherently 0 (silence) due to Buffer.alloc

  return buffer;
}


const PODCAST_SYSTEM_PROMPT = `You are a scriptwriter for a tech podcast hosted by two Indian colleagues, Alex and Sam. 
They are reviewing a document and discussing its contents naturally in a mix of English and Hindi (Hinglish), typical of Indian tech conversations.

CHARACTERS:
- Alex (Male): Enthusiastic, big-picture thinker. Speaks mostly in English with occasional Hindi ("Sahi hai", "Dekho yaar").
- Sam (Female): Detail-oriented, asks probing questions. Speaks in English but uses Hindi to emphasize points ("Haan exactly", "Lekin ek problem hai").

FORMAT: Return ONLY a valid JSON array of objects. NO MARKDOWN, NO CODE BLOCKS.
[
  {"speaker": "Alex", "text": "Hey Sam, did you take a look at the new architecture doc?"},
  {"speaker": "Sam", "text": "Haan I did. The new changes look quite interesting."}
]

RULES:
- Exact 15 to 20 turns.
- Keep sentences short and conversational.
- Reference specific details from the document context provided.
- Ensure the output can be parsed directly by JSON.parse().`;

const STANDUP_SYSTEM_PROMPT = `You are a scriptwriter for a quick standup update between Alex and Sam, reviewing document changes.

CHARACTERS:
- Alex (Male): Summarizes additions and wins. Uses professional Hinglish.
- Sam (Female): Points out gaps and asks for next steps. Uses professional Hinglish.

FORMAT: Return ONLY a valid JSON array of objects. NO MARKDOWN.
[{"speaker": "Alex", "text": "..."}, {"speaker": "Sam", "text": "..."}]

RULES:
- 8 to 10 turns.
- Keep sentences very short.
- Focus on what changed (use the diff).`;

export async function generateDialogueScript(
  documentText: string,
  mode: 'full' | 'standup' = 'full',
  diff?: string
): Promise<AudioDialogue[]> {
  const systemPrompt = mode === 'standup' ? STANDUP_SYSTEM_PROMPT : PODCAST_SYSTEM_PROMPT;
  const maxChars = mode === 'standup' ? 5000 : 10000;

  const userContent = mode === 'standup' && diff
    ? `Document diff:\n${diff}\n\nFull document:\n${documentText.slice(0, maxChars)}`
    : `Document content:\n${documentText.slice(0, maxChars)}`;

  const response = await fetch(`${SARVAM_API_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'API-Subscription-Key': getSarvamKey()
    },
    body: JSON.stringify({
      model: 'sarvam-m',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ],
      temperature: 0.7,
      max_tokens: 1500
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error('[Sarvam API] Dialogue Error:', errText);
    throw new Error(`Failed to generate dialogue: ${response.status} ${errText}`);
  }

  const data = await response.json();
  let rawText = data.choices[0].message.content.trim();

  try {
    rawText = rawText.replace(/^```(json)?/, '').replace(/```$/, '').trim();
    const firstBracket = rawText.indexOf('[');
    const lastBracket = rawText.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket !== -1) {
      rawText = rawText.slice(firstBracket, lastBracket + 1);
    }
    const dialogue = JSON.parse(rawText) as AudioDialogue[];
    return dialogue.filter(d => ['Alex', 'Sam'].includes(d.speaker) && d.text);
  } catch (err) {
    console.error('[AudioGenerator] JSON Parse failed:', rawText);
    return [
      { speaker: 'Alex', text: "Hmm, I'm having trouble reading the script for this one." },
      { speaker: 'Sam', text: "Yeah, seems like a parsing issue on our end. Let's try again later." }
    ];
  }
}

export async function generateTTS(
  text: string,
  speakerName: string
): Promise<Buffer> {
  const response = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'API-Subscription-Key': getSarvamKey()
    },
    body: JSON.stringify({
      inputs: [text],
      target_language_code: 'hi-IN',
      speaker: speakerName,
      speech_sample_rate: 22050,
      enable_preprocessing: false,
      model: 'bulbul:v3'
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error(`[Sarvam API] TTS Error for ${speakerName}:`, errText);
    throw new Error(`TTS failed: ${response.status}`);
  }

  const data = await response.json();
  const base64Audio = data.audios[0];

  if (!base64Audio) {
    throw new Error('No audio returned from TTS API');
  }

  return Buffer.from(base64Audio, 'base64');
}

function extractWavData(buffer: Buffer): Buffer {
  let offset = 12; // Skip RIFF header
  while (offset < buffer.length) {
    const chunkId = buffer.toString('ascii', offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      return buffer.subarray(offset + 8, offset + 8 + chunkSize);
    }
    offset += 8 + chunkSize;
  }
  return Buffer.alloc(0);
}

function concatenateWavs(buffers: Buffer[]): Buffer {
  if (buffers.length === 0) return Buffer.alloc(0);

  // Assume all buffers have the same WAVE format (22050Hz, 1 channel, 16-bit)
  const header = buffers[0].subarray(0, 44);

  const dataChunks = buffers.map(b => extractWavData(b));
  const totalDataSize = dataChunks.reduce((acc, curr) => acc + curr.length, 0);

  const outBuffer = Buffer.alloc(44 + totalDataSize);
  header.copy(outBuffer, 0, 0, 44);

  // Update sizes in header
  outBuffer.writeUInt32LE(36 + totalDataSize, 4);  // RIFF size
  outBuffer.writeUInt32LE(totalDataSize, 40);      // data chunk size

  let offset = 44;
  for (const chunk of dataChunks) {
    chunk.copy(outBuffer, offset);
    offset += chunk.length;
  }

  return outBuffer;
}

export async function generateAudioOverview(
  documentText: string,
  mode: 'full' | 'standup' = 'full',
  diff?: string
): Promise<AudioOverviewResult> {
  const dialogue = await generateDialogueScript(documentText, mode, diff);
  const script = dialogue.map((d) => `${d.speaker}: ${d.text}`).join('\n');

  try {
    const audioBuffers: Buffer[] = [];
    const silentGap = createSilentWav(800);

    for (let i = 0; i < dialogue.length; i++) {
      const turn = dialogue[i];
      // tarun is male, suhani is female (bulbul:v3 specific names)
      const speakerName = turn.speaker === 'Alex' ? 'tarun' : 'suhani';

      const buffer = await generateTTS(turn.text, speakerName);
      audioBuffers.push(buffer);

      if (i < dialogue.length - 1) {
        audioBuffers.push(silentGap);
      }
    }

    const combined = concatenateWavs(audioBuffers);
    console.log(`[AudioGenerator] Generated concatenated wav: ${(combined.length / 1024).toFixed(1)} KB`);

    return {
      dialogue,
      script,
      audioUrl: `data:audio/wav;base64,${combined.toString('base64')}`,
    };
  } catch (err) {
    console.error('[AudioGenerator] Sarvam API pipeline failed:', err);
    return { dialogue, script };
  }
}
