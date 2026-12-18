const pad = (n: number) => String(n).padStart(2, '0')

/** Data local no formato AAAA-MM-DD (nunca usar toISOString, que é UTC). */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Segunda-feira da semana da data. */
export const segunda = (d: Date) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}

export const somaDias = (s: string, n: number) => {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return ymd(d)
}

export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export const curta = (s: string) => {
  const d = parse(s)
  return `${d.getDate()} ${MESES[d.getMonth()]}`
}

export const semanaAtual = () => ymd(segunda(new Date()))
