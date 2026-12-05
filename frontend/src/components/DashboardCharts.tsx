import { useState, type ReactNode } from 'react'
import type { DashboardStatisticsResponse, SpeciesAgeBoxplot } from '../types'
import { ageGroupLabel, speciesLabel } from '../format'
import { EmptyState, Panel } from './ui'

type Series = DashboardStatisticsResponse['series']

const counts = new Intl.NumberFormat('pt-BR')
const ages = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const sea = 'bg-series-available'
const sand = 'bg-series-unavailable'
const teal = 'bg-series-preference'

export function DashboardCharts({ series }: { series: Series }) {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Panel title="Animais por espécie" detail="Disponíveis e indisponíveis, conforme os filtros." className="min-w-0">
        <CountColumns rows={series.animalsBySpecies.map((row) => ({
          label: speciesLabel(row.species), total: row.total, available: row.available, unavailable: row.unavailable,
        }))} />
      </Panel>
      <Panel title="Faixas etárias" detail="Animais sem data de nascimento aparecem como idade não informada." className="min-w-0">
        <CountColumns rows={series.ageGroups.map((row) => ({ label: ageGroupLabel(row.ageGroup), total: row.total, unknown: row.ageGroup === 'Unknown' }))} />
        {series.ageGroups.length > 0 && series.ageGroups.every((row) => row.total === 0) && (
          <p className="px-5 pb-5 text-center text-xs text-muted">Nenhum animal encontrado com esses filtros.</p>
        )}
      </Panel>
      <Panel title="Animais por centro" detail="Disponíveis e indisponíveis, conforme os filtros." className="min-w-0">
        <AnimalsByCenter rows={series.animalsByCenter} />
      </Panel>
      <Panel
        title="Disponíveis × procura por raça"
        detail="Animais disponíveis de cada raça comparados com quantas pessoas procuram por ela."
        className="min-w-0"
      >
        <SupplyDemand rows={series.supplyDemandByBreed} />
      </Panel>
      <Panel title="Interesses por mês" detail="Quantos interesses em adoção foram registrados a cada mês." className="min-w-0">
        <MonthlyInterests rows={series.interestsByMonth} />
      </Panel>
      <Panel title="Idades por espécie" detail="Da menor à maior idade, em anos, com a idade mediana em destaque." className="min-w-0">
        <AgeBoxplots rows={series.ageBoxplotBySpecies} />
      </Panel>
    </div>
  )
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-2"><span aria-hidden="true" className={`size-2.5 shrink-0 rounded-[0.1875rem] ${color}`} />{label}</span>
}

function AvailabilityLegend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      <LegendItem color={sea} label="Disponíveis" />
      <LegendItem color={sand} label="Indisponíveis" />
    </div>
  )
}

type Column = { label: string; total: number; available?: number; unavailable?: number; unknown?: boolean }

function CountColumns({ rows }: { rows: Column[] }) {
  if (!rows.length) return <EmptyState>Nenhum animal encontrado com esses filtros.</EmptyState>
  const max = rows.reduce((highest, row) => Math.max(highest, row.total), 0)

  return (
    <div className="space-y-3 px-5 pt-1 pb-5">
      {rows[0].available !== undefined && <AvailabilityLegend />}
      <ul className="space-y-4">
        {rows.map(({ label, total, available, unavailable, unknown }) => (
          <li key={label}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-semibold text-ink">{label}</span>
              <span className="font-mono text-base text-ink">{counts.format(total)}</span>
            </div>
            <div aria-hidden="true" className="mt-1 flex h-3 overflow-hidden rounded-full bg-track">
              <span className={unknown ? 'bg-series-unknown' : sea} style={{ width: scaledPercent(available ?? total, max) }} />
              {unavailable !== undefined && <span className={sand} style={{ width: scaledPercent(unavailable, max) }} />}
            </div>
            {available !== undefined && unavailable !== undefined && (
              <p className="mt-1 text-xs text-muted">{counts.format(available)} disponíveis · {counts.format(unavailable)} indisponíveis</p>
            )}
          </li>
        ))}
      </ul>
      <CountAxis max={max} />
    </div>
  )
}

function scaledPercent(value: number, max: number) {
  return `${max > 0 ? (value / max) * 100 : 0}%`
}

function CountAxis({ max }: { max: number }) {
  return (
    <div aria-hidden="true" className="flex justify-between border-t border-line-strong pt-1 font-mono text-xs text-muted">
      <span>0</span>
      {max > 0 && <span>{counts.format(max)}</span>}
    </div>
  )
}

function BarList({ label, count, max, children }: { label: string; count: number; max: number; children: ReactNode }) {
  const scrollable = count > 4
  return (
    <>
      <p className="text-xs text-muted">{counts.format(count)} {label.toLowerCase()}{scrollable && ' · Role a lista para consultar todos os valores.'}</p>
      <div role="region" aria-label={label} tabIndex={scrollable ? 0 : undefined}
        className={scrollable ? 'max-h-96 overflow-y-auto pr-2' : ''}>
        <div className="sticky top-0 z-10 bg-paper pb-2"><CountAxis max={max} /></div>
        {children}
      </div>
    </>
  )
}

function AnimalsByCenter({ rows }: { rows: Series['animalsByCenter'] }) {
  if (!rows.length) return <EmptyState>Nenhum centro com animais para esses filtros.</EmptyState>
  const max = rows.reduce((highest, row) => Math.max(highest, row.total), 0)

  return (
    <div className="space-y-3 px-5 pt-1 pb-5">
      <AvailabilityLegend />
      <BarList label={rows.length === 1 ? 'Centro' : 'Centros'} count={rows.length} max={max}>
        <ul className="space-y-3">
          {[...rows].sort((a, b) => b.total - a.total || a.centerName.localeCompare(b.centerName, 'pt-BR')).map((row) => (
            <li key={row.centerId}>
              <div className="flex justify-between gap-2 text-sm">
                <span className="min-w-0 wrap-break-word font-medium text-ink">{row.centerName}</span>
                <span className="shrink-0 font-mono text-ink">{counts.format(row.total)}</span>
              </div>
              <div aria-hidden="true" className="mt-1.5 flex h-3 overflow-hidden rounded-full bg-track">
                <div className={sea} style={{ width: scaledPercent(row.available, max) }} />
                <div className={sand} style={{ width: scaledPercent(row.unavailable, max) }} />
              </div>
              <p className="mt-1 text-xs text-muted">{counts.format(row.available)} disponíveis · {counts.format(row.unavailable)} indisponíveis</p>
            </li>
          ))}
        </ul>
      </BarList>
    </div>
  )
}

function SupplyDemand({ rows }: { rows: Series['supplyDemandByBreed'] }) {
  const [order, setOrder] = useState('procura')
  if (!rows.length) return <EmptyState>Nenhuma raça correspondente à seleção de espécie.</EmptyState>
  const max = rows.reduce((highest, row) => Math.max(highest, row.availableSupply, row.globalExplicitBreedPreferences), 0)
  const sorted = [...rows].sort((a, b) => {
    const diff = order === 'procura' ? b.globalExplicitBreedPreferences - a.globalExplicitBreedPreferences
      : order === 'oferta' ? b.availableSupply - a.availableSupply : 0
    return diff || a.breedName.localeCompare(b.breedName, 'pt-BR') || a.breedId - b.breedId
  })

  return (
    <div className="space-y-3 px-5 pt-1 pb-5">
      <label className="grid gap-1 text-sm font-semibold text-ink">
        Ordenar raças por
        <select value={order} onChange={(event) => setOrder(event.target.value)}>
          <option value="procura">Maior procura</option>
          <option value="oferta">Mais animais disponíveis</option>
          <option value="nome">Nome da raça</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <LegendItem color={sea} label="Animais disponíveis" />
        <LegendItem color={teal} label="Pessoas que procuram a raça" />
      </div>
      <BarList label={rows.length === 1 ? 'Raça' : 'Raças'} count={rows.length} max={max}>
        <ul className="space-y-3">
          {sorted.map((row) => (
            <li key={row.breedId} className="border-b border-line pb-2 last:border-0">
              <p className="mb-1 wrap-break-word text-sm font-medium text-ink">{row.breedName} · {speciesLabel(row.species)}</p>
              <div className="space-y-1 text-xs text-muted">
                <BreedBar label="Disponíveis" color={sea} value={row.availableSupply} max={max} />
                <BreedBar label="Procura" color={teal} value={row.globalExplicitBreedPreferences} max={max} />
              </div>
            </li>
          ))}
        </ul>
      </BarList>
    </div>
  )
}

function BreedBar({ label, color, value, max }: { label: string; color: string; value: number; max: number }) {
  return (
    <div>
      <div className="flex justify-between gap-2"><span>{label}</span><span className="font-mono">{counts.format(value)}</span></div>
      <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-track"><div className={`h-full rounded-full ${color}`} style={{ width: scaledPercent(value, max) }} /></div>
    </div>
  )
}

function monthIndex(month: string) {
  const [year, number] = month.split('-').map(Number)
  return (year * 12) + number - 1
}

function monthLabel(month: string) {
  return monthFormat.format(new Date(`${month}-01T00:00:00Z`))
}

function MonthlyInterests({ rows }: { rows: Series['interestsByMonth'] }) {
  if (!rows.length) return <EmptyState>Nenhum interesse registrado no período.</EmptyState>

  const months = [...rows].sort((first, second) => first.month.localeCompare(second.month))
  const first = months[0].month
  const last = months[months.length - 1].month
  const span = monthIndex(last) - monthIndex(first)
  const max = months.reduce((highest, row) => Math.max(highest, row.total), 0)
  const points = months.map((row) => ({
    ...row,
    x: span ? ((monthIndex(row.month) - monthIndex(first)) / span) * 100 : 50,
    y: max ? (1 - row.total / max) * 100 : 100,
  }))
  const ticks = max > 2 ? [max, Math.floor(max / 2), 0] : max > 0 ? [max, 0] : [0]

  return (
    <div className="space-y-3 px-5 pt-1 pb-5">
      <div aria-hidden="true" className="flex gap-2 pt-2">
        <div className="relative h-36 min-w-[3ch] text-right font-mono text-xs text-muted">
          {ticks.map((tick) => (
            <div key={tick} className="h-0 leading-none"><span className="relative block -translate-y-1/2"
              style={{ top: `${max ? (1 - tick / max) * 9 : 9}rem` }}>{counts.format(tick)}</span></div>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-36 border-b border-l border-line-strong">
            {ticks.map((tick) => <div key={tick} className="absolute inset-x-0 border-t border-line"
              style={{ top: max ? `${(1 - tick / max) * 100}%` : '100%' }} />)}
            {points.length > 1 && (
              <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
                <polyline points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
                  fill="none" stroke="var(--color-series-available)" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
            )}
            {points.map(({ month, total, x, y }) => (
              <span key={month} title={`${monthLabel(month)} · ${counts.format(total)}`}
                className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-paper bg-series-available shadow-[0_0_0_1px_var(--color-series-available)]"
                style={{ left: `${x}%`, top: `${y}%` }} />
            ))}
          </div>
          <div className={`mt-2 flex gap-2 text-xs text-muted ${span ? 'justify-between' : 'justify-center'}`}>
            <span>{monthLabel(first)}</span>
            {span > 0 && <span>{monthLabel(last)}</span>}
          </div>
        </div>
      </div>
      <details className="border-t border-line pt-2 text-sm">
        <summary className="cursor-pointer font-semibold text-link hover:text-link-strong">Valores por mês</summary>
        <table className="mt-2 w-full text-left text-xs">
          <thead className="text-muted"><tr><th scope="col" className="p-2">Mês</th><th scope="col" className="p-2 text-right">Interesses</th></tr></thead>
          <tbody>
            {months.map((row) => (
              <tr key={row.month} className="border-t border-line">
                <th scope="row" className="p-2 font-normal">{monthLabel(row.month)}</th>
                <td className="p-2 text-right font-mono">{counts.format(row.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}

function AgeBoxplots({ rows }: { rows: SpeciesAgeBoxplot[] }) {
  if (!rows.length) return <EmptyState>Nenhum animal com data de nascimento para esses filtros.</EmptyState>
  const max = rows.reduce((highest, row) => Math.max(highest, row.maximum ?? 0), 0)

  return (
    <ul className="space-y-5 px-5 pt-1 pb-5">
      {rows.map((row) => (
        <li key={row.species}>
          <p className="text-sm font-medium text-ink">{speciesLabel(row.species)} · {counts.format(row.count)} idades consideradas</p>
          <AgeBoxplot row={row} max={max} />
        </li>
      ))}
    </ul>
  )
}

function AgeBoxplot({ row, max }: { row: SpeciesAgeBoxplot; max: number }) {
  const { minimum, firstQuartile, median, thirdQuartile, maximum } = row
  if (minimum === null || firstQuartile === null || median === null || thirdQuartile === null || maximum === null) {
    return <p className="mt-1 text-xs text-muted">Sem datas de nascimento.</p>
  }

  return (
    <>
      <div aria-hidden="true" className="relative mx-1 mt-2 h-10 rounded-md bg-track">
        <div className="absolute top-1/2 border-t-2 border-muted"
          style={{ left: scaledPercent(minimum, max), width: scaledPercent(maximum - minimum, max) }} />
        <div className="absolute inset-y-1.5 rounded-[0.25rem] border-2 border-series-available bg-sky-mist"
          style={{ left: scaledPercent(firstQuartile, max), width: scaledPercent(thirdQuartile - firstQuartile, max) }} />
        {[minimum, maximum].map((age, index) => <span key={index} className="absolute inset-y-3 border-l-2 border-muted"
          style={{ left: scaledPercent(age, max) }} />)}
        <span className="absolute inset-y-0.5 border-l-[0.1875rem] border-teal-ink" style={{ left: scaledPercent(median, max) }} />
      </div>
      <div className="mx-1"><CountAxis max={max} /></div>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-xs sm:grid-cols-5">
        {[
          { label: 'Mínimo', value: minimum },
          { label: '1º quartil', value: firstQuartile },
          { label: 'Mediana', value: median },
          { label: '3º quartil', value: thirdQuartile },
          { label: 'Máximo', value: maximum },
        ].map(({ label, value }) => (
          <div key={label}>
            <dt className="text-muted">{label}</dt>
            <dd className="font-mono text-sm text-ink">{ages.format(value)}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}
