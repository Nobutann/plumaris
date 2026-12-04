import { useState } from 'react'
import type { FormEvent } from 'react'
import { Brand, ErrorBox, ThemeButton } from './Shared'
import { PhotoZoom } from '../components/PhotoZoom'
import { PreferenceFields } from './PreferenceFields'
import { emptyPref, message, send } from './model'
import type { User } from './model'

export default function Auth({ onEnter }: { onEnter: (user: User) => void }) {
  const [step, setStep] = useState<'login' | 'account' | 'profile'>('login')
  const [role, setRole] = useState<'Adotante' | 'Abrigo'>('Adotante')
  const [fields, setFields] = useState({
    username: '',
    password: '',
    name: '',
    city: '',
    neighborhood: '',
    phone: '',
  })
  const [prefs, setPrefs] = useState(emptyPref)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [visible, setVisible] = useState(false)
  const signup = step !== 'login'
  function go(next: typeof step) {
    setStep(next)
    setError('')
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (step === 'account') {
      go('profile')
      return
    }
    setBusy(true)
    setError('')
    try {
      const body = signup
        ? { ...fields, role, preferences: role === 'Adotante' ? prefs : null }
        : { username: fields.username, password: fields.password }
      onEnter(await send<User>(signup ? '/conta/cadastro' : '/conta/entrar', 'POST', body))
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  function field(key: keyof typeof fields, label: string, auto: string, max: number, type = 'text') {
    return (
      <label>
        {label}
        <input
          type={type}
          autoComplete={auto}
          required
          maxLength={max}
          value={fields[key]}
          onChange={(e) => setFields({ ...fields, [key]: e.target.value })}
        />
      </label>
    )
  }
  return (
    <main className="p-auth">
      <section className="p-auth-content">
        <div className="p-auth-bar">
          <Brand />
          <ThemeButton />
        </div>
        <div className="p-auth-form">
          {signup && (
            <p className="p-kicker">{step === 'account' ? 'Cadastro · 1 de 2' : 'Cadastro · 2 de 2'}</p>
          )}
          <h1>
            {step === 'login'
              ? 'Entrar no Plumaris'
              : step === 'account'
                ? 'Criar uma conta'
                : role === 'Abrigo'
                  ? 'Contato do abrigo'
                  : 'Suas preferências'}
          </h1>
          {step === 'login' && (
            <p className="p-intro">Entre para conhecer os animais ou cuidar dos cadastros do seu abrigo.</p>
          )}
          <form onSubmit={submit}>
            {step === 'account' && (
              <fieldset className="p-fieldset">
                <legend>Como quer usar o Plumaris?</legend>
                <div className="p-options">
                  {(['Adotante', 'Abrigo'] as const).map((r) => (
                    <label key={r}>
                      <input type="radio" name="perfil" checked={r === role} onChange={() => setRole(r)} />
                      {r === 'Adotante' ? 'Quero adotar' : 'Sou uma casa de adoção'}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {step === 'account' &&
              field('name', role === 'Abrigo' ? 'Nome da instituição' : 'Nome', 'name', 120)}
            {step !== 'profile' && (
              <>
                <label>
                  Usuário
                  <input
                    autoComplete="username"
                    required
                    minLength={signup ? 3 : 1}
                    maxLength={signup ? 60 : 255}
                    pattern={signup ? '[a-zA-Z0-9._\\-]+' : undefined}
                    title={signup ? 'Use letras, números, ponto, traço ou sublinhado.' : undefined}
                    value={fields.username}
                    onChange={(e) => setFields({ ...fields, username: e.target.value })}
                  />
                </label>
                <div>
                  <label htmlFor="senha-da-conta">Senha</label>
                  <div className="p-secret">
                    <input
                      id="senha-da-conta"
                      type={visible ? 'text' : 'password'}
                      autoComplete={signup ? 'new-password' : 'current-password'}
                      required
                      minLength={signup ? 8 : 1}
                      maxLength={256}
                      value={fields.password}
                      onChange={(e) => setFields({ ...fields, password: e.target.value })}
                    />
                    <button
                      type="button"
                      aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? 'Ocultar' : 'Mostrar'}
                    </button>
                  </div>
                </div>
                {signup && <p className="p-hint">Use pelo menos 8 caracteres na senha.</p>}
              </>
            )}
            {step === 'profile' &&
              (role === 'Adotante' ? (
                <PreferenceFields value={prefs} onChange={setPrefs} />
              ) : (
                <>
                  {field('city', 'Cidade', 'address-level2', 80)}
                  {field('neighborhood', 'Bairro', 'address-level3', 80)}
                  {field('phone', 'Número de contato com DDD', 'tel', 32, 'tel')}
                  <p className="p-hint">
                    O número será mostrado a quem confirmar interesse em um animal seu.
                  </p>
                </>
              ))}
            <ErrorBox text={error} />
            <button className="p-primary p-full" disabled={busy}>
              {busy
                ? 'Aguarde…'
                : step === 'login'
                  ? 'Entrar'
                  : step === 'account'
                    ? 'Continuar'
                    : 'Concluir cadastro'}
            </button>
            {step === 'profile' && (
              <button className="p-link" type="button" onClick={() => go('account')}>
                Voltar
              </button>
            )}
          </form>
          {step !== 'profile' && (
            <div className="p-auth-alt">
              {signup ? 'Já tem uma conta?' : 'Primeira vez aqui?'}{' '}
              <button className="p-link" onClick={() => go(signup ? 'login' : 'account')}>
                {signup ? 'Entrar' : 'Criar uma conta'}
              </button>
            </div>
          )}
        </div>
      </section>
      <figure className="p-auth-photo">
        <PhotoZoom
          name="Yumí"
          className="p-zoom-cover"
          renderPhoto={() => <img src="/fotos/capa-yumi.webp" alt="Yumí, da Casa Pamala" />}
        >
          <picture>
            <source media="(min-width: 761px)" srcSet="/fotos/capa-yumi.webp" />
            <img
              src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="
              width="651"
              height="1000"
              alt="Yumí, gata de olhos azuis da Casa Pamala"
            />
          </picture>
        </PhotoZoom>
        <figcaption>
          <span>Gata · Casa Pamala</span>
          <strong>Yumí</strong>
        </figcaption>
      </figure>
    </main>
  )
}
