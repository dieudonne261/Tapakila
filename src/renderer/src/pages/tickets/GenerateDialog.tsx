import {
  Body1Strong,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Dropdown,
  Field,
  Input,
  makeStyles,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  Option,
  tokens,
  type InputProps
} from '@fluentui/react-components'
import { useState, type KeyboardEvent } from 'react'
import type { RouterView, TicketMode } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { CODE_KINDS, type CodeKind } from '../../../../shared/ticket-codes'
import { api } from '../../api'
import { useProfiles } from '../../hooks/useProfiles'
import { priceText, validityText } from '../../../../shared/format'
import { emptyTicketForm, validateTickets, type TicketField, type TicketFormValues } from '../../tickets/ticket-form'

const useStyles = makeStyles({
  surface: { maxWidth: '600px' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
    alignItems: 'start',
    columnGap: tokens.spacingHorizontalL,
    rowGap: tokens.spacingVerticalM,
    paddingTop: tokens.spacingVerticalS
  },
  wide: { gridColumn: '1 / -1' },
  input: { minWidth: 0 },
  withUnit: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 110px',
    columnGap: tokens.spacingHorizontalS
  }
})

const MODES: readonly TicketMode[] = ['code', 'pair']
const TIME_UNITS = ['m', 'h', 'd'] as const
const DATA_UNITS = ['mb', 'gb'] as const

export function GenerateDialog(props: {
  router: RouterView
  onClose: () => void
  onStarted: () => void
  onOpenProfiles: () => void
}) {
  const styles = useStyles()
  const { router } = props
  const { profiles, error: profilesError } = useProfiles(router.id, true)
  const [values, setValues] = useState<TicketFormValues>(emptyTicketForm)
  const [touched, setTouched] = useState<ReadonlySet<TicketField>>(new Set())
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const { errors, input } = validateTickets(values, router.id)
  const profile = profiles?.find((p) => p.name === values.profile)
  const problem = !profile
    ? null
    : profile.price === null
      ? 'PROFILE_NO_PRICE'
      : profile.expire !== 'none' && !profile.monitored
        ? 'PROFILE_INACTIVE'
        : null

  const shown = (field: TicketField): string | undefined =>
    submitted || touched.has(field) ? errors[field] : undefined
  const update = (patch: Partial<TicketFormValues>): void => setValues((v) => ({ ...v, ...patch }))
  const text = (
    key: 'quantity' | 'length' | 'prefix' | 'note' | 'time' | 'data',
    field: TicketField,
    maxLength: number
  ): Partial<InputProps> => ({
    className: styles.input,
    value: values[key],
    maxLength,
    onChange: (_e, d) => update({ [key]: d.value }),
    onBlur: () => setTouched((s) => new Set(s).add(field))
  })

  async function generate(): Promise<void> {
    if (saving) return
    setSubmitted(true)
    if (!input || problem) return
    setSaving(true)
    setFailure(null)
    const res = await api.tickets.create(input)
    setSaving(false)
    if (res.ok) props.onStarted()
    else setFailure(errorMessage(res.code, res.detail))
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault()
      void generate()
    }
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open ? undefined : props.onClose())}>
      <DialogSurface className={styles.surface} onKeyDown={onKeyDown}>
        <DialogBody>
          <DialogTitle>{t('tickets.dialog.title', { router: router.name })}</DialogTitle>
          <DialogContent className={styles.grid}>
            <Field data-guide="tickets.profile" label={t('tickets.dialog.profile')} required validationMessage={shown('profile')}>
              <Dropdown
                className={styles.input}
                placeholder={t(profiles ? 'tickets.dialog.choose' : 'tickets.dialog.loading')}
                disabled={!profiles}
                value={values.profile}
                selectedOptions={values.profile === '' ? [] : [values.profile]}
                onOptionSelect={(_e, d) => d.optionValue && update({ profile: d.optionValue })}
              >
                {(profiles ?? []).map((p) => (
                  <Option key={p.id} value={p.name} text={p.name}>
                    {t('tickets.dialog.profileOption', {
                      name: p.name,
                      price: priceText(p.price, router.currency),
                      validity: validityText(p.validity)
                    })}
                  </Option>
                ))}
              </Dropdown>
            </Field>
            <Field data-guide="tickets.quantity" label={t('tickets.dialog.quantity')} required validationMessage={shown('quantity')}>
              <Input {...text('quantity', 'quantity', 3)} inputMode="numeric" />
            </Field>
            {problem ? (
              <MessageBar className={styles.wide} intent="warning" layout="multiline">
                <MessageBarBody>{errorMessage(problem)}</MessageBarBody>
                <MessageBarActions>
                  <Button size="medium" onClick={props.onOpenProfiles}>
                    {t('tickets.dialog.openProfiles')}
                  </Button>
                </MessageBarActions>
              </MessageBar>
            ) : null}
            <Field data-guide="tickets.kind" label={t('tickets.dialog.kind')}>
              <Dropdown
                className={styles.input}
                value={t(`tickets.kinds.${values.kind}`)}
                selectedOptions={[values.kind]}
                onOptionSelect={(_e, d) => d.optionValue && update({ kind: d.optionValue as CodeKind })}
              >
                {CODE_KINDS.map((kind) => (
                  <Option key={kind} value={kind}>
                    {t(`tickets.kinds.${kind}`)}
                  </Option>
                ))}
              </Dropdown>
            </Field>
            <Field data-guide="tickets.kind" label={t('tickets.dialog.length')} required validationMessage={shown('length')}>
              <Input {...text('length', 'length', 2)} inputMode="numeric" />
            </Field>
            <Field data-guide="tickets.mode" className={styles.wide} label={t('tickets.dialog.mode')}>
              <Dropdown
                value={t(`tickets.modes.${values.mode}`)}
                selectedOptions={[values.mode]}
                onOptionSelect={(_e, d) => d.optionValue && update({ mode: d.optionValue as TicketMode })}
              >
                {MODES.map((mode) => (
                  <Option key={mode} value={mode}>
                    {t(`tickets.modes.${mode}`)}
                  </Option>
                ))}
              </Dropdown>
            </Field>
            <Field label={t('tickets.dialog.prefix')} validationMessage={shown('prefix')}>
              <Input {...text('prefix', 'prefix', 6)} />
            </Field>
            <Field data-guide="tickets.note" label={t('tickets.dialog.note')} validationMessage={shown('note')}>
              <Input {...text('note', 'note', 30)} />
            </Field>
            <Field
              label={t('tickets.dialog.time')}
              hint={t('tickets.dialog.optional')}
              validationMessage={shown('timeLimit')}
            >
              <div className={styles.withUnit}>
                <Input {...text('time', 'timeLimit', 5)} aria-label={t('tickets.dialog.time')} inputMode="numeric" />
                <Dropdown
                  className={styles.input}
                  aria-label={t('profiles.dialog.unit')}
                  value={t(`profiles.units.${values.timeUnit}`)}
                  selectedOptions={[values.timeUnit]}
                  onOptionSelect={(_e, d) => update({ timeUnit: d.optionValue as TicketFormValues['timeUnit'] })}
                >
                  {TIME_UNITS.map((unit) => (
                    <Option key={unit} value={unit}>
                      {t(`profiles.units.${unit}`)}
                    </Option>
                  ))}
                </Dropdown>
              </div>
            </Field>
            <Field
              label={t('tickets.dialog.data')}
              hint={t('tickets.dialog.optional')}
              validationMessage={shown('dataLimit')}
            >
              <div className={styles.withUnit}>
                <Input {...text('data', 'dataLimit', 7)} aria-label={t('tickets.dialog.data')} inputMode="decimal" />
                <Dropdown
                  className={styles.input}
                  aria-label={t('profiles.dialog.unit')}
                  value={t(`tickets.units.${values.dataUnit}`)}
                  selectedOptions={[values.dataUnit]}
                  onOptionSelect={(_e, d) => update({ dataUnit: d.optionValue as TicketFormValues['dataUnit'] })}
                >
                  {DATA_UNITS.map((unit) => (
                    <Option key={unit} value={unit}>
                      {t(`tickets.units.${unit}`)}
                    </Option>
                  ))}
                </Dropdown>
              </div>
            </Field>
            {input && profile && profile.price !== null ? (
              <Body1Strong className={styles.wide} data-guide="tickets.total">
                {t('tickets.dialog.total', {
                  n: input.quantity,
                  price: priceText(profile.price, router.currency),
                  total: priceText(input.quantity * profile.price, router.currency)
                })}
              </Body1Strong>
            ) : null}
            {(failure ?? profilesError) ? (
              <MessageBar className={styles.wide} intent="error" layout="multiline">
                <MessageBarBody>{failure ?? profilesError}</MessageBarBody>
              </MessageBar>
            ) : null}
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={props.onClose}>
              {t('common.cancel')}
            </Button>
            <Button
              data-guide="tickets.total"
              appearance="primary"
              disabled={saving || problem !== null}
              onClick={() => void generate()}
            >
              {t('tickets.dialog.generate')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
