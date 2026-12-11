import type { Env } from './env';
import { tokenGithub } from './github-auth';

const API_GITHUB = 'https://api.github.com';
const MARCADOR = '<!-- fabrica-margem:status -->';

export interface JobInfo {
  id: string;
  repo: string;
  pullRequest: number;
  sha: string;
  state: string;
}

export async function notificarJobEnfileirado(env: Env, job: JobInfo): Promise<void> {
  await Promise.allSettled([comentarNoPr(env, job), avisarDiscord(env, job)]);
}

async function comentarNoPr(env: Env, job: JobInfo): Promise<void> {
  const token = await tokenGithub(env).catch(() => null);
  if (!token) return;

  const [owner, repo] = job.repo.split('/');
  if (!owner || !repo) return;

  const corpo = montarComentario(job);
  const headers = {
    authorization: `Bearer ${token}`,
    accept: 'application/vnd.github+json',
    'content-type': 'application/json',
    'user-agent': 'canal-margem-fabrica',
  };

  const existentes = await fetch(
    `${API_GITHUB}/repos/${owner}/${repo}/issues/${job.pullRequest}/comments?per_page=100`,
    { headers },
  );
  if (!existentes.ok) return;

  const comentarios = (await existentes.json()) as Array<{ id: number; body?: string }>;
  const anterior = comentarios.find((c) => (c.body ?? '').includes(MARCADOR));

  if (anterior) {
    await fetch(`${API_GITHUB}/repos/${owner}/${repo}/issues/comments/${anterior.id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ body: corpo }),
    });
    return;
  }

  await fetch(`${API_GITHUB}/repos/${owner}/${repo}/issues/${job.pullRequest}/comments`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ body: corpo }),
  });
}

function montarComentario(job: JobInfo): string {
  const quando = new Date().toISOString();
  return [
    MARCADOR,
    '## Fábrica Margem',
    '',
    `Job recebido e enfileirado para revisão automática.`,
    '',
    `- Estado: \`${job.state}\``,
    `- PR: #${job.pullRequest}`,
    `- SHA: \`${job.sha.slice(0, 12)}\``,
    `- Job: \`${job.id}\``,
    `- Atualizado em: ${quando}`,
    '',
    '_Este comentário é atualizado pela fábrica; não edite o marcador._',
  ].join('\n');
}

async function avisarDiscord(env: Env, job: JobInfo): Promise<void> {
  const url = env.DISCORD_WEBHOOK_FEED;
  if (!url) return;

  const prUrl = `https://github.com/${job.repo}/pull/${job.pullRequest}`;
  await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      content: `📥 Job enfileirado: [${job.repo}#${job.pullRequest}](${prUrl}) (\`${job.sha.slice(0, 12)}\`) — estado \`${job.state}\``,
      allowed_mentions: { parse: [] },
    }),
  });
}
