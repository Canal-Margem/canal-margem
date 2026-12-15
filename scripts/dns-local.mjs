// Encaminhador DNS local para containers.
//
// Em redes que bloqueiam DNS UDP de saída, os containers do Docker não
// conseguem resolver nomes. Este processo escuta em um endereço alcançável
// pelos containers (o gateway do Docker) e encaminha consultas ao
// systemd-resolved do host, que resolve via DoT.
//
// Uso (dentro de um container com `--network host` e root, para poder
// escutar na porta 53):
//
//   node dns-local.mjs 172.17.0.1:53 127.0.0.53:53

import dgram from 'node:dgram';
import net from 'node:net';

/** @param {string} texto */
function endereco(texto) {
  const [host, porta] = texto.split(':');
  if (!host || !porta) throw new Error(`endereço inválido: ${texto}`);
  return { host, porta: Number.parseInt(porta, 10) };
}

const escuta = endereco(process.argv[2] ?? '172.17.0.1:53');
const upstream = endereco(process.argv[3] ?? '127.0.0.53:53');
const TEMPO_LIMITE_MS = 5_000;

/**
 * Encaminha uma consulta DNS crua ao upstream por UDP.
 *
 * @param {Buffer} consulta
 * @param {(resposta: Buffer | null) => void} responder
 */
function encaminhar(consulta, responder) {
  const socket = dgram.createSocket('udp4');
  const encerrar = (resposta) => {
    clearTimeout(timer);
    socket.close();
    responder(resposta);
  };

  const timer = setTimeout(() => encerrar(null), TEMPO_LIMITE_MS);
  socket.once('message', (resposta) => encerrar(resposta));
  socket.once('error', () => encerrar(null));
  socket.send(consulta, upstream.porta, upstream.host);
}

const udp = dgram.createSocket('udp4');
udp.on('message', (consulta, remetente) => {
  console.log(`udp: ${consulta.length} bytes de ${remetente.address}:${remetente.port}`);
  encaminhar(consulta, (resposta) => {
    if (resposta) udp.send(resposta, remetente.port, remetente.address);
  });
});
udp.bind(escuta.porta, escuta.host);

net
  .createServer((cliente) => {
    let buffer = Buffer.alloc(0);

    cliente.on('error', () => cliente.destroy());
    cliente.on('data', (dado) => {
      buffer = Buffer.concat([buffer, dado]);

      while (buffer.length >= 2) {
        const tamanho = buffer.readUInt16BE(0);
        if (buffer.length < 2 + tamanho) break;
        const consulta = buffer.subarray(2, 2 + tamanho);
        buffer = buffer.subarray(2 + tamanho);

        const upstreamTcp = net.connect(upstream.porta, upstream.host, () => {
          const cabecalho = Buffer.alloc(2);
          cabecalho.writeUInt16BE(consulta.length);
          upstreamTcp.write(Buffer.concat([cabecalho, consulta]));
        });

        let resposta = Buffer.alloc(0);
        upstreamTcp.on('data', (parte) => {
          resposta = Buffer.concat([resposta, parte]);
          if (resposta.length < 2 || resposta.length < 2 + resposta.readUInt16BE(0)) return;
          const corpo = resposta.subarray(2, 2 + resposta.readUInt16BE(0));
          const cabecalho = Buffer.alloc(2);
          cabecalho.writeUInt16BE(corpo.length);
          cliente.write(Buffer.concat([cabecalho, corpo]));
          upstreamTcp.end();
        });
        upstreamTcp.on('error', () => cliente.destroy());
        upstreamTcp.setTimeout(TEMPO_LIMITE_MS, () => upstreamTcp.destroy());
      }
    });
  })
  .listen(escuta.porta, escuta.host);

console.log(`dns-local: ${escuta.host}:${escuta.porta} -> ${upstream.host}:${upstream.porta}`);
