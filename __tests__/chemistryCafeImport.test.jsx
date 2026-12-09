import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
// jsdom's own File does not implement .text() (see parseUploadedMusicBoxConfig.test.js).
import { File } from 'node:buffer'

import { store } from '../src/redux/store'
import {
  useChemistryCafeImport,
  CHEMISTRY_CAFE_ORIGINS,
  READY_MESSAGE,
  MECHANISM_MESSAGE,
} from '../src/hooks/useChemistryCafeImport'

const ORIGIN = 'http://localhost:5173'

const mechanism = (name) => ({
  version: '1.0.0',
  name,
  species: [{ name: 'A' }, { name: 'B' }],
  phases: [{ name: 'gas', species: [{ name: 'A' }, { name: 'B' }] }],
  reactions: [
    {
      type: 'ARRHENIUS',
      'gas phase': 'gas',
      reactants: [{ 'species name': 'A', coefficient: 1 }],
      products: [{ 'species name': 'B', coefficient: 1 }],
      A: 1.0e-3,
    },
  ],
})

const mechanismFile = (name) => new File([JSON.stringify(mechanism(name))], 'mechanism.json')

function Harness() {
  useChemistryCafeImport()
  return null
}

const renderHarness = () =>
  render(
    <Provider store={store}>
      <MemoryRouter>
        <Harness />
      </MemoryRouter>
    </Provider>
  )

// jsdom checks the type of MessageEvent.source, so the test sends a plain Event with the same
// fields.
const sendMessage = (fields) => {
  const event = new Event('message')
  Object.assign(event, fields)
  window.dispatchEvent(event)
}

const loadedName = () => store.getState().mechanism.config.mechanism?.name

// Gives the hook time to handle a message that it should ignore.
const settle = () => new Promise((resolve) => setTimeout(resolve, 50))

describe('useChemistryCafeImport', () => {
  let opener

  beforeEach(() => {
    opener = { postMessage: vi.fn() }
    Object.defineProperty(window, 'opener', { value: opener, configurable: true })
    window.history.replaceState(null, '', '/?import=chemistry-cafe')
  })

  afterEach(() => {
    Object.defineProperty(window, 'opener', { value: null, configurable: true })
    window.history.replaceState(null, '', '/')
  })

  it('allows the local, QA and production Chemistry Cafe by default', () => {
    expect(CHEMISTRY_CAFE_ORIGINS).toEqual([
      ORIGIN,
      'https://chemistrycafe-devel.acom.ucar.edu',
      'https://chemcafe-dev.k8s.ucar.edu',
      'https://chemistrycafe.acom.ucar.edu',
    ])
  })

  it('tells the opener that it is ready, once for each allowed origin', () => {
    renderHarness()
    for (const origin of CHEMISTRY_CAFE_ORIGINS) {
      expect(opener.postMessage).toHaveBeenCalledWith({ type: READY_MESSAGE }, origin)
    }
  })

  it('does not send "ready" without the import parameter', () => {
    window.history.replaceState(null, '', '/')
    renderHarness()
    expect(opener.postMessage).not.toHaveBeenCalled()
  })

  it('loads a v1 mechanism from an allowed origin', async () => {
    renderHarness()
    sendMessage({
      source: opener,
      origin: ORIGIN,
      data: { type: MECHANISM_MESSAGE, file: mechanismFile('From Chemistry Cafe') },
    })
    await waitFor(() => expect(loadedName()).toBe('From Chemistry Cafe'))
    expect(store.getState().mechanism.config.mechanism.reactions).toHaveLength(1)
  })

  it('ignores a message from an origin that is not allowed', async () => {
    renderHarness()
    sendMessage({
      source: opener,
      origin: 'https://evil.example',
      data: { type: MECHANISM_MESSAGE, file: mechanismFile('Evil') },
    })
    await settle()
    expect(loadedName()).not.toBe('Evil')
  })

  it('ignores a message that does not come from the opener', async () => {
    renderHarness()
    sendMessage({
      source: {},
      origin: ORIGIN,
      data: { type: MECHANISM_MESSAGE, file: mechanismFile('Other Window') },
    })
    await settle()
    expect(loadedName()).not.toBe('Other Window')
  })
})
