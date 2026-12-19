import { vi } from 'vitest'

// Os módulos importam o Firebase, mas os testes de unidade não usam a rede
vi.mock('../src/firebase', () => ({ db: {}, auth: { currentUser: null }, google: {}, configurado: false, app: {} }))
