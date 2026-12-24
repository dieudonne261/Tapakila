import { makeStyles, TableCellLayout, tokens } from '@fluentui/react-components'
import { win } from '../win11'

const useStyles = makeStyles({
  // Fluent écrit la description en 12 px ; la charte demande 14 px partout.
  description: { fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300, color: win.textSecondary }
})

/** Texte d'une cellule, sur une ligne ; trop long, il se lit en entier au survol. */
export function CellText(props: { text: string; description?: string | undefined }) {
  const styles = useStyles()
  return (
    <TableCellLayout
      truncate
      title={props.text}
      description={props.description ? { children: props.description, className: styles.description } : undefined}
    >
      {props.text}
    </TableCellLayout>
  )
}
