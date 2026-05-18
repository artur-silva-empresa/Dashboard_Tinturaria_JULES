const XLSX = require('xlsx');

const ws = XLSX.utils.aoa_to_sheet([['date'], [new Date()]]);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'Anual');

// Save to buffer
const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

// Read back
const wb2 = XLSX.read(buf, { cellDates: true });
console.log('raw: false =>', XLSX.utils.sheet_to_json(wb2.Sheets['Anual'], { raw: false })[0]);
console.log('raw: true =>', XLSX.utils.sheet_to_json(wb2.Sheets['Anual'], { raw: true })[0]);
