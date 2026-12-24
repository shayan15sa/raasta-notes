export interface AccountAuth {
  token: string
  user: { id: string; email: string }
  expiresAt: string
}

export interface AccountWorkspace {
  id: string
  name: string
}

interface AccountSession extends AccountAuth {
  url: string
}

interface CloudAccount {
  session: AccountSession
  workspaces: AccountWorkspace[]
  rejected?: boolean
}

const sessionKey = 'raasta-notes:cloud-account'
let inMemory: CloudAccount | null = null
let useMemory = false

export function readCloudAccount(): CloudAccount | null {
  if (useMemory) return inMemory
  try {
    const value = window.sessionStorage.getItem(sessionKey)
    if (!value) return null
    const account = JSON.parse(value) as CloudAccount
    const session = account?.session
    if (
      !session?.token ||
      !session.url ||
      !session.user?.id ||
      !session.user.email ||
      !Number.isFinite(Date.parse(session.expiresAt)) ||
      !Array.isArray(account.workspaces)
    )
      return null
    return account
  } catch {
    return inMemory
  }
}

export function rejectCloudSession(session: AccountSession): CloudAccount {
  const account = { session, workspaces: [], rejected: true }
  saveCloudAccount(account)
  return account
}

export function saveCloudAccount(account: CloudAccount | null) {
  inMemory = account
  try {
    if (account) window.sessionStorage.setItem(sessionKey, JSON.stringify(account))
    else window.sessionStorage.removeItem(sessionKey)
  } catch {
    // Keep the session available in this tab when browser storage is restricted.
    useMemory = true
  }
}
