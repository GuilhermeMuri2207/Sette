/** "1 livro", "3 livros", "1 sessão": tira o plural da unidade quando a quantidade é 1. */
const REGRAS_SINGULAR: [RegExp, string][] = [[/ões$/, 'ão'], [/ns$/, 'm'], [/zes$/, 'z'], [/ais$/, 'al'], [/res$/, 'r'], [/([^sáéíóúâêô])s$/, '$1']]

export const singular = (un: string) => {
  if (un.length < 3) return un // km, kg, h
  const r = REGRAS_SINGULAR.find(([re]) => re.test(un))
  return r ? un.replace(r[0], r[1]) : un
}

export const qtd = (n: number, un: string) => `${n} ${n === 1 ? singular(un) : un}`
