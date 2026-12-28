import { Toast, ToastTitle, useToastController } from '@fluentui/react-components'
import { errorMessage } from '../../../shared/i18n'
import { api } from '../api'
import { useFarewell } from '../start/farewell'
import { TOASTER_ID } from '../toaster'

/** Le temps que l'application se referme sur le film. */
const FAREWELL_MS = 800

/** Installe la mise à jour prête : l'application se referme sur le film, puis Tapakila se ferme et se rouvre. */
export function useInstall(): () => void {
  const farewell = useFarewell()
  const { dispatchToast } = useToastController(TOASTER_ID)
  return () => {
    farewell()
    setTimeout(() => {
      void api.update.install().then((res) => {
        if (res.ok) return
        farewell(false)
        dispatchToast(
          <Toast>
            <ToastTitle>{errorMessage(res.code, res.detail)}</ToastTitle>
          </Toast>,
          { intent: 'error' }
        )
      })
    }, FAREWELL_MS)
  }
}
