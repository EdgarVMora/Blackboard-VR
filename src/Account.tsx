import { useState, type FormEvent } from 'react'
import { supabase, useAccount } from './lib/supabase'
import { useSaveStatus } from './saving/saveSketch'

/** Inicio de sesión en la página normal, antes de entrar a MR. */
export function Account() {
  const { userId, email } = useAccount()
  const { pending } = useSaveStatus()
  return (
    <section className="account" aria-label="Cuenta">
      {!supabase && <p>Supabase no está configurado: los bocetos se guardan en este visor.</p>}
      {supabase && userId && (
        <p>
          Sesión de {email}{' '}
          <button type="button" onClick={() => supabase?.auth.signOut({ scope: 'local' })}>
            Cerrar sesión
          </button>
        </p>
      )}
      {supabase && !userId && <SignInForm />}
      {pending > 0 && (
        <p role="status">
          {pending === 1 ? '1 boceto espera' : `${pending} bocetos esperan`} en este visor para
          subirse.
        </p>
      )}
    </section>
  )
}

function SignInForm() {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!supabase) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setError(null)
    const { error: cause } = await supabase.auth.signInWithPassword({
      email: String(data.get('email')).trim(),
      password: String(data.get('password')),
    })
    setBusy(false)
    if (!cause) return
    setError(
      cause.code === 'invalid_credentials'
        ? 'Correo o contraseña incorrectos.'
        : 'No se pudo iniciar sesión. Revisa la conexión e inténtalo de nuevo.',
    )
  }

  return (
    <form onSubmit={signIn}>
      <label>
        Correo
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <label>
        Contraseña
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      <button type="submit" disabled={busy}>
        {busy ? 'Entrando…' : 'Iniciar sesión'}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
