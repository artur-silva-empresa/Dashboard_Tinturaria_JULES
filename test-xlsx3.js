import XLSX from 'xlsx';

const ws = XLSX.utils.aoa_to_sheet([['date', 'val'], [new Date(), 10]]);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'Anual');

const rowsFalse = XLSX.utils.sheet_to_json(ws, { raw: false });
console.log('raw: false =>', rowsFalse[0]);

const rowsTrue = XLSX.utils.sheet_to_json(ws, { raw: true, cellDates: true, dateNF: 'yyyy-mm-dd' });
console.log('raw: true =>', rowsTrue[0]);
