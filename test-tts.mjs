const key = process.env.SARVAM_API_KEY || 'sk_miskekmu_jzQuTMuCJ6keQXMEZHZPL8qo';
import fs from 'fs';

async function testTTS() {
    try {
        const res = await fetch('https://api.sarvam.ai/text-to-speech', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'api-subscription-key': key
            },
            body: JSON.stringify({
                inputs: ["Hello, this is a test of the text to speech engine."],
                target_language_code: "hi-IN",
                speaker: "abhilash",
                model: "bulbul:v3"
            })
        });

        console.log('Status:', res.status);
        const data = await res.json();
        if (res.ok && data.audios && data.audios[0]) {
            fs.writeFileSync('test1.wav', Buffer.from(data.audios[0], 'base64'));
            console.log('Saved test1.wav');
        } else {
            console.error(data);
        }
    } catch (e) {
        console.error(e);
    }
}
testTTS();
