import { Button, Field, Input, makeStyles, Subtitle2, Toast, ToastTitle, tokens, useToastController } from '@fluentui/react-components'
import { useState, type FormEvent } from 'react'
import { errorMessage, t } from '../../../../shared/i18n'
import { ChangePasswordSchema } from '../../../../shared/schemas'
import { api } from '../../api'
import { TOASTER_ID } from '../../toaster'

const useStyles = makeStyles({
  form: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL, maxWidth: '400px' },
  actions: { display: 'flex', justifyContent: 'flex-end' }
})

type FieldName = 'current' | 'next' | 'confirm'
const EMPTY = { current: '', next: '', confirm: '' }

export function AccountTab() {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const [values, setValues] = useState(EMPTY)
  const [touched, setTouched] = useState<Record<FieldName, boolean>>({ current: false, next: false, confirm: false })
  const [currentError, setCurrentError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const errors: Record<FieldName, string | null> = {
    current: currentError ?? (values.current.length > 0 ? null : t('auth.passwordRequired')),
    next: ChangePasswordSchema.shape.next.safeParse(values.next).success ? null : t('auth.passwordRule'),
    confirm: values.confirm === values.next ? null : t('auth.mismatch')
  }
  const shown = (name: FieldName): string | undefined => (touched[name] ? (errors[name] ?? undefined) : undefined)

  const field = (name: FieldName) => ({
    value: values[name],
    type: 'password' as const,
    maxLength: 128,
    onChange: (_e: unknown, data: { value: string }) => {
      setValues((v) => ({ ...v, [name]: data.value }))
      if (name === 'current') setCurrentError(null)
    },
    onBlur: () => setTouched((tch) => ({ ...tch, [name]: true }))
  })

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault()
    setTouched({ current: true, next: true, confirm: true })
    if (errors.current || errors.next || errors.confirm) return
    setBusy(true)
    const res = await api.auth.changePassword({ current: values.current, next: values.next })
    setBusy(false)
    if (res.ok) {
      setValues(EMPTY)
      setTouched({ current: false, next: false, confirm: false })
      dispatchToast(
        <Toast>
          <ToastTitle>{t('auth.changed')}</ToastTitle>
        </Toast>,
        { intent: 'success', timeout: 2500 }
      )
    } else if (res.code === 'BAD_PASSWORD') {
      setCurrentError(errorMessage(res.code))
    } else {
      dispatchToast(
        <Toast>
          <ToastTitle>{errorMessage(res.code, res.detail)}</ToastTitle>
        </Toast>,
        { intent: 'error', timeout: 4000 }
      )
    }
  }

  return (
    <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
      <Subtitle2 as="h2">{t('auth.changeTitle')}</Subtitle2>
      <Field label={t('auth.currentPassword')} required validationMessage={shown('current')}>
        <Input {...field('current')} />
      </Field>
      <Field label={t('auth.newPassword')} required validationMessage={shown('next')}>
        <Input {...field('next')} />
      </Field>
      <Field label={t('auth.confirmNew')} required validationMessage={shown('confirm')}>
        <Input {...field('confirm')} />
      </Field>
      <div className={styles.actions}>
        <Button appearance="primary" type="submit" disabled={busy}>
          {t('auth.save')}
        </Button>
      </div>
    </form>
  )
}
