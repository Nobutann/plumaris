import { useEffect, useState } from 'react'
import { request } from '../api'
import type { Breed, Species } from '../types'

export interface User {
  id: number
  name: string
  role: 'Adotante' | 'Abrigo' | 'Administrador'
}
export interface Pref {
  home: string | null
  species: Species | null
  breedId: number | null
  size: string | null
  minAge: number | null
  maxAge: number | null
}
export const emptyPref: Pref = {
  home: null,
  species: null,
  breedId: null,
  size: null,
  minAge: null,
  maxAge: null,
}
export interface Photo {
  number: number
  url: string | null
  version: string | null
}
export interface Pet {
  id: number
  name: string
  species: Species
  breed: string | null
  size: string | null
  birthDate: string | null
  weight: number | null
  sex: string | null
  description: string | null
  available: boolean
  centerId: number
  centerName: string
  city: string | null
  neighborhood: string | null
  photos: Photo[]
}
export interface Contact {
  centerName: string
  city: string | null
  neighborhood: string | null
  phone: string
  demo: boolean
}

export function message(e: unknown) {
  return e instanceof Error ? e.message : 'Não foi possível concluir. Tente novamente.'
}
export function send<T>(url: string, method: string, body?: unknown) {
  return request<T>(url, { method, body: body === undefined ? undefined : JSON.stringify(body) })
}
export function age(date: string | null) {
  if (!date) return 'Idade não informada'
  const [year, month, day] = date.split('-').map(Number)
  const now = new Date()
  const months = (now.getFullYear() - year) * 12 + now.getMonth() + 1 - month - Number(now.getDate() < day)
  if (months < 1) return 'Menos de 1 mês'
  if (months < 12) return months === 1 ? '1 mês' : months + ' meses'
  const years = Math.floor(months / 12)
  return years === 1 ? '1 ano' : years + ' anos'
}
export function useLoad<T>(load: (signal: AbortSignal) => Promise<T>, version = 0) {
  const [state, set] = useState<{ data: T | null; error: string }>({ data: null, error: '' })
  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) set({ data, error: '' })
      })
      .catch((e) => {
        if (!controller.signal.aborted) set((previous) => ({ ...previous, error: message(e) }))
      })
    return () => controller.abort()
  }, [load, version])
  return state
}
export const loadBreeds = (signal: AbortSignal) => request<Breed[]>('/racas', { signal })
export const loadPref = (signal: AbortSignal) => request<Pref>('/conta/preferencias', { signal })
