import { ElevenLabsClient } from 'elevenlabs';

const client = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });

async function main() {
  try {
    const response = await client.voices.getAll();
    const voices = response.voices || [];

    // Filter "Indian" voices by name or accent label
    const indianVoices = voices.filter(v => {
      const nameMatch = v.name && /indian|hindi|bengali|tamil|neerja|rohan/i.test(v.name);
      const accentMatch = v.labels && v.labels.accent && /indian|hindi|bengali|tamil/i.test(v.labels.accent);
      return nameMatch || accentMatch;
    });

    if (indianVoices.length > 0) {
      console.log('Found Indian voices:');
      console.log(JSON.stringify(indianVoices, null, 2));
    } else {
      console.log('No specific Indian voices found. Printing first 5 available voices:');
      console.log(JSON.stringify(voices.slice(0, 5), null, 2));
    }
  } catch (error) {
    console.error('Error fetching voices:', error);
  }
}

main();
