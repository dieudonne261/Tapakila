import { Body1, Body1Strong, makeStyles, tokens } from '@fluentui/react-components'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { scaleTicks } from '../traffic/traffic-series'
import { win } from '../win11'

const HEIGHT = 240
const MARGIN = { top: 10, right: 8, bottom: 28, left: 96 }
const MAX_BAR = 24
const LABEL_WIDTH = 52

export interface Bar {
  key: string
  /** Sous la colonne. */
  label: string
  /** Titre et détail de la bulle. */
  title: string
  detail: string
  value: number
}

const useStyles = makeStyles({
  root: {
    position: 'relative',
    outlineStyle: 'none',
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: '4px', borderRadius: '6px' }
  },
  svg: { display: 'block', width: '100%', overflow: 'visible' },
  axis: { fill: win.textSecondary, fontSize: tokens.fontSizeBase300, fontFamily: 'inherit' },
  tip: {
    position: 'absolute',
    top: 0,
    display: 'flex',
    flexDirection: 'column',
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: '8px',
    boxShadow: tokens.shadow8,
    pointerEvents: 'none',
    whiteSpace: 'nowrap'
  },
  secondary: { color: win.textSecondary }
})

/** Colonne aux coins hauts arrondis, posée sur l'axe. */
function columnPath(x: number, top: number, width: number, bottom: number): string {
  const r = Math.min(4, width / 2, bottom - top)
  return `M${x} ${bottom}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + width - r}Q${x + width} ${top} ${x + width} ${top + r}V${bottom}Z`
}

/** Une série en colonnes ; les valeurs exactes sont dans la bulle, à la souris ou avec les flèches. */
export function BarChart(props: { label: string; bars: readonly Bar[]; format: (value: number) => string }) {
  const styles = useStyles()
  const { bars, format } = props
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(800)
  const [pointed, setPointed] = useState<string | null>(null)

  useEffect(() => {
    if (!box.current) return
    const observer = new ResizeObserver(([entry]) => entry && setWidth(Math.max(320, entry.contentRect.width)))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])

  const plotWidth = width - MARGIN.left - MARGIN.right
  const bottom = HEIGHT - MARGIN.bottom
  const ticks = scaleTicks(Math.max(0, ...bars.map((b) => b.value)), 1000)
  const top = ticks.at(-1) ?? 1
  const y = (value: number): number => MARGIN.top + (1 - value / top) * (bottom - MARGIN.top)
  const slot = plotWidth / Math.max(1, bars.length)
  const thickness = Math.min(MAX_BAR, slot - 2)
  const center = (i: number): number => MARGIN.left + (i + 0.5) * slot
  // Une étiquette sur deux, trois… quand la place manque.
  const every = Math.ceil(LABEL_WIDTH / slot)
  const index = bars.findIndex((b) => b.key === pointed)
  const bar = bars[index]

  function onPointerMove(e: PointerEvent<HTMLDivElement>): void {
    const left = e.currentTarget.getBoundingClientRect().left
    setPointed(bars[Math.floor((e.clientX - left - MARGIN.left) / slot)]?.key ?? null)
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape') return setPointed(null)
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
    if (step === 0 || bars.length === 0) return
    e.preventDefault()
    const next = index < 0 ? 0 : Math.min(bars.length - 1, Math.max(0, index + step))
    setPointed(bars[next]!.key)
  }

  return (
    <div
      ref={box}
      className={styles.root}
      tabIndex={0}
      role="img"
      aria-label={bar ? `${bar.title} : ${format(bar.value)}, ${bar.detail}` : props.label}
      onPointerMove={onPointerMove}
      onPointerLeave={() => setPointed(null)}
      onKeyDown={onKeyDown}
      onBlur={() => setPointed(null)}
    >
      <svg className={styles.svg} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden>
        {ticks.map((value) => (
          <g key={value}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(value)} y2={y(value)} stroke={win.divider} />
            <text className={styles.axis} x={MARGIN.left - 10} y={y(value)} textAnchor="end" dominantBaseline="middle">
              {format(value)}
            </text>
          </g>
        ))}
        {bar ? (
          <rect x={center(index) - slot / 2} y={MARGIN.top} width={slot} height={bottom - MARGIN.top} fill={win.subtle} />
        ) : null}
        {bars.map((b, i) => (
          <g key={b.key}>
            {b.value > 0 ? (
              <path d={columnPath(center(i) - thickness / 2, y(b.value), thickness, bottom)} fill={win.series1} />
            ) : null}
            {i % every === 0 ? (
              <text className={styles.axis} x={center(i)} y={HEIGHT - 6} textAnchor="middle">
                {b.label}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
      {bar ? (
        <div
          className={styles.tip}
          style={
            center(index) > width / 2
              ? { right: width - center(index) + slot / 2 + 6 }
              : { left: center(index) + slot / 2 + 6 }
          }
        >
          <Body1 className={styles.secondary}>{bar.title}</Body1>
          <Body1Strong>{format(bar.value)}</Body1Strong>
          <Body1 className={styles.secondary}>{bar.detail}</Body1>
        </div>
      ) : null}
    </div>
  )
}
