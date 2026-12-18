import { expect, test } from 'vitest'
import { isTrustedSender } from './trusted'

const file = 'file:///C:/Tapakila/out/renderer/index.html'

test("accepte la page de l'application, même avec un fragment", () => {
  expect(isTrustedSender(file, { devOrigin: null, rendererFileUrl: file })).toBe(true)
  expect(isTrustedSender(file + '#/x', { devOrigin: null, rendererFileUrl: file })).toBe(true)
})

test('accepte le serveur de dev seulement en dev', () => {
  expect(isTrustedSender('http://localhost:5173/', { devOrigin: 'http://localhost:5173', rendererFileUrl: file })).toBe(
    true
  )
  expect(isTrustedSender('http://localhost:5174/', { devOrigin: 'http://localhost:5173', rendererFileUrl: file })).toBe(
    false
  )
  expect(isTrustedSender('http://localhost:5173/', { devOrigin: null, rendererFileUrl: file })).toBe(false)
})

test('refuse tout le reste', () => {
  for (const url of ['https://evil.example/', 'file:///C:/autre.html', '', 'pas une url'])
    expect(isTrustedSender(url, { devOrigin: null, rendererFileUrl: file })).toBe(false)
})
