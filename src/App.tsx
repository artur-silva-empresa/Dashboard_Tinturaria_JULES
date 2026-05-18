import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { UploadView } from './components/UploadView';
import { DashboardView } from './components/DashboardView';
import { ProductionRow } from './types';

// Helpers
function pd(v: any): Date | null {
  if (!v) return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

function parseExcelTime(v: any): number {
  if (v === null || v === undefined || v === '') return 0;
  
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return 0;
    // In excel, times are fractions of a day (epoch 1899-12-30).
    // SheetJS parses date as UTC.
    const excelEpoch = new Date(Date.UTC(1899, 11, 30)).getTime(); // Dec 30 1899
    // However, JS Date might have been constructed in local time by SheetJS depending on version,
    // so taking getUTCHours, getUTCMinutes, etc. is safer if it's less than 1 day.
    // But it's easier to use the difference from epoch if it represents total duration:
    const ms = v.getTime() - excelEpoch;
    // If Date is from today or year > 2000, it's just a regular Date, not a duration. 
    // Unless it's just a time? If it's a time of day, it's Dec 30 1899 + time.
    if (v.getFullYear() < 1905) {
      return ms / 3600000;
    } else {
      // Just extract the hours from the time
      return v.getHours() + v.getMinutes() / 60 + v.getSeconds() / 3600;
    }
  }
  
  if (typeof v === 'number') {
    // If the number is a fraction of a day (e.g. less than 24, often less than 1)
    // Wait... what if the Excel has actual hours? Like '1.5' means 1.5 hours.
    // If Excel holds 1.5 hours as fraction of day, it would be 0.0625.
    // How to distinguish between 1.5 hours vs 1.5 days (36 hrs)?
    // Usually if they type '12.5' as decimal hours, it's 12.5. 
    // If they type '12:30', SheetJS cellDates returns a Date or fraction of a day depending on format.
    // Let's just assume if it's a number, it's decimal hours if it's > 1 or whatever... 
    // Actually, let's just use it as decimal hours directly. If it is 0.xxxx and very small, we might have a problem.
    // But we will just return the number.
    return v;
  }
  
  if (typeof v === 'string') {
    if (v.includes(':')) {
      const parts = v.split(':');
      let h = 0;
      if (parts.length >= 3) {
        h = parseInt(parts[0], 10) + parseInt(parts[1], 10) / 60 + parseInt(parts[2], 10) / 3600;
      } else if (parts.length === 2) {
        h = parseInt(parts[0], 10) + parseInt(parts[1], 10) / 60;
      }
      return isNaN(h) ? 0 : h;
    }
    const num = parseFloat(v.replace(/,/g, '.'));
    return isNaN(num) ? 0 : num;
  }
  
  return 0;
}

function xm(s: string): number {

  const m = s.match(/(\d+)\s*-/);
  return m ? Number(m[1]) : 0;
}

export default function App() {
  const [data, setData] = useState<ProductionRow[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setIsLoading(true);

    // Give browser time to render the loading state
    setTimeout(() => {
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const ab = evt.target?.result as ArrayBuffer;
          const wb = XLSX.read(ab, { type: 'array', cellDates: true });
          const sheetName = wb.SheetNames.includes('Anual') ? 'Anual' : wb.SheetNames[0];
          const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { raw: true, defval: '' }) as any[];

          const parsedData: ProductionRow[] = rows
          .filter(r => r['Maq.'] && r['Nr. FABRICO'])
          .map(r => {
            const ini = pd(r['Data Inicio']);
            const fim = pd(r['Data Fim']);
            
            // Real in hours
            const tR = (ini && fim) 
              ? (fim.getTime() - ini.getTime()) / 3600000 
              : parseFloat(r['Real '] || r['Real'] || 0);
              
            const rec = String(r['Receita'] || '').trim();
            const recUpper = rec.toUpperCase();
            
            // Verifica se contém remonta ou descarregar, OU se tem receita F ou P seguida de dígitos e depois NÃO tem '-'
            const isRet = recUpper.includes('REMONTA') || 
                          recUpper.includes('DESCARREGAR') || 
                          /[FP]\d+(?![\d-])/i.test(recUpper);
                          
            const mes = ini ? ini.getMonth() + 1 : xm(String(r['Produção Mês'] || ''));
            
            // Teórico stored in minutes -> convert to hours
            const teoH = parseFloat(r['Teórico'] || 0) / 60;
            const difH = tR - teoH;

            const runKey = Object.keys(r).find(k => k.trim().toUpperCase() === 'RUN');
            const stopKey = Object.keys(r).find(k => k.trim().toUpperCase() === 'STOP');
            const idleKey = Object.keys(r).find(k => k.trim().toUpperCase() === 'IDLE');

            return {
              os: String(r['Ord.Serv.'] || '').trim(),
              fab: String(r['Nr. FABRICO'] || '').trim(),
              maq: parseFloat(r['Maq.']).toString(),
              rec,
              peso: parseFloat(r['Peso']) || 0,
              ini,
              fim,
              tR: Number(tR.toFixed(3)),
              teo: Number(teoH.toFixed(3)),
              dif: Number(difH.toFixed(3)),
              eff: parseFloat(r['Eff.Part'] || 0),
              util: parseFloat(r['% Util'] || 0),
              runTime: runKey ? parseExcelTime(r[runKey]) : 0,
              stopTime: stopKey ? parseExcelTime(r[stopKey]) : 0,
              idleTime: idleKey ? parseExcelTime(r[idleKey]) : 0,
              isRet,
              mes
            };
          })
          .filter(r => Number(r.maq) > 0 && r.tR >= 1); // Only > 0 machine and >= 1 hour as requested earlier

        setData(parsedData);
      } catch (err: any) {
        alert('Erro ao carregar ficheiro: ' + err.message);
        setData([]);
        setFileName('');
      } finally {
        setIsLoading(false);
      }
    };
    reader.readAsArrayBuffer(file);
  }, 100);
  };

  const reset = () => {
    setData([]);
    setFileName('');
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-brand-bg">
        <div className="w-10 h-10 border-4 border-brand-border border-t-accent rounded-full animate-spin mb-4"></div>
        <div className="text-sm font-medium text-brand-text-3">A processar dados...</div>
      </div>
    );
  }

  if (data.length === 0) {
    return <UploadView onFileSelect={handleFileUpload} />;
  }

  return <DashboardView data={data} fileName={fileName} onReset={reset} />;
}
