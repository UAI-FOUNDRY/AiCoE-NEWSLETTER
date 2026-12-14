import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react'
import { updatePassword } from './api'
import { portalPathForUser } from './portal-routing'
import { useStore } from './store'
import { btn, clubName, ghost, input } from './ui'
import type { User } from './mock'

function roleLabel(user: User): string {
  if (user.role === 'primary_admin') return 'COE Super Admin'
  if (user.role === 'secondary_admin') return 'Secondary Admin'
  if (user.role === 'club_admin') {
    const position = user.representativePosition === 'president' ? 'Club President' : 'Club Vice President'
    return user.club ? `${position} · ${clubName(user.club)}` : position
  }
  return 'Student / Guest'
}

interface PasswordFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  visible: boolean
  onToggleVisibility: () => void
  autoComplete: string
  placeholder: string
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  visible,
  onToggleVisibility,
  autoComplete,
  placeholder,
}: PasswordFieldProps) {
  return (
    <div>
      <label className="mb-1.5 block font-mono text-sm" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          className={`${input} pr-12`}
          value={value}
          onChange={event => onChange(event.target.value)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          minLength={8}
          maxLength={128}
          required
        />
        <button
          type="button"
          className="!absolute inset-y-0 right-1.5 my-auto grid h-9 w-9 place-items-center rounded-lg text-ink/60 hover:bg-ink/5 hover:text-ink"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={onToggleVisibility}
        >
          {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
        </button>
      </div>
    </div>
  )
}

export function AccountSettings() {
  const { user } = useStore()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)

  if (!user) return null
  const portalPath = portalPathForUser(user)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setError('Enter your current password, new password, and confirmation.')
      return
    }
    if (!newPassword.trim() || newPassword.length < 8 || newPassword.length > 128) {
      setError('Password must be 8 to 128 characters.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setError('New password and confirmation do not match.')
      return
    }

    setSaving(true)
    try {
      const result = await updatePassword(currentPassword, newPassword, confirmNewPassword)
      setSuccess(result.message || 'Password updated successfully.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      setShowCurrentPassword(false)
      setShowNewPassword(false)
      setShowConfirmPassword(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update your password. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-ink/55">Account Settings</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Profile &amp; security</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-ink/65">
            Review your Universal AI University account details and update your password while signed in.
          </p>
        </div>
        {portalPath && (
          <Link className={ghost} to={portalPath}>
            Back to My Portal
          </Link>
        )}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <section aria-labelledby="profile-summary-heading" className="rounded-2xl border border-ink/10 bg-white p-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck size={18} className="text-violet" aria-hidden />
            <h2 id="profile-summary-heading" className="text-xl font-bold tracking-tight">
              Account profile
            </h2>
          </div>
          <dl className="mt-5 space-y-4 text-sm">
            <div>
              <dt className="font-mono text-xs uppercase tracking-wider text-ink/55">Full name</dt>
              <dd className="mt-1 font-semibold text-ink">{user.name}</dd>
            </div>
            <div>
              <dt className="font-mono text-xs uppercase tracking-wider text-ink/55">University email</dt>
              <dd className="mt-1 break-all text-ink/85">{user.email}</dd>
            </div>
            <div>
              <dt className="font-mono text-xs uppercase tracking-wider text-ink/55">Role</dt>
              <dd className="mt-1 text-ink/85">{roleLabel(user)}</dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="update-password-heading" className="rounded-2xl border border-ink/10 bg-white p-6">
          <div className="flex items-center gap-2.5">
            <KeyRound size={18} className="text-violet" aria-hidden />
            <h2 id="update-password-heading" className="text-xl font-bold tracking-tight">
              Update Password
            </h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-ink/65">
            Verify your current password to set a new password of 8 to 128 characters. Your session stays active after updating.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <PasswordField
              id="current-password"
              label="Current Password"
              value={currentPassword}
              onChange={setCurrentPassword}
              visible={showCurrentPassword}
              onToggleVisibility={() => setShowCurrentPassword(value => !value)}
              autoComplete="current-password"
              placeholder="Enter current password"
            />
            <PasswordField
              id="new-password"
              label="New Password"
              value={newPassword}
              onChange={setNewPassword}
              visible={showNewPassword}
              onToggleVisibility={() => setShowNewPassword(value => !value)}
              autoComplete="new-password"
              placeholder="8 to 128 characters"
            />
            <PasswordField
              id="confirm-new-password"
              label="Confirm New Password"
              value={confirmNewPassword}
              onChange={setConfirmNewPassword}
              visible={showConfirmPassword}
              onToggleVisibility={() => setShowConfirmPassword(value => !value)}
              autoComplete="new-password"
              placeholder="Re-enter new password"
            />

            <p className="text-xs leading-5 text-ink/60">
              Use 8 to 128 characters. Your next sign-in will require the updated password.
            </p>

            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}

            {success && (
              <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
                {success}
              </div>
            )}

            <button type="submit" disabled={saving} className={btn}>
              {saving ? 'Updating password…' : 'Update Password'}
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
