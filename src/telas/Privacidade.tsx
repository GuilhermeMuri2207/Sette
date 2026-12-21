import { CONTATO, NOME_APP, PRIVACIDADE_ATUALIZADA } from '../lib/app'

/** Volta pra onde a pessoa estava; se abriu o link direto, cai no começo do app. */
function voltar() {
  if (history.length > 1) history.back()
  else location.hash = ''
}

/** Política de privacidade. Abre em #privacidade, com ou sem login. */
export function Privacidade() {
  return (
    <>
      <header className="topo">
        <div className="largura">
          <button className="voltar" onClick={voltar}>← Voltar</button>
          <h1 className="titulo">Privacidade</h1>
          <p>O que o {NOME_APP} guarda, onde fica e como apagar. Atualizada em {PRIVACIDADE_ATUALIZADA}.</p>
        </div>
      </header>
      <main className="largura conteudo privacidade">
        <section>
          <h2>Em uma frase</h2>
          <p>
            Seus dados servem só pra fazer o {NOME_APP} funcionar pra você: ninguém mais vê, não tem anúncio, não tem
            venda de dados e você pode apagar tudo quando quiser.
          </p>
        </section>

        <section>
          <h2>Quem cuida do {NOME_APP}</h2>
          <p>
            O {NOME_APP} é um projeto independente de Guilherme Muri, desenvolvedor no Rio de Janeiro. Dúvidas ou pedidos
            sobre seus dados: <a href={'mailto:' + CONTATO}>{CONTATO}</a>.
          </p>
        </section>

        <section>
          <h2>O que fica guardado</h2>
          <ul>
            <li><b>Da sua conta Google:</b> nome, e-mail e foto, só pra identificar você e mostrar na tela de ajustes.
              A senha do Google nunca passa pelo {NOME_APP}.</li>
            <li><b>O que você escreve:</b> metas da semana, metas recorrentes, metas do ano, áreas, gastos e o limite
              de gasto livre.</li>
            <li><b>Saúde, se você usar essa aba:</b> treinos, fichas com exercícios e cargas, checklist da dieta e peso.
              Pela LGPD, isso é dado sensível. Ele só é guardado porque você mesmo registra, e só serve pra mostrar
              seu progresso.</li>
            <li><b>No seu aparelho:</b> uma cópia dos dados pra abrir rápido e funcionar sem internet, e o tema que você
              escolheu.</li>
          </ul>
          <p>O {NOME_APP} não usa ferramenta de análise, rastreamento nem cookies de propaganda.</p>
        </section>

        <section>
          <h2>Onde fica e quem vê</h2>
          <p>
            Os dados ficam no Firebase, serviço do Google, protegidos por regras que deixam cada pessoa ler e gravar
            só os próprios dados. Nenhum outro usuário consegue ver nada seu. Como responsável técnico pelo projeto, o
            desenvolvedor tem acesso administrativo ao banco, mas não abre seus dados, a não ser que você peça ajuda
            com um problema, e nunca vende ou compartilha nada. O Google, como fornecedor da infraestrutura, segue a
            própria política de privacidade.
          </p>
        </section>

        <section>
          <h2>Seus direitos</h2>
          <ul>
            <li><b>Ver e levar seus dados:</b> em Config → Backup, baixe tudo num arquivo.</li>
            <li><b>Corrigir:</b> edite direto no app.</li>
            <li><b>Apagar:</b> em Config → Apagar minha conta, tudo some na hora: dados e conta. Sem volta.</li>
            <li><b>Qualquer outra coisa:</b> escreva pra <a href={'mailto:' + CONTATO}>{CONTATO}</a>.</li>
          </ul>
        </section>

        <section>
          <h2>Mudanças</h2>
          <p>Se esta política mudar, a data lá em cima muda junto. Mudança grande é avisada dentro do app.</p>
        </section>
      </main>
    </>
  )
}
