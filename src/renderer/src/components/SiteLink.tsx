import { Button } from '@fluentui/react-components'
import { Open16Regular } from '@fluentui/react-icons'
import { SITE_NAME } from '../../../shared/site'
import { api } from '../api'

/** Site du développeur, ouvert dans le navigateur de Windows. */
export function SiteLink(props: { className?: string; subtle?: boolean }) {
  return (
    <Button
      className={props.className}
      appearance={props.subtle ? 'subtle' : 'secondary'}
      icon={<Open16Regular />}
      iconPosition="after"
      onClick={() => void api.app.openSite()}
    >
      {SITE_NAME}
    </Button>
  )
}
