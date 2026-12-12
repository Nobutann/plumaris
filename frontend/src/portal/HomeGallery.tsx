import { useEffect, useRef, useState } from 'react'
import { request } from '../api'
import { PhotoZoom } from '../components/PhotoZoom'
import { useLoad } from './model'

interface Cover {
  id: number
  name: string
  centerId: number
  centerName: string
  version: string | null
}

async function loadHouses(signal: AbortSignal) {
  const photos = await request<Cover[]>('/fotos/capa', { signal })
  const houses = new Map<number, Cover[]>()
  for (const photo of photos) {
    const group = houses.get(photo.centerId)
    if (group) group.push(photo)
    else houses.set(photo.centerId, [photo])
  }
  return [...houses.values()]
}

function wrap(value: number, length: number) {
  return ((value % length) + length) % length
}

const reducedMotion = '(prefers-reduced-motion: reduce)'

function coverAt(houses: Cover[][], turn: number | null) {
  if (turn === null || houses.length === 0) return
  const group = houses[wrap(turn, houses.length)]
  return group[wrap(Math.floor(turn / houses.length), group.length)]
}

function coverUrl(pet: Cover | undefined, width: number) {
  return pet
    ? '/api/fotos/capa/' + pet.id + '?width=' + width + '&v=' + encodeURIComponent(pet.version ?? '')
    : '/fotos/capa-yumi.webp'
}

export default function HomeGallery() {
  const { data, error } = useLoad(loadHouses)
  const houses = data ?? []
  const [turn, setTurn] = useState(0)
  const [visible, setVisible] = useState<{ current: number | null; previous: number | null }>({
    current: null, previous: null,
  })
  const incoming = useRef<HTMLImageElement>(null)
  const [playing, setPlaying] = useState(() => !matchMedia(reducedMotion).matches)
  const count = houses.length
  const canRotate = count > 1 || (houses[0]?.length ?? 0) > 1

  useEffect(() => {
    const media = matchMedia(reducedMotion)
    const change = () => { if (media.matches) setPlaying(false) }
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])

  useEffect(() => {
    if (!playing || !canRotate) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setTurn((value) => value + 1)
    }, 6000)
    return () => window.clearInterval(timer)
  }, [playing, canRotate])

  useEffect(() => {
    const image = incoming.current
    if (!image || turn === visible.current) return
    let active = true
    void image.decode().then(() => {
      if (active) setVisible({ current: turn, previous: visible.current })
    }, () => {
      // Em caso de falha, a última foto continua visível até a próxima troca.
    })
    return () => { active = false }
  }, [data, turn, visible])

  if (!data && !error) return <div className="p-auth-photo" aria-hidden="true" />
  const pet = coverAt(houses, visible.current)
  const name = pet?.name ?? 'Yumí'
  const centerName = pet?.centerName ?? 'Casa Pamala'
  const alt = name + ', da ' + centerName
  const layers = [...new Set([visible.previous, visible.current, ...(count ? [turn] : [])])]
  function step(delta: number) {
    setPlaying(false)
    setTurn((value) => value + delta)
  }
  return (
    <figure
      className="p-auth-photo"
      aria-label="Animais das casas"
      onFocusCapture={(event) => {
        if (event.target.matches(':focus-visible')) setPlaying(false)
      }}
      onClickCapture={(event) => {
        if ((event.target as Element).closest('.p-zoom-trigger')) {
          setPlaying(false)
          if (visible.current !== null) setTurn(visible.current)
        }
      }}
    >
      <PhotoZoom name={name} className="p-zoom-cover" renderPhoto={() => <img src={coverUrl(pet, 900)} alt={alt} />}>
        {layers.map((position) => {
          const cover = coverAt(houses, position)
          const current = position === visible.current
          const pending = position === turn && !current
          return (
            <picture key={position ?? 'inicial'} className="p-cover-frame"
              data-current={current || undefined} data-pending={pending || undefined}
              aria-hidden={!current || undefined}>
              <source media="(max-width: 760px)" srcSet={coverUrl(cover, 420)} />
              <img ref={pending ? incoming : undefined} src={coverUrl(cover, 900)} alt={current ? alt : ''}
                width="900" height="900" />
            </picture>
          )
        })}
      </PhotoZoom>
      {canRotate && (
        <div className="p-cover-controls">
          <button type="button" aria-label="Animal anterior" onClick={() => step(-1)}>‹</button>
          <button type="button" onClick={() => setPlaying(!playing)}>
            {playing ? 'Pausar' : 'Reproduzir'}
          </button>
          <button type="button" aria-label="Próximo animal" onClick={() => step(1)}>›</button>
        </div>
      )}
      {count > 1 && (
        <div className="p-cover-houses" role="group" aria-label="Casas na galeria">
          {houses.map(([house], index) => (
            <button
              key={house.centerId}
              type="button"
              aria-label={house.centerName}
              aria-pressed={pet ? pet.centerId === house.centerId : index === 0}
              onClick={() => {
                setPlaying(false)
                setTurn(Math.floor((visible.current ?? 0) / count) * count + index)
              }}
            >
              {house.centerName.replace(/^Casa /, '')}
            </button>
          ))}
        </div>
      )}
      <figcaption aria-live={playing ? 'off' : 'polite'}>
        <div key={name}>
          <span>{centerName}</span>
          <strong>{name}</strong>
        </div>
      </figcaption>
    </figure>
  )
}
