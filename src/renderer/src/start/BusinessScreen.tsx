import {
  Button,
  Combobox,
  Field,
  Input,
  makeStyles,
  MessageBar,
  MessageBarBody,
  Option
} from '@fluentui/react-components'
import { useState } from 'react'
import { CURRENCIES } from '../../../shared/currency'
import { errorMessage, t } from '../../../shared/i18n'
import { SettingsPatchSchema } from '../../../shared/schemas'
import { LogoPicker } from '../components/LogoPicker'
import { updateSettings } from '../hooks/useUiSettings'
import { StartForm, useActionStyles } from './StartLayout'

const useStyles = makeStyles({
  // Fluent fixe 250 px : la liste doit garder la largeur des autres champs.
  currency: { minWidth: 0 }
})

/** Premier lancement, étape 2 : ce que Tapakila écrit sur les tickets et compte dans la caisse. */
export function BusinessScreen() {
  const styles = useStyles()
  const { action } = useActionStyles()
  const [name, setName] = useState('')
  const [currency, setCurrency] = useState('')
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const { businessName: nameRule, currency: currencyRule } = SettingsPatchSchema.shape
  const badName = !nameRule.unwrap().safeParse(name).success
  const badCurrency = !currencyRule.unwrap().safeParse(currency).success

  async function submit(): Promise<void> {
    setChecked(true)
    if (badName || badCurrency || busy) return
    setBusy(true)
    // Réussi : `StartGate` ouvre l'application.
    const res = await updateSettings({ businessName: name, currency })
    setBusy(false)
    setFailure(res.ok ? null : errorMessage(res.code, res.detail))
  }

  return (
    <StartForm
      step={2}
      title={t('business.title')}
      intro={t('business.intro')}
      onSubmit={() => void submit()}
      action={
        <Button className={action} appearance="primary" type="submit" disabled={busy}>
          {t('business.start')}
        </Button>
      }
    >
      {failure ? (
        <MessageBar intent="error" layout="multiline">
          <MessageBarBody>{failure}</MessageBarBody>
        </MessageBar>
      ) : null}
      <Field label={t('business.name')} required validationMessage={checked && badName ? t('business.nameRule') : undefined}>
        <Input value={name} maxLength={60} autoFocus onChange={(_e, d) => setName(d.value)} />
      </Field>
      <Field
        label={t('business.currency')}
        required
        hint={t('business.currencyHint')}
        validationMessage={checked && badCurrency ? t('business.currencyRule') : undefined}
      >
        <Combobox
          className={styles.currency}
          freeform
          value={currency}
          selectedOptions={CURRENCIES.includes(currency) ? [currency] : []}
          maxLength={8}
          onChange={(e) => setCurrency(e.target.value)}
          onOptionSelect={(_e, d) => {
            if (d.optionValue) setCurrency(d.optionValue)
          }}
        >
          {CURRENCIES.map((c) => (
            <Option key={c} value={c}>
              {c}
            </Option>
          ))}
        </Combobox>
      </Field>
      <Field label={t('business.logo')} hint={t('business.logoHint')}>
        <LogoPicker />
      </Field>
    </StartForm>
  )
}
