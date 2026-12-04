import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { LogoMark } from '../components/Brand'
import { PhotoZoom } from '../components/PhotoZoom'
import { SunIcon, MoonIcon } from '../components/ui'
import { useTheme } from '../theme'
import { sizeLabel, speciesLabel } from '../format'
import { age } from './model'
import type { Pet } from './model'
import sourceFiles from './fotografias.json'

export function Brand() {
  return (
    <div className="p-brand">
      <LogoMark className="size-10" />
      <span>Plumaris</span>
    </div>
  )
}
export function ThemeButton() {
  const [theme, choose] = useTheme()
  const dark = theme === 'dark'
  const Icon = dark ? SunIcon : MoonIcon
  const label = dark ? 'Ativar modo claro' : 'Ativar modo escuro'
  return (
    <button
      type="button"
      className="p-theme-button"
      title={label}
      aria-label={label}
      onClick={() => choose(dark ? 'light' : 'dark')}
    >
      <Icon className="size-5" />
      <span>{dark ? 'Modo claro' : 'Modo escuro'}</span>
    </button>
  )
}
export function ErrorBox({ text, retry }: { text: string; retry?: () => void }) {
  if (!text) return null
  return (
    <div className="p-error" role="alert">
      {text}
      {retry && (
        <button type="button" onClick={retry}>
          Tentar novamente
        </button>
      )}
    </div>
  )
}
export function Modal({
  title,
  children,
  onClose,
}: {
  title: string
  children: ReactNode
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const id = useId()
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const dialog = ref.current!
    dialog.showModal()
    const original = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = original
      if (previous?.isConnected) previous.focus({ preventScroll: true })
      else document.querySelector<HTMLElement>('[data-return-focus]')?.focus({ preventScroll: true })
    }
  }, [])
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true })
  }, [title])
  return (
    <dialog
      ref={ref}
      className="p-dialog"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="p-dialog-top">
        <h2 tabIndex={-1} ref={titleRef} id={id}>
          {title}
        </h2>
        <button type="button" className="p-close" aria-label="Fechar" onClick={onClose}>
          ×
        </button>
      </div>
      {children}
    </dialog>
  )
}
const variants: Record<string, { slug: string; local: boolean }> = sourceFiles
export function PhotoCredit({ pet }: { pet: Pet }) {
  const sources = pet.photos.flatMap((photo) =>
    photo.url && variants[photo.url] ? [variants[photo.url].slug] : [],
  )
  return sources.length ? (
    <p>
      <a className="p-link" href={'/fotos/creditos.html#' + sources[0]} target="_blank" rel="noreferrer">
        Créditos da fotografia
      </a>
    </p>
  ) : null
}
export function PetPhoto({
  pet,
  index = 0,
  small = false,
  first = false,
  expandable = true,
  onIndexChange,
}: {
  pet: Pet
  index?: number
  small?: boolean
  first?: boolean
  expandable?: boolean
  onIndexChange?: (index: number) => void
}) {
  const photo = pet.photos[index]
  const width = small ? 420 : 900
  const variant = photo?.url ? variants[photo.url] : undefined
  const derivative = photo
    ? '/api/fotos/' +
      pet.id +
      '/' +
      photo.number +
      '?width=' +
      width +
      '&v=' +
      encodeURIComponent(photo.version || '')
    : ''
  const local = variant?.local ? '/fotos/' + variant.slug + '-' + width + '.webp' : ''
  const [failed, setFailed] = useState<string[]>([])
  const src = [local, derivative].find((candidate) => candidate && !failed.includes(candidate))
  if (!src) return <div className="p-no-photo">Foto indisponível</div>
  const image = (
    <img
      className="p-photo"
      width={small ? 420 : 900}
      height={small ? 420 : 900}
      alt={pet.name}
      src={src}
      loading={first ? 'eager' : 'lazy'}
      fetchPriority={first ? 'high' : 'auto'}
      draggable={false}
      onError={() => setFailed((previous) => [...previous, src])}
    />
  )
  if (!expandable) return image
  return (
    <PhotoZoom
      name={pet.name}
      className="p-zoom-fill"
      count={pet.photos.length}
      index={index}
      onIndexChange={onIndexChange}
      renderPhoto={(i) => <PetPhoto pet={pet} index={i} first expandable={false} />}
    >
      {image}
    </PhotoZoom>
  )
}
export function Gallery({ pet, first = false }: { pet: Pet; first?: boolean }) {
  const [index, setIndex] = useState(0)
  return (
    <div className="p-gallery">
      <PetPhoto pet={pet} index={index} first={first} onIndexChange={setIndex} />
      {pet.photos.length > 1 && (
        <div className="p-gallery-nav">
          <button
            type="button"
            aria-label="Foto anterior"
            onClick={() => setIndex((index + pet.photos.length - 1) % pet.photos.length)}
          >
            ‹
          </button>
          <span aria-live="polite">
            {index + 1} de {pet.photos.length}
          </span>
          <button
            type="button"
            aria-label="Próxima foto"
            onClick={() => setIndex((index + 1) % pet.photos.length)}
          >
            ›
          </button>
        </div>
      )}
    </div>
  )
}
export function Facts({ pet }: { pet: Pet }) {
  const items = [
    ['Espécie', speciesLabel(pet.species)],
    ['Idade', age(pet.birthDate)],
    ['Porte', sizeLabel(pet.size)],
    ['Raça', pet.breed],
    ['Peso', pet.weight ? Number(pet.weight).toLocaleString('pt-BR') + ' kg' : null],
    ['Abrigo', pet.centerName],
  ]
  return (
    <dl className="p-facts">
      {items
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
    </dl>
  )
}
