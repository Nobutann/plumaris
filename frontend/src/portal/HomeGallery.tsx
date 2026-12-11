import { useEffect, useState } from 'react'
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

export default function HomeGallery() {
  const { data, error } = useLoad(loadHouses)
  const houses = data ?? []
  const [turn, setTurn] = useState(0)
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

  if (!data && !error) return <div className="p-auth-photo" aria-hidden="true" />
  const group = count ? houses[wrap(turn, count)] : undefined
  const pet = group && group[wrap(Math.floor(turn / count), group.length)]
  const name = pet?.name ?? 'Yumí'
  const centerName = pet?.centerName ?? 'Casa Pamala'
  const alt = name + ', da ' + centerName
  const source = (width: number) => pet
    ? '/api/fotos/capa/' + pet.id + '?width=' + width + '&v=' + encodeURIComponent(pet.version ?? '')
    : '/fotos/capa-yumi.webp'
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
        if ((event.target as Element).closest('.p-zoom-trigger')) setPlaying(false)
      }}
    >
      <PhotoZoom name={name} className="p-zoom-cover" renderPhoto={() => <img src={source(900)} alt={alt} />}>
        <picture key={pet?.id ?? 'inicial'}>
          <source media="(max-width: 760px)" srcSet={source(420)} />
          <img src={source(900)} alt={alt} width="900" height="900" />
        </picture>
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
      <figcaption aria-live={playing ? 'off' : 'polite'}>
        <span>{centerName}</span>
        <strong>{name}</strong>
      </figcaption>
    </figure>
  )
}
