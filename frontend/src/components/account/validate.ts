// The same rules, in the same order, as backend/src/graphql/resolvers/auth.js.
export const MIN_PASSWORD = 8

export function emailProblem(email: string) {
  const value = email.trim()
  if (!value) return 'Enter your email address.'
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a full email address, like name@example.com.'
  return ''
}

export function nameProblem(name: string) {
  if (!name.trim()) return 'Enter your name.'
  return name.trim().length > 80 ? 'Use 80 characters or fewer.' : ''
}

export function newPasswordProblem(password: string) {
  if (!password) return 'Choose a password.'
  return password.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters.` : ''
}
