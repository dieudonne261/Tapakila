import { FluentProvider, Title1, webLightTheme } from '@fluentui/react-components'
import { createRoot } from 'react-dom/client'
import { t } from '../../shared/i18n'

createRoot(document.getElementById('root')!).render(
  <FluentProvider theme={webLightTheme}>
    <Title1>{t('nav.dashboard')}</Title1>
  </FluentProvider>
)
