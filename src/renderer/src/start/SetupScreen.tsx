import { Button, Field, Input, MessageBar, MessageBarBody } from '@fluentui/react-components'
import { useState } from 'react'
import type { AuthState } from '../../../shared/api'
import { errorMessage, t } from '../../../shared/i18n'
import { SetupSchema } from '../../../shared/schemas'
import { api } from '../api'
import { useImport } from '../pages/settings/useImport'
import { StartForm, useActionStyles } from './StartLayout'

type FieldName = 'managerName' | 'password' | 'confirm'

/** Premier lancement, étape 1 : le compte du gérant. */
export function SetupScreen(props: { onDone: (state: AuthState) => void }) {
  const { action, other } = useActionStyles()
  const { pick, dialog } = useImport(false)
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

  async function submit(): Promise<void> {
    if (busy) return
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
    // Un champ quitté encore vide n'est pas une erreur : le gérant va peut-être importer ses données.
    onBlur: () => values[name] !== '' && setTouched((tch) => ({ ...tch, [name]: true }))
  })

  return (
    <StartForm
      step={1}
      title={t('auth.setupTitle')}
      intro={t('auth.setupIntro')}
      onSubmit={() => void submit()}
      action={
        <Button className={action} appearance="primary" type="submit" disabled={busy}>
          {t('auth.create')}
        </Button>
      }
      other={
        <>
          <Button className={other} appearance="subtle" onClick={pick}>
            {t('data.import.start')}
          </Button>
          {dialog}
        </>
      }
    >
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
    </StartForm>
  )
}
