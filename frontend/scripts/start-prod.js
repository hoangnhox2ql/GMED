require('dotenv').config();
const { spawn } = require('child_process');

const port = process.env.PORT || 3000;

// Khởi động Next.js với port được chỉ định
const nextProcess = spawn('next', ['start', '-p', port], {
    stdio: 'inherit',
    shell: true
});

nextProcess.on('error', (err) => {
    console.error('Failed to start Next.js:', err);
    process.exit(1);
});