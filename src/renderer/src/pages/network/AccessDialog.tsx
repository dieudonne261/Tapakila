import {
  Body1,
  Button,
  Combobox,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  makeStyles,
  MessageBar,
  MessageBarBody,
  Option,
  Radio,
  RadioGroup,
  tokens
} from '@fluentui/react-components'
import { useEffect, useState } from 'react'
import type { AccessAddInput, NetworkDevice } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { checkAccess, deviceLabel, matchDevices } from '../../network/network-view'

const useStyles = makeStyles({
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM }
})

/** Laisser passer un appareil sans ticket, ou le bloquer. */
export function AccessDialog(props: {
  routerId: number
  /** MAC qui ont déjà un accès. */
  taken: readonly string[]
  onClose: () => void
  onDone: (added: AccessAddInput) => void
}) {
  const styles = useStyles()
  const { routerId } = props
  const [devices, setDevices] = useState<NetworkDevice[]>([])
  const [device, setDevice] = useState<NetworkDevice | null>(null)
  const [text, setText] = useState('')
  const [type, setType] = useState<AccessAddInput['type']>('bypassed')
  const [name, setName] = useState('')
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const { errors, input } = checkAccess(routerId, { mac: device?.mac ?? text, type, name })
  const choices = matchDevices(devices, props.taken, device ? '' : text)

  // Sans cette liste, la MAC se tape toujours : un échec n'empêche rien.
  useEffect(() => {
    let alive = true
    void api.network.devices({ routerId }).then((res) => {
      if (alive && res.ok) setDevices(res.value)
    })
    return () => {
      alive = false
    }
  }, [routerId])

  function choose(mac: string | undefined): void {
    const found = devices.find((d) => d.mac === mac)
    if (!found) return
    setDevice(found)
    setText(deviceLabel(found))
    if (name.trim() === '') setName(found.name.slice(0, 40))
  }

  async function save(): Promise<void> {
    setChecked(true)
    if (!input || busy) return
    setBusy(true)
    setFailure(null)
    const res = await api.network.addAccess(input)
    setBusy(false)
    if (res.ok) props.onDone(input)
    else setFailure(errorMessage(res.code, res.detail))
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open || busy ? undefined : props.onClose())}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{t('network.add.title')}</DialogTitle>
          <DialogContent className={styles.content}>
            <Field
              data-guide="network.add"
              label={t('network.add.device')}
              required
              hint={t('network.add.deviceHint')}
              validationMessage={checked ? errors.mac : undefined}
            >
              <Combobox
                freeform
                expandIcon={{ 'aria-label': t('network.add.openList') }}
                autoFocus
                value={text}
                selectedOptions={device ? [device.mac] : []}
                onChange={(e) => {
                  setDevice(null)
                  setText(e.target.value)
                }}
                onOptionSelect={(_e, d) => choose(d.optionValue)}
              >
                {choices.map((d) => (
                  <Option key={d.mac} value={d.mac}>
                    {deviceLabel(d)}
                  </Option>
                ))}
              </Combobox>
            </Field>
            <Field label={t('network.add.type')}>
              <RadioGroup value={type} onChange={(_e, d) => setType(d.value as AccessAddInput['type'])}>
                <div data-guide="network.bypass">
                  <Radio value="bypassed" label={t('network.types.bypassed')} />
                </div>
                <div data-guide="network.block">
                  <Radio value="blocked" label={t('network.types.blocked')} />
                </div>
              </RadioGroup>
            </Field>
            <Body1>{t(`network.add.note.${type}`)}</Body1>
            <Field data-guide="network.add" label={t('network.add.name')} required validationMessage={checked ? errors.name : undefined}>
              <Input
                value={name}
                maxLength={40}
                placeholder={t('network.add.namePlaceholder')}
                onChange={(_e, d) => setName(d.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void save()
                }}
              />
            </Field>
            {failure ? (
              <MessageBar intent="error" layout="multiline">
                <MessageBarBody>{failure}</MessageBarBody>
              </MessageBar>
            ) : null}
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" disabled={busy} onClick={props.onClose}>
              {t('common.cancel')}
            </Button>
            <Button appearance="primary" disabled={busy} onClick={() => void save()}>
              {t(type === 'blocked' ? 'network.add.block' : 'network.add.allow')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
