import React from 'react';
import { FileType, UploadCloud, Download } from 'lucide-react';

interface UploadViewProps {
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export function UploadView({ onFileSelect }: UploadViewProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-8 bg-brand-bg relative">
      <div className="absolute top-6 right-6">
        <button onClick={() => window.open('/__download_app_ui__', '_blank')} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[13px] font-medium transition-colors bg-accent text-white border border-accent hover:bg-[#a67d5e] shadow-sm cursor-pointer">
          <Download className="w-4 h-4" />
          Descarregar Aplicação Offline
        </button>
      </div>
      <div className="flex items-center gap-2 mb-2">
        <div className="w-10 h-10 bg-brand rounded-xl flex items-center justify-center shadow-lg">
          <UploadCloud className="w-5 h-5 text-white" />
        </div>
        <div className="text-xl font-bold text-brand tracking-tight">Tinturaria</div>
      </div>
      <div className="text-sm text-brand-text-3 mb-10 text-center">Dashboard de Controlo de Produções</div>
      
      <label className="bg-brand-panel border-2 border-dashed border-brand-border rounded-xl p-12 md:p-16 text-center max-w-lg w-full transition-all duration-300 shadow-sm hover:border-accent hover:bg-accent-light hover:-translate-y-1 cursor-pointer group">
        <div className="w-16 h-16 bg-brand-light rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:bg-white transition-colors">
          <FileType className="w-8 h-8 text-brand group-hover:text-accent transition-colors" />
        </div>
        <div className="text-brand-text font-semibold text-lg mb-1">Carregar ficheiro de produções</div>
        <div className="text-brand-text-3 text-sm mb-6">Formato .xlsx — sheet "Anual" com estrutura padrão do sistema</div>
        <div className="bg-brand text-white border-0 px-6 py-3 rounded-lg font-semibold text-sm cursor-pointer transition-all hover:bg-[#162840] hover:shadow-lg inline-block">
          Selecionar ficheiro Excel
        </div>
        <input 
          type="file" 
          className="hidden" 
          accept=".xlsx,.xls" 
          onChange={onFileSelect} 
        />
      </label>
      <div className="mt-4 text-xs text-brand-text-3">Arraste e largue o ficheiro ou clique para selecionar</div>
    </div>
  );
}
