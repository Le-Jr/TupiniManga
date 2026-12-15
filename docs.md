# Changing Library — App Mobile de Controle de Coleção

## Visão geral

O **Changing Library** é um app mobile para controle de coleção de mangás, HQs e livros, com foco em:

- organizar coleções abertas;
- controlar volumes adquiridos, lidos e faltantes;
- evitar compras impulsivas ou duplicadas;
- acompanhar gastos;
- visualizar rapidamente as **capas** dos volumes;
- funcionar bem no **celular**, com **sincronização** entre dispositivos.

A proposta visual deve seguir uma estética **nipônica / japonesa**, com identidade inspirada em livrarias de mangá, papel washi, tipografia elegante e interface limpa.

---

# Objetivo principal

Criar um app pessoal de biblioteca/coleção que permita ao usuário:

1. saber **o que já tem**;
2. saber **o que falta** em cada coleção;
3. saber **o que está lendo**;
4. saber **quanto já gastou**;
5. evitar abrir muitas coleções ao mesmo tempo;
6. visualizar tudo de forma rápida no celular.

---

# Problema que o app resolve

Hoje o controle da coleção está ficando confuso porque:

- existem várias coleções em estados diferentes;
- alguns volumes são comprados por impulso;
- presentes / listas / compras próprias se misturam;
- falta uma forma rápida de bater o olho nas capas e identificar o volume;
- o usuário quer controlar melhor o **ritmo das coleções** e o **gasto mensal**.

Exemplo real do problema:
- compra impulsiva de **Death Note vol. 3** na banca;
- múltiplas coleções abertas ao mesmo tempo;
- dificuldade para lembrar o que já foi comprado, lido ou apenas desejado.

---

# Plataforma ideal

## Prioridade
- **App mobile** (Android em primeiro lugar)
- Interface adaptada para uso no celular
- **Sincronização em nuvem**

## Secundário
- versão web opcional para gerenciamento mais amplo.

---

# Direção visual / estilo

## Estética desejada
Um estilo **nipônico elegante**, não caricatural.

### Referências de atmosfera:
- papel japonês / washi;
- tons de creme, vermelho escuro, preto, cinza grafite;
- detalhes em dourado ou vermelho queimado;
- elementos sutis inspirados em:
  - selos japoneses,
  - divisórias shoji,
  - capas de mangá,
  - bibliotecas minimalistas.

## Paleta sugerida
- Fundo claro: `#F7F1E8`
- Vermelho escuro: `#8B1E2D`
- Preto suave: `#1E1E1E`
- Cinza papel: `#D9D2C5`
- Dourado discreto: `#B89B5E`
- Verde musgo opcional: `#5F6B4D`

## Tipografia
- títulos com aparência elegante / editorial;
- corpo limpo e legível;
- boa leitura no celular.

## Sensação geral
- organizado,
- contemplativo,
- agradável de usar,
- com “cara de biblioteca pessoal de mangás”.

---

# Funcionalidades principais (MVP)

## 1. Cadastro de coleções
O usuário pode cadastrar coleções como:

- Astro Boy
- Sanctuary
- Dororo
- Death Note
- Absolute Batman
- Nausicaä
- Evangelion
- Pluto
- Monster
- Lost Canvas
- Vinland Saga

### Campos da coleção
- nome
- tipo: mangá / HQ / livro
- total de volumes
- status da coleção:
  - ativa
  - em avaliação
  - pausada
  - futura
  - concluída
- prioridade:
  - principal
  - secundária
  - baixa
- observações

---

## 2. Controle por volume
Cada coleção deve permitir gerenciar os volumes individualmente.

### Status de cada volume
- não comprado
- desejado
- comprado
- recebido
- lido
- emprestado

### Campos por volume
- número do volume
- capa (imagem)
- preço pago
- data de compra
- local da compra
- observação
- checkbox “lido”
- checkbox “recebido”

---

## 3. Capas dos mangás / HQs
Esse é um ponto importante.

O app deve mostrar **a capa de cada volume**, para o usuário:

- bater o olho e reconhecer rapidamente;
- saber exatamente qual volume é;
- evitar compras duplicadas;
- pesquisar visualmente.

## Requisitos das capas
- thumbnail da capa por volume;
- zoom ao tocar;
- busca por coleção com imagens;
- grid de volumes com capas;
- fallback com placeholder se não houver imagem.

## Fontes possíveis para as capas
- API de livros/mangás, quando disponível;
- ISBN search;
- upload manual da capa;
- busca automática por imagem da edição;
- cache local das imagens.

---

## 4. Busca rápida
Barra de busca para pesquisar por:

- nome da coleção;
- número do volume;
- autor;
- editora;
- status.

Exemplo:
- “Death Note”
- “vol 3”
- “Tezuka”
- “Sanctuary”

---

## 5. Controle de gasto
Tela com acompanhamento de gastos.

### Métricas
- total gasto no mês;
- total gasto no ano;
- total gasto por coleção;
- média por volume;
- quanto falta para completar cada coleção (estimativa).

### Regras úteis
- definir **orçamento mensal**
- alertar quando passar do limite
- mostrar gasto por categoria:
  - mangás
  - HQs
  - livros
  - extras / caderno / materiais

---

## 6. Dashboard inicial
Tela principal resumida, ideal para o celular.

### Cards sugeridos
- **Coleção principal ativa**
- **Coleções em avaliação**
- **Volumes para comprar**
- **Últimas compras**
- **Gasto do mês**
- **Leituras em andamento**
- **Aviso de coleções abertas**

---

## 7. Organização por prioridade
O app deve ajudar o usuário a manter disciplina.

### Exemplo de lógica
- 1 coleção principal ativa
- 1 coleção secundária
- 1 ou mais coleções futuras na fila
- obras únicas / fechadas não entram como “coleção longa”

### Objetivo
Evitar abrir muitas séries ao mesmo tempo.

---

## 8. Lista de compras inteligente
Gerar automaticamente uma lista de próximos volumes.

### Exemplo:
**Astro Boy**
- volumes faltando: 5, 6, 7, 8, 9

**Death Note**
- já possui: vol. 3
- faltando: 1, 2, 4, 5, 6, etc.

### Recursos
- ordenar por prioridade;
- ocultar séries pausadas;
- marcar presente / compra futura;
- marcar “não comprar agora”.

---

## 9. Alertas úteis
Notificações ou avisos internos como:

- “Você já possui esse volume”
- “Este volume ainda não foi lido”
- “Essa coleção está pausada”
- “Você já abriu 3 coleções novas”
- “Orçamento do mês quase no limite”

---

## 10. Sincronização
Essencial.

### Requisitos
- login por e-mail / Google
- dados sincronizados em nuvem
- acesso no celular e, futuramente, web
- backup automático
- restauração da biblioteca

### Ideal
- sincronização em tempo real
- dados persistidos por usuário

---

# Telas principais

## 1. Tela inicial
- resumo da biblioteca
- cards de prioridade
- progresso da coleção principal
- últimas compras

## 2. Biblioteca
- lista/grid de coleções
- filtro por tipo e status
- exibição com capa da coleção

## 3. Página da coleção
- capa / banner
- progresso
- status
- lista de volumes
- capas de cada volume
- gasto total da coleção

## 4. Página do volume
- capa ampliada
- status
- preço
- data
- observações
- botão “marcar como lido”

## 5. Lista de compras
- volumes faltantes
- ordenação por prioridade
- estimativa de custo

## 6. Gastos
- gráfico mensal
- gasto por coleção
- orçamento

## 7. Configurações
- backup / exportação
- importação
- tema
- preferências de notificação

---

# Dados iniciais do usuário (exemplo de seed)

## Coleções já mencionadas
- Astro Boy
- Sanctuary
- Dororo
- Death Note
- Absolute Batman
- Lost Canvas
- Nausicaä
- Evangelion
- Pluto
- Monster
- Vinland Saga

## Estado inicial sugerido

### Astro Boy
- status: principal
- volumes adquiridos: 1, 2, 3, 4
- faltando: 5, 6, 7, 8, 9

### Death Note
- volume adquirido: 3
- compra impulsiva registrada

### Sanctuary
- status: em avaliação
- volume 1 desejado / comprado conforme atualização

### Dororo
- coleção curta
- objetivo: completar

### Absolute Batman
- coleção em andamento
- volumes conhecidos: 1, 3, 4, 5, 6
- faltando: 2 e 7

### Lost Canvas
- status: pausada

### Pluto / Monster
- status: futura / fila

### Evangelion / Nausicaä
- status: baixa prioridade / avaliação futura

---

# Regras de negócio importantes

## Regra 1
Presentes e itens da lista **não devem ser marcados como “recebidos” automaticamente**.

## Regra 2
Uma coleção só deve ser considerada “concluída” quando:
- todos os volumes forem adquiridos;
- e, idealmente, todos estiverem lidos.

## Regra 3
O app deve diferenciar:
- comprado
- recebido
- lido
- desejado

## Regra 4
Se o usuário tentar marcar compra de um volume já adquirido, o app deve avisar.

## Regra 5
O app deve permitir registrar compras impulsivas sem quebrar a organização.

---

# Funcionalidades futuras

## Fase 2
- leitura por capítulos / progresso %
- scanner de código de barras / ISBN
- busca automática por capa
- integração com APIs externas
- gráfico de coleções abertas
- metas mensais de leitura
- widget mobile

## Fase 3
- comparação entre gasto planejado e gasto real
- recomendações com base na biblioteca
- ranking de prioridades
- modo “não abrir nova coleção”
- tela de wishlist separada da biblioteca principal

---

# Stack sugerida

## Para app mobile com sincronização
### Opção 1 — Flutter
- Android e iOS com uma base só
- ótimo para app mobile
- UI customizável
- bom para design estilizado

### Opção 2 — React Native
- bom para mobile
- fácil integrar com backend
- ótimo ecossistema

## Backend / sincronização
### Melhor opção prática
- **Supabase**
  - autenticação
  - banco
  - storage para capas
  - sincronização simples

### Alternativa
- Firebase

---

# Estrutura de dados sugerida

## Tabela: users
- id
- name
- email

## Tabela: collections
- id
- user_id
- title
- type
- total_volumes
- status
- priority
- notes
- cover_image

## Tabela: volumes
- id
- collection_id
- volume_number
- title
- status
- purchased
- received
- read
- price_paid
- purchase_date
- purchase_place
- cover_image
- notes

## Tabela: budgets
- id
- user_id
- month
- limit_value
- spent_value

---

# Resultado esperado

Um app que permita ao usuário:

- olhar rapidamente sua coleção no celular;
- ver as capas dos volumes;
- saber o que já tem;
- saber o que falta;
- controlar gastos;
- priorizar coleções;
- evitar compras duplicadas ou desorganizadas;
- manter uma biblioteca pessoal bonita, funcional e coerente com o projeto de vida.

---

# Resumo curto

## Nome provisório
**Changing Library**

## Conceito
App mobile de controle de coleção de mangás, HQs e livros, com visual nipônico, foco em capas, controle financeiro e sincronização em nuvem.

## Diferenciais
- visual japonês elegante;
- foco em coleções e volumes;
- capas visíveis em grid;
- controle de gastos;
- sincronização mobile;
- pensado para evitar abrir coleções demais.

---
