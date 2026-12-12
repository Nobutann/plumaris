import { lazy, Suspense, useState } from 'react'
import { request } from './api'
import Auth from './portal/Auth'
import { Brand, ErrorBox, ThemeButton } from './portal/Shared'
import { message, send, useLoad } from './portal/model'
import type { User } from './portal/model'
import { ThemeContext, useThemePreference } from './theme'
import './portal/portal.css'

const Discovery = lazy(() => import('./portal/Discovery'))
const Shelter = lazy(() => import('./portal/Shelter'))
const Admin = lazy(() => import('./portal/Admin'))
const session = async (signal: AbortSignal) =>
  (await request<User | undefined>('/conta', { signal })) ?? null

function SiteFooter() {
  return (
    <footer className="p-footer">
      <span>Plumaris · Adoção de cães e gatos</span>
      <nav aria-label="Sobre o Plumaris">
        <a href="/fotos/creditos.html">Créditos das fotos</a>
        <a href="https://github.com/Nobutann/plumaris">Projeto no GitHub</a>
      </nav>
    </footer>
  )
}

export default function Portal() {
  const theme = useThemePreference()
  return (
    <ThemeContext.Provider value={theme}>
      <Session />
    </ThemeContext.Provider>
  )
}
function Session() {
  const [version, setVersion] = useState(0),
    [local, setLocal] = useState<User | null | undefined>(undefined),
    [error, setError] = useState('')
  const initial = useLoad(asyncSession, version)
  if (local === undefined && !initial.data)
    return (
      <main className="p-wait">
        <Brand />
        {initial.error ? (
          <ErrorBox text={initial.error} retry={() => setVersion((v) => v + 1)} />
        ) : (
          <p role="status">Abrindo o Plumaris…</p>
        )}
      </main>
    )
  const user = local === undefined ? initial.data?.user : local
  if (!user)
    return (
      <div className="p-app">
        <Auth onEnter={setLocal} />
        <SiteFooter />
      </div>
    )
  return (
    <div className="p-app">
      <header className="p-bar">
        <Brand />
        <div>
          <span>{user.name}</span>
          <ThemeButton />
          <button
            className="p-link"
            onClick={async () => {
              try {
                await send('/conta/sair', 'POST')
                setLocal(null)
                setError('')
              } catch (e) {
                setError(message(e))
              }
            }}
          >
            Sair
          </button>
        </div>
      </header>
      <main className="p-main" key={user.id}>
        <ErrorBox text={error} />
        <Suspense fallback={<p role="status">Abrindo sua área…</p>}>
          {user.role === 'Administrador' ? (
            <Admin />
          ) : user.role === 'Abrigo' ? (
              <Shelter name={user.name} />
          ) : (
            <Discovery userId={user.id} />
          )}
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}
async function asyncSession(signal: AbortSignal) {
  return { user: await session(signal) }
}
