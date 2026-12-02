# Songless Brasil

Jogo diário de adivinhação de músicas brasileiras, inspirado no [Songless](https://songless.info).

Todo dia (pela data UTC) há uma música secreta, a mesma para todos. Você ouve 1s e tenta acertar o título ou o artista. Cada erro ou pulo libera mais do trecho: 1s → 3s → 6s → 12s.

| Tentativa | Trecho | Pontos |
|-----------|--------|--------|
| 1         | 1s     | 100    |
| 2         | 3s     | 70     |
| 3         | 6s     | 40     |
| 4         | 12s    | 20     |

## Rodando localmente

```bash
npm install
cp .env.example .env.local
# Gere a chave e cole em AUDIO_SECRET no .env.local:
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
npm run dev
```

Sem `AUDIO_SECRET`, as rotas de áudio e de chute respondem erro 500. Em produção (Vercel), cadastre a mesma variável nas Environment Variables. Trocar a chave muda a música do dia.

Abra http://localhost:3000.

## Estrutura

```
app/
  layout.tsx                 # Layout raiz (pt-BR, fonte Geist)
  page.tsx                   # Página inicial
  globals.css                # Tailwind v4
  api/musica-do-dia/route.ts # Escolhe a música do dia e busca o preview no iTunes
components/
  Jogo.tsx                   # Estado do jogo, palpites, pulos, localStorage
  Player.tsx                 # Toca o trecho liberado e pausa no limite
  Resumo.tsx                 # Tela final: capa, artista, pontos, links
data/
  musicas.json               # Lista de músicas
lib/
  jogo.ts                    # Regras: música do dia, pontuação, validação de palpite
  itunes.ts                  # Cliente da iTunes Search API
  tipos.ts                   # Tipos compartilhados
```

## Como funciona

- **Música do dia:** `lib/servidor/catalogo.ts` divide os dias (contados desde 01/12/2026 UTC) em ciclos do tamanho do catálogo. Cada ciclo tem uma ordem embaralhada com `HMAC(AUDIO_SECRET)`: toda música aparece uma vez por ciclo, e a ordem não dá para prever sem a chave.
- **`GET /api/musica-do-dia`:** devolve só `{ data, numeroDia, audioUrl }`. Nada que identifique a música.
- **`GET /api/audio/<token>`:** proxy do preview de 30s da [iTunes Search API](https://itunes.apple.com/search). O token é `HMAC-SHA256(AUDIO_SECRET, data)` em base64url (22 caracteres). Até 6h depois da meia-noite UTC, o token de ontem continua valendo. O header `Range` é repassado para a Apple, então o `<audio>` recebe respostas 206.
- **Palpites:** comparados sem acentos, caixa ou pontuação contra o título, o artista e os `aliases`.
- **Progresso:** salvo no `localStorage` com a chave `songless-br:YYYY-MM-DD`.

## Adicionando músicas

Inclua um item em `data/musicas.json`:

```json
{
  "termoBusca": "Tempo Perdido Legião Urbana",
  "respostaTitulo": "Tempo Perdido",
  "respostaArtista": "Legião Urbana",
  "aliases": ["tempo perdido", "legiao urbana", "legião"]
}
```

Atenção: incluir ou reordenar itens muda a música dos dias seguintes.

## Limitações conhecidas (v1)

- Quem abrir `/api/audio/<token>` numa aba ouve os 30s inteiros do preview, sem passar pelos limites dos trechos.
- O link do Spotify é uma busca, não a faixa exata.
