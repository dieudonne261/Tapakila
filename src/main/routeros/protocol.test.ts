import { expect, test } from 'vitest'
import { encodeLength, encodeSentence, parseReply, SentenceDecoder } from './protocol'

test.each([
  [0, [0x00]],
  [0x7f, [0x7f]],
  [0x80, [0x80, 0x80]],
  [0x3fff, [0xbf, 0xff]],
  [0x4000, [0xc0, 0x40, 0x00]],
  [0x1fffff, [0xdf, 0xff, 0xff]],
  [0x200000, [0xe0, 0x20, 0x00, 0x00]],
  [0xfffffff, [0xef, 0xff, 0xff, 0xff]],
  [0x10000000, [0xf0, 0x10, 0x00, 0x00, 0x00]]
])('encodeLength(%i)', (n, bytes) => {
  expect([...encodeLength(n)]).toEqual(bytes)
})

test('longueur en octets UTF-8', () => {
  expect([...encodeSentence(['=comment=déc'])]).toEqual([13, ...Buffer.from('=comment=déc'), 0])
})

test('décode une phrase arrivée octet par octet', () => {
  const decoder = new SentenceDecoder()
  const all: string[][] = []
  for (const byte of encodeSentence(['!re', '=name=Lot du 13 déc', '.tag=4'])) all.push(...decoder.push(Buffer.from([byte])))
  expect(all).toEqual([['!re', '=name=Lot du 13 déc', '.tag=4']])
})

test('décode plusieurs phrases dans un même paquet', () => {
  const buf = Buffer.concat([encodeSentence(['!re', '=a=1']), encodeSentence(['!done'])])
  expect(new SentenceDecoder().push(buf)).toEqual([['!re', '=a=1'], ['!done']])
})

test('mot long (200 octets) sur deux octets de longueur', () => {
  const word = '=comment=' + 'x'.repeat(191)
  expect(new SentenceDecoder().push(encodeSentence([word]))).toEqual([[word]])
})

test('mot de 20 000 octets coupé en plusieurs paquets', () => {
  const word = '=comment=' + 'é'.repeat(10_000)
  const bytes = encodeSentence(['!re', word])
  const decoder = new SentenceDecoder()
  const all: string[][] = []
  for (let i = 0; i < bytes.length; i += 1000) all.push(...decoder.push(bytes.subarray(i, i + 1000)))
  expect(all).toEqual([['!re', word]])
})

test('octet de contrôle refusé', () => {
  expect(() => new SentenceDecoder().push(Buffer.from([0xf8]))).toThrow(/octet de contrôle/)
})

test('parseReply', () => {
  expect(parseReply(['!re', '=comment=a=b', '.tag=7'])).toEqual({ type: '!re', tag: '7', attrs: { comment: 'a=b' } })
  expect(parseReply(['!trap', '=message=no such command'])).toEqual({ type: '!trap', attrs: { message: 'no such command' } })
  expect(parseReply(['!fatal', 'session terminated on request'])).toEqual({
    type: '!fatal',
    attrs: { message: 'session terminated on request' }
  })
  expect(parseReply(['!done', '=ret=abc', '=empty='])).toEqual({ type: '!done', attrs: { ret: 'abc', empty: '' } })
  expect(parseReply(['!empty', '.tag=2'])).toEqual({ type: '!empty', tag: '2', attrs: {} })
})

test('parseReply refuse un type inconnu', () => {
  expect(() => parseReply(['!bizarre'])).toThrow(/inconnue/)
  expect(() => parseReply([])).toThrow(/inconnue/)
})
