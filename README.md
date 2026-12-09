# Songless Brasil

Jogo diário de adivinhação de músicas brasileiras, inspirado no [Songless](https://songless.info).

Todo dia (pela data UTC) há uma música secreta em cada uma das 6 abas (MPB, Sertanejo, Pagode, Pop, Funk e Trap), a mesma para todos. Você ouve 0,5s e tenta acertar o título. Cada erro ou pulo libera mais do trecho: 0,5s → 1s → 2s → 5s → 10s. O trecho sempre começa do início da música.

| Tentativa | Trecho | Pontos |
|-----------|--------|--------|
| 1         | 0,5s   | 100    |
| 2         | 1s     | 80     |
| 3         | 2s     | 60     |
| 4         | 5s     | 40     |
| 5         | 10s    | 20     |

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
  api/musica-do-dia/route.ts # Data, número do desafio e caminho opaco do áudio
  api/audio/[token]/route.ts # Proxy do preview da iTunes (com Range)
  api/chutar/route.ts        # Valida o chute, revela a música, rate limit
  api/busca/route.ts         # Autocomplete: busca na iTunes, com cache e rate limit
components/
  Jogo.tsx                   # Estado do jogo, chutes, pulos, localStorage
  BuscaMusica.tsx            # Autocomplete (dropdown acima do input, teclado e mouse)
  Player.tsx                 # Toca o trecho liberado e pausa no limite
  Resumo.tsx                 # Tela final: capa, artista, pontos, links
data/
  musicas.json               # Catálogo de músicas
lib/
  jogo.ts                    # Regras usadas no cliente: etapas, pontuação, datas
  itunes.ts                  # Cliente da iTunes Search API (só servidor)
  tipos.ts                   # Tipos compartilhados
  servidor/                  # Só servidor: segredo, token, seleção do dia, rate limit
scripts/
  validar-catalogo.ts        # npm run validate:catalogo
  enriquecer-musica.ts       # npm run enrich -- "termo de busca"
```

## Como funciona

- **Categorias:** MPB, Sertanejo, Pagode, Funk, Trap e Pop. Toda música do dia pertence a uma categoria; não existe jogo geral.
- **Sorteio:** cada categoria tem um ciclo do tamanho dela e uma ordem embaralhada com `HMAC` da categoria, do ciclo e da posição. Toda música aparece uma vez por ciclo da sua categoria. As músicas da categoria são ordenadas por id antes do sorteio, então a ordem no JSON não importa.
- **`hashCatalogo`:** `HMAC-SHA256(AUDIO_SECRET, ids da categoria ordenados e separados por vírgula)`, em base64url, 16 caracteres. Muda quando uma música entra ou sai da categoria, e só isso muda a música do dia. Não identifica a música do dia, que não entra no cálculo.
- **`GET /api/musica-do-dia?categoria=MPB`:** devolve só `{ data, numeroDia, audioUrl, hashCatalogo }`. Nada que identifique a música. A categoria é obrigatória e precisa ser exatamente um valor de `CATEGORIAS`. Sem categoria, a resposta é 400 com `{ "erro": "Categoria é obrigatória" }`. Categoria desconhecida dá 400, e categoria sem músicas dá 404.
- **`GET /api/audio/<token>`:** proxy do preview de 30s da [iTunes Search API](https://itunes.apple.com/search). O token é `HMAC-SHA256(AUDIO_SECRET, "data:categoria")` em base64url (22 caracteres). Tokens do antigo jogo geral, sem categoria, dão 404. Até 6h depois da meia-noite UTC, o token de ontem continua valendo. O header `Range` é repassado para a Apple, então o `<audio>` recebe respostas 206.
- **`GET /api/busca?termo=X`:** autocomplete com o acervo da iTunes (`country=BR`, até 15 faixas), não com o catálogo do jogo, para a lista não entregar quais músicas podem cair. Devolve só `{ resultados: [{ titulo, artista }] }`, sem repetir o mesmo par título/artista. Termos com menos de 3 letras devolvem lista vazia. O resultado fica 5 minutos em cache por termo normalizado. Erro ou timeout (8s) da iTunes devolve lista vazia com status 200. Limite de 30 pedidos por IP por minuto.
- **Autocomplete:** a página busca 300ms depois da última tecla e mostra "Buscando..." enquanto espera. As setas ↑↓ e o mouse destacam um item, e Enter ou clique seleciona; o input passa a mostrar "Título – Artista". Também dá para chutar o texto digitado sem selecionar. Input vazio mostra "Selecione ou digite uma música" e não gasta tentativa.
- **`POST /api/chutar`:** recebe `{ palpiteTitulo, palpiteArtista, data? }` e devolve `{ correto, revelar? }`. O servidor aplica `normalizarTitulo` (sem acentos, minúsculas, sem trechos entre parênteses ou colchetes e sem sufixo " - ...") ao palpite, ao título da música do dia e a cada alias. Basta bater com um deles. O artista não conta, e o reveal mostra sempre a versão que tocou. `{ desistir: true }` devolve só `{ revelar }`. O cliente manda esse pedido depois da última tentativa errada ou quando o jogador clica em "Desistir".
- **`categoria` no chute:** campo obrigatório, com as mesmas regras do query param.
- **`data` no chute:** campo opcional que escolhe entre os desafios ainda abertos, ou seja, hoje e ontem nas 6h depois da virada. Qualquer outra data recebe erro 400.
- **Rate limit:** 10 pedidos por IP por minuto em `/api/chutar`. Passando disso, a resposta é 429 com `Retry-After`.
- **Pontos:** calculados no cliente a partir da etapa em que o jogador acertou.
- **Abas:** MPB, Sertanejo, Pagode, Pop, Funk e Trap. A aba fica na URL (`?aba=mpb`, `sertanejo`, `pagode`, `pop`, `funk`, `trap`), então F5 e o botão voltar mantêm a aba. Sem `?aba=`, abre MPB. Um slug desconhecido, como os antigos `top-hits` e `rock-nacional`, é trocado por `?aba=mpb`. Categoria sem músicas mostra "Em breve".
- **Progresso:** salvo no `localStorage` com a chave `songless-br:v4:<slug>:YYYY-MM-DD`, um por categoria. A chave só é criada na primeira jogada. Ao carregar a página, todas as chaves `songless-br:v2:` e `songless-br:v3:` são apagadas sem migração, porque a música do dia pode ter mudado entre as versões. O progresso é descartado automaticamente quando o catálogo de uma categoria muda, via `hashCatalogo`: o valor salvo guarda o hash da época, e um progresso com hash diferente do atual (ou sem hash) é ignorado.
- **Ranking:** Top 10 por categoria e por dia, num Sorted Set do Upstash Redis (o antigo Vercel KV) com a chave `ranking:<categoria>:<data>`. Como a data entra na chave, o ranking zera à meia-noite UTC; cada chave expira em 8 dias.
  - `POST /api/ranking` recebe `{ nome, pontos, categoria, data }` e devolve `{ sucesso: true }`. O apelido tem até 20 caracteres. Os pontos vêm do cliente (v1) e só passam se forem um valor possível da escada (0, 20, 40, 60, 80 ou 100). A data precisa ser um desafio ainda aberto. Cada IP entra uma vez por categoria e dia (409 na repetição, com o IP guardado só como HMAC), e há um limite de 5 envios por IP por minuto. Um campo-isca invisível descarta robôs que preenchem tudo.
  - `GET /api/ranking?categoria=X[&data=Y]` devolve `[{ nome, pontos, posicao }]`, do maior para o menor; sem data, usa hoje. No empate, quem enviou primeiro fica na frente.
  - Sem `KV_REST_API_URL` e `KV_REST_API_TOKEN` (ou `UPSTASH_REDIS_REST_URL`/`TOKEN`), as duas rotas respondem 503 e o jogo segue funcionando.
  - No fim do jogo, o Resumo pede o apelido; depois de salvar, o envio fica lembrado em `songless-br:ranking:<slug>:<data>`. O painel fica fixo à direita em telas a partir de 1024px e num accordion "Ver Ranking" abaixo do jogo no celular. Ele recarrega ao trocar de aba, a cada 30s e logo depois de um envio.

## Adicionando músicas

1. Rode `npm run enrich -- "tempo perdido legiao urbana"`. O script mostra os 3 primeiros resultados da iTunes e imprime um item pronto para colar. A categoria vem do gênero da iTunes: Bossa Nova, Forró, MPB e Brazilian viram MPB; Samba e Pagode viram Pagode; Sertanejo, Baile Funk (Funk), Hip-Hop/Rap (Trap) e Pop têm categoria própria; o resto, inclusive Rock, vira Pop com aviso de revisão. Ele avisa quando um resultado não tem preview (essa música não pode entrar), quando a categoria precisa de revisão (Hip-Hop/Rap e gêneros sem mapeamento), quando o título tem "(Ao Vivo)" ou parecido e quando o id já existe.
2. Revise o item, preencha `aliases` e cole em `data/musicas.json`.
3. Rode `npm run validate:catalogo`. Ele sai com código 1 e mostra `arquivo:linha [id] motivo` para cada problema: id repetido, id fora do formato, categoria inexistente, campo vazio ou `aliases` inválido.

Formato de cada item:

```json
{
  "id": "tempo-perdido-legiao-urbana",
  "termoBusca": "Tempo Perdido Legião Urbana",
  "respostaTitulo": "Tempo Perdido",
  "respostaArtista": "Legião Urbana",
  "categoria": "MPB",
  "aliases": ["tempo perdido", "legiao urbana", "legião"]
}
```

- `id`: título e artista sem acentos, separados por hífen. Depois de publicado, nunca muda. Outra versão da mesma música ganha um sufixo descritivo: `tempo-perdido-legiao-urbana-ao-vivo-1994`.
- `categoria`: `MPB`, `Sertanejo`, `Pagode`, `Funk`, `Trap` ou `Pop`.
- `aliases`: títulos alternativos aceitos como acerto, como `"the girl from ipanema"`. Nome de artista em `aliases` não tem efeito, porque o chute compara só o título.

Atenção: incluir ou remover uma música muda a música do dia da categoria dela, já a partir do dia do deploy. O progresso de quem já jogou essa categoria no dia é descartado sozinho (veja `hashCatalogo`). Reordenar itens ou editar título, artista, aliases e `termoBusca` não muda a música do dia.

## Limitações conhecidas (v1)

- Quem abrir `/api/audio/<token>` numa aba ouve os 30s inteiros do preview, sem passar pelos limites dos trechos.
- O link do Spotify é uma busca, não a faixa exata.
- A iTunes tem um limite não oficial de cerca de 20 pedidos por minuto por IP, e todas as buscas saem do IP do servidor. O cache de 5 minutos ajuda só com termos repetidos.
- O rate limit e o cache ficam em memória: vale por instância e zera em cold start. Ele só atrasa quem tenta todas as músicas, não impede.
- O limite de tentativas por dia é controlado pelo cliente. Qualquer um pode chamar `/api/chutar` direto ou pedir `desistir`.
- O IP vem de `x-forwarded-for`, que a Vercel preenche. Fora da Vercel, o cliente consegue forjar esse header.
- Os pontos do ranking vêm do cliente. Qualquer um pode chamar `POST /api/ranking` com 100 pontos sem jogar; a validação no servidor fica para a v2. A trava por IP também deixa de fora quem divide a rede (mesmo Wi-Fi ou operadora com IP compartilhado) e deixa passar quem troca de IP.
