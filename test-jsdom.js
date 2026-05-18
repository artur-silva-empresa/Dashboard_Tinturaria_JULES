import { JSDOM } from 'jsdom';
import fs from 'fs';

const html = fs.readFileSync('dist/index.html', 'utf-8');
// remove type="module" to force execution
const fixedHtml = html.replace(/<script type="module" crossorigin>/i, '<script>');
const { window } = new JSDOM(fixedHtml, { runScripts: 'dangerously', url: 'file:///app/dist/index.html' });

window.console.log = (...args) => console.log('JSDOM LOG:', ...args);
window.console.error = (...args) => console.error('JSDOM ERROR:', ...args);
window.console.warn = (...args) => console.warn('JSDOM WARN:', ...args);
window.addEventListener('error', (e) => {
  console.error('JSDOM GLOBAL ERROR:', e.message);
});

// Wait a bit for React to mount
setTimeout(() => {
  console.log('App HTML after 1s:', window.document.getElementById('root')?.innerHTML?.substring(0, 50));
}, 1000);
