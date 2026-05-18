export interface ProductionRow {
  os: string;
  fab: string;
  maq: string;
  rec: string;
  peso: number;
  ini: Date | null;
  fim: Date | null;
  tR: number;
  teo: number;
  dif: number;
  eff: number;
  util: number;
  runTime?: number;
  stopTime?: number;
  idleTime?: number;
  isRet: boolean;
  mes: number;
}

export interface MachineSummary {
  machine: string;
  p: number;
  ret: number;
  kg: number;
  h: number;
  ef: number[];
  ut: number[];
}

export interface MonthSummary {
  p: number;
  kg: number;
  ret: number;
}