import { Body1, makeStyles } from '@fluentui/react-components'
import { t, type MessageKey } from '../../../shared/i18n'
import { Page } from '../components/Page'
import { win } from '../win11'

const useStyles = makeStyles({
  note: { color: win.textSecondary }
})

export function PlaceholderPage(props: { titleKey: MessageKey; lot: number }) {
  const styles = useStyles()
  return (
    <Page title={t(props.titleKey)}>
      <Body1 className={styles.note}>{t('placeholder.comingInLot', { lot: props.lot })}</Body1>
    </Page>
  )
}
