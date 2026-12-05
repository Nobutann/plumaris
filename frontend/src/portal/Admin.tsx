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
const columns = {
  Animais: ['Animal', 'Abrigo responsável', 'Disponibilidade'],
  Abrigos: ['Instituição', 'Localidade', 'Acervo'],
  Usuários: ['Nome', 'Perfil'],
}
export default function Admin() {
  const [tab, setTab] = useState<keyof typeof columns>('Animais'),
    [term, setTerm] = useState(''),
    [center, setCenter] = useState(''),
    [species, setSpecies] = useState(''),
    [available, setAvailable] = useState(''),
    [role, setRole] = useState('')
  const [version, setVersion] = useState(0),
    result = useLoad(load, version)
  const [legacy, setLegacy] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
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
  const results = tab === 'Animais' ? animals : tab === 'Abrigos' ? centers : users
  const total = tab === 'Animais' ? data?.animals.length : tab === 'Abrigos' ? data?.centers.length : data?.users.length
  const availableCount = animals?.filter((p) => p.available).length ?? 0
  const filtered = term || (tab === 'Animais' && (center || species || available)) || (tab === 'Usuários' && role)
  const activeFilters = (tab === 'Animais' ? [center, species, available] : [role]).filter(Boolean).length
  const headings = columns[tab]
  function clearFilters() {
    setTerm('')
    if (tab === 'Animais') {
      setCenter('')
      setSpecies('')
      setAvailable('')
    }
    if (tab === 'Usuários') setRole('')
  }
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
        {(['Animais', 'Abrigos', 'Usuários'] as const).map((t) => (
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
      <div className="p-filters p-directory-filters">
        <label>
          Buscar por nome
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder={tab === 'Animais' ? 'Nome do animal' : 'Digite um nome'}
          />
        </label>
        {tab !== 'Abrigos' && (
          <button
            className="p-outline p-filter-toggle"
            aria-expanded={filtersOpen}
            aria-controls="directory-filters"
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            Filtros{activeFilters > 0 ? ' (' + activeFilters + ')' : ''}
          </button>
        )}
        <div id="directory-filters" className="p-filter-fields" data-open={filtersOpen}>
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
      </div>
      <ErrorBox text={result.error} retry={() => setVersion((v) => v + 1)} />
      {!data && !result.error && <p role="status">Carregando cadastros…</p>}
      {data && results && (
        <section className="p-directory" aria-label={'Consulta de ' + tab.toLowerCase()}>
          <header className="p-directory-head">
            <h2>{tab}</h2>
            <p role="status">{results.length.toLocaleString('pt-BR')} de {total?.toLocaleString('pt-BR')} registros</p>
            {filtered && <button className="p-link" onClick={clearFilters}>Limpar filtros</button>}
          </header>
          {tab === 'Animais' && results.length > 0 && (
            <div className="p-directory-mix">
              <div aria-hidden="true" className="p-mix-track">
                <span style={{ width: (100 * availableCount / results.length) + '%' }} />
              </div>
              <span>{availableCount.toLocaleString('pt-BR')} disponíveis</span>
              <span>{(results.length - availableCount).toLocaleString('pt-BR')} indisponíveis</span>
            </div>
          )}
          <div className="p-table">
            <table>
              <caption className="sr-only">{tab} no diretório</caption>
              <thead>
                <tr>
                  {headings.map((h) => (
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
                        <th scope="row">
                          <strong>{p.name}</strong>
                          <small>
                            {speciesLabel(p.species)} · {sizeLabel(p.size)}
                          </small>
                        </th>
                        <td data-label={headings[1]}>
                          <button className="p-link" onClick={() => browse(p.centerId)}>
                            {p.centerName}
                          </button>
                        </td>
                        <td data-label={headings[2]}><span className={'p-availability ' + (p.available ? 'is-available' : '')}>{p.available ? 'Disponível' : 'Indisponível'}</span></td>
                      </tr>
                    ))
                  : tab === 'Abrigos'
                    ? centers?.map((c) => (
                        <tr key={c.id}>
                          <th scope="row">{c.name}</th>
                          <td data-label={headings[1]}>{[c.city, c.neighborhood].filter(Boolean).join(' · ') || 'Não informada'}</td>
                          <td data-label={headings[2]}>
                            <button className="p-link" onClick={() => browse(c.id)}>
                              Ver animais
                            </button>
                          </td>
                        </tr>
                      ))
                    : users?.map((u) => (
                        <tr key={u.id}>
                          <th scope="row">{u.name}</th>
                          <td data-label={headings[1]}>{u.role === 'Abrigo' ? 'Casa de adoção' : u.role}</td>
                        </tr>
                      ))}
              </tbody>
            </table>
            {results.length === 0 && (
              <p className="p-empty">Nenhum cadastro encontrado.</p>
            )}
          </div>
        </section>
      )}
    </>
  )
}
