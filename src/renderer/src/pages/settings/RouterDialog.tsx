import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  makeStyles,
  MessageBar,
  MessageBarBody,
  Switch,
  Toast,
  ToastTitle,
  tokens,
  useToastController,
  type InputProps
} from '@fluentui/react-components'
import { useState, type KeyboardEvent } from 'react'
import type { Result } from '../../../../shared/result'
import type { RouterView } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import {
  emptyForm,
  formFromView,
  testInput,
  validateForm,
  withTls,
  type RouterField,
  type RouterFormValues
} from '../../routers/router-form'
import { useUiSettings } from '../../hooks/useUiSettings'
import { TOASTER_ID } from '../../toaster'

const useStyles = makeStyles({
  surface: { maxWidth: '560px' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
    alignItems: 'start',
    columnGap: tokens.spacingHorizontalL,
    rowGap: tokens.spacingVerticalM,
    paddingTop: tokens.spacingVerticalS
  },
  wide: { gridColumn: '1 / -1' },
  hostRow: {
    gridColumn: '1 / -1',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 120px',
    columnGap: tokens.spacingHorizontalL,
    alignItems: 'start'
  },
  input: { minWidth: 0 },
  message: { gridColumn: '1 / -1' },
  checkbox: { alignSelf: 'end' }
})

type Notice = { intent: 'success' | 'warning' | 'error'; text: string }

/** Ajout (`router` nul) ou modification d'un routeur. Monté seulement quand il est ouvert. */
export function RouterDialog(props: { router: RouterView | null; onClose: () => void; onSaved: () => void }) {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const settings = useUiSettings()
  const id = props.router?.id ?? null
  const [values, setValues] = useState<RouterFormValues>(() => 
    props.router ? formFromView(props.router) : emptyForm(settings?.currency ?? '')
  )
  const [touched, setTouched] = useState<ReadonlySet<RouterField>>(new Set())
  const [submitted, setSubmitted] = useState(false)
  const [nameTaken, setNameTaken] = useState(false)
  const [testing, setTesting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  const errors = validateForm(values, id).errors
  const shown = (field: RouterField): string | undefined => {
    if (field === 'name' && nameTaken) return errorMessage('DUPLICATE_NAME')
    return submitted || touched.has(field) ? errors[field] : undefined
  }
  const touch = (field: RouterField) => () => setTouched((s) => new Set(s).add(field))
  const update = (patch: Partial<RouterFormValues>): void => {
    setValues((v) => ({ ...v, ...patch }))
    if ('name' in patch) setNameTaken(false)
  }
  const text = (field: Exclude<RouterField, 'port'>, maxLength: number): Partial<InputProps> => ({
    className: styles.input,
    value: values[field],
    maxLength,
    onChange: (_e, data) => update({ [field]: data.value }),
    onBlur: touch(field)
  })

  async function runTest(): Promise<void> {
    const input = testInput(values, id)
    if (!input) {
      setTouched((s) => new Set([...s, 'host', 'port', 'username', 'password']))
      return
    }
    setTesting(true)
    setNotice(null)
    const res = await api.routers.test(input)
    setTesting(false)
    if (!res.ok) return setNotice({ intent: 'error', text: errorMessage(res.code, res.detail) })
    const { unlock, ...router } = res.value
    setNotice(
      unlock === null
        ? { intent: 'success', text: t('routers.dialog.testOk', router) }
        : { intent: 'warning', text: errorMessage('ROUTER_DEVICE_MODE', unlock) }
    )
  }

  async function save(): Promise<void> {
    if (saving) return
    setSubmitted(true)
    let res: Result<RouterView>
    if (id === null) {
      const { input } = validateForm(values, null)
      if (!input) return
      setSaving(true)
      res = await api.routers.create(input)
    } else {
      const { input } = validateForm(values, id)
      if (!input) return
      setSaving(true)
      res = await api.routers.update(input)
    }
    setSaving(false)
    if (res.ok) {
      dispatchToast(
        <Toast>
          <ToastTitle>{t('routers.saved')}</ToastTitle>
        </Toast>,
        { intent: 'success', timeout: 2500 }
      )
      props.onSaved()
    } else if (res.code === 'DUPLICATE_NAME') {
      setNameTaken(true)
    } else {
      setNotice({ intent: 'error', text: errorMessage(res.code, res.detail) })
    }
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault()
      void save()
    }
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open ? undefined : props.onClose())}>
      <DialogSurface className={styles.surface} onKeyDown={onKeyDown}>
        <DialogBody>
          <DialogTitle>{t(id === null ? 'routers.dialog.addTitle' : 'routers.dialog.editTitle')}</DialogTitle>
          <DialogContent className={styles.grid}>
            <Field className={styles.wide} label={t('routers.dialog.name')} required validationMessage={shown('name')}>
              <Input {...text('name', 40)} autoFocus />
            </Field>
            <div className={styles.hostRow}>
              <Field label={t('routers.dialog.host')} required validationMessage={shown('host')}>
                <Input {...text('host', 253)} placeholder="192.168.88.1" />
              </Field>
              <Field label={t('routers.dialog.port')} required validationMessage={shown('port')}>
                <Input
                  className={styles.input}
                  value={values.port}
                  maxLength={5}
                  inputMode="numeric"
                  onChange={(_e, data) => update({ port: data.value, portEdited: true })}
                  onBlur={touch('port')}
                />
              </Field>
            </div>
            <Switch
              className={styles.wide}
              label={t('routers.dialog.tls')}
              checked={values.useTls}
              onChange={(_e, data) => setValues((v) => withTls(v, data.checked))}
            />
            <Field label={t('routers.dialog.username')} required validationMessage={shown('username')}>
              <Input {...text('username', 64)} />
            </Field>
            {id !== null && !values.changePassword ? (
              <Checkbox
                className={styles.checkbox}
                label={t('routers.dialog.changePassword')}
                checked={false}
                onChange={() => update({ changePassword: true })}
              />
            ) : (
              <Field
                label={t('routers.dialog.password')}
                validationMessage={shown('password')}
                hint={id === null ? t('routers.dialog.passwordHint') : undefined}
              >
                <Input {...text('password', 128)} type="password" autoComplete="new-password" autoFocus={id !== null} />
              </Field>
            )}
            <Field label={t('routers.dialog.hotspotName')} validationMessage={shown('hotspotName')}>
              <Input {...text('hotspotName', 40)} />
            </Field>
            <Field label={t('routers.dialog.currency')} required validationMessage={shown('currency')}>
              <Input {...text('currency', 8)} />
            </Field>
            {notice ? (
              <MessageBar className={styles.message} intent={notice.intent} layout="multiline">
                <MessageBarBody>{notice.text}</MessageBarBody>
              </MessageBar>
            ) : null}
          </DialogContent>
          <DialogActions position="start">
            <Button
              data-guide="settings.test"
              appearance="secondary"
              disabled={testing}
              onClick={() => void runTest()}
            >
              {testing ? t('routers.dialog.testing') : t('routers.dialog.test')}
            </Button>
          </DialogActions>
          <DialogActions position="end">
            <Button appearance="secondary" onClick={props.onClose}>
              {t('common.cancel')}
            </Button>
            <Button appearance="primary" disabled={saving} title={t('routers.dialog.shortcut')} onClick={() => void save()}>
              {t('routers.dialog.save')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
