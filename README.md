<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/marca-escura.svg">
    <img src="docs/marca.svg" alt="Sette" width="280">
  </picture>
</p>

<p align="center">
  <b>Suas metas da semana numa agenda de bolso.</b><br>
  Anote o que quer fazer, risque o que fez e veja as semanas boas se acumulando.
</p>

<p align="center">
  <a href="https://usesette.web.app"><b>usesette.web.app</b></a><br><br>
  <a href="https://github.com/GuilhermeMuri2207/Sette/actions/workflows/deploy.yml"><img src="https://github.com/GuilhermeMuri2207/Sette/actions/workflows/deploy.yml/badge.svg" alt="Testes e deploy"></a>
</p>

<p align="center">
  <img src="docs/telas.png" alt="Telas do Sette: a semana com o placar 6 de 10, as metas do ano e a semana no modo escuro" width="860">
</p>

## O que ele faz

- **A semana num placar.** Metas agrupadas por área, uma régua com os 7 dias e um contador grande de feitas/total. Meta pode ter dia marcado: aparece na régua, num bloco "Pra hoje" e avisa quando atrasa.
- **Semana nova sem retrabalho.** Um toque traz as metas que repetem toda semana e as que ficaram pendentes da anterior.
- **Sequência de semanas boas.** Histórico das últimas semanas e quantas você fechou seguidas com 70% ou mais.
- **Retrospectiva.** No fim de cada mês e do ano, o Sette conta tua história em cards estilo stories: semanas boas, área mais forte, treinos, a meta que mais voltou como pendente. O card final vira imagem pra compartilhar.
- **Metas do ano.** Juntar uma grana, ler 12 livros, correr uma meia maratona: alvo, prazo e quanto falta por mês e por semana.
- **Saúde.** Treinos com meta por semana (academia 3x, futevôlei 3x…), ficha do personal com a carga de cada exercício e a evolução, checklist da dieta e gráfico de peso com alvo. Uma meta do ano pode contar treinos sozinha.
- **Gasto livre.** Um limite semanal opcional, com quanto já foi e quanto ainda dá por dia até domingo.
- **Do seu jeito.** Áreas com nome, cor e ordem que você escolhe, e um onboarding curto no primeiro acesso.
- **Feito pro celular.** Instala na tela inicial como app, abre até sem internet e sincroniza quando a conexão volta. Avisa quando tem versão nova. Tem modo claro e escuro, automático ou escolhido na mão.

<p align="center">
  <img src="docs/mais-telas.png" alt="Onboarding escolhendo áreas, lista de metas por área e a configuração das áreas" width="860">
</p>

## Feito com

React, TypeScript e Vite no front; Firebase Auth (Google), Firestore com cache offline e Hosting no back; service worker com Workbox (vite-plugin-pwa).
Testado com Vitest (lógica) e Playwright (fluxos completos num navegador de celular, com Firebase falso em memória); cada push na `main` roda os testes e só publica se passarem. Tipografia em Bricolage Grotesque e Instrument Sans.

<details>
<summary><b>Rodar localmente</b></summary>

```
npm install
cp .env.example .env.local   # e preencha com a config do seu projeto Firebase
npm run dev
```

Passo a passo do Firebase, publicação e modelo de dados em [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md).
</details>

---

<sub>Feito por <a href="https://github.com/GuilhermeMuri2207">Guilherme Muri</a>. As telas acima usam dados fictícios.</sub>
