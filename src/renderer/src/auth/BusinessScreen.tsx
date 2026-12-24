import {
  Body1,
  Button,
  Combobox,
  Field,
  Input,
  makeStyles,
  MessageBar,
  MessageBarBody,
  Option,
  tokens
} from '@fluentui/react-components'
import { useState, type FormEvent } from 'react'
import { CURRENCIES } from '../../../shared/currency'
import { errorMessage, t } from '../../../shared/i18n'
import { SettingsPatchSchema } from '../../../shared/schemas'
import { BrandMark } from '../components/BrandMark'
import { LogoPicker } from '../components/LogoPicker'
import { updateSettings } from '../hooks/useUiSettings'
import { win } from '../win11'
import { AuthLayout } from './AuthLayout'

const useStyles = makeStyles({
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
    borderRadius: win.radiusPanel
  },
  title: {
    margin: 0,
    fontFamily: win.fontDisplay,
    fontSize: tokens.fontSizeHero700,
    lineHeight: tokens.lineHeightHero700,
    fontWeight: tokens.fontWeightSemibold
  },
  intro: { color: win.textSecondary },
  // Fluent fixe 250 px : la liste doit garder la largeur des autres champs.
  currency: { minWidth: 0 },
  actions: { display: 'flex', justifyContent: 'flex-end', paddingTop: tokens.spacingVerticalS }
})

/** Après la création du compte : ce que Tapakila écrit sur les tickets et compte dans la caisse. */
export function BusinessScreen() {
  const styles = useStyles()
  const [name, setName] = useState('')
  const [currency, setCurrency] = useState('')
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const { businessName: nameRule, currency: currencyRule } = SettingsPatchSchema.shape
  const badName = !nameRule.unwrap().safeParse(name).success
  const badCurrency = !currencyRule.unwrap().safeParse(currency).success

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault()
    setChecked(true)
    if (badName || badCurrency || busy) return
    setBusy(true)
    // Réussi : `BusinessGate` ouvre l'application.
    const res = await updateSettings({ businessName: name, currency })
    setBusy(false)
    setFailure(res.ok ? null : errorMessage(res.code, res.detail))
  }

  return (
    <AuthLayout>
      <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        <BrandMark height={24} />
        <h1 className={styles.title}>{t('business.title')}</h1>
        <Body1 className={styles.intro}>{t('business.intro')}</Body1>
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
        <div className={styles.actions}>
          <Button appearance="primary" type="submit" disabled={busy}>
            {t('business.start')}
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}
