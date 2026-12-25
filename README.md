# 🦀 crab-react-for-stream

Overlay transparente para OBS feito com **SvelteKit**, **Svelte 5** e **TypeScript** que escuta o chat ao vivo da **Kick** e faz o emoji `🦀` atravessar a tela da direita para a esquerda girando levemente como um volante — com **1 caranguejo por mensagem** e fila FIFO para múltiplas mensagens.

## Como rodar

```bash
npm install
npm run dev
```

Para produção (usando `@sveltejs/adapter-node`):

```bash
npm run build
node build
```

## Como usar no OBS

1. Adicione uma fonte **Navegador (Browser Source)** no OBS.
2. Coloque a URL:
   ```
   http://localhost:5173/kick/<seu-canal>
   ```
   (ou o seu domínio em produção: `https://seu-dominio.com/kick/<seu-canal>`).
3. Defina largura/altura da cena (ex.: `1920x1080`). O fundo já é 100% transparente.

### Parâmetros opcionais na URL

- `?debug=1` — mostra um painel discreto com status da conexão, contador de `🦀`, botão de teste e últimas 5 mensagens do chat.
- `?demo=1` — dispara 3 caranguejos ao abrir a página.
- `?size=1.3` — ajusta a escala do tamanho do emoji (entre `0.5` e `3`).

Exemplo: `http://localhost:5173/kick/seu-canal?debug=1&demo=1&size=1.2`

## Como funciona por baixo dos panos

A Kick usa **Centrifugo** em tempo real (`wss://realtime.*.platform.kick.com/connection/websocket`) e restringe `CORS` e o header `Origin` no handshake WebSocket. Por isso, a conexão roda no servidor SvelteKit (`src/lib/server/providers/kick.ts`) e envia apenas os eventos filtrados para o overlay via **Server-Sent Events** em `GET /api/kick/[channel]/stream`.

## Adicionando novas plataformas

Implemente a interface `ChatProvider` em `src/lib/server/providers/` (baseando-se em `types.ts`) e exponha a nova rota `/api/<plataforma>/[channel]/stream` e `/<plataforma>/[channel]`.

## Testes e checagens

```bash
node --test src/lib/crab.test.ts
npm run check
npm run build
```
