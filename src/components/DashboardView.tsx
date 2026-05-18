import React, { useMemo, useState } from 'react';
import { ProductionRow } from '../types';
import { cn } from '../lib/utils';
import { 
  FileDown, 
  RotateCcw, 
  Search,
  LayoutDashboard,
  ArrowUp,
  AlertTriangle,
  Clock,
  Activity,
  Layers
} from 'lucide-react';
import * as XLSX from 'xlsx';
import html2pdf from 'html2pdf.js';

const MNAMES = ['', 'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const COLORS = ['#2563EB','#059669','#D97706','#7C3AED','#0891B2','#BE185D','#0F766E','#B45309','#1D4ED8','#065F46','#9D174D','#0E7490','#92400E','#1E3A8A','#5B21B6','#064E3B','#78350F','#134E4A'];

const FIO_MACHINES = [1, 2, 3, 4, 5, 8, 17, 19, 20, 26, 31, 32, 33, 34];
const FELPO_MACHINES = [6, 7, 9, 10, 11, 18, 25];

interface DashboardProps {
  data: ProductionRow[];
  fileName: string;
  onReset: () => void;
}

const N = (n: number, d = 0) => (isNaN(n) || n === null) ? '—' : n.toLocaleString('pt-PT', { minimumFractionDigits: d, maximumFractionDigits: d });
const avg = (a: number[]) => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
const fdt = (d: Date | null) => d ? d.toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

export function DashboardView({ data, fileName, onReset }: DashboardProps) {
  const [filterMonth, setFilterMonth] = useState<string>('');
  const [filterMac, setFilterMac] = useState<string>('');
  const [filterType, setFilterType] = useState<string>('todos');
  const [tableMacType, setTableMacType] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const PS = 50;

  // Machine Helpers
  const getMachineType = (maq: string | number) => {
    const m = Number(maq);
    if (FIO_MACHINES.includes(m)) return 'Fio';
    if (FELPO_MACHINES.includes(m)) return 'Felpo';
    return 'Outra';
  };

  const getMachineRank = (maq: string | number) => {
    const m = Number(maq);
    if (FIO_MACHINES.includes(m)) return FIO_MACHINES.indexOf(m);
    if (FELPO_MACHINES.includes(m)) return 100 + FELPO_MACHINES.indexOf(m);
    return 200 + m;
  };

  // Filters Options
  const months = useMemo(() => Array.from(new Set(data.map(r => r.mes).filter(Boolean))).sort((a, b) => a - b), [data]);
  const machines = useMemo(() => Array.from(new Set(data.map(r => r.maq).filter(Boolean))).sort((a, b) => Number(a) - Number(b)), [data]);

  // Apply filters to data
  const filteredData = useMemo(() => {
    setPage(1);
    return data.filter(r => {
      if (filterMonth && String(r.mes) !== filterMonth) return false;
      if (filterMac && String(r.maq) !== filterMac) return false;
      if (filterType === 'normal' && r.isRet) return false;
      if (filterType === 'retrabalho' && !r.isRet) return false;
      return true;
    });
  }, [data, filterMonth, filterMac, filterType]);

  // KPIs
  const computeStats = (dataset: ProductionRow[]) => {
    const tot = dataset.length;
    const ret = dataset.filter(r => r.isRet).length;
    const kg = dataset.reduce((s, r) => s + r.peso, 0);
    const h = dataset.reduce((s, r) => s + (r.tR || 0), 0);
    const ef = tot ? avg(dataset.map(r => r.eff)) : 0;
    return { tot, ret, kg, h, ef };
  };

  const globalStats = useMemo(() => computeStats(filteredData), [filteredData]);
  const fioStats = useMemo(() => computeStats(filteredData.filter(r => getMachineType(r.maq) === 'Fio')), [filteredData]);
  const felpoStats = useMemo(() => computeStats(filteredData.filter(r => getMachineType(r.maq) === 'Felpo')), [filteredData]);

  // Monthly stats
  const monthlyStats = useMemo(() => {
    const stats: Record<number, { p: number, kg: number, ret: number }> = {};
    filteredData.forEach(r => {
      if (!r.mes) return;
      if (!stats[r.mes]) stats[r.mes] = { p: 0, kg: 0, ret: 0 };
      stats[r.mes].p++;
      stats[r.mes].kg += r.peso;
      if (r.isRet) stats[r.mes].ret++;
    });
    return Object.entries(stats).map(([m, d]) => ({ mes: Number(m), ...d })).sort((a, b) => a.mes - b.mes);
  }, [filteredData]);

  // Machine stats
  const machineStats = useMemo(() => {
    const stats: Record<string, { p: number, kg: number, ret: number, h: number, ef: number[], ut: number[], runT: number, stopT: number, idleT: number }> = {};
    filteredData.forEach(r => {
      if (!r.maq) return;
      if (!stats[r.maq]) stats[r.maq] = { p: 0, ret: 0, kg: 0, h: 0, ef: [], ut: [], runT: 0, stopT: 0, idleT: 0 };
      stats[r.maq].p++;
      stats[r.maq].kg += r.peso;
      stats[r.maq].h += (r.tR || 0);
      stats[r.maq].runT += (r.runTime || 0);
      stats[r.maq].stopT += (r.stopTime || 0);
      stats[r.maq].idleT += (r.idleTime || 0);
      
      if (r.isRet) stats[r.maq].ret++;
      if (r.eff) stats[r.maq].ef.push(r.eff);
      if (r.util) stats[r.maq].ut.push(r.util);
    });
    return Object.entries(stats).map(([maq, d]) => ({ maq, ...d })).sort((a, b) => getMachineRank(a.maq) - getMachineRank(b.maq));
  }, [filteredData]);

  const pM = machineStats;
  const pK = machineStats;
  const mxP = pM.length ? Math.max(...pM.map(s => s.p)) : 1;
  const mxK = pK.length ? Math.max(...pK.map(s => s.kg)) : 1;

  // Search part data
  const partData = useMemo(() => {
    const q = search.toLowerCase();
    return q ? filteredData.filter(r => 
      r.rec.toLowerCase().includes(q) || 
      String(r.maq).includes(q) || 
      r.os.toLowerCase().includes(q) || 
      r.fab.toLowerCase().includes(q)
    ) : filteredData;
  }, [filteredData, search]);

  const totalPages = Math.ceil(partData.length / PS);
  const currentPartData = partData.slice((page - 1) * PS, page * PS);

  const exportExcel = () => {
    const wb = XLSX.utils.book_new();

    // Tab 1: Resumo por Máquina
    const mr = [['Máquina', 'Partidas', 'Retrabalho', '% Retrabalho', 'Peso Total (kg)', 'Tempo Total (h)', 'Tempo Médio/Part. (h)', 'Efic. Média (%)', '% Util. Média']];
    machineStats.forEach(d => mr.push([
      `Máquina ${d.maq}`, d.p, d.ret,
      d.p ? ((d.ret / d.p) * 100).toFixed(2) : 0,
      d.kg.toFixed(0), d.h.toFixed(2),
      d.p ? (d.h / d.p).toFixed(2) : 0,
      d.ef.length ? avg(d.ef).toFixed(2) : '',
      d.ut.length ? avg(d.ut).toFixed(2) : ''
    ]));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(mr), 'Resumo por Máquina');

    // Tab 2: Resumo por Partida
    const pr = [['OS', 'Nr. Fabrico', 'Máquina', 'Receita', 'Tipo', 'Peso (kg)', 'Data Início', 'Data Fim', 'Tempo Real (h)', 'Teórico (h)', 'Diferença (h)', 'Eficiência (%)', '% Utilização']];
    filteredData.forEach(r => pr.push([
      r.os, r.fab, `Máquina ${r.maq}`, r.rec,
      r.isRet ? 'Retrabalho' : 'Normal',
      r.peso, r.ini ? r.ini.toLocaleString('pt-PT') : '', r.fim ? r.fim.toLocaleString('pt-PT') : '',
      r.tR, r.teo, r.dif, r.eff, r.util
    ]));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(pr), 'Resumo por Partida');

    // Tab 3: Evolução Mensal
    const mro = [['Mês', 'Partidas', 'Retrabalho', 'Peso (kg)']];
    monthlyStats.forEach(d => mro.push([MNAMES[d.mes] || d.mes, d.p, d.ret, d.kg]));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(mro), 'Evolução Mensal');

    XLSX.writeFile(wb, `Tinturaria_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const exportPDF = async () => {
    try {
      const element = document.getElementById('dashboard-content');
      if (!element) return;
      
      const opt = {
        margin:       10,
        filename:     `Tinturaria_${new Date().toISOString().slice(0, 10)}.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2, useCORS: true, logging: false },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'landscape' },
        pagebreak:    { mode: 'css', before: '#resumo-maquina' }
      };

      // Add a class to body so we can hide print:hidden elements using CSS if needed
      document.body.classList.add('pdf-exporting');
      
      await html2pdf().set(opt).from(element).save();
      
      document.body.classList.remove('pdf-exporting');
    } catch (err) {
      console.error(err);
      window.print();
    }
  };

  return (
    <div className="min-h-screen pb-12">
      {/* Header */}
      <header className="bg-brand h-[58px] px-6 flex items-center justify-between sticky top-0 z-40 shadow-md print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-[30px] h-[30px] bg-white/10 rounded-md flex items-center justify-center">
            <LayoutDashboard className="w-4 h-4 text-white" />
          </div>
          <div className="text-[15px] font-bold text-white tracking-tight">Tinturaria</div>
          <div className="w-px h-4 bg-white/20 mx-1"></div>
          <div className="text-[11px] text-white/60 bg-white/10 px-3 py-1 rounded-full font-mono border border-white/10 max-w-[240px] truncate">
            {fileName}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => window.open('/__download_app_ui__', '_blank')} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors bg-accent/20 text-accent-light border border-accent/30 hover:bg-accent/30">
          <FileDown className="w-3.5 h-3.5" />
          Download Offline
        </button>
          <button onClick={exportExcel} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors bg-brand-ok/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30 hover:text-emerald-200">
            <FileDown className="w-3.5 h-3.5" />
            Exportar Excel
          </button>
          <button onClick={exportPDF} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors bg-brand-err/20 text-red-300 border border-red-500/30 hover:bg-red-500/30 hover:text-red-200">
            <FileDown className="w-3.5 h-3.5" />
            Exportar PDF
          </button>
          <button onClick={onReset} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors bg-white/10 text-white/80 border border-white/20 hover:bg-white/20 hover:text-white">
            <RotateCcw className="w-3.5 h-3.5" />
            Novo ficheiro
          </button>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="bg-brand-panel border-b border-brand-border px-6 min-h-[46px] flex items-center gap-4 flex-wrap print:hidden">
        <div className="flex items-center gap-2">
          <span className="text-[11.5px] font-medium text-brand-text-3">Mês</span>
          <select className="bg-brand-bg border border-brand-border text-brand-text px-2.5 py-1.5 rounded-md text-[13px] outline-none min-w-[130px] focus:border-accent" value={filterMonth} onChange={e => setFilterMonth(e.target.value)}>
            <option value="">Todos os meses</option>
            {months.map(m => <option key={m} value={m}>{MNAMES[m] || m}</option>)}
          </select>
        </div>
        <div className="w-px h-5 bg-brand-border"></div>
        <div className="flex items-center gap-2">
          <span className="text-[11.5px] font-medium text-brand-text-3">Máquina</span>
          <select className="bg-brand-bg border border-brand-border text-brand-text px-2.5 py-1.5 rounded-md text-[13px] outline-none min-w-[130px] focus:border-accent" value={filterMac} onChange={e => setFilterMac(e.target.value)}>
            <option value="">Todas as máquinas</option>
            {machines.map(m => <option key={m} value={m}>Máquina {m}</option>)}
          </select>
        </div>
        <div className="w-px h-5 bg-brand-border"></div>
        <div className="flex items-center gap-2">
          <span className="text-[11.5px] font-medium text-brand-text-3">Tipo</span>
          <select className="bg-brand-bg border border-brand-border text-brand-text px-2.5 py-1.5 rounded-md text-[13px] outline-none min-w-[130px] focus:border-accent" value={filterType} onChange={e => setFilterType(e.target.value)}>
            <option value="todos">Todos</option>
            <option value="normal">Normal</option>
            <option value="retrabalho">Retrabalho (Remonta)</option>
          </select>
        </div>
      </div>

      <main id="dashboard-content" className="max-w-[1700px] mx-auto p-6 md:p-8 space-y-4">
        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 print:grid-cols-5">
          <div className="bg-brand-panel border border-brand-border rounded-[10px] p-4 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-accent-light text-accent">
              <Layers className="w-5 h-5" />
            </div>
            <div className="flex-1 w-full">
              <div className="text-[11px] font-semibold text-brand-text-3 uppercase tracking-wide mb-1">Total de Partidas</div>
              <div className="text-2xl font-bold text-accent tracking-tight leading-tight">{N(globalStats.tot)}</div>
              <div className="text-[11px] text-brand-text-3 mt-0.5 mb-2">registos processados</div>
              <div className="flex flex-col gap-0.5 text-[10.5px] mt-1.5 pt-1.5 border-t border-brand-border text-brand-text-3">
                <div className="flex justify-between items-center"><span>Fio:</span> <span className="font-medium text-brand-text-2">{N(fioStats.tot)}</span></div>
                <div className="flex justify-between items-center"><span>Felpo:</span> <span className="font-medium text-brand-text-2">{N(felpoStats.tot)}</span></div>
              </div>
            </div>
          </div>
          <div className="bg-brand-panel border border-brand-border rounded-[10px] p-4 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-brand-err-light text-brand-err">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1 w-full">
              <div className="text-[11px] font-semibold text-brand-text-3 uppercase tracking-wide mb-1">Retrabalho (Remonta)</div>
              <div className="text-2xl font-bold text-brand-err tracking-tight leading-tight">{N(globalStats.ret)}</div>
              <div className="text-[11px] text-brand-text-3 mt-0.5 mb-2">{globalStats.tot ? ((globalStats.ret / globalStats.tot) * 100).toFixed(1) : 0}% do total</div>
              <div className="flex flex-col gap-0.5 text-[10.5px] mt-1.5 pt-1.5 border-t border-brand-border text-brand-text-3">
                <div className="flex justify-between items-center"><span>Fio:</span> <span className="font-medium text-brand-text-2">{N(fioStats.ret)}</span></div>
                <div className="flex justify-between items-center"><span>Felpo:</span> <span className="font-medium text-brand-text-2">{N(felpoStats.ret)}</span></div>
              </div>
            </div>
          </div>
          <div className="bg-brand-panel border border-brand-border rounded-[10px] p-4 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-brand-light text-brand">
              <ArrowUp className="w-5 h-5" />
            </div>
            <div className="flex-1 w-full">
              <div className="text-[11px] font-semibold text-brand-text-3 uppercase tracking-wide mb-1">Peso Total Processado</div>
              <div className="text-2xl font-bold text-brand tracking-tight leading-tight">{N(globalStats.kg)}</div>
              <div className="text-[11px] text-brand-text-3 mt-0.5 mb-2">kg processados</div>
              <div className="flex flex-col gap-0.5 text-[10.5px] mt-1.5 pt-1.5 border-t border-brand-border text-brand-text-3">
                <div className="flex justify-between items-center"><span>Fio:</span> <span className="font-medium text-brand-text-2">{N(fioStats.kg)}</span></div>
                <div className="flex justify-between items-center"><span>Felpo:</span> <span className="font-medium text-brand-text-2">{N(felpoStats.kg)}</span></div>
              </div>
            </div>
          </div>
          <div className="bg-brand-panel border border-brand-border rounded-[10px] p-4 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-brand-err-light text-brand-err">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div className="flex-1 w-full">
              <div className="text-[11px] font-semibold text-brand-text-3 uppercase tracking-wide mb-1">% de Remontas</div>
              <div className="text-2xl font-bold text-brand-err tracking-tight leading-tight">{globalStats.tot ? ((globalStats.ret / globalStats.tot) * 100).toFixed(1) : 0}%</div>
              <div className="text-[11px] text-brand-text-3 mt-0.5 mb-2">do total de partidas</div>
              <div className="flex flex-col gap-0.5 text-[10.5px] mt-1.5 pt-1.5 border-t border-brand-border text-brand-text-3">
                <div className="flex justify-between items-center"><span>Fio:</span> <span className="font-medium text-brand-text-2">{fioStats.tot ? ((fioStats.ret / fioStats.tot) * 100).toFixed(1) : 0}%</span></div>
                <div className="flex justify-between items-center"><span>Felpo:</span> <span className="font-medium text-brand-text-2">{felpoStats.tot ? ((felpoStats.ret / felpoStats.tot) * 100).toFixed(1) : 0}%</span></div>
              </div>
            </div>
          </div>
          <div className="bg-brand-panel border border-brand-border rounded-[10px] p-4 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-brand-warn-light text-brand-warn">
              <Activity className="w-5 h-5" />
            </div>
            <div className="flex-1 w-full">
              <div className="text-[11px] font-semibold text-brand-text-3 uppercase tracking-wide mb-1">Eficiência Média</div>
              <div className="text-2xl font-bold text-brand-warn tracking-tight leading-tight">{globalStats.ef.toFixed(1)}%</div>
              <div className="text-[11px] text-brand-text-3 mt-0.5 mb-2">média de todas as partidas</div>
              <div className="flex flex-col gap-0.5 text-[10.5px] mt-1.5 pt-1.5 border-t border-brand-border text-brand-text-3">
                <div className="flex justify-between items-center"><span>Fio:</span> <span className="font-medium text-brand-text-2">{fioStats.ef.toFixed(1)}%</span></div>
                <div className="flex justify-between items-center"><span>Felpo:</span> <span className="font-medium text-brand-text-2">{felpoStats.ef.toFixed(1)}%</span></div>
              </div>
            </div>
          </div>
        </div>

        {/* Evolução Mensal */}
        <div className="bg-brand-panel border border-brand-border rounded-[10px] p-5 shadow-sm print:break-inside-avoid">
          <div className="text-[12px] font-bold text-brand-text uppercase tracking-wide mb-4 flex items-center gap-2">
            <div className="w-1 h-3 bg-accent rounded-sm"></div>
            Evolução Mensal
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-brand-border hover:scrollbar-thumb-brand-text-3">
            {!monthlyStats.length ? (
              <span className="text-[13px] text-brand-text-3">Sem dados</span>
            ) : monthlyStats.map(m => (
              <div key={m.mes} className="flex-1 min-w-[110px] bg-brand-bg border border-brand-border rounded-lg p-3 hover:border-accent hover:bg-accent-light transition-colors group">
                <div className="text-[11px] font-semibold text-brand-text-3 uppercase tracking-wider mb-1 group-hover:text-accent/80">{MNAMES[m.mes] || m.mes}</div>
                <div className="text-[20px] font-bold text-brand tracking-tight">{N(m.p)}</div>
                <div className="text-[11px] text-brand-text-3 mt-0.5">{N(m.kg)} kg</div>
                {m.ret > 0 && <div className="text-[11px] text-brand-err font-medium mt-1">↩ {m.ret} retrabalho ({((m.ret / m.p) * 100).toFixed(1)}%)</div>}
              </div>
            ))}
          </div>
        </div>

        {/* Barcharts */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="bg-brand-panel border border-brand-border rounded-[10px] p-5 shadow-sm print:break-inside-avoid lg:col-span-1">
            <div className="flex flex-col mb-4 gap-2">
              <div className="text-[12px] font-bold text-brand-text uppercase tracking-wide flex items-center gap-2">
                <div className="w-1 h-3 bg-accent rounded-sm"></div>
                Partidas
              </div>
            </div>
            <div className="flex flex-col gap-1 mt-[18px]">
              {pM.map((d, i) => (
                <div key={d.maq} className="grid grid-cols-[45px_1fr_max-content] items-center gap-2">
                  <div className="text-[10.5px] text-brand-text-2 text-right font-medium truncate">Máq.{d.maq}</div>
                  <div className="h-2.5 bg-brand-bg border border-brand-border-light rounded-sm overflow-hidden">
                    <div className="h-full rounded-sm min-w-[3px] transition-all duration-700" style={{ width: `${(d.p / mxP * 100).toFixed(1)}%`, backgroundColor: COLORS[i % COLORS.length] }}></div>
                  </div>
                  <div className="text-[11px] text-brand-text-2 font-mono text-right font-medium whitespace-nowrap">{N(d.p)}</div>
                </div>
              ))}
            </div>
          </div>
          
          <div className="bg-brand-panel border border-brand-border rounded-[10px] p-5 shadow-sm print:break-inside-avoid lg:col-span-1">
            <div className="flex flex-col mb-4 gap-2">
              <div className="text-[12px] font-bold text-brand-text uppercase tracking-wide flex items-center gap-2">
                <div className="w-1 h-3 bg-accent rounded-sm"></div>
                Tempos de Trabalho vs Paragens
              </div>
              <div className="flex gap-3 text-[10px] font-medium text-brand-text-3">
                <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-sm bg-brand"></div>Trab.</div>
                <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-sm bg-brand-border-light border border-brand-border"></div>Par.</div>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              {machineStats.map((d, i) => {
                const totalH = d.runT + d.stopT;
                const pctWork = totalH > 0 ? (d.runT / totalH) * 100 : 0;
                const pctStop = totalH > 0 ? (d.stopT / totalH) * 100 : 0;
                return (
                  <div key={d.maq} className="grid grid-cols-[45px_1fr_max-content] items-center gap-2">
                    <div className="text-[10.5px] text-brand-text-2 text-right font-medium truncate">Máq.{d.maq}</div>
                    <div className="h-2.5 bg-brand-bg border border-brand-border-light rounded-sm overflow-hidden flex">
                      <div className="h-full bg-brand transition-all duration-700" style={{ width: `${pctWork.toFixed(1)}%` }}></div>
                      <div className="h-full bg-brand-border-light transition-all duration-700" style={{ width: `${pctStop.toFixed(1)}%` }}></div>
                    </div>
                    <div className="text-[10px] text-brand-text-3 flex items-center justify-end gap-1 font-mono min-w-[55px]">
                      <span className="text-brand font-medium">{N(d.runT, 0)}h</span>
                      <span className="text-brand-border-light/60 scale-75">|</span>
                      <span>{N(d.stopT, 0)}h</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-brand-panel border border-brand-border rounded-[10px] p-5 shadow-sm print:break-inside-avoid lg:col-span-1">
            <div className="flex flex-col mb-4 gap-2">
              <div className="text-[12px] font-bold text-brand-text uppercase tracking-wide flex items-center gap-2">
                <div className="w-1 h-3 bg-accent rounded-sm"></div>
                Ocupação de Máquina
              </div>
              <div className="flex gap-2 text-[9px] font-medium text-brand-text-3">
                <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-sm bg-brand"></div>Trab.</div>
                <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-sm bg-brand-warn"></div>Par.</div>
                <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-sm bg-brand-border-light border border-brand-border"></div>Livre</div>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              {machineStats.map((d, i) => {
                const totalH = d.runT + d.stopT + d.idleT;
                const occPct = totalH > 0 ? ((d.runT + d.stopT) / totalH) * 100 : 0;
                const rPct = totalH > 0 ? (d.runT / totalH) * 100 : 0;
                const sPct = totalH > 0 ? (d.stopT / totalH) * 100 : 0;
                const iPct = totalH > 0 ? (d.idleT / totalH) * 100 : 0;
                return (
                  <div key={d.maq} className="grid grid-cols-[45px_1fr_max-content] items-center gap-2">
                    <div className="text-[10.5px] text-brand-text-2 text-right font-medium truncate">Máq.{d.maq}</div>
                    <div className="h-2.5 bg-brand-bg border border-brand-border-light rounded-sm overflow-hidden flex">
                      <div className="h-full bg-brand transition-all duration-700" style={{ width: `${rPct.toFixed(1)}%` }}></div>
                      <div className="h-full bg-brand-warn transition-all duration-700" style={{ width: `${sPct.toFixed(1)}%` }}></div>
                      <div className="h-full bg-brand-border-light transition-all duration-700" style={{ width: `${iPct.toFixed(1)}%` }}></div>
                    </div>
                    <div className="text-[11px] text-brand-text-2 font-mono text-right font-medium whitespace-nowrap min-w-[40px]">{occPct.toFixed(1)}%</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-brand-panel border border-brand-border rounded-[10px] p-5 shadow-sm print:break-inside-avoid lg:col-span-1">
            <div className="text-[12px] font-bold text-brand-text uppercase tracking-wide mb-4 flex items-center gap-2">
              <div className="w-1 h-3 bg-accent rounded-sm"></div>
              Peso (kg)
            </div>
            <div className="flex flex-col gap-1 mt-[18px]">
              {pK.map((d, i) => (
                <div key={d.maq} className="grid grid-cols-[45px_1fr_max-content] items-center gap-2">
                  <div className="text-[10.5px] text-brand-text-2 text-right font-medium truncate">Máq.{d.maq}</div>
                  <div className="h-2.5 bg-brand-bg border border-brand-border-light rounded-sm overflow-hidden">
                    <div className="h-full rounded-sm min-w-[3px] transition-all duration-700" style={{ width: `${(d.kg / mxK * 100).toFixed(1)}%`, backgroundColor: COLORS[i % COLORS.length] }}></div>
                  </div>
                  <div className="text-[11px] text-brand-text-2 font-mono text-right font-medium whitespace-nowrap">{N(d.kg)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Machine Table */}
        <div id="resumo-maquina" className="bg-brand-panel border border-brand-border rounded-[10px] p-5 pb-0 shadow-sm overflow-hidden print:break-inside-avoid">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-3 print:mb-4">
            <div className="text-[12px] font-bold text-brand-text uppercase tracking-wide flex items-center gap-2 m-0">
              <div className="w-1 h-3 bg-accent rounded-sm"></div>
              Resumo por Máquina
            </div>
            <select 
              className="bg-brand-bg border border-brand-border text-brand-text px-2.5 py-1.5 rounded-md text-[12px] outline-none max-w-max focus:border-accent print:hidden"
              value={tableMacType}
              onChange={e => setTableMacType(e.target.value)}
            >
              <option value="all">Todas as máquinas</option>
              <option value="Fio">Máquinas de Fio</option>
              <option value="Felpo">Máquinas de Felpo</option>
            </select>
          </div>
          <div className="-mx-5 overflow-x-auto pb-4">
            <table className="w-full border-collapse min-w-[800px]">
              <thead>
                <tr>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-left">Máquina</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">Partidas</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">Retrabalho</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">% Retrab.</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">Peso Total (kg)</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">Tempo Total (h)</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">Tempo Médio/Part. (h)</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">Efic. Média (%)</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">% Util. Média</th>
                </tr>
              </thead>
              <tbody>
                {machineStats
                  .filter(d => tableMacType === 'all' || getMachineType(d.maq) === tableMacType)
                  .sort((a, b) => getMachineRank(a.maq) - getMachineRank(b.maq))
                  .map(d => {
                  const pct = d.p ? ((d.ret / d.p) * 100) : 0;
                  const efa = d.ef.length ? avg(d.ef) : null;
                  const uta = d.ut.length ? avg(d.ut) : null;
                  const tm = d.p ? (d.h / d.p) : 0;
                  return (
                    <tr key={d.maq} className="hover:bg-[#FAFBFD] group">
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-medium text-brand-text text-left">Máquina {d.maq}</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-brand-text text-right">{N(d.p)}</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-right">
                        {d.ret > 0 ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-brand-err-light text-brand-err">{d.ret}</span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-brand-ok-light text-brand-ok">0</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-right">
                        <span className={cn(
                          "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold",
                          pct > 5 ? "bg-brand-err-light text-brand-err" : pct > 0 ? "bg-brand-warn-light text-brand-warn" : "bg-brand-ok-light text-brand-ok"
                        )}>{pct.toFixed(1)}%</span>
                      </td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-brand-text text-right">{N(d.kg)} kg</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-brand-text text-right">{N(d.h, 1)} h</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-brand-text text-right">{N(tm, 2)} h</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-brand-text text-right">{efa !== null ? `${efa.toFixed(1)}%` : '—'}</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-brand-text text-right">{uta !== null ? `${uta.toFixed(1)}%` : '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Part Table */}
        <div className="bg-brand-panel border border-brand-border rounded-[10px] p-5 pb-0 shadow-sm overflow-hidden pt-4 print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 print:hidden">
            <div className="text-[12px] font-bold text-brand-text uppercase tracking-wide flex items-center gap-2 m-0">
              <div className="w-1 h-3 bg-accent rounded-sm"></div>
              Resumo por Partida
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-brand-text-3" />
              <input 
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="bg-brand-bg border border-brand-border text-brand-text py-1.5 pr-3 pl-8 rounded-md text-[13px] outline-none w-full sm:w-[260px] focus:border-accent focus:bg-white transition-colors"
                placeholder="Pesquisar receita, OS, Nr. Fabrico..."
              />
            </div>
          </div>
          
          <div className="-mx-5 overflow-x-auto pb-4">
            <table className="w-full border-collapse min-w-[1000px]">
              <thead>
                <tr>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-left">OS</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-left">Nr. Fabrico</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-left">Máquina</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-left w-[200px]">Receita</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">Tipo</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">Peso (kg)</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right whitespace-nowrap">Data Início</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right whitespace-nowrap">Data Fim</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">Tempo Real (h)</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">Teórico (h)</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">Diferença (h)</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">Efic. (%)</th>
                  <th className="bg-brand-bg text-[10px] font-semibold text-brand-text-3 uppercase tracking-wide py-2.5 px-4 border-b border-brand-border text-right">% Util.</th>
                </tr>
              </thead>
              <tbody className="">
                {currentPartData.map((r, idx) => {
                  const difClass = r.dif > 0.01 ? 'text-brand-err' : r.dif < -0.01 ? 'text-brand-ok' : 'text-brand-text-3';
                  const ec = r.eff >= 80 ? 'var(--color-brand-ok)' : r.eff >= 60 ? 'var(--color-brand-warn)' : 'var(--color-brand-err)';
                  return (
                    <tr key={`${r.os}-${r.fab}-${idx}`} className="hover:bg-[#FAFBFD] group">
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[11.5px] font-mono text-brand-text text-left">{r.os}</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[11.5px] font-mono text-brand-text text-left">{r.fab}</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-medium text-brand-text text-left break-keep whitespace-nowrap">Máq. {r.maq}</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] text-brand-text text-left truncate max-w-[200px]" title={r.rec}>{r.rec}</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] text-right">
                        {r.isRet ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-brand-err-light text-brand-err">Retrabalho</span>
                        ) : (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-brand-ok-light text-brand-ok">Normal</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-brand-text text-right">{N(r.peso)} kg</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[11.5px] text-brand-text text-right whitespace-nowrap">{fdt(r.ini)}</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[11.5px] text-brand-text text-right whitespace-nowrap">{fdt(r.fim)}</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-brand-text text-right">{N(r.tR, 2)} h</td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-brand-text text-right">{N(r.teo, 2)} h</td>
                      <td className={`py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-right ${difClass}`}>
                        {r.dif > 0.01 ? '+' : ''}{N(r.dif, 2)} h
                      </td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-right min-w-[70px]">
                        <div className="flex items-center gap-1.5 justify-end">
                          <div className="h-1.5 bg-brand-border rounded-sm overflow-hidden flex-1 min-w-[30px] hidden sm:block">
                            <div className="h-full rounded-sm" style={{ width: `${Math.min(r.eff, 100)}%`, backgroundColor: ec }}></div>
                          </div>
                          <span style={{ color: ec }}>{r.eff.toFixed(1)}%</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 border-b border-brand-border-light text-[12px] font-mono text-brand-text text-right">{r.util.toFixed(1)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          
          {/* Pagination */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-brand-panel border-t border-brand-border -mx-5 rounded-b-[10px] print:hidden">
            <span className="text-[11.5px] text-brand-text-3">
              {N(partData.length)} registos {totalPages > 1 && `— página ${page} de ${totalPages}`}
            </span>
            {totalPages > 1 && (
              <div className="flex gap-1">
                <button disabled={page === 1} onClick={() => setPage(1)} className="w-[28px] h-[28px] flex items-center justify-center rounded-md border border-brand-border bg-brand-bg text-[11.5px] font-mono text-brand-text hover:border-accent hover:bg-accent-light hover:text-accent disabled:opacity-30 disabled:cursor-not-allowed transition-colors">«</button>
                <button disabled={page === 1} onClick={() => setPage(page - 1)} className="w-[28px] h-[28px] flex items-center justify-center rounded-md border border-brand-border bg-brand-bg text-[11.5px] font-mono text-brand-text hover:border-accent hover:bg-accent-light hover:text-accent disabled:opacity-30 disabled:cursor-not-allowed transition-colors">‹</button>
                
                {Array.from({ length: 5 }, (_, i) => {
                  let p = page - 2 + i;
                  if (page < 3) p = i + 1;
                  if (page > totalPages - 2) p = totalPages - 4 + i;
                  if (p > 0 && p <= totalPages) {
                    return (
                      <button key={p} onClick={() => setPage(p)} className={cn(
                        "w-[28px] h-[28px] flex items-center justify-center rounded-md border text-[11.5px] font-mono transition-colors",
                        p === page 
                          ? "bg-brand text-white border-brand font-semibold" 
                          : "border-brand-border bg-brand-bg text-brand-text hover:border-accent hover:bg-accent-light hover:text-accent"
                      )}>{p}</button>
                    )
                  }
                  return null;
                })}
                
                <button disabled={page === totalPages} onClick={() => setPage(page + 1)} className="w-[28px] h-[28px] flex items-center justify-center rounded-md border border-brand-border bg-brand-bg text-[11.5px] font-mono text-brand-text hover:border-accent hover:bg-accent-light hover:text-accent disabled:opacity-30 disabled:cursor-not-allowed transition-colors">›</button>
                <button disabled={page === totalPages} onClick={() => setPage(totalPages)} className="w-[28px] h-[28px] flex items-center justify-center rounded-md border border-brand-border bg-brand-bg text-[11.5px] font-mono text-brand-text hover:border-accent hover:bg-accent-light hover:text-accent disabled:opacity-30 disabled:cursor-not-allowed transition-colors">»</button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
