/**
 * Lance `task` tout de suite, puis `intervalMs` après la fin de chaque passage, tant que la fenêtre est visible.
 * Renvoie la fonction d'arrêt.
 */
export function pollWhileVisible(task: () => Promise<void>, intervalMs: number): () => void {
  let turn = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  const tick = async (): Promise<void> => {
    const mine = ++turn
    clearTimeout(timer)
    if (document.hidden) return
    await task()
    if (mine === turn) timer = setTimeout(() => void tick(), intervalMs)
  }
  const onVisibility = (): void => {
    if (!document.hidden) void tick()
  }
  document.addEventListener('visibilitychange', onVisibility)
  void tick()
  return () => {
    turn += 1
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
