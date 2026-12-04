import { lazy, Suspense, useState } from 'react'
import { api, request } from '../api'
import { speciesLabel, sizeLabel } from '../format'
import { ErrorBox } from './Shared'
import { useLoad } from './model'
import type { User } from './model'
const Legacy = lazy(() => import('../App'))
const load = async (signal: AbortSignal) => {
  const [users, centers, animals] = await Promise.all([
    request<User[]>('/conta/diretorio', { signal }),
    api.listCenters(signal),
    api.animals({}, signal),
  ])
  return { users, centers, animals }
}
const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR')
export default function Admin() {
  const [tab, setTab] = useState('Animais'),
    [term, setTerm] = useState(''),
    [center, setCenter] = useState(''),
    [species, setSpecies] = useState(''),
    [available, setAvailable] = useState(''),
    [role, setRole] = useState('')
  const [version, setVersion] = useState(0),
    result = useLoad(load, version)
  const [legacy, setLegacy] = useState(false)
  const data = result.data
  function browse(id: number) {
    setTab('Animais')
    setTerm('')
    setSpecies('')
    setAvailable('')
    setCenter(String(id))
  }
  function match(s: string) {
    return normalize(s).includes(normalize(term.trim()))
  }
  const animals = data?.animals.filter(
    (p) =>
      match(p.name) &&
      (!center || p.centerId === Number(center)) &&
      (!species || p.species === species) &&
      (!available || p.available === (available === 'sim')),
  )
  const centers = data?.centers.filter((c) => match(c.name))
  const users = data?.users.filter((u) => match(u.name) && (!role || role === u.role))
  if (legacy)
    return (
      <>
        <button
          className="p-outline"
          onClick={() => {
            setLegacy(false)
            setVersion((v) => v + 1)
          }}
        >
          Voltar ao painel geral
        </button>
        <Suspense fallback={<p>Carregando gestão…</p>}>
          <Legacy />
        </Suspense>
      </>
    )
  return (
    <>
      <header className="p-heading">
        <div>
          <p className="p-kicker">Administração</p>
          <h1>Painel geral</h1>
        </div>
        <button className="p-outline" onClick={() => setLegacy(true)}>
          Gestão e relatórios
        </button>
      </header>
      <nav className="p-mode" aria-label="Consulta administrativa">
        {['Animais', 'Abrigos', 'Usuários'].map((t) => (
          <button
            key={t}
            aria-pressed={t === tab}
            onClick={() => {
              setTab(t)
              setTerm('')
            }}
          >
            {t}
          </button>
        ))}
      </nav>
      <div className="p-filters">
        <label>
          Buscar por nome
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder={tab === 'Animais' ? 'Nome do animal' : 'Digite um nome'}
          />
        </label>
        {tab === 'Animais' && (
          <>
            <label>
              Abrigo
              <select aria-label="Abrigo" value={center} onChange={(e) => setCenter(e.target.value)}>
                <option value="">Todos os abrigos</option>
                {data?.centers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Espécie
              <select aria-label="Espécie" value={species} onChange={(e) => setSpecies(e.target.value)}>
                <option value="">Todas</option>
                <option value="Cao">Cachorro</option>
                <option value="Gato">Gato</option>
              </select>
            </label>
            <label>
              Disponibilidade
              <select
                aria-label="Disponibilidade"
                value={available}
                onChange={(e) => setAvailable(e.target.value)}
              >
                <option value="">Todas</option>
                <option value="sim">Disponível</option>
                <option value="nao">Indisponível</option>
              </select>
            </label>
          </>
        )}
        {tab === 'Usuários' && (
          <label>
            Perfil
            <select aria-label="Perfil" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">Todos os perfis</option>
              {['Adotante', 'Abrigo', 'Administrador'].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <ErrorBox text={result.error} retry={() => setVersion((v) => v + 1)} />
      {!data && !result.error && <p role="status">Carregando cadastros…</p>}
      {data && (
        <div className="p-table">
          <table>
            <thead>
              <tr>
                {(tab === 'Animais'
                  ? ['Animal', 'Abrigo responsável', 'Disponibilidade']
                  : tab === 'Abrigos'
                    ? ['Instituição', 'Localidade', 'Acervo']
                    : ['Nome', 'Perfil']
                ).map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tab === 'Animais'
                ? animals?.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <strong>{p.name}</strong>
                        <small>
                          {speciesLabel(p.species)} · {sizeLabel(p.size)}
                        </small>
                      </td>
                      <td>
                        <button className="p-link" onClick={() => browse(p.centerId)}>
                          {p.centerName}
                        </button>
                      </td>
                      <td>{p.available ? 'Disponível' : 'Indisponível'}</td>
                    </tr>
                  ))
                : tab === 'Abrigos'
                  ? centers?.map((c) => (
                      <tr key={c.id}>
                        <td>{c.name}</td>
                        <td>{[c.city, c.neighborhood].filter(Boolean).join(' · ') || 'Não informada'}</td>
                        <td>
                          <button className="p-link" onClick={() => browse(c.id)}>
                            Ver animais
                          </button>
                        </td>
                      </tr>
                    ))
                  : users?.map((u) => (
                      <tr key={u.id}>
                        <td>{u.name}</td>
                        <td>{u.role === 'Abrigo' ? 'Casa de adoção' : u.role}</td>
                      </tr>
                    ))}
            </tbody>
          </table>
          {(tab === 'Animais' ? animals : tab === 'Abrigos' ? centers : users)?.length === 0 && (
            <p className="p-empty">Nenhum cadastro encontrado.</p>
          )}
        </div>
      )}
    </>
  )
}
