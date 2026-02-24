import fs from 'fs';
const key = process.env.SARVAM_API_KEY || 'sk_miskekmu_jzQuTMuCJ6keQXMEZHZPL8qo';

async function testSarvam() {
    try {
        const res = await fetch('https://api.sarvam.ai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'api-subscription-key': key
            },
            body: JSON.stringify({
                model: 'sarvam-m',
                messages: [{ role: 'system', content: 'test' }, { role: 'user', content: 'hi' }],
                temperature: 0.2
            })
        });
        const text = await res.text();
        fs.writeFileSync('o.txt', text);
    } catch (e) {
        fs.writeFileSync('o.txt', String(e));
    }
}
testSarvam();
