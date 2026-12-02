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
npm run dev
```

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

- **Música do dia:** `lib/jogo.ts` conta os dias desde 01/12/2026 (UTC) e usa o resto da divisão pelo tamanho da lista. A data é calculada no servidor.
- **Áudio:** `/api/musica-do-dia` busca o `termoBusca` na [iTunes Search API](https://itunes.apple.com/search) (`country=BR`) e devolve o preview de 30s, a capa em 600x600 e o link da Apple Music. A busca roda no servidor para evitar CORS.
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

- A resposta vem junto com o preview na chamada `/api/musica-do-dia`, então dá para vê-la nas ferramentas do navegador.
- O link do Spotify é uma busca, não a faixa exata.
