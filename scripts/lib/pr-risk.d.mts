export type NivelRisco = 'low' | 'medium' | 'high';

export const NIVEIS: Readonly<Record<NivelRisco, number>>;
export function riscoDoCaminho(caminho: string): NivelRisco;
export function riscoMinimo(arquivos: string[] | undefined): NivelRisco | null;
export function arquivosComRisco(arquivos: string[], risco: NivelRisco): string[];
export function riscoDaLabel(label: string | undefined): NivelRisco | null;
export function labelAtende(label: string | undefined, minimo: NivelRisco): boolean;
