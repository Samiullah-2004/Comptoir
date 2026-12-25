import { useRef, useState, type FormEvent } from 'react'
import { useMutation } from '@apollo/client/react'
import { Link, Navigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout'
import { Field, FormError } from '../components/account/fields'
import { useAuthDestination } from '../components/account/useAuthDestination'
import { MIN_PASSWORD, emailProblem, nameProblem, newPasswordProblem } from '../components/account/validate'
import { SlowLoadingHint } from '../components/StatusViews'
import { heroDishes } from '../config/brand'
import { useAuth } from '../context/AuthContext'
import { REGISTER } from '../graphql/mutations'
import { usePageTitle } from '../hooks/usePageTitle'
import { friendlyError } from '../lib/errors'

interface RegisterResult {
  register: { token: string; user: { id: string; name: string; email: string; role: string } }
}

const NO_ERRORS = { name: '', email: '', password: '', form: '', taken: false }

export default function Register() {
  const { user, login } = useAuth()
  const { next, email: typed, query, destinationFor } = useAuthDestination()
  const [name, setName] = useState('')
  const [email, setEmail] = useState(typed)
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState(NO_ERRORS)
  const [register, { loading }] = useMutation<RegisterResult>(REGISTER)
  const nameInput = useRef<HTMLInputElement>(null)
  const emailInput = useRef<HTMLInputElement>(null)
  const passwordInput = useRef<HTMLInputElement>(null)
  usePageTitle('Create an account')

  if (user) return <Navigate to={destinationFor(user.role)} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (loading) return
    const found = { ...NO_ERRORS, name: nameProblem(name), email: emailProblem(email), password: newPasswordProblem(password) }
    setErrors(found)
    if (found.name) return nameInput.current?.focus()
    if (found.email) return emailInput.current?.focus()
    if (found.password) return passwordInput.current?.focus()
    try {
      const { data } = await register({ variables: { name: name.trim(), email: email.trim(), password } })
      if (data) login(data.register.token, data.register.user)
    } catch (err) {
      const message = friendlyError(err)
      const taken = /already in use/i.test(message)
      setErrors({ ...NO_ERRORS, taken, form: taken ? '' : message })
      if (taken) emailInput.current?.focus()
    }
  }

  const loginLink = (label: string) => (
    <Link to={`/login${query}`} state={{ email }} className="inline-flex min-h-11 items-center font-bold text-accent-fg underline-offset-4 hover:underline">{label}</Link>
  )

  return (
    <AuthLayout
      title="Create your account" image={heroDishes[3].image}
      intro={next === '/checkout' ? 'Then we’ll take you straight back to checkout.' : 'Your orders in one place, ready to repeat.'}
      guestExit={next === '/checkout' ? { to: '/checkout', label: 'Go to checkout' } : { to: '/', label: 'See the menu' }}
    >
      <form onSubmit={submit} noValidate className="space-y-3 sm:space-y-4">
        <Field
          ref={nameInput} id="name" label="Name" value={name} autoComplete="name" maxLength={80} error={errors.name}
          onChange={(v) => { setName(v); setErrors((p) => ({ ...p, name: '' })) }}
        />
        <Field
          ref={emailInput} id="email" label="Email" type="email" value={email} autoComplete="email"
          error={errors.taken ? 'This email already has an account. Log in below, or use another email.' : errors.email}
          onChange={(v) => { setEmail(v); setErrors((p) => ({ ...p, email: '', taken: false })) }}
        />
        <Field
          ref={passwordInput} id="password" label="Password" type="password" value={password} autoComplete="new-password" error={errors.password}
          rule={{ text: `At least ${MIN_PASSWORD} characters`, met: password.length >= MIN_PASSWORD }}
          onChange={(v) => { setPassword(v); setErrors((p) => ({ ...p, password: '' })) }}
        />
        <FormError message={errors.form} />
        <button type="submit" aria-disabled={loading} className="btn btn-primary mt-1 w-full text-lg aria-disabled:opacity-55">{loading ? 'Creating your account' : 'Create account'}</button>
        {loading && <SlowLoadingHint />}
      </form>
      <p className="mt-2 flex flex-wrap items-center gap-x-2">Already have an account? {loginLink('Log in')}</p>
    </AuthLayout>
  )
}
