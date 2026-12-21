import { deleteUser, reauthenticateWithPopup, type User } from 'firebase/auth'
import { collection, getDocsFromServer, writeBatch } from 'firebase/firestore'
import { db, google } from '../firebase'
import { COLECOES } from './dados'

/** Palavra que a pessoa digita pra liberar o botão de apagar a conta. */
export const PALAVRA_APAGAR = 'APAGAR'

/** Tudo que mora em usuarios/{uid}: as coleções de dados e a pasta config (ajustes, áreas, saúde). */
const PASTAS = [...COLECOES, 'config'] as const

export type EtapaApagar = 'confirmando' | 'apagando-dados' | 'apagando-conta'

/**
 * Apaga todos os dados do usuário e a conta dele no Firebase Auth.
 * 1. Pede login de novo (o Firebase só deixa apagar a conta com login recente). Se a pessoa
 *    fechar o popup, nada é apagado.
 * 2. Apaga os documentos de todas as pastas, em lotes, lendo direto do servidor (não do cache).
 * 3. Apaga a conta. O onAuthStateChanged recebe null e o app volta pro login sozinho.
 */
export async function apagarConta(user: User, etapa: (e: EtapaApagar) => void = () => {}) {
  etapa('confirmando')
  await reauthenticateWithPopup(user, google)

  etapa('apagando-dados')
  for (const pasta of PASTAS) {
    const snap = await getDocsFromServer(collection(db, 'usuarios', user.uid, pasta))
    // Lotes de até 400 (o limite do Firestore é 500 operações por lote)
    for (let i = 0; i < snap.docs.length; i += 400) {
      const lote = writeBatch(db)
      for (const d of snap.docs.slice(i, i + 400)) lote.delete(d.ref)
      await lote.commit()
    }
  }

  etapa('apagando-conta')
  await deleteUser(user)
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('sette-')) localStorage.removeItem(k)
  } catch {
    // Sem acesso ao localStorage (aba anônima etc.): não tem o que limpar
  }
}

/** Mensagem amigável pros erros mais comuns do Firebase ao apagar a conta. */
export function erroApagar(e: unknown): string {
  const code = (e as { code?: string })?.code ?? ''
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request')
    return 'Você fechou a janela do Google. Nada foi apagado.'
  if (code === 'auth/popup-blocked') return 'O navegador bloqueou a janela do Google. Libere os popups e tente de novo. Nada foi apagado.'
  if (code === 'auth/user-mismatch') return 'Você entrou com outra conta do Google. Use a mesma conta do Sette. Nada foi apagado.'
  if (code === 'auth/network-request-failed' || code === 'unavailable')
    return 'Sem internet. Conecte e tente de novo.'
  return 'Não deu pra terminar: ' + ((e as Error)?.message ?? String(e))
}
