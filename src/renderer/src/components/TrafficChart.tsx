import { Body1, Body1Strong, makeStyles, tokens } from '@fluentui/react-components'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { t } from '../../../shared/i18n'
import { linePath, rateText, scaleTicks, WINDOW_MS, type Rate } from '../traffic/traffic-series'
import { win } from '../win11'

const HEIGHT = 280
const MARGIN = { top: 12, right: 12, bottom: 28, left: 88 }
const MINUTES = [5, 4, 3, 2, 1, 0]
/** Montant en pointillé : les deux courbes se distinguent aussi sans la couleur. */
const DASH = '7 5'
const SERIES = [
  { key: 'down', color: win.series1, dash: undefined },
  { key: 'up', color: win.series2, dash: DASH }
] as const

const useStyles = makeStyles({
  root: { position: 'relative', outlineStyle: 'none' },
  svg: { display: 'block', width: '100%', overflow: 'visible' },
  focus: {
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: '4px', borderRadius: '6px' }
  },
  axis: { fill: win.textSecondary, fontSize: tokens.fontSizeBase300, fontFamily: 'inherit' },
  tip: {
    position: 'absolute',
    top: '12px',
    display: 'grid',
    gridTemplateColumns: 'auto auto auto',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalS,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: '8px',
    boxShadow: tokens.shadow8,
    pointerEvents: 'none',
    whiteSpace: 'nowrap'
  },
  tipTime: { gridColumn: '1 / -1', color: win.textSecondary },
  tipLabel: { color: win.textSecondary }
})

/** Trait de légende, identique à celui de la courbe. */
export function SeriesKey(props: { series: 'down' | 'up' }) {
  const { color, dash } = SERIES.find((s) => s.key === props.series)!
  return (
    <svg width="26" height="10" aria-hidden>
      <line x1="1" x2="25" y1="5" y2="5" stroke={color} strokeWidth="2.5" strokeDasharray={dash} />
    </svg>
  )
}

function agoText(ms: number): string {
  const seconds = Math.round(ms / 1000)
  if (seconds < 2) return t('traffic.now')
  return seconds < 60
    ? t('routers.secondsAgo', { n: seconds })
    : t('traffic.agoLong', { m: Math.floor(seconds / 60), s: seconds % 60 })
}

/** Débit descendant et montant des cinq dernières minutes. */
export function TrafficChart(props: { label: string; rates: readonly Rate[]; now: number }) {
  const styles = useStyles()
  const { rates, now } = props
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(800)
  // Mesure pointée, retenue par son instant : elle reste la même quand la courbe avance.
  const [pointed, setPointed] = useState<number | null>(null)

  useEffect(() => {
    if (!box.current) return
    const observer = new ResizeObserver(([entry]) => entry && setWidth(Math.max(320, entry.contentRect.width)))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])

  const plotWidth = width - MARGIN.left - MARGIN.right
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom
  const ticks = scaleTicks(Math.max(0, ...rates.flatMap((r) => [r.down ?? 0, r.up ?? 0])))
  const top = ticks.at(-1) ?? 1
  const x = (at: number): number => MARGIN.left + (1 - (now - at) / WINDOW_MS) * plotWidth
  const y = (value: number): number => MARGIN.top + (1 - value / top) * plotHeight
  const visible = rates.filter((r) => now - r.at <= WINDOW_MS)
  const point = pointed === null ? undefined : visible.find((r) => r.at === pointed)

  function onPointerMove(e: PointerEvent<HTMLDivElement>): void {
    const left = e.currentTarget.getBoundingClientRect().left
    const at = now - (1 - (e.clientX - left - MARGIN.left) / plotWidth) * WINDOW_MS
    const nearest = visible.reduce<Rate | null>(
      (best, r) => (best === null || Math.abs(r.at - at) < Math.abs(best.at - at) ? r : best),
      null
    )
    setPointed(nearest?.at ?? null)
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape') return setPointed(null)
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
    if (step === 0 || visible.length === 0) return
    e.preventDefault()
    const index = point ? visible.indexOf(point) + step : visible.length - 1
    setPointed(visible[Math.min(visible.length - 1, Math.max(0, index))]!.at)
  }

  return (
    <div
      ref={box}
      className={`${styles.root} ${styles.focus}`}
      tabIndex={0}
      role="img"
      aria-label={props.label}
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
              {rateText(value)}
            </text>
          </g>
        ))}
        {MINUTES.map((m) => (
          <text
            key={m}
            className={styles.axis}
            x={x(now - m * 60_000)}
            y={HEIGHT - 6}
            textAnchor={m === 5 ? 'start' : m === 0 ? 'end' : 'middle'}
          >
            {m === 0 ? t('traffic.now') : t('traffic.minutes', { n: m })}
          </text>
        ))}
        {SERIES.map(({ key, color, dash }) => (
          <path
            key={key}
            d={linePath(visible.map((r) => ({ x: x(r.at), y: r[key] === null ? null : y(r[key]) })))}
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap={dash ? 'butt' : 'round'}
            strokeDasharray={dash}
          />
        ))}
        {point ? (
          <>
            <line x1={x(point.at)} x2={x(point.at)} y1={MARGIN.top} y2={MARGIN.top + plotHeight} stroke={win.textSecondary} />
            {SERIES.map(({ key, color }) =>
              point[key] === null ? null : (
                <circle key={key} cx={x(point.at)} cy={y(point[key])} r="4.5" fill={color} stroke={win.card} strokeWidth="2" />
              )
            )}
          </>
        ) : null}
      </svg>
      {point ? (
        <div
          className={styles.tip}
          style={x(point.at) > width / 2 ? { right: width - x(point.at) + 12 } : { left: x(point.at) + 12 }}
        >
          <Body1 className={styles.tipTime}>{agoText(now - point.at)}</Body1>
          {SERIES.map(({ key }) => (
            <div key={key} style={{ display: 'contents' }}>
              <SeriesKey series={key} />
              <Body1Strong>{rateText(point[key])}</Body1Strong>
              <Body1 className={styles.tipLabel}>{t(`traffic.${key}`)}</Body1>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
