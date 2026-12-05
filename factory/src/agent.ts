interface EstadoJob {
  state: string;
  repo: string;
  pullRequest: number;
  sha: string;
  updatedAt: string;
  lastAlarm: string | null;
}

/**
 * Estado durável de um job de PR.
 *
 * Guarda o ciclo de vida do job e serve como ponto de retomada por alarme.
 * A fase 3 conecta a sessão do OpenCode e a pausa por cota.
 */
export class JobAgent implements DurableObject {
  private readonly state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(request: Request): Promise<Response> {
    if (request.method === 'POST') {
      const entrada = (await request.json()) as Partial<EstadoJob> & { state: string };
      const atual = await this.ler();
      const proximo: EstadoJob = {
        state: entrada.state,
        repo: entrada.repo ?? atual.repo,
        pullRequest: entrada.pullRequest ?? atual.pullRequest,
        sha: entrada.sha ?? atual.sha,
        updatedAt: new Date().toISOString(),
        lastAlarm: atual.lastAlarm,
      };
      await this.state.storage.put('job', proximo);
      return Response.json(proximo);
    }

    return Response.json(await this.ler());
  }

  async alarm(): Promise<void> {
    const atual = await this.ler();
    atual.lastAlarm = new Date().toISOString();
    await this.state.storage.put('job', atual);
  }

  private async ler(): Promise<EstadoJob> {
    return (
      (await this.state.storage.get<EstadoJob>('job')) ?? {
        state: 'idle',
        repo: '',
        pullRequest: 0,
        sha: '',
        updatedAt: new Date(0).toISOString(),
        lastAlarm: null,
      }
    );
  }
}
