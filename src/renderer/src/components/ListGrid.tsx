import {
  DataGrid,
  DataGridBody,
  DataGridCell,
  DataGridHeader,
  DataGridHeaderCell,
  DataGridRow,
  makeStyles,
  mergeClasses,
  tokens,
  type TableColumnDefinition
} from '@fluentui/react-components'
import type { StepId } from '../guide/steps'
import { win } from '../win11'

const useStyles = makeStyles({
  table: {
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`,
    overflowX: 'auto'
  },
  // Données d'avant la coupure : lisibles, mais visiblement anciennes.
  stale: { opacity: 0.55 },
  actions: { minWidth: '130px' },
  wide: { minWidth: '160px' }
})

/** Tableau triable dans une carte ; la colonne `actions` garde la place de trois boutons. */
export function ListGrid<T>(props: {
  label: string
  items: T[]
  columns: TableColumnDefinition<T>[]
  rowId: (item: T) => string
  sortBy: string
  descending?: boolean
  /** Colonnes au contenu long. */
  wide?: readonly string[]
  /** Petite fenêtre : le tableau défile en largeur plutôt que d'abréger les codes. */
  minWidth?: number
  stale: boolean
  /** Colonnes expliquées par le guide vocal. */
  guide?: Readonly<Record<string, StepId>>
}) {
  const styles = useStyles()
  const cellClass = (id: unknown) => 
    id === 'actions' ? styles.actions : props.wide?.includes(String(id)) ? styles.wide : undefined
  return (
    <div className={mergeClasses(styles.table, props.stale && styles.stale)}>
      <DataGrid
        items={props.items}
        columns={props.columns}
        sortable
        defaultSortState={{ sortColumn: props.sortBy, sortDirection: props.descending ? 'descending' : 'ascending' }}
        getRowId={props.rowId}
        focusMode="composite"
        aria-label={props.label}
        style={{ minWidth: props.minWidth }}
      >
        <DataGridHeader>
          <DataGridRow>
            {({ renderHeaderCell, columnId }) => (
              <DataGridHeaderCell className={cellClass(columnId)} data-guide={props.guide?.[columnId]}>
                {renderHeaderCell()}
              </DataGridHeaderCell>
            )}
          </DataGridRow>
        </DataGridHeader>
        <DataGridBody<T>>
          {({ item, rowId }) => (
            <DataGridRow<T> key={rowId}>
              {({ renderCell, columnId }) => (
                <DataGridCell className={cellClass(columnId)} data-guide={props.guide?.[columnId]}>
                  {renderCell(item)}
                </DataGridCell>
              )}
            </DataGridRow>
          )}
        </DataGridBody>
      </DataGrid>
    </div>
  )
}
