export type PrioridadeLacuna = 'alta' | 'media' | 'baixa';

export type ArquivoEditorial = {
  caminho: string;
  corpo?: string;
};

export type AssuntoLacuna = {
  assunto?: string;
  destino?: string;
  termos?: string[];
  aliases?: string[];
  prioridade?: PrioridadeLacuna;
};

export type IssueAberta = {
  numero?: number;
  titulo?: string;
  corpo?: string;
};

export type PropostaLacuna = {
  assunto: string;
  destino: string;
  frequencia: number;
  arquivos: number;
  prioridade: PrioridadeLacuna;
  evidencias: string[];
};

export type LacunaDescartada = PropostaLacuna & { issue: number | null };

export type ResultadoLacunas = {
  propostas: PropostaLacuna[];
  descartadas: LacunaDescartada[];
  total: number;
  limite: number;
  omitidas: number;
};

export function normalizarTexto(valor: string): string;
export function detectarLacunas(entrada?: {
  arquivos?: ArquivoEditorial[];
  rotasConhecidas?: Iterable<string>;
  assuntos?: AssuntoLacuna[];
  issuesAbertas?: IssueAberta[];
  limite?: number;
}): ResultadoLacunas;
