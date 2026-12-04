import { useState } from 'react'
import { loadBreeds, useLoad } from './model'
import type { Pref } from './model'
import type { Species } from '../types'
import { ErrorBox } from './Shared'

export function PreferenceFields({ value, onChange }: { value: Pref; onChange: (p: Pref) => void }) {
  const [notice, setNotice] = useState('')
  const [retry, setRetry] = useState(0)
  const breeds = useLoad(loadBreeds, retry)
  function home(h: string) {
    const cleared = h === 'Apartamento' && value.size === 'Grande'
    onChange({ ...value, home: h, size: cleared ? null : value.size })
    setNotice(
      cleared ? 'O porte grande foi retirado. Em apartamento aparecem animais pequenos e médios.' : '',
    )
  }
  const range =
    value.minAge === null && value.maxAge === null ? '' : (value.minAge ?? '') + '-' + (value.maxAge ?? '')
  return (
    <>
      <fieldset className="p-fieldset">
        <legend>Onde você mora?</legend>
        <div className="p-options">
          {['Casa', 'Apartamento'].map((h) => (
            <label key={h}>
              <input
                type="radio"
                name="moradia"
                required
                checked={value.home === h}
                onChange={() => home(h)}
              />
              {h}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="p-hint">As preferências abaixo são opcionais. Elas definem quem aparece primeiro.</p>
      <div className="p-fields">
        <label>
          Espécie
          <select
            aria-label="Espécie"
            value={value.species || ''}
            onChange={(e) => {
              const species = (e.target.value || null) as Species | null
              onChange({ ...value, species, breedId: null })
              setNotice(value.breedId ? 'A raça foi retirada porque você mudou a espécie.' : '')
            }}
          >
            <option value="">Sem preferência</option>
            <option value="Cao">Cachorro</option>
            <option value="Gato">Gato</option>
          </select>
        </label>
        <label>
          Raça
          <select
            aria-label="Raça"
            disabled={!value.species}
            value={value.breedId ?? ''}
            onChange={(e) => onChange({ ...value, breedId: Number(e.target.value) || null })}
          >
            <option value="">Sem preferência</option>
            {breeds.data
              ?.filter((b) => b.species === value.species)
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Idade
          <select
            aria-label="Idade"
            value={range}
            onChange={(e) => {
              const [min, max] = e.target.value.split('-')
              onChange({ ...value, minAge: min ? Number(min) : null, maxAge: max ? Number(max) : null })
            }}
          >
            <option value="">Sem preferência</option>
            <option value="0-1">Até 1 ano</option>
            <option value="2-4">Adulto · 2 a 4 anos</option>
            <option value="5-">5 anos ou mais</option>
            {range && !['0-1', '2-4', '5-'].includes(range) && (
              <option value={range}>
                {value.minAge ?? 0} até {value.maxAge ?? 'qualquer idade'}
              </option>
            )}
          </select>
        </label>
        <label>
          Porte desejado
          <select
            aria-label="Porte desejado"
            value={value.size || ''}
            onChange={(e) => onChange({ ...value, size: e.target.value || null })}
          >
            <option value="">Sem preferência</option>
            <option>Pequeno</option>
            <option value="Medio">Médio</option>
            {value.home !== 'Apartamento' && <option>Grande</option>}
          </select>
        </label>
      </div>
      <p role="status" className="p-notice">
        {notice}
      </p>
      <ErrorBox text={breeds.error} retry={() => setRetry((n) => n + 1)} />
    </>
  )
}
