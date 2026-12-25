import { useRef, useState, type FormEvent } from 'react'
import { useMutation } from '@apollo/client/react'
import { Link, Navigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { Field, FormError } from '../components/account/fields'
import { useAuthDestination } from '../components/account/useAuthDestination'
import { emailProblem } from '../components/account/validate'
import { SlowLoadingHint } from '../components/StatusViews'
import { heroDishes } from '../config/brand'
import { useAuth } from '../context/AuthContext'
import { LOGIN } from '../graphql/mutations'
import { usePageTitle } from '../hooks/usePageTitle'
import { friendlyError } from '../lib/errors'

interface LoginResult {
  login: { token: string; user: { id: string; name: string; email: string; role: string } }
}

export default function Login() {
  const { user, login } = useAuth()
  const { next, email: typed, query, destinationFor } = useAuthDestination()
  const [email, setEmail] = useState(typed)
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({ email: '', password: '', form: '' })
  const [logIn, { loading }] = useMutation<LoginResult>(LOGIN)
  const emailInput = useRef<HTMLInputElement>(null)
  const passwordInput = useRef<HTMLInputElement>(null)
  usePageTitle('Log in')

  // Covers both a fresh login and someone who was already logged in.
  if (user) return <Navigate to={destinationFor(user.role)} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (loading) return
    const found = { email: emailProblem(email), password: password ? '' : 'Enter your password.', form: '' }
    setErrors(found)
    if (found.email) return emailInput.current?.focus()
    if (found.password) return passwordInput.current?.focus()
    try {
      const { data } = await logIn({ variables: { email: email.trim(), password } })
      if (data) login(data.login.token, data.login.user)
    } catch (err) {
      setErrors({ email: '', password: '', form: friendlyError(err) })
      passwordInput.current?.select()
    }
  }

  const staff = next?.startsWith('/admin')
  return (
    <AuthLayout
      title="Welcome back" image={heroDishes[0].image}
      intro={staff ? 'Log in with your staff account.' : next === '/checkout' ? 'Log in and we’ll take you straight back to checkout.' : 'Log in to see your orders and repeat them in one tap.'}
      guestExit={staff ? undefined : next === '/checkout' ? { to: '/checkout', label: 'Go to checkout' } : { to: '/', label: 'See the menu' }}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field
          ref={emailInput} id="email" label="Email" type="email" value={email} autoComplete="username" error={errors.email}
          onChange={(v) => { setEmail(v); setErrors((p) => ({ ...p, email: '' })) }}
        />
        <Field
          ref={passwordInput} id="password" label="Password" type="password" value={password} autoComplete="current-password" error={errors.password}
          onChange={(v) => { setPassword(v); setErrors((p) => ({ ...p, password: '' })) }}
        />
        <FormError message={errors.form} />
        <button type="submit" aria-disabled={loading} className="btn btn-primary mt-1 w-full text-lg aria-disabled:opacity-55">{loading ? 'Logging in' : 'Log in'}</button>
        {loading && <SlowLoadingHint />}
      </form>
      <p className="mt-3 flex flex-wrap items-center gap-x-2">
        New here?
        <Link to={`/register${query}`} state={{ email }} className="inline-flex min-h-11 items-center font-bold text-accent-fg underline-offset-4 hover:underline">Create an account</Link>
      </p>
    </AuthLayout>
  )
}
