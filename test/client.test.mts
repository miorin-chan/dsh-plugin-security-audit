import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  assertEightLocaleParity,
  createTestContext,
  installDomEnvironment,
  loadClientBundle,
} from '@miorin/dsh-plugin-test-kit'

const bundle = { name: '@fixture/plugin', installed: true, availability: 'profile', version: '1.0.0', update: 'registry' }
const versions = { status: 'listed', installed: bundle.version, registry: 'https://registry.example/', versions: [
  { version: '3.0.0-rc.1', bundle: true, prerelease: true },
  { version: '2.1.0', bundle: false },
  { version: '2.0.0', bundle: true },
] }

test('opens an unsent audit draft for the compatible stable update and cleans up on disable', async () => {
  const dom = installDomEnvironment({ fromUrl: import.meta.url })
  const loaded = loadClientBundle(new URL('../client.js', import.meta.url), {
    expectedId: '@miorin/dsh-plugin-security-audit',
  })
  const roots = loaded.createRootManager()
  let refuseVersions = false
  let failBundles = false
  let requestSignal: AbortSignal | undefined
  let listCalls = 0
  const remoteListeners = new Set<() => void>()
  const requests: unknown[][] = []
  const access = new Set(['pluginManager/listBundles', 'pluginManager/listVersions'])
  const ctx = createTestContext({
    activeLocale: 'zh',
    services: {
      remote: {
        $on(_event: string, listener: () => void) {
          remoteListeners.add(listener)
          return () => { remoteListeners.delete(listener) }
        },
        pluginManager: {
          async listBundles(...args: unknown[]) {
            if (args.length !== 1) {
              throw new Error(`client api: pluginManager/listBundles expected 1 argument(s), got ${args.length}`)
            }
            assert.deepEqual(args[0], {})
            listCalls += 1
            if (failBundles) throw new Error('inventory unavailable')
            return { ok: true, value: [bundle] }
          },
          async listVersions(name: string, options: unknown, signal: AbortSignal) {
            assert.equal(name, bundle.name)
            assert.deepEqual(options, {})
            requestSignal = signal
            return { ok: true, value: refuseVersions ? { status: 'refused' } : versions }
          },
        },
      },
      uiWorkspace: { startSession(...args: unknown[]) { requests.push(args) } },
    },
  })
  const flush = () => roots.act(async () => {
    await new Promise(resolve => setImmediate(resolve))
  })
  try {
    loaded.plugin.apply(ctx)
    assertEightLocaleParity(ctx.locale.getNamespace('dsh-plugin-security-audit'))
    assert.equal(document.head.querySelectorAll('style').length, 1)
    const entry = ctx.slots.require('plugins.detail.actions')
    assert.equal(entry.options.id, 'dsh-plugin-security-audit')
    const ownerProps = { subject: { kind: 'bundle', pkg: bundle }, useRemoteAccess: (key: string) => access.has(key) }

    failBundles = true
    const mounted = roots.mountSlot(entry, { locale: ctx.locale, ownerProps })
    assert.ok(!mounted.container.querySelector('button'))
    await flush()
    const bundleRetry = mounted.container.querySelector('button')
    assert.ok(bundleRetry)
    assert.equal(bundleRetry.textContent, '重试查找审计版本')

    failBundles = false
    refuseVersions = true
    roots.act(() => { bundleRetry.click() })
    assert.ok(!mounted.container.querySelector('button'))
    await flush()
    const refusedSignal = requestSignal
    assert.ok(refusedSignal)
    const retry = mounted.container.querySelector('button')
    assert.ok(retry)
    assert.equal(retry.textContent, '重试查找审计版本')

    refuseVersions = false
    roots.act(() => { retry.click() })
    assert.equal(refusedSignal.aborted, true)
    assert.ok(!mounted.container.querySelector('button'))
    await flush()
    assert.equal(listCalls, 3)
    const button = mounted.container.querySelector('button')
    assert.ok(button)
    assert.equal(button.type, 'button')
    assert.equal(button.textContent, '审计更新 2.0.0')
    assert.deepEqual(requests, [])
    roots.act(() => { button.click() })
    assert.equal(requests.length, 1)
    assert.equal(requests[0][0], undefined)
    const draft = requests[0][1] as { whenDraftExists: string; prompt: string }
    assert.equal(draft.whenDraftExists, 'append')
    assert.match(draft.prompt, /"installedVersion":"1.0.0","targetVersion":"2.0.0"/)

    const activeSignal = requestSignal
    assert.ok(activeSignal)
    mounted.rerender(loaded.createSlotElement(entry, {
      locale: ctx.locale,
      ownerProps: { ...ownerProps, subject: { kind: 'bundle', pkg: { ...bundle, name: 'another' } } },
    }))
    assert.ok(!mounted.container.querySelector('button'))
    assert.equal(activeSignal.aborted, true)
    await flush()
    assert.ok(!mounted.container.querySelector('button'))

    const callsBeforeRevoke = listCalls
    access.clear()
    mounted.rerender(loaded.createSlotElement(entry, { locale: ctx.locale, ownerProps }))
    assert.ok(!mounted.container.querySelector('button'))
    await flush()
    assert.equal(listCalls, callsBeforeRevoke)

    roots.unmountAll()
    ctx.disposeSync()
    ctx.assertClean([{ listenerCount: remoteListeners.size }])
    assert.equal(document.head.querySelectorAll('style').length, 0)
  } finally {
    roots.unmountAll()
    dom.restore()
  }
})
