import { Field, Input, makeStyles } from '@fluentui/react-components'
import { useState } from 'react'

const useStyles = makeStyles({ control: { width: '280px' } })

/** Champ d'une carte de réglage : enregistré en quittant le champ ou avec Entrée, s'il a changé et s'il est valable. */
export function SavedInput(props: {
  label: string
  value: string
  maxLength: number
  /** Valeur à enregistrer, ou `null` si la saisie est refusée. */
  parse: (text: string) => string | null
  invalid: string
  /** `false` : refusé, la saisie reste affichée. */
  onSave: (value: string) => Promise<boolean>
}) {
  const styles = useStyles()
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState(false)

  async function save(): Promise<void> {
    if (draft === null) return
    const value = props.parse(draft)
    setError(value === null)
    if (value === null) return
    if (value === props.value || (await props.onSave(value))) setDraft(null)
  }

  return (
    <Field
      className={styles.control}
      validationState={error ? 'error' : 'none'}
      validationMessage={error ? props.invalid : undefined}
    >
      <Input
        aria-label={props.label}
        value={draft ?? props.value}
        maxLength={props.maxLength}
        onChange={(_e, data) => setDraft(data.value)}
        onBlur={() => void save()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
    </Field>
  )
}
