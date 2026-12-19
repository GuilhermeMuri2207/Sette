# Desenvolvimento

## Primeira vez

1. **Criar o projeto no Firebase** (console.firebase.google.com) → Adicionar projeto.
2. **Authentication** → Começar → ativar o provedor **Google**.
3. **Firestore Database** → Criar banco → região `southamerica-east1` (São Paulo) → modo produção.
4. **Configurações do projeto → Seus apps → Web (</>)** → registrar o app e copiar a config.
5. Copiar `.env.example` para `.env.local` e colar os valores.
6. No terminal, dentro da pasta:
   ```
   npm install
   npm i -g firebase-tools
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules
   npm run dev
   ```

## Testes

São dois tipos, e os dois rodam no GitHub antes de cada publicação (se algum falhar, não publica):

- **Unidade (Vitest)**, em `src/**/*.test.ts`: as contas que não dependem de tela (retrospectiva,
  números, plural das unidades, migração das áreas, datas). Rodam em ~2 segundos.
- **Ponta a ponta (Playwright)**, em `e2e/*.spec.ts`: abrem o app num navegador de celular e fazem
  os fluxos de verdade (onboarding, áreas, meta com dia, metas do ano, saúde, retrospectiva, tema).
  O app roda com um **Firebase falso em memória** (`e2e/app/firebase/`), então não toca nos teus
  dados, e com o relógio parado em sex 18/dez/2026 10h, pra dar sempre o mesmo resultado.

```
npm test                       # unidade
npx playwright install chromium   # só na primeira vez, baixa o navegador dos testes
npm run test:e2e               # ponta a ponta
npx playwright test --ui       # modo visual: vê cada teste rodando, passo a passo
```

O app de teste também abre no navegador: `npx vite --config e2e/vite.config.ts` e depois
`http://localhost:5199/?demo` (usuária fictícia), `/?novo` (usuário novo) ou `/` (dados antigos).

## Publicar

**Automático:** todo `git push` na `main` dispara o workflow `.github/workflows/deploy.yml`,
que faz `npm ci`, `npm run build` e publica no Hosting. Dá pra acompanhar na aba **Actions** do
repositório, e o botão **Run workflow** publica de novo sem precisar de commit.

**Na mão** (se precisar):

```
npm run build
firebase deploy --only hosting
```

No Windows PowerShell 5.1, rode um comando por linha (ele não aceita `&&`).
As regras do Firestore não são publicadas pelo workflow: quando mudar `firestore.rules`, rode
`firebase deploy --only firestore:rules`.

## Dados (Firestore)

Tudo fica em `usuarios/{uid}/...`, e as regras só deixam cada pessoa ler e escrever a própria pasta.

- `metas`: semana (segunda-feira AAAA-MM-DD), area, texto, feito, obs, origem (`""`, `"recorrente"`, `"pendente"`), criado, dia (AAAA-MM-DD ou null)
- `recorrentes`: area, texto, diaSemana (0 = segunda … 6 = domingo, ou null)
- `anuais`: titulo, area, alvo, atual, prazo, ordem, nota, unidade (vazia = reais), arquivada
- `gastos`: semana, valor, desc, criado
- `config/geral`: limiteSemana, gastoAtivo (sem o campo = ligado), resumoVisto, retrosVistos
- `treinos`: data, tipo, fichaId, cargas (`{ exercicioId: kg }`), criado
- `fichas`: nome, ordem, exercicios (`[{ id, nome, series, reps, carga }]`)
- `dieta/{AAAA-MM-DD}`: itens (`{ itemId: true }`)
- `pesos`: data, kg, criado (um por dia)
- `config/saude`: tipos (`[{ id, nome, meta, cor, usaFicha, arquivado }]`), checklist, pesoAlvo
- `anuais.auto`: `{ tipos: [...] }` quando a meta conta treinos sozinha (o `atual` é calculado)
- `config/areas`: `{ lista: [{ id, nome, cor, arquivada }] }`, na ordem da tela

O campo `area` das coleções guarda o **id** da área. As 5 áreas da primeira versão usam o nome
antigo como id ("Finanças", "Trabalho"...), então renomear muda só o `nome` e backups antigos
continuam valendo. Se o doc de áreas não existir:

- e já houver dados, o app cria as áreas a partir deles (migração da v0.3);
- e não houver nada, a pessoa é nova e cai no onboarding.

## Ícones

Gerados a partir da Bricolage Grotesque convertida em vetor. `public/icone.svg` é a fonte;
`icone-180.png` (iOS) vai sem cantos arredondados e `icone-maskable-512.png` tem margem para a
máscara do Android.
