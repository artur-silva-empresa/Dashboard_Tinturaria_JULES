const XLSX = require('xlsx');

// Create a mock workbook with 100,000 rows
const ws = XLSX.utils.aoa_to_sheet([['Maq.', 'Nr. FABRICO', 'Data Inicio', 'Data Fim', 'Teórico', 'Real ', 'Receita', 'Ord.Serv.', 'Eff.Part', '% Util']]);
for (let i = 1; i < 100000; i++) {
  XLSX.utils.sheet_add_aoa(ws, [[
    1, 'FAB' + i, new Date(), new Date(), 120, 2, 'P123', 'OS' + i, 80, 50
  ]], { origin: -1 });
}
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'Anual');

console.time('raw: false');
XLSX.utils.sheet_to_json(ws, { raw: false, defval: '' });
console.timeEnd('raw: false');

console.time('raw: true');
XLSX.utils.sheet_to_json(ws, { raw: true, defval: '' });
console.timeEnd('raw: true');
