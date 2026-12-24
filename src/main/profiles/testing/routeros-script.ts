// Interpréteur du sous-ensemble du langage RouterOS employé par nos scripts, pour les exécuter dans les tests.
// Volontairement strict : une opération sur un type inattendu échoue, comme sur le routeur.
type Value = string | number | boolean | null | Value[]
type Vars = Map<string, Value>
export interface Command {
  path: string
  /** Arguments sans nom (identifiants). */
  items: Value[]
  named: Record<string, Value>
}
export type Execute = (command: Command) => Value

class Scope {
  private readonly vars: Vars = new Map()
  constructor(private readonly parent: Scope | null, initial: Record<string, Value> = {}) {
    for (const [k, v] of Object.entries(initial)) this.vars.set(k, v)
  }
  define(name: string, value: Value): void {
    this.vars.set(name, value)
  }
  private owner(name: string): Scope {
    if (this.vars.has(name)) return this
    if (!this.parent) throw new Error('Variable inconnue : ' + name)
    return this.parent.owner(name)
  }
  get(name: string): Value {
    return this.owner(name).vars.get(name) ?? null
  }
  set(name: string, value: Value): void {
    this.owner(name).vars.set(name, value)
  }
}

function num(value: Value): number {
  if (typeof value !== 'number') throw new Error('Nombre attendu : ' + JSON.stringify(value))
  return value
}
function str(value: Value): string {
  if (typeof value !== 'string') throw new Error('Texte attendu : ' + JSON.stringify(value))
  return value
}
function bool(value: Value): boolean {
  if (typeof value !== 'boolean') throw new Error('Booléen attendu : ' + JSON.stringify(value))
  return value
}

export function runScript(source: string, globals: Record<string, Value>, execute: Execute): void {
  let pos = 0
  let steps = 0
  const root = new Scope(null, globals)

  const fail = (what: string): never => {
    throw new Error(`${what} près de « ${source.slice(pos, pos + 40)} »`)
  }
  const spaces = (): void => {
    while (source[pos] === ' ') pos += 1
  }
  const expect = (text: string): void => {
    if (!source.startsWith(text, pos)) fail(`« ${text} » attendu`)
    pos += text.length
  }
  const word = (): string => {
    const match = /^[A-Za-z][A-Za-z-]*/.exec(source.slice(pos))
    if (!match) return fail('Mot attendu')
    pos += match[0].length
    return match[0]
  }

  function text(): string {
    expect('"')
    let out = ''
    while (source[pos] !== '"') {
      if (pos >= source.length) fail('Guillemet non fermé')
      if (source[pos] === '\\' || source[pos] === '$') fail('Caractère spécial dans un texte')
      out += source[pos]
      pos += 1
    }
    pos += 1
    return out
  }

  function atom(scope: Scope): Value {
    spaces()
    const c = source[pos]
    if (c === '"') return text()
    if (c === '$') {
      pos += 1
      return scope.get(source[pos] === '"' ? text() : word())
    }
    if (c === '[') {
      pos += 1
      const value = command(scope)
      spaces()
      expect(']')
      return value
    }
    if (c === '(') {
      pos += 1
      const value = binary(scope)
      spaces()
      expect(')')
      return value
    }
    const literal = /^[A-Za-z0-9:.*-]+/.exec(source.slice(pos))
    if (!literal) return fail('Valeur attendue')
    pos += literal[0].length
    if (literal[0] === 'true' || literal[0] === 'false') return literal[0] === 'true'
    return /^\d+$/.test(literal[0]) ? Number(literal[0]) : literal[0]
  }

  /** Une seule sorte d'opérateur par parenthèse : aucune dépendance aux priorités de RouterOS. */
  function binary(scope: Scope): Value {
    let left = atom(scope)
    let first: string | null = null
    for (;;) {
      spaces()
      const op = /^(?:<=|>=|!=|and|or|[=<>+\-*/.])(?= )/.exec(source.slice(pos))?.[0]
      if (!op) return left
      if (first !== null && first !== op) fail('Opérateurs mélangés sans parenthèses')
      first = op
      pos += op.length
      const right = atom(scope)
      if (op === '=') left = left === right
      else if (op === '!=') left = left !== right
      else if (op === 'and') left = bool(left) && bool(right)
      else if (op === 'or') left = bool(left) || bool(right)
      else if (op === '.') left = [left, right].map((v) => (typeof v === 'number' ? String(v) : str(v))).join('')
      else if (op === '+') left = num(left) + num(right)
      else if (op === '-') left = num(left) - num(right)
      else if (op === '*') left = num(left) * num(right)
      else if (op === '/') left = Math.trunc(num(left) / num(right))
      else if (op === '<=') left = num(left) <= num(right)
      else if (op === '>=') left = num(left) >= num(right)
      else if (op === '<') left = num(left) < num(right)
      else left = num(left) > num(right)
    }
  }

  function skipBlock(): void {
    expect('{')
    for (let depth = 1; depth > 0; pos += 1) {
      if (pos >= source.length) fail('Accolade non fermée')
      if (source[pos] === '"') {
        text()
        pos -= 1
      } else if (source[pos] === '{') depth += 1
      else if (source[pos] === '}') depth -= 1
    }
  }
  function block(scope: Scope): void {
    expect('{')
    statements(new Scope(scope), '}')
    expect('}')
  }

  function command(scope: Scope): Value {
    spaces()
    if (source[pos] === ':') {
      pos += 1
      const name = word()
      if (name === 'tostr') {
        const v = atom(scope)
        return v === null ? '' : String(v)
      }
      if (name === 'tonum') {
        const v = str(atom(scope))
        return /^\d+$/.test(v) ? Number(v) : null
      }
      if (name === 'len') return str(atom(scope)).length
      if (name === 'pick') {
        const v = str(atom(scope))
        const from = num(atom(scope))
        return v.slice(from, num(atom(scope)))
      }
      if (name === 'find') {
        const v = str(atom(scope))
        const at = v.indexOf(str(atom(scope)))
        return at < 0 ? null : at
      }
      return fail('Commande inconnue :' + name)
    }
    expect('/')
    const path: string[] = []
    const items: Value[] = []
    const named: Record<string, Value> = {}
    for (;;) {
      spaces()
      const c = source[pos]
      if (c === undefined || c === ';' || c === ']' || c === '\n') break
      const key = /^([a-z][a-z-]*)(=?)/.exec(source.slice(pos))
      if (!key) {
        items.push(atom(scope))
        continue
      }
      pos += key[0].length
      if (key[2]) named[key[1]!] = atom(scope)
      else if (key[1] !== 'where') path.push(key[1]!)
    }
    return execute({ path: path.join(' '), items, named })
  }

  function statement(scope: Scope): void {
    if (++steps > 100_000) fail('Boucle sans fin')
    if (source[pos] !== ':') {
      command(scope)
      return
    }
    const start = pos
    pos += 1
    const name = word()
    spaces()
    if (name === 'local' || name === 'set') {
      const variable = word()
      const value = atom(scope)
      if (name === 'local') scope.define(variable, value)
      else scope.set(variable, value)
    } else if (name === 'put') {
      atom(scope)
    } else if (name === 'if') {
      const yes = bool(atom(scope))
      spaces()
      expect('do=')
      if (yes) block(scope)
      else skipBlock()
      if (source.startsWith(' else=', pos)) {
        pos += ' else='.length
        if (yes) skipBlock()
        else block(scope)
      }
    } else if (name === 'while') {
      const condition = pos
      while (bool(atom(scope))) {
        spaces()
        expect('do=')
        block(scope)
        if (++steps > 100_000) fail('Boucle sans fin')
        pos = condition
      }
      spaces()
      expect('do=')
      skipBlock()
    } else if (name === 'foreach') {
      const variable = word()
      spaces()
      expect('in=')
      const list = atom(scope)
      spaces()
      expect('do=')
      const body = pos
      skipBlock()
      const end = pos
      for (const item of list as Value[]) {
        pos = body
        const inner = new Scope(scope)
        inner.define(variable, item)
        block(inner)
      }
      pos = end
    } else if (name === 'do') {
      const body = pos
      skipBlock()
      expect(' on-error=')
      const handler = pos
      skipBlock()
      const end = pos
      try {
        pos = body
        block(scope)
      } catch {
        pos = handler
        block(scope)
      }
      pos = end
    } else {
      pos = start
      command(scope)
    }
  }

  function statements(scope: Scope, end: string | null): void {
    for (;;) {
      while (source[pos] === ' ' || source[pos] === '\n' || source[pos] === ';') pos += 1
      if (source[pos] === '#') {
        while (pos < source.length && source[pos] !== '\n') pos += 1
        continue
      }
      if (pos >= source.length) {
        if (end) fail('Fin de bloc attendue')
        return
      }
      if (source[pos] === end) return
      statement(scope)
    }
  }

  statements(root, null)
}
