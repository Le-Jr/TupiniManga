# TupiniManga

Controle de coleção de mangás, HQs e livros: o que você tem, o que falta, o que está lendo e quanto gastou. Android primeiro, web com os mesmos dados. A especificação está em [docs.md](docs.md).

Expo SDK 55, React Native e TypeScript, com Supabase opcional para conta e sincronização.

## Rodar

Requer Node 22.18+.

```bash
npm install
npm run web        # navegador
npm run check      # tipos, lint e testes
```

Build web: `npm run export:web` e depois `npm run preview` (http://localhost:4173). Para publicar no EAS Hosting: `npm run deploy:web`.

### Android

```bash
npx eas-cli login
npx eas-cli init
npx eas-cli build -p android --profile preview     # APK instalável
```

## Sincronização

Sem configuração o app funciona, com os dados só no aparelho. Para ter conta e nuvem:

1. Crie um projeto em <https://supabase.com>.
2. **SQL Editor → New query**: cole todo o `supabase/schema.sql` e execute.
3. **Authentication → URL Configuration → Redirect URLs**: adicione `tupinimanga://**` e o endereço da versão web, se usar (`http://localhost:8081/**` em desenvolvimento).
4. `cp .env.example .env` e preencha com a *Project URL* e a chave pública (*anon* ou *publishable*). Reinicie com `npx expo start --clear`. Para o APK, cadastre as mesmas variáveis com `npx eas-cli env:create`, porque o `.env` não vai para o build.
5. Login com Google (opcional): **Authentication → Sign In / Providers → Google**, com um cliente OAuth do Google Cloud.

Cada mudança é salva no aparelho e depois enviada; offline, fica na fila. Se dois aparelhos mexem no mesmo volume, vale a edição mais recente. O que foi cadastrado antes do login sobe junto.

## Como as regras funcionam

- **Comprado, recebido e lido são independentes.** Nenhum marca o outro. Presente fica “a caminho” até você marcar como recebido.
- **Tenho** = comprado ou recebido. Registrar a compra de um volume que você tem é bloqueado.
- **Concluída** só é aceita com todos os volumes e a publicação encerrada. Se sair um volume, a coleção volta para “Ativa”.
- **Série aberta** = ativa, ou em avaliação com algum volume, ainda incompleta. Obras curtas não contam. O limite (2) muda em Ajustes.
- **Orçamento** vale do mês em que foi definido em diante; o aviso começa em 80%.
- **Estimativa para completar** usa o preço médio esperado da coleção ou, sem ele, a média do que você pagou.

## Capas

As capas aparecem sozinhas depois que a coleção é criada (dá para desligar em Ajustes). A foto, o link ou o ISBN que você escolher sempre vale mais que a automática.

- **Mangás:** AniList identifica a série e o MangaDex traz uma capa por volume, com preferência para a edição brasileira. Sem resultado lá, vale o Open Library.
- **HQs:** só a arte da série, com o número por cima. A numeração muda de país para país, e uma capa trocada atrapalharia mais do que ajuda.
- **Livros:** Open Library.

Esses serviços recebem apenas título, autor ou ISBN. As capas automáticas ficam guardadas em cada aparelho e não entram no backup.

O MangaDex não atende navegadores diretamente. Na web, a consulta passa por rotas de servidor do próprio app (`app/mangadex`), que funcionam em `npm run web`, em `npm run preview` e no site publicado. O app Android fala direto com o MangaDex.

Volume que falta aparece em preto e branco e ganha cor quando você compra.

## Abertura

A animação toca ao entrar pela página inicial (`src/components/Opening.tsx`). Um toque pula, e quem usa "reduzir movimento" no sistema vai direto ao app. O logo é desenhado em `src/components/Logo.tsx`.

O app já se chamou Changing Library. As chaves de armazenamento e o formato do backup mantêm esse nome para que bibliotecas e backups antigos continuem abrindo.

## Fila

**Nova coleção** procura a obra pelo nome. “Começar depois” põe na fila, que não conta como série aberta; a ordem muda pela seta, e “Começar” tira da fila.

## Lista anual de leitura

A aba **Leitura** guarda o que você quer ler no ano, mês a mês: mangás e HQs volume por volume, e livros. Nada precisa estar na biblioteca.

- **Cada mês é uma pilha** na prateleira do topo; toque para abrir o mês. Livros são os grossos, volumes são os finos. O sol sobe conforme a meta do ano avança.
- **Onde cada leitura aparece:** programada, no mês escolhido; lendo, sempre no mês atual; lida, no mês em que terminou. O que passou do mês sem começar vira aviso, com um botão para trazer para o mês atual.
- **Carimbar marca como lida.** Se for um volume da biblioteca, ele também fica lido lá, e vice-versa. Releituras não mexem no volume.
- **Séries** entram de uma vez ou distribuídas em 1 a 4 volumes por mês.
- **Metas** separadas para livros e para volumes, com o ritmo esperado para a data de hoje.
- **Alterações** registra o que entrou, mudou de mês ou saiu, e as mudanças de meta.

A lista sincroniza e entra no backup junto com o resto, sem mudar o `schema.sql`.

## Estrutura

```
app/                  telas (expo-router)
src/domain/           modelo, regras, gastos, leitura, busca e backup; sem interface
src/data/             armazenamento local, ações, sincronização e Supabase
src/services/         capas e arquivos (.web.ts = versão do navegador)
src/features/         compra, editor de coleção, capas, conta, boas-vindas
src/components/       peças visuais
supabase/schema.sql   tabela, regras de acesso e bucket das fotos
tests/                testes (node --test)
```

Diferença em relação ao docs.md: em vez de uma tabela por entidade, há uma tabela `records` (um registro JSON por coleção, volume, gasto, orçamento ou leitura). É o que permite editar offline e juntar depois.

As fontes em `assets/fonts` são recortes de Reggae One e Zen Kaku Gothic New, e os kanji de `src/theme/kanji.ts` vêm da Dela Gothic One (licença SIL OFL 1.1).
