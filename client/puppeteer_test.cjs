const puppeteer = require('puppeteer');

(async () => {
    try {
        const browser = await puppeteer.launch({ headless: 'new' });
        const page = await browser.newPage();

        page.on('console', msg => {
            if (msg.type() === 'error' || msg.type() === 'warning') {
                console.log(`[${msg.type().toUpperCase()}] ${msg.text()}`);
            }
        });

        page.on('pageerror', err => {
            console.log(`[PAGE_ERROR_STACK] \n${err.stack || err.toString()}`);
        });

        console.log('Navigating to dashboard...');
        // Bypass auth
        await page.evaluateOnNewDocument(() => {
            localStorage.setItem('auth_token', 'fake-token');
            localStorage.setItem('user', JSON.stringify({ name: 'Test User', email: 'test@example.com' }));
        });

        await page.goto('http://localhost:5174/dashboard', { waitUntil: 'networkidle2' });
        await new Promise(r => setTimeout(r, 5000));

        console.log('Navigating to editor...');
        await page.goto('http://localhost:5174/doc/test-doc', { waitUntil: 'networkidle2' });
        await new Promise(r => setTimeout(r, 5000));

        await browser.close();
        console.log('Done.');
    } catch (e) {
        console.error('Script Failed:', e);
    }
})();
