import { useEffect, useRef, useState } from 'react'
import { request } from '../api'
import { normalizeSearch, sizeLabel, speciesLabel } from '../format'
import type { Species } from '../types'
import { age, loadBreeds, message, send, useLoad } from './model'
import type { Pet } from './model'
import { ErrorBox, Modal, PetPhoto } from './Shared'
import { PhotoZoom } from '../components/PhotoZoom'

async function prepare(file: File) {
  const bitmap = await createImageBitmap(file)
  try {
    const ratio = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('O navegador não conseguiu preparar a foto.')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.83)
  } finally {
    bitmap.close()
  }
}
function Intake({ saved, close }: { saved: () => void; close: () => void }) {
  const [species, setSpecies] = useState<Species>('Cao'),
    [breed, setBreed] = useState('')
  const [photos, setPhotos] = useState<string[]>([]),
    [preparing, setPreparing] = useState(false),
    [saving, setSaving] = useState(false),
    [error, setError] = useState('')
  const [retry, setRetry] = useState(0),
    breeds = useLoad(loadBreeds, retry)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  async function add(files: FileList | null) {
    if (!files?.length) return
    if (files.length + photos.length > 4) {
      setError('Escolha até quatro fotos por animal.')
      return
    }
    setPreparing(true)
    setError('')
    try {
      const prepared: string[] = []
      for (const file of Array.from(files)) prepared.push(await prepare(file))
      if (alive.current) setPhotos((prev) => [...prev, ...prepared])
    } catch {
      setError('Não foi possível abrir a foto. Tente uma imagem JPEG, PNG ou WebP.')
    } finally {
      if (alive.current) setPreparing(false)
    }
  }
  return (
    <Modal
      title="Cadastrar animal"
      onClose={() => {
        if (!saving) close()
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (saving || preparing) return
          if (!photos.length) {
            setError('Escolha pelo menos uma foto.')
            return
          }
          const form = new FormData(e.currentTarget)
          setSaving(true)
          setError('')
          try {
            await send('/abrigo/animais', 'POST', {
              name: form.get('nome'),
              species,
              breedId: Number(breed) || null,
              birthDate: form.get('nascimento') || null,
              size: form.get('porte'),
              weight: form.get('peso') ? Number(form.get('peso')) : null,
              description: form.get('descricao'),
              available: form.get('disponivel') === 'on',
              photos: photos.map((p) => p.split(',')[1]),
            })
            saved()
          } catch (e) {
            setError(message(e))
          } finally {
            setSaving(false)
          }
        }}
      >
        <fieldset className="p-fieldset">
          <legend>Fotos do animal</legend>
          <div className="p-uploads">
            {photos.map((p, i) => (
              <div key={i}>
                <PhotoZoom
                  name="animal em cadastro"
                  index={i}
                  count={photos.length}
                  renderPhoto={(n) => (
                    <img src={photos[n]} alt={'Foto ' + (n + 1) + ' do animal em cadastro'} />
                  )}
                >
                  <img width="110" height="100" src={p} alt={'Prévia da foto ' + (i + 1)} />
                </PhotoZoom>
                <button
                  type="button"
                  onClick={() => setPhotos(photos.filter((_, j) => j !== i))}
                  aria-label={'Remover foto ' + (i + 1)}
                >
                  Remover
                </button>
              </div>
            ))}
          </div>
          <div className="p-pickers">
            <label>
              Escolher fotos
              <input
                type="file"
                multiple
                accept="image/*"
                disabled={preparing || saving}
                onChange={(e) => {
                  void add(e.target.files)
                  e.target.value = ''
                }}
              />
            </label>
            <label>
              Tirar foto
              <input
                type="file"
                accept="image/*"
                capture="environment"
                disabled={preparing || saving}
                onChange={(e) => {
                  void add(e.target.files)
                  e.target.value = ''
                }}
              />
            </label>
          </div>
          <p className="p-hint" role="status">
            {preparing ? 'Preparando foto…' : 'Até 4 fotos. A primeira será a capa.'}
          </p>
        </fieldset>
        <label>
          Nome do animal
          <input name="nome" maxLength={100} required />
        </label>
        <div className="p-fields">
          <label>
            Espécie
            <select
              aria-label="Espécie"
              value={species}
              onChange={(e) => {
                setSpecies(e.target.value as Species)
                setBreed('')
              }}
            >
              <option value="Cao">Cachorro</option>
              <option value="Gato">Gato</option>
            </select>
          </label>
          <label>
            Raça
            <select aria-label="Raça" value={breed} onChange={(e) => setBreed(e.target.value)}>
              <option value="">Raça não informada</option>
              {breeds.data
                ?.filter((b) => b.species === species)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Data de nascimento aproximada
            <input type="date" name="nascimento" max={new Date().toLocaleDateString('en-CA')} />
          </label>
          <label>
            Porte
            <select aria-label="Porte" name="porte" required defaultValue="">
              <option value="" disabled>
                Selecione
              </option>
              <option>Pequeno</option>
              <option value="Medio">Médio</option>
              <option>Grande</option>
            </select>
          </label>
          <label>
            Peso em kg (opcional)
            <input type="number" name="peso" min="0.01" max="9999.99" step=".01" inputMode="decimal" />
          </label>
        </div>
        <label>
          Sobre o animal
          <textarea name="descricao" rows={3} maxLength={2500} required />
        </label>
        <label className="p-check">
          <input type="checkbox" defaultChecked name="disponivel" /> Disponível para adoção
        </label>
        <ErrorBox text={breeds.error} retry={() => setRetry((v) => v + 1)} />
        <ErrorBox text={error} />
        <button className="p-primary p-full" disabled={preparing || saving}>
          {saving ? 'Salvando animal e fotos…' : 'Salvar animal'}
        </button>
      </form>
    </Modal>
  )
}
const mine = (signal: AbortSignal) => request<Pet[]>('/abrigo/animais', { signal })
const ownContact = (signal: AbortSignal) => request<{ phone: string | null }>('/abrigo/contato', { signal })
export default function Shelter({ name }: { name: string }) {
  const [version, setVersion] = useState(0),
    [adding, setAdding] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState<number | null>(null),
    [notice, setNotice] = useState('')
  const result = useLoad(mine, version)
  const contact = useLoad(ownContact, version)
  const [editing, setEditing] = useState(false),
    [updating, setUpdating] = useState(false)
  const [search, setSearch] = useState('')
  const [availability, setAvailability] = useState('')
  const query = normalizeSearch(search.trim())
  const matched = result.data?.filter((pet) =>
    normalizeSearch(pet.name).includes(query) &&
    (!availability || pet.available === (availability === 'available')),
  )
  return (
    <>
      <header className="p-heading">
        <div>
          <h1>Meus animais</h1>
          <p className="p-shelter-name">{name}</p>
        </div>
        <button className="p-primary" onClick={() => setAdding(true)}>
          Cadastrar animal
        </button>
      </header>
      {contact.data && (
        <div className="p-contact-setting">
          <p><strong>Contato para adoção</strong><br />
            {contact.data.phone || 'Sem telefone cadastrado'}
          </p>
          <button
            className="p-link"
            onClick={() => {
              setError('')
              setEditing(true)
            }}
          >
            {contact.data.phone ? 'Editar telefone' : 'Cadastrar telefone'}
          </button>
        </div>
      )}
      <p className="p-notice" role="status">
        {notice}
      </p>
      <ErrorBox
        text={result.error || contact.error || (editing ? '' : error)}
        retry={() => {
          setError('')
          setVersion((v) => v + 1)
        }}
      />
      {result.data?.length === 0 && (
        <div className="p-empty">
          <h2>Seu primeiro animal</h2>
          <p>Cadastre uma foto e conte um pouco sobre o animal para apresentá-lo aos adotantes.</p>
        </div>
      )}
      {!result.data && !result.error && <p role="status">Carregando animais do abrigo…</p>}
      {Boolean(result.data?.length) && (
        <div className="p-filters p-shelter-filters">
          <label>Buscar animal<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
          <label>Disponibilidade
            <select aria-label="Disponibilidade" value={availability} onChange={(e) => setAvailability(e.target.value)}>
              <option value="">Todas</option>
              <option value="available">Disponíveis</option>
              <option value="unavailable">Indisponíveis</option>
            </select>
          </label>
        </div>
      )}
      {matched && matched.length > 0 && (
        <p className="p-shelter-count" role="status">
          {matched.length === 1 ? '1 animal' : matched.length.toLocaleString('pt-BR') + ' animais'}
          {result.data && matched.length !== result.data.length && ' de ' + result.data.length.toLocaleString('pt-BR')}
        </p>
      )}
      {matched?.length === 0 && Boolean(result.data?.length) && (
        <div className="p-empty">
          <p role="status">Nenhum animal corresponde aos filtros.</p>
          <button className="p-link" onClick={() => { setSearch(''); setAvailability('') }}>Limpar filtros</button>
        </div>
      )}
      <div className="p-shelter-list">
        {matched?.map((p) => (
          <article className="p-shelter-animal" key={p.id}>
            <div className="p-tile-photo">
              <PetPhoto small pet={p} />
            </div>
            <div className="p-tile-info">
              <h2>{p.name}</h2>
              <p>
                {[speciesLabel(p.species), age(p.birthDate), p.size && sizeLabel(p.size)].filter(Boolean).join(' · ')}
              </p>
              <p><span className={'p-availability ' + (p.available ? 'is-available' : '')}>{p.available ? 'Disponível para adoção' : 'Indisponível'}</span></p>
              <button
                className="p-outline"
                disabled={busy !== null}
                onClick={async () => {
                  setBusy(p.id)
                  setError('')
                  try {
                    await send('/abrigo/animais/' + p.id + '/disponibilidade', 'PUT', {
                      available: !p.available,
                    })
                    setVersion((v) => v + 1)
                    setNotice('Situação de ' + p.name + ' atualizada.')
                  } catch (e) {
                    setError(message(e))
                  } finally {
                    setBusy(null)
                  }
                }}
              >
                {p.available ? 'Marcar indisponível' : 'Disponibilizar para adoção'}
              </button>
            </div>
          </article>
        ))}
      </div>
      {editing && (
        <Modal
          title="Telefone do abrigo"
          onClose={() => {
            if (!updating) setEditing(false)
          }}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const phone = new FormData(e.currentTarget).get('phone')
              setUpdating(true)
              setError('')
              try {
                await send('/abrigo/contato', 'PUT', { phone })
                setEditing(false)
                setVersion((v) => v + 1)
                setNotice('Telefone do abrigo atualizado.')
              } catch (e) {
                setError(message(e))
              } finally {
                setUpdating(false)
              }
            }}
          >
            <label>
              Número de contato com DDD
              <input
                required
                name="phone"
                type="tel"
                maxLength={32}
                defaultValue={contact.data?.phone || ''}
              />
            </label>
            <p className="p-hint">Os adotantes veem este número depois de confirmar interesse.</p>
            <ErrorBox text={error} />
            <button className="p-primary" disabled={updating}>
              Salvar telefone
            </button>
          </form>
        </Modal>
      )}
      {adding && (
        <Intake
          close={() => setAdding(false)}
          saved={() => {
            setAdding(false)
            setVersion((v) => v + 1)
            setNotice('Animal cadastrado.')
          }}
        />
      )}
    </>
  )
}
