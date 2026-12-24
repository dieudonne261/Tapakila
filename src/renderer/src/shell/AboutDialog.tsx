import {
  Body1,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  makeStyles,
  Subtitle2,
  tokens
} from '@fluentui/react-components'
import { t } from '../../../shared/i18n'
import { BrandMark } from '../components/BrandMark'
import { win } from '../win11'

const useStyles = makeStyles({
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
  version: { color: win.textSecondary },
  identity: { display: 'flex', flexDirection: 'column', marginTop: tokens.spacingVerticalS }
})

/** À propos de Tapakila (menu ⋯) : nom, sous-titre, version. */
export function AboutDialog(props: { open: boolean; version: string; onClose: () => void }) {
  const styles = useStyles()
  return (
    <Dialog open={props.open} onOpenChange={(_e, data) => (data.open ? undefined : props.onClose())}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{t('shell.about.title')}</DialogTitle>
          <DialogContent className={styles.content}>
            <BrandMark height={32} />
            <span className={styles.identity}>
              <Subtitle2>{t('app.name')}</Subtitle2>
              <Body1 className={styles.version}>{t('app.tagline')}</Body1>
            </span>
            <Body1 className={styles.version}>{t('shell.about.version', { version: props.version })}</Body1>
            <Body1>{t('shell.about.owner')}</Body1>
            <Body1>{t('shell.about.terms')}</Body1>
            <Body1 className={styles.version}>{t('shell.about.trademark')}</Body1>
          </DialogContent>
          <DialogActions>
            <Button appearance="primary" onClick={props.onClose}>
              {t('shell.about.close')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
