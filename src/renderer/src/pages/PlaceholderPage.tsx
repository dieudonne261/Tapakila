import { Body1, makeStyles, Title2, tokens } from '@fluentui/react-components'
import { t, type MessageKey } from '../../../shared/i18n'

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM },
  note: { color: tokens.colorNeutralForeground2 }
})

export function PlaceholderPage(props: { titleKey: MessageKey; lot: number }) {
  const styles = useStyles()
  return (
    <div className={styles.root}>
      <Title2 as="h1">{t(props.titleKey)}</Title2>
      <Body1 className={styles.note}>{t('placeholder.comingInLot', { lot: props.lot })}</Body1>
    </div>
  )
}
