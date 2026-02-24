const { exec } = require('child_process');

const child = exec('npx vite build', {
    cwd: __dirname,
    env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
});

let stdout = '';
let stderr = '';

child.stdout.on('data', (d) => { stdout += d; });
child.stderr.on('data', (d) => { stderr += d; });

child.on('close', (code) => {
    const all = stderr + '\n' + stdout;
    // Strip ALL ANSI escape sequences aggressively
    const clean = all.replace(/\u001b\[[\d;]*[a-zA-Z]/g, '')
        .replace(/\u001b\][\d;]*[^\u0007]*\u0007/g, '')
        .replace(/[\r]/g, '');

    const lines = clean.split('\n').filter(l => l.trim().length > 0);

    console.log('EXIT CODE:', code);
    console.log('TOTAL LINES:', lines.length);
    console.log('=== ALL OUTPUT ===');
    lines.forEach((l, i) => console.log(`${i}: ${l}`));
});
