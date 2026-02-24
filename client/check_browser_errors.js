const { chromium } = require('playwright');

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage();

    page.on('console', msg => {
        if (msg.type() === 'error') {
            console.log(`Browser Error: ${msg.text()}`);
        }
    });

    page.on('pageerror', exception => {
        console.log(`Uncaught Exception: ${exception}`);
    });

    console.log('Navigating to http://localhost:5173/dashboard ...');
    // Using a fake token to bypass login if needed, though login route itself might throw the error.
    await page.goto('http://localhost:5173/dashboard');
    await page.waitForTimeout(3000);

    console.log('Navigating to http://localhost:5173/doc/test-doc ...');
    await page.goto('http://localhost:5173/doc/test-doc');
    await page.waitForTimeout(3000);

    await browser.close();
    console.log('Done.');
})();
