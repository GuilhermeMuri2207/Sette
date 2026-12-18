# Sette

Metas do ano, checklist da semana, treinos e alimentação num lugar só.
React + Vite + TypeScript + Firebase (Auth, Firestore e Hosting).

## Primeira vez

1. **Criar o projeto no Firebase** (console.firebase.google.com) → Adicionar projeto.
2. **Authentication** → Começar → ativar o provedor **Google**.
3. **Firestore Database** → Criar banco → região `southamerica-east1` (São Paulo) → modo produção.
4. **Configurações do projeto → Seus apps → Web (</>)** → registrar o app e copiar a config.
5. Copiar `.env.example` para `.env.local` e colar os valores.
6. No terminal, dentro da pasta:
   ```
   npm install
   npm i -g firebase-tools   # se ainda não tiver
   firebase login
   firebase use --add        # escolha o projeto novo
   firebase deploy --only firestore:rules
   npm run dev
   ```
7. Entrar com o Google, ir em **Config → Importar dados** e escolher `dados/tapago-dados.json`
   (as metas, recorrentes e metas do ano que estavam no app do Claude).

## Publicar

```
npm run deploy
```

Depois do primeiro deploy, adicione o domínio do Hosting em
**Authentication → Configurações → Domínios autorizados** se ele não estiver lá.

## Dados (Firestore)

Tudo fica em `usuarios/{uid}/...`, e as regras só deixam cada pessoa ler e escrever a própria pasta.

- `metas`: semana (segunda-feira AAAA-MM-DD), area, texto, feito, obs, origem ("", "recorrente", "pendente"), criado
- `recorrentes`: area, texto
- `anuais`: titulo, area, alvo, atual, prazo, ordem, nota, unidade (sem unidade = reais)
- `config/areas`: `{ lista: [{ id, nome, cor, arquivada }] }`, na ordem da tela. O campo `area` das
  coleções acima guarda o **id** da área. As 5 áreas originais usam o nome antigo como id
  ("Finanças", "Saroma"...), então renomear muda só o `nome` e backups antigos continuam valendo.
  Na primeira abertura da v0.3, se o doc não existir e já houver dados, o app cria as áreas sozinho.

## Roteiro

- **v0.1** base, login, Semana, Ano, importação ✅
- v0.2 tela Hoje e controle do gasto diário
- v0.3 Treinos (alimenta o contador do ano)
- v0.4 Alimentação
- v0.5 resumo de segunda lendo do Firebase; aposentar o app antigo
