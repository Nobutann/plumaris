import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { request } from '../api'
import { sizeLabel, speciesLabel } from '../format'
import { ErrorBox, Facts, Gallery, Modal, PetPhoto, PhotoCredit } from './Shared'
import { PreferenceFields } from './PreferenceFields'
import { age, loadPref, message, send, useLoad } from './model'
import type { Contact, Pet, Pref } from './model'

interface Page {
  animals: Pet[]
  next: string | null
}
type Dialog = { kind: 'details' | 'confirm' | 'contact'; pet: Pet; contact?: Contact }
const restingCard = { offset: 0, pastThreshold: false }

function Feed({ edit, userId }: { edit: () => void; userId: number }) {
  const modeKey = 'plumaris-visualizacao-' + userId
  const [mode, setMode] = useState(() =>
    sessionStorage.getItem(modeKey) === 'grade' ? 'grade' : 'cartoes',
  )
  const [pets, setPets] = useState<Pet[]>([]),
    [next, setNext] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false),
    [loading, setLoading] = useState(true),
    [loadError, setLoadError] = useState('')
  const [dialog, setDialog] = useState<Dialog | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [copy, setCopy] = useState('')
  const [failedPass, setFailedPass] = useState<Pet | null>(null)
  const requestRef = useRef<AbortController | null>(null),
    lock = useRef(false)
  const gesture = useRef<{ x: number; y: number; threshold: number; axis: 'x' | 'y' | null; id: number } | null>(null)
  const [{ offset: dx, pastThreshold }, setDrag] = useState(restingCard)
  const dragged = useRef(false)
  const swipeCard = useRef<HTMLElement>(null)
  const load = useCallback((cursor: string | null) => {
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    return request<Page>('/descoberta' + (cursor ? '?after=' + encodeURIComponent(cursor) : ''), {
      signal: controller.signal,
    })
      .then((page) => {
        if (controller.signal.aborted) return
        setPets((previous) =>
          cursor
            ? [...previous, ...page.animals.filter((p) => !previous.some((x) => x.id === p.id))]
            : page.animals,
        )
        setNext(page.next)
        setLoaded(true)
      })
      .catch((e) => {
        if (!controller.signal.aborted) setLoadError(message(e))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
  }, [])
  useEffect(() => {
    void load(null)
    return () => requestRef.current?.abort()
  }, [load])
  function fetchPage(cursor: string | null) {
    setLoading(true)
    setLoadError('')
    void load(cursor)
  }
  function remove(pet: Pet) {
    setPets((list) => list.filter((p) => p.id !== pet.id))
    if (pets.length === 1 && next) fetchPage(next)
  }
  function open(kind: 'details' | 'confirm', pet: Pet) {
    if (lock.current) return
    setError('')
    setFailedPass(null)
    setCopy('')
    setDialog({ kind, pet })
  }
  function close() {
    if (lock.current) return
    if (dialog?.kind === 'contact') remove(dialog.pet)
    setDialog(null)
    setError('')
    setCopy('')
  }
  async function decide(pet: Pet, confirm: boolean) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    setFailedPass(null)
    try {
      if (confirm) {
        const contact = await send<Contact>('/descoberta/' + pet.id + '/interesse', 'PUT')
        setDialog({ kind: 'contact', pet, contact })
      } else {
        await send<void>('/descoberta/' + pet.id + '/passar', 'PUT')
        const card = swipeCard.current
        if (!dialog && card?.dataset.petId === String(pet.id) &&
            !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          const exit = card.animate(
            [{ transform: getComputedStyle(card).transform }, { transform: 'translateX(-105%) rotate(-3deg)', opacity: 0 }],
            { duration: 190, easing: 'ease-in', fill: 'forwards' },
          )
          await exit.finished.catch(() => {})
        }
        setDialog(null)
        remove(pet)
      }
    } catch (e) {
      setError(message(e))
      if (!confirm) setFailedPass(pet)
    } finally {
      setDrag(restingCard)
      lock.current = false
      setBusy(false)
    }
  }
  async function copyPhone(phone: string) {
    try {
      await navigator.clipboard.writeText(phone)
      setCopy('Número copiado')
    } catch {
      setCopy('Selecione o número acima e copie manualmente.')
    }
  }
  const current = pets[0]
  function down(e: PointerEvent<HTMLElement>) {
    const target = e.target as Element
    if (!e.isPrimary || e.button !== 0 || !current || lock.current || !e.currentTarget.contains(target)) return
    dragged.current = false
    gesture.current = {
      x: e.clientX, y: e.clientY, axis: null, id: e.pointerId,
      threshold: Math.min(92, e.currentTarget.clientWidth * 0.22),
    }
    // Capturar no alvo original preserva o clique de botões e fotos quando há apenas um toque.
    target.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLElement>) {
    const g = gesture.current
    if (!g || e.pointerId !== g.id) return
    const x = e.clientX - g.x,
      y = e.clientY - g.y
    if (!g.axis && Math.max(Math.abs(x), Math.abs(y)) > 7) {
      dragged.current = true
      g.axis = Math.abs(x) > 1.15 * Math.abs(y) ? 'x' : 'y'
    }
    if (g.axis === 'x') setDrag({ offset: x, pastThreshold: Math.abs(x) >= g.threshold })
  }
  function end(e: PointerEvent<HTMLElement>, cancel = false) {
    const g = gesture.current
    if (!g || e.pointerId !== g.id) return
    gesture.current = null
    const shift = e.clientX - g.x
    const vertical = e.clientY - g.y
    if (
      !cancel &&
      (g.axis === 'x' || (!g.axis && Math.abs(shift) > Math.abs(vertical) * 1.15)) &&
      Math.abs(shift) >= g.threshold
    ) {
      dragged.current = true
      if (shift < 0) {
        setDrag({ offset: shift, pastThreshold: true })
        void decide(current, false)
        return
      }
      open('confirm', current)
    }
    setDrag(restingCard)
  }
  function actions(pet: Pet) {
    return (
      <div className="p-actions">
        <button
          className="p-outline"
          disabled={busy}
          aria-label={'Passar ' + pet.name}
          onClick={() => void decide(pet, false)}
        >
          <span aria-hidden="true">×</span> Passar
        </button>
        <button
          className="p-primary"
          disabled={busy}
          aria-label={'Gostei de ' + pet.name}
          onClick={() => open('confirm', pet)}
        >
          <span aria-hidden="true">♡</span> Gostei
        </button>
      </div>
    )
  }
  return (
    <section className="p-discovery" data-mode={mode} aria-labelledby="discovery-heading">
      <div className="p-discovery-top">
        <header className="p-heading p-discovery-head">
          <h1 id="discovery-heading">Descoberta</h1>
        </header>
        <div className="p-feed-tools">
          <div className="p-mode" role="group" aria-label="Visualização">
            {[
              ['cartoes', 'Cartões'],
              ['grade', 'Grade'],
            ].map(([id, label]) => (
              <button
                key={id}
                data-return-focus={id === mode ? true : undefined}
                aria-pressed={id === mode}
                onClick={() => {
                  setMode(id)
                  sessionStorage.setItem(modeKey, id)
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <button className="p-link" onClick={edit} aria-label="Minhas preferências">
            Preferências
          </button>
        </div>
      </div>
      <ErrorBox text={loadError} retry={() => fetchPage(loaded ? next : null)} />
      {!dialog && (
        <ErrorBox text={error} retry={failedPass ? () => void decide(failedPass, false) : undefined} />
      )}
      {loading && <p role="status">Buscando animais…</p>}
      {current && mode === 'cartoes' && (
        <div className="p-deck">
          <p className="p-swipe-hint">
            <span>← Passar</span> Arraste o cartão <span>Gostei →</span>
          </p>
          <article
            className="p-feature p-swipe"
            key={current.id}
            ref={swipeCard}
            data-pet-id={current.id}
            data-dragging={dx !== 0 || undefined}
            onClickCapture={(e) => {
              if (dragged.current && e.detail > 0 && e.currentTarget.contains(e.target as Node)) {
                e.preventDefault()
                e.stopPropagation()
              }
            }}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={(e) => end(e)}
            onPointerCancel={(e) => end(e, true)}
            onLostPointerCapture={(e) => end(e, true)}
            style={{
              transform: dx ? `translateX(${dx}px)` : undefined,
            }}
          >
            <div className="p-swipe-photo">
              <Gallery pet={current} first />
              {dx !== 0 && (
                <span key={Math.sign(dx)} className={'p-swipe-label ' + (dx > 0 ? 'p-like' : 'p-pass')}
                  data-ready={pastThreshold || undefined} aria-hidden="true">
                  {dx > 0
                    ? (pastThreshold ? 'Solte para curtir' : '♡ Gostei')
                    : (busy ? 'Passando…' : pastThreshold ? 'Solte para passar' : '× Passar')}
                </span>
              )}
            </div>
            <div className="p-feature-info">
              <div>
                <p className="p-kicker">
                  {current.size ? speciesLabel(current.species) + ' · ' + sizeLabel(current.size) : speciesLabel(current.species)}
                </p>
                <h2>{current.name}</h2>
                <p className="p-age">
                  {age(current.birthDate)}
                  {current.breed ? ' · ' + current.breed : ''}
                </p>
              </div>
              {actions(current)}
              <div className="p-shelter-note">
                <small>Casa de adoção</small>
                <strong>{current.centerName}</strong>
                <p>{[current.city, current.neighborhood].filter(Boolean).join(' · ')}</p>
              </div>
              <button className="p-link" onClick={() => open('details', current)}>
                Ver detalhes de {current.name}
              </button>
            </div>
          </article>
        </div>
      )}
      {mode === 'grade' && (
        <div className="p-grid">
          {pets.map((p, i) => (
            <article className="p-tile" key={p.id}>
              <div className="p-tile-photo">
                <PetPhoto pet={p} small first={i === 0} />
              </div>
              <div className="p-tile-info">
                <h2 aria-label={p.name}>
                  <button aria-label={'Ver detalhes de ' + p.name} onClick={() => open('details', p)}>
                    {p.name}
                  </button>
                </h2>
                <p>{p.size ? speciesLabel(p.species) + ' · ' + sizeLabel(p.size) : speciesLabel(p.species)}</p>
                <p>{age(p.birthDate)}{p.breed ? ' · ' + p.breed : ''}</p>
                {p.weight !== null && <p>{Number(p.weight).toLocaleString('pt-BR')} kg</p>}
                {actions(p)}
              </div>
            </article>
          ))}
        </div>
      )}
      {mode === 'grade' && next && !loading && pets.length > 0 && (
        <button className="p-outline p-more" onClick={() => fetchPage(next)}>
          Ver mais animais
        </button>
      )}
      {loaded && !loading && !pets.length && !next && !loadError && (
        <div className="p-empty">
          <h2>Nenhum animal novo por aqui</h2>
          <p>Novos animais aparecem quando os abrigos os cadastram.</p>
          <button className="p-primary" onClick={edit}>
            Rever preferências
          </button>
        </div>
      )}
      {dialog && (
        <Modal
          title={
            dialog.kind === 'details'
              ? dialog.pet.name
              : dialog.kind === 'confirm'
                ? 'Quer conhecer ' + dialog.pet.name + '?'
                : 'Contato de ' + dialog.pet.centerName
          }
          onClose={close}
        >
          {dialog.kind === 'details' && (
            <>
              <Gallery key={dialog.pet.id} pet={dialog.pet} first />
              <Facts pet={dialog.pet} />
              <p>{dialog.pet.description}</p>
              <PhotoCredit pet={dialog.pet} />
              {actions(dialog.pet)}
            </>
          )}
          {dialog.kind === 'confirm' && (
            <>
              <p>
                Ao confirmar seu interesse em <strong>{dialog.pet.name}</strong>, você poderá consultar o
                telefone de <strong>{dialog.pet.centerName}</strong> e combinar uma visita por conta
                própria.
              </p>
              <div className="p-stack">
                <button className="p-primary" disabled={busy} onClick={() => void decide(dialog.pet, true)}>
                  {busy ? 'Confirmando…' : 'Confirmar interesse'}
                </button>
                <button className="p-outline" disabled={busy} onClick={close}>
                  Voltar
                </button>
              </div>
            </>
          )}
          {dialog.kind === 'contact' && dialog.contact && (
            <>
              <p>
                Para saber mais sobre {dialog.pet.name} ou combinar uma visita, entre em contato com o
                abrigo.
              </p>
              <div className="p-phone">
                <span>
                  {[dialog.contact.city, dialog.contact.neighborhood].filter(Boolean).join(' · ')}
                </span>
                <strong>{dialog.contact.phone}</strong>
                {Boolean(dialog.contact.demo) && <small>Contato fictício de demonstração</small>}
              </div>
              <button className="p-primary p-full" onClick={() => void copyPhone(dialog.contact!.phone)}>
                Copiar número
              </button>
              <p className="p-notice" role="status">
                {copy}
              </p>
              <button className="p-outline p-full" onClick={close}>
                Continuar vendo animais
              </button>
            </>
          )}
          <ErrorBox
            text={error}
            retry={
              dialog.kind === 'confirm'
                ? () => void decide(dialog.pet, true)
                : failedPass
                  ? () => void decide(failedPass, false)
                  : undefined
            }
          />
        </Modal>
      )}
    </section>
  )
}
function Edit({ pref, done, close }: { pref: Pref; done: () => void; close: () => void }) {
  const [draft, setDraft] = useState(pref),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  return (
    <Modal
      title="Preferências de adoção"
      onClose={() => {
        if (!busy) close()
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy) return
          setBusy(true)
          setError('')
          try {
            await send('/conta/preferencias', 'PUT', draft)
            done()
          } catch (e) {
            setError(message(e))
          } finally {
            setBusy(false)
          }
        }}
      >
        <PreferenceFields value={draft} onChange={setDraft} />
        <ErrorBox text={error} />
        <button className="p-primary" disabled={busy}>
          Salvar preferências
        </button>
      </form>
    </Modal>
  )
}
export default function Discovery({ userId }: { userId: number }) {
  const [version, setVersion] = useState(0),
    [edit, setEdit] = useState(false)
  const pref = useLoad(loadPref, version)
  return (
    <>
      <ErrorBox text={pref.error} retry={() => setVersion((v) => v + 1)} />
      {pref.data?.home ? (
        <Feed key={version} userId={userId} edit={() => setEdit(true)} />
      ) : pref.data ? (
        <div className="p-empty">
          <h1>Onde você mora?</h1>
          <p>Informe sua moradia para conhecer os animais disponíveis.</p>
          <button className="p-primary" onClick={() => setEdit(true)}>
            Informar moradia
          </button>
        </div>
      ) : (
        !pref.error && <p role="status">Carregando preferências…</p>
      )}
      {edit && pref.data && (
        <Edit
          pref={pref.data}
          close={() => setEdit(false)}
          done={() => {
            setEdit(false)
            setVersion((v) => v + 1)
          }}
        />
      )}
    </>
  )
}
