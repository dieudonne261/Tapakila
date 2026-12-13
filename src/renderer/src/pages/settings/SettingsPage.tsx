import { Body1, makeStyles, Tab, TabList, Title2, tokens } from '@fluentui/react-components'
import { useState } from 'react'
import { t } from '../../../../shared/i18n'
import { AppearanceTab } from './AppearanceTab'

type SettingsTab = 'routers' | 'appearance' | 'account'

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL },
  panel: { paddingTop: tokens.spacingVerticalS },
  note: { color: tokens.colorNeutralForeground2 }
})

export function SettingsPage() {
  const styles = useStyles()
  const [tab, setTab] = useState<SettingsTab>('routers')
  return (
    <div className={styles.root}>
      <Title2 as="h1">{t('nav.settings')}</Title2>
      <TabList selectedValue={tab} onTabSelect={(_e, data) => setTab(data.value as SettingsTab)}>
        <Tab value="routers">{t('settings.tabs.routers')}</Tab>
        <Tab value="appearance">{t('settings.tabs.appearance')}</Tab>
        <Tab value="account">{t('settings.tabs.account')}</Tab>
      </TabList>
      <div className={styles.panel} role="tabpanel">
        {tab === 'appearance' ? <AppearanceTab /> : <Body1 className={styles.note}>{t('placeholder.comingSoon')}</Body1>}
      </div>
    </div>
  )
}
