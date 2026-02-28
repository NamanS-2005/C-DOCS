const apiKey = 'sk_miskekmu_jzQuTMuCJ6keQXMEZHZPL8qo';

async function testSarvam() {
    try {
        const response = await fetch('https://api.sarvam.ai/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'API-Subscription-Key': apiKey,
            },
            body: JSON.stringify({
                model: 'sarvam-m',
                messages: [{ role: 'user', content: 'Say "hello" in plain text formatting.' }],
                temperature: 0.2,
            })
        });

        console.log('HTTP Status:', response.status);
        const text = await response.text();
        console.log('Raw text:', text);
    } catch (e) {
        console.error('Fetch failed:', e);
    }
}

testSarvam();
