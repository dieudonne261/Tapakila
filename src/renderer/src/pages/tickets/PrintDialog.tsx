import {
  Body1,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Dropdown,
  Field,
  makeStyles,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  Option,
  Spinner,
  tokens
} from '@fluentui/react-components'
import { useEffect, useState, type KeyboardEvent } from 'react'
import type { BatchView, PrintPreview } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { SHEET_MODELS, type SheetModel } from '../../../../shared/print'
import type { ErrorCode, Result } from '../../../../shared/result'
import { api } from '../../api'

const MODEL_KEY = 'tapakila.sheetModel'

const useStyles = makeStyles({
  surface: { maxWidth: '980px', width: 'calc(100vw - 64px)' },
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM },
  options: { display: 'flex', alignItems: 'end', gap: tokens.spacingHorizontalL, flexWrap: 'wrap' },
  model: { width: '280px' },
  summary: { paddingBottom: '6px' },
  preview: {
    display: 'grid',
    placeItems: 'center',
    height: 'max(220px, calc(100vh - 380px))',
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    overflow: 'hidden'
  },
  frame: { width: '100%', height: '100%', border: 0 }
})

interface Failure {
  code: ErrorCode
  text: string
}

const failureOf = (res: Extract<Result<unknown>, { ok: false }>): Failure => ({
  code: res.code,
  text: errorMessage(res.code, res.detail)
})

function savedModel(): SheetModel {
  const saved = localStorage.getItem(MODEL_KEY)
  return SHEET_MODELS.find((m) => m === saved) ?? 'normal'
}

/** Aperçu avant impression : le PDF montré est celui qui part à l'imprimante. */
export function PrintDialog(props: {
  batch: BatchView
  onClose: () => void
  onDone: (message: string) => void
  onOpenSettings: () => void
}) {
  const styles = useStyles()
  const { batch } = props
  const [model, setModel] = useState(savedModel)
  const [preview, setPreview] = useState<{ doc: PrintPreview; url: string } | null>(null)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [busy, setBusy] = useState<'print' | 'save' | null>(null)
  // Date d'avant cette ouverture : imprimer maintenant ne doit pas faire apparaître l'avertissement aussitôt.
  const [printedAt] = useState(batch.printedAt)

  useEffect(() => {
    let alive = true
    let url: string | null = null
    setPreview(null)
    setFailure(null)
    void api.print.prepare({ id: batch.id, model }).then((res) => {
      if (!alive) return
      if (!res.ok) {
        setFailure(failureOf(res))
        return
      }
      url = URL.createObjectURL(new Blob([new Uint8Array(res.value.pdf)], { type: 'application/pdf' }))
      setPreview({ doc: res.value, url })
    })
    return () => {
      alive = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [batch.id, model])

  async function run(kind: 'print' | 'save'): Promise<void> {
    if (!preview || busy) return
    setBusy(kind)
    setFailure(null)
    const res = await api.print[kind]({ id: preview.doc.id })
    setBusy(null)
    if (!res.ok) setFailure(failureOf(res))
    else if (res.value) {
      props.onDone(t(kind === 'print' ? 'print.printed' : 'print.savedPdf'))
      if (kind === 'print') props.onClose()
    }
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'p') {
      e.preventDefault()
      void run('print')
    }
  }

  const doc = preview?.doc
  return (
    <Dialog open onOpenChange={(_e, data) => (data.open || busy ? undefined : props.onClose())}>
      <DialogSurface className={styles.surface} onKeyDown={onKeyDown}>
        <DialogBody>
          <DialogTitle>{t('print.title', { n: batch.quantity, profile: batch.profile })}</DialogTitle>
          <DialogContent className={styles.content}>
            <div className={styles.options}>
              <Field data-guide="tickets.model" label={t('print.model')} className={styles.model}>
                <Dropdown
                  disabled={busy !== null}
                  value={t(`print.models.${model}`)}
                  selectedOptions={[model]}
                  onOptionSelect={(_e, d) => {
                    const next = SHEET_MODELS.find((m) => m === d.optionValue)
                    if (!next) return
                    localStorage.setItem(MODEL_KEY, next)
                    setModel(next)
                  }}
                >
                  {SHEET_MODELS.map((m) => (
                    <Option key={m} value={m}>
                      {t(`print.models.${m}`)}
                    </Option>
                  ))}
                </Dropdown>
              </Field>
              {doc ? (
                <Body1 className={styles.summary} data-guide="tickets.pages">
                  {t('print.summary', { tickets: doc.tickets, pages: doc.pages })}
                  {doc.used > 0 ? ' ' + t('print.usedRemoved', { n: doc.used }) : ''}
                </Body1>
              ) : null}
            </div>
            {doc && !doc.checked ? (
              <MessageBar intent="warning" layout="multiline">
                <MessageBarBody>{t('print.unchecked')}</MessageBarBody>
              </MessageBar>
            ) : null}
            {printedAt ? (
              <MessageBar intent="warning" layout="multiline">
                <MessageBarBody>
                  {t('print.lastPrinted', {
                    date: new Date(printedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
                  })}
                </MessageBarBody>
              </MessageBar>
            ) : null}
            {failure ? (
              <MessageBar intent="error" layout="multiline">
                <MessageBarBody>{failure.text}</MessageBarBody>
                {failure.code === 'PRINT_INFO_MISSING' ? (
                  <MessageBarActions>
                    <Button size="medium" onClick={props.onOpenSettings}>
                      {t('print.openSettings')}
                    </Button>
                  </MessageBarActions>
                ) : null}
              </MessageBar>
            ) : null}
            {preview ? (
              <div className={styles.preview}>
                <iframe
                  className={styles.frame}
                  title={t('print.preview')}
                  src={`${preview.url}#toolbar=0&navpanes=0&view=FitH`}
                />
              </div>
            ) : failure ? null : (
              <div className={styles.preview}>
                <Spinner label={t('print.preparing')} />
              </div>
            )}
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" disabled={busy !== null} onClick={props.onClose}>
              {t('print.close')}
            </Button>
            <Button
              data-guide="tickets.output"
              appearance="secondary"
              disabled={!preview || busy !== null}
              onClick={() => void run('save')}
            >
              {t('print.save')}
            </Button>
            <Button
              data-guide="tickets.output"
              appearance="primary"
              disabled={!preview || busy !== null}
              onClick={() => void run('print')}
            >
              {t(busy === 'print' ? 'print.printing' : 'print.print')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
