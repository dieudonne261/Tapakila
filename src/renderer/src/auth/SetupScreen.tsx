import { Body1, Button, Field, Input, makeStyles, MessageBar, MessageBarBody, tokens } from '@fluentui/react-components'
import { useState, type FormEvent } from 'react'
import type { AuthState } from '../../../shared/api'
import { errorMessage, t } from '../../../shared/i18n'
import { SetupSchema } from '../../../shared/schemas'
import { api } from '../api'
import { BrandMark } from '../components/BrandMark'
import { win } from '../win11'
import { AuthLayout } from './AuthLayout'

const useStyles = makeStyles({
  // Panneau de première configuration, comme l'installation de Windows : carte sur Mica.
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    width: '440px',
    maxWidth: '100%',
    boxSizing: 'border-box',
    padding: '32px',
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusOverlay
  },
  title: {
    margin: 0,
    fontFamily: win.fontDisplay,
    fontSize: tokens.fontSizeHero700,
    lineHeight: tokens.lineHeightHero700,
    fontWeight: tokens.fontWeightSemibold
  },
  intro: { color: win.textSecondary },
  actions: {
    display: 'flex',
    justifyContent: 'flex-end',
    paddingTop: tokens.spacingVerticalS
  }
})

type FieldName = 'managerName' | 'password' | 'confirm'

export function SetupScreen(props: { onDone: (state: AuthState) => void }) {
  const styles = useStyles()
  const [values, setValues] = useState({
    managerName: '',
    password: '',
    confirm: ''
  })
  const [touched, setTouched] = useState<Record<FieldName, boolean>>({
    managerName: false,
    password: false,
    confirm: false
  })
  const [busy, setBusy] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const errors: Record<FieldName, string | null> = {
    managerName: SetupSchema.shape.managerName.safeParse(values.managerName).success ? null : t('auth.nameRule'),
    password: SetupSchema.shape.password.safeParse(values.password).success ? null : t('auth.passwordRule'),
    confirm: values.confirm === values.password ? null : t('auth.mismatch')
  }
  const shown = (name: FieldName): string | undefined => (touched[name] ? (errors[name] ?? undefined) : undefined)

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault()
    setTouched({ managerName: true, password: true, confirm: true })
    if (errors.managerName || errors.password || errors.confirm) return
    setBusy(true)
    setServerError(null)
    const res = await api.auth.setup({
      managerName: values.managerName,
      password: values.password
    })
    setBusy(false)
    if (res.ok) props.onDone(res.value)
    else setServerError(errorMessage(res.code, res.detail))
  }

  const field = (name: FieldName) => ({
    value: values[name],
    onChange: (_e: unknown, data: { value: string }) => setValues((v) => ({ ...v, [name]: data.value })),
    onBlur: () => setTouched((tch) => ({ ...tch, [name]: true }))
  })

  return (
    <AuthLayout>
      <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        <BrandMark height={24} />
        <h1 className={styles.title}>{t('auth.setupTitle')}</h1>
        <Body1 className={styles.intro}>{t('auth.setupIntro')}</Body1>
        {serverError ? (
          <MessageBar intent="error">
            <MessageBarBody>{serverError}</MessageBarBody>
          </MessageBar>
        ) : null}
        <Field label={t('auth.managerName')} required validationMessage={shown('managerName')}>
          <Input {...field('managerName')} maxLength={60} autoFocus />
        </Field>
        <Field label={t('auth.password')} required validationMessage={shown('password')}>
          <Input {...field('password')} type="password" maxLength={128} />
        </Field>
        <Field label={t('auth.confirm')} required validationMessage={shown('confirm')}>
          <Input {...field('confirm')} type="password" maxLength={128} />
        </Field>
        <div className={styles.actions}>
          <Button appearance="primary" type="submit" disabled={busy}>
            {t('auth.create')}
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}
