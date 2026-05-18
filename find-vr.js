import fs from 'fs';
const text = fs.readFileSync('dist/index.html', 'utf-8');
const start = text.indexOf('Je.length&&');
console.log(text.substring(Math.max(0, start - 150), start + 150));
