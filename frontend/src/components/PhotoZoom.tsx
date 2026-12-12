import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface ZoomProps {
  name: string
  children: ReactNode
  renderPhoto: (index: number) => ReactNode
  index?: number
  count?: number
  className?: string
  onIndexChange?: (index: number) => void
}

export function PhotoZoom({
  name,
  children,
  renderPhoto,
  index = 0,
  count = 1,
  className = '',
  onIndexChange,
}: ZoomProps) {
  const [source, setSource] = useState<HTMLButtonElement | null>(null)
  return (
    <>
      <button
        type="button"
        className={'p-zoom-trigger ' + className}
        aria-label={'Ampliar foto de ' + name}
        aria-haspopup="dialog"
        onClick={(e) => setSource(e.currentTarget)}
      >
        {children}
      </button>
      {source &&
        createPortal(
          <Viewer
            name={name}
            source={source}
            initial={index}
            count={count}
            renderPhoto={renderPhoto}
            onClose={(last) => {
              setSource(null)
              onIndexChange?.(last)
            }}
          />,
          document.body,
        )}
    </>
  )
}

function fromThumbnail(source: HTMLElement, frame: HTMLElement) {
  const from = source.getBoundingClientRect()
  const to = frame.getBoundingClientRect()
  const x = from.left + from.width / 2 - to.left - to.width / 2
  const y = from.top + from.height / 2 - to.top - to.height / 2
  const scale = Math.min(1, from.width / to.width, from.height / to.height)
  return `translate(${x}px, ${y}px) scale(${scale})`
}

interface ViewerProps {
  source: HTMLButtonElement
  name: string
  initial: number
  count: number
  renderPhoto: ZoomProps['renderPhoto']
  onClose: (index: number) => void
}

function Viewer({ source, name, initial, count, renderPhoto, onClose }: ViewerProps) {
  const [index, setIndex] = useState(initial)
  const [preview] = useState(() =>
    source.querySelector<HTMLImageElement>('img:not([alt=""])')?.currentSrc ?? source.querySelector('img')?.currentSrc,
  )
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLButtonElement>(null)
  const animation = useRef<Animation | null>(null)
  const closing = useRef(false)
  const title = useId()

  useLayoutEffect(() => {
    const modal = dialog.current!
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const previous = document.body.style.overflow
    modal.showModal()
    document.body.style.overflow = 'hidden'
    if (!reduced.matches) {
      animation.current = stage.current!.animate(
        [{ transform: fromThumbnail(source, frame.current!) }, { transform: 'none' }],
        { duration: 210, easing: 'cubic-bezier(.2,.7,.25,1)' },
      )
    }
    const finish = () => {
      if (reduced.matches) animation.current?.finish()
    }
    reduced.addEventListener('change', finish)
    return () => {
      reduced.removeEventListener('change', finish)
      animation.current?.cancel()
      modal.close()
      document.body.style.overflow = previous
      if (source.isConnected) source.focus({ preventScroll: true })
    }
  }, [source])

  function close() {
    if (closing.current) return
    closing.current = true
    const photo = stage.current!
    const start = getComputedStyle(photo).transform
    animation.current?.cancel()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !source.isConnected) {
      onClose(index)
      return
    }
    dialog.current!.dataset.closing = 'true'
    const exit = photo.animate(
      [{ transform: start }, { transform: fromThumbnail(source, frame.current!) }],
      { duration: 150, easing: 'ease-in', fill: 'forwards' },
    )
    animation.current = exit
    exit.onfinish = () => onClose(index)
  }
  function step(delta: number) {
    if (!closing.current) setIndex((i) => (i + delta + count) % count)
  }
  return (
    <dialog
      className="p-lightbox"
      ref={dialog}
      aria-labelledby={title}
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        close()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
      onKeyDown={(e) => {
        if (count > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
          e.preventDefault()
          step(e.key === 'ArrowLeft' ? -1 : 1)
        }
      }}
    >
      <header>
        <h2 id={title}>Foto de {name}</h2>
        <button type="button" className="p-lightbox-close" onClick={close}>
          Fechar <span aria-hidden="true">×</span>
        </button>
      </header>
      <div className="p-lightbox-frame" ref={frame}>
        <button
          type="button"
          ref={stage}
          className="p-lightbox-image"
          aria-label={'Reduzir foto de ' + name}
          onClick={close}
        >
          {index === initial && preview && (
            <img src={preview} alt="" aria-hidden="true" className="p-lightbox-preview" />
          )}
          <span className="p-lightbox-slide" key={index}>
            {renderPhoto(index)}
          </span>
        </button>
      </div>
      {count > 1 && (
        <div className="p-lightbox-nav">
          <button type="button" aria-label="Foto anterior" onClick={() => step(-1)}>
            ‹
          </button>
          <span aria-live="polite">
            Foto {index + 1} de {count}
          </span>
          <button type="button" aria-label="Próxima foto" onClick={() => step(1)}>
            ›
          </button>
        </div>
      )}
    </dialog>
  )
}
