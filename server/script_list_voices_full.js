import { ElevenLabsClient } from 'elevenlabs';
import dotenv from 'dotenv';
import path from 'path';

// Load .env
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
if (!process.env.ELEVENLABS_API_KEY) {
  dotenv.config({ path: path.resolve(process.cwd(), '../.env') }); // Try parent dir if needed
}

const client = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });

async function main() {
  if (!process.env.ELEVENLABS_API_KEY) {
    console.error('Error: ELEVENLABS_API_KEY not found in environment variables.');
    return;
  }

  try {
    console.log('Fetching voices...');
    const response = await client.voices.getAll();
    const voices = response.voices || [];

    // Filter "Indian" voices by name, accent, or description
    const indianVoices = voices.filter(v => {
      const nameMatch = v.name && /indian|hindi|bengali|tamil|neerja|rohan|priya|arun|sneha|vikram|divya|rahul|anju|deepa/i.test(v.name);
       // Check accents if available
      const accentMatch = v.labels && v.labels.accent && /indian|hindi|bengali|tamil/i.test(v.labels.accent);
      return nameMatch || accentMatch;
    });
    
    // Also search for specific names 'Fin' and 'Sarah'
    const overrides = voices.filter(v => ['fin', 'sarah'].includes(v.name.toLowerCase()));


    console.log('--------------------------------------------------');
    if (indianVoices.length > 0) {
      console.log('Found Indian voices:');
      indianVoices.forEach(v => console.log(`${v.name} (${v.category || 'generated'}): ${v.voice_id}`));
    } else {
      console.log('No specific "Indian" labeled voices found.');
    }

    console.log('--------------------------------------------------');
    if (overrides.length > 0) {
      console.log('Found Requested Fallbacks:');
      overrides.forEach(v => console.log(`${v.name}: ${v.voice_id}`));
    } else {
      console.log('Could not find "Fin" or "Sarah".');
    }
    
    // Fallback: list top 5 just in case
    console.log('--------------------------------------------------');
    console.log('Top 5 available voices generic:');
    voices.slice(0, 5).forEach(v => console.log(`${v.name}: ${v.voice_id}`));

  } catch (error) {
    console.error('Error fetching voices:', error);
  }
}

main();
