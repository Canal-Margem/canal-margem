/**
 * Estado durável de um job de PR.
 *
 * A fase 2 guarda apenas o ciclo de vida. A fase 3 conecta a sessão do OpenCode e a
 * pausa por cota; o alarme é o ponto de retomada.
 */
export class JobAgent implements DurableObject {
  private readonly state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(): Promise<Response> {
    const estado = (await this.state.storage.get<string>('state')) ?? 'idle';
    const ultimoAlarme = (await this.state.storage.get<string>('lastAlarm')) ?? null;
    return new Response(JSON.stringify({ estado, ultimoAlarme }), {
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }

  async alarm(): Promise<void> {
    await this.state.storage.put('lastAlarm', new Date().toISOString());
  }
}
