import XLSX from 'xlsx';

const ws = XLSX.utils.aoa_to_sheet([['date', 'val'], [new Date(), 10]]);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'Anual');

// Write to buffer
const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

// Read from buffer with cellDates: true
const wb2 = XLSX.read(buf, { cellDates: true });
const ws2 = wb2.Sheets['Anual'];

const rowsFalse = XLSX.utils.sheet_to_json(ws2, { raw: false });
console.log('raw: false =>', rowsFalse[0]);

const rowsTrue = XLSX.utils.sheet_to_json(ws2, { raw: true });
console.log('raw: true =>', rowsTrue[0]);
