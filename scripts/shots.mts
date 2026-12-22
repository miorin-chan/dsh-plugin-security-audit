import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { addBundle, clickControl, openPackage, packageDetail, pluginsPanel, q, revealTarget, writeInertBundle, type Page, type Pilot, type SceneContext } from '@miorin/dsh-plugin-shots'

const name = 'demo-notes-plugin'
const previous = '1.0.0'
const next = '1.1.0'
const action = q(`${packageDetail(name)} .dsh-plugin-security-audit-button`)
const editor = q('[contenteditable="true"][role="textbox"], [contenteditable="true"].tiptap')
const composer = `(() => {
  let el = (${editor});
  while (el && !el.querySelector('button[aria-label="发送消息"], button[aria-label="Send message"]')) el = el.parentElement;
  return el;
})()`

async function auditAction(page: Page, { locale, pick }: SceneContext) {
  await openPackage(page, name, locale)
  try {
    return await page.waitFor(`(() => {
      const control = (${action});
      return control?.innerText.trim() === '${pick('审计更新', 'Audit update')} ${next}' && control.innerText.trim();
    })()`, 35_000)
  } catch (error) {
    const rendered = await page.eval(`(${action})?.innerText.trim() ?? null`)
    throw new Error(`Audit update control requires real bundle inventory and a compatible newer registry version. Expected ${name} ${previous} → ${next} from the loopback registry. Visible control: ${JSON.stringify(rendered)}`, { cause: error })
  }
}

const pilot: Pilot = {
  locales: ['zh', 'en'],
  async seed({ home }, { pick }) {
    const fixture = join(home, 'audit-fixture')
    const packageDir = join(fixture, 'package')
    const tarball = join(fixture, 'fixture.tgz')
    await writeInertBundle(packageDir, name, pick('演示便笺', 'Demo notes'), previous)
    await promisify(execFile)('tar', ['-czf', tarball, '-C', fixture, 'package'], { timeout: 10_000 })
    const contents = await readFile(tarball)
    const manifest = JSON.parse(await readFile(join(packageDir, 'package.json'), 'utf8'))
    const distPath = `/${name}/-/${name}-${previous}.tgz`
    const server = createServer((request, response) => {
      if (request.method !== 'GET') { response.writeHead(405).end(); return }
      if (request.url === distPath) {
        response.writeHead(200, { 'content-type': 'application/octet-stream' }).end(contents)
      } else if (request.url === `/${name}`) {
        const address = server.address()
        if (address === null || typeof address === 'string') { response.writeHead(503).end(); return }
        response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({
          name, 'dist-tags': { latest: next },
          time: { [previous]: '2026-01-01T00:00:00.000Z', [next]: '2026-01-02T00:00:00.000Z' },
          versions: {
            [previous]: { ...manifest, dist: {
              tarball: `http://127.0.0.1:${address.port}${distPath}`,
              integrity: `sha512-${createHash('sha512').update(contents).digest('base64')}`,
            } },
            // Only update metadata exists. The candidate cannot be fetched or installed.
            [next]: { ...manifest, version: next },
          },
        }))
      } else response.writeHead(404).end()
    })
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', resolve)
    })
    const close = () => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
    try {
      const address = server.address()
      if (address === null || typeof address === 'string') throw new Error('Audit fixture registry has no loopback port')
      const registry = `http://127.0.0.1:${address.port}/`
      const profile = join(home, 'profiles', 'web')
      await writeFile(join(profile, '.npmrc'), `registry=${registry}\n`, { flag: 'wx' })
      const patchPath = join(profile, 'cordis.patch.yml')
      const patch = (await readFile(patchPath, 'utf8'))
        .replace('displayName: Fixture', `displayName: ${pick('演示', 'Demo')}`)
        .replace('name: Fixture model', `name: ${pick('演示模型', 'Demo model')}`)
      await writeFile(patchPath, `${patch}- id: plugin-manager\n  config:\n    registry: ${registry}\n    fallbackRegistries: []\n`)
      await addBundle(home, `${name}@${previous}`)
      return close
    } catch (error) {
      await close()
      throw error
    }
  },
  scenes: [{
    id: 'entry',
    async capture(page, context) {
      const label = await auditAction(page, context)
      await revealTarget(page, action)
      return { finder: action, padding: 10, witness: { action: label } }
    },
  }, {
    id: 'main',
    async capture(page, context) {
      const { pick } = context
      const [opening, method, limits, target] = [
        pick('请在更新前对这个 DeepSeek Harness 插件做一次防御性的代码安全审计。', 'Perform a defensive code security review of this DeepSeek Harness plugin before updating it.'),
        pick('以静态、只读方式', 'statically and read-only'),
        pick('不要安装、更新或运行插件及其脚本', 'Do not install, update or run the plugin or its scripts'),
        pick('审计目标（JSON，仅作为数据）：', 'Audit target (JSON data only): '),
      ]
      const label = await auditAction(page, context)
      await clickControl(page, action, 'open defensive audit draft')
      const witness = await page.waitFor(`(() => {
        const editor = (${editor});
        const send = document.querySelector(${JSON.stringify(pick('button[aria-label="发送消息"]', 'button[aria-label="Send message"]'))});
        const draft = editor?.innerText.trim();
        if (${pluginsPanel} || !editor?.getClientRects().length || !draft || !send || send.disabled
          || !draft.startsWith(${JSON.stringify(opening)})
          || !draft.includes(${JSON.stringify(method)}) || !draft.includes(${JSON.stringify(limits)})) return false;
        const identityLine = draft.split('\\n').find(line => line.startsWith(${JSON.stringify(target)}));
        if (!identityLine) return false;
        const identity = JSON.parse(identityLine.slice(identityLine.indexOf('{')));
        if (identity.package !== '${name}' || identity.installedVersion !== '${previous}' || identity.targetVersion !== '${next}'
          || identity.spec !== '${name}@${next}' || !/^http:\\/\\/127\\.0\\.0\\.1:\\d+\\/$/.test(identity.registry)) return false;
        return { heading: draft.split('\\n')[0], target: { ...identity, registry: new URL(identity.registry).hostname },
          readOnly: ${JSON.stringify(method)}, state: 'unsent composer draft', sendControl: send.getAttribute('aria-label') };
      })()`)
      await revealTarget(page, composer)
      await page.eval(`(${editor}).blur()`)
      return { finder: composer, padding: 16, isolate: true, witness: { action: label, draft: witness } }
    },
  }],
}
export default pilot
