// Linux offline smoke test. Run only inside the disposable namespace described in docs.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createServer as createTLS } from 'node:https';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import assert from 'node:assert/strict';

let hits = 0;
const server = createServer((req, res) => {
  if (req.url.startsWith('/probe.js')) {
    hits++;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/javascript');
    return res.end('window.probeLoaded = true;');
  }
  res.setHeader('Content-Type', 'text/html');
  if (req.url === '/tls') {
    return res.end('<title>tls</title>');
  }
  if (req.url.startsWith('/test?')) {
    return res.end(`<title>test</title><script src="/probe.js?${hits}"></script>`);
  }
  if (req.url === '/frame') return res.end('<title>child</title>');
  res.end(`<title>parent</title><iframe src="http://127.0.0.1:${server.address().port}/frame"></iframe>`);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const tls = createTLS({key: readFileSync('/tmp/key'), cert: readFileSync('/tmp/cert')},
  (_, res) => res.end('unexpected success'));
tls.listen(0, '127.0.0.1');
await once(tls, 'listening');
const baseline = JSON.parse(readFileSync('/baseline.json'));
const trial = existsSync('/old.crx');
function stage(path, version) {
  const crx = readFileSync(path);
  assert.equal(createHash('sha256').update(crx).digest('hex'), baseline.fixtures[version].sha256);
  const dir = '/opt/helium/extensions';
  writeFileSync(`${dir}/ubo.crx`, crx);
  writeFileSync(`${dir}/${baseline.extension_id}.json`, JSON.stringify({
    external_crx: 'ubo.crx', external_version: version
  }));
}
if (trial) stage('/old.crx', '1.77.4');
function launch(profile = 'test-profile') {
  const child = spawn('/opt/helium/helium-wrapper', [
    '--headless', '--no-first-run', `--user-data-dir=/tmp/${profile}`,
    '--remote-debugging-pipe', 'about:blank'
  ], {stdio: ['ignore', 'ignore', 'inherit', 'pipe', 'pipe']});
  child.stdio[4].setEncoding('utf8').on('data', receive);
  return child;
}
const pending = new Map();
const failures = new Map();
const certRequests = new Set();
let sequence = 0, buffer = '';
let browser = launch();
async function closeBrowser() {
  const closed = once(browser, 'close');
  await call('Browser.close');
  await closed;
  buffer = '';
}
function receive(chunk) {
  const messages = (buffer + chunk).split('\0');
  buffer = messages.pop();
  for (const raw of messages) {
    const message = JSON.parse(raw);
    if (message.method === 'Network.requestWillBeSent' &&
        message.params.request.url === `https://fixture.test:${tls.address().port}/cert.js`) {
      certRequests.add(message.params.requestId);
    }
    if (message.method === 'Network.loadingFailed' && certRequests.has(message.params.requestId)) {
      failures.set(message.sessionId, message.params.errorText);
    }
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  }
}
function call(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timeout = setTimeout(() => reject(Error(`timeout: ${method}`)), 12000);
    pending.set(id, ({result, error}) => {
      clearTimeout(timeout);
      if (error) reject(Error(error.message));
      else resolve(result);
    });
    browser.stdio[3].write(JSON.stringify({id, method, params, sessionId}) + '\0');
  });
}
async function page(url, expression) {
  const {targetId} = await call('Target.createTarget', {url});
  const {sessionId} = await call('Target.attachToTarget', {targetId, flatten:true});
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    const {result, exceptionDetails} = await call('Runtime.evaluate', {
      expression: `location.href !== 'about:blank' && document.readyState === 'complete' ?
        (${expression}) : null`, returnByValue:true, awaitPromise:true
    }, sessionId);
    if (exceptionDetails) throw Error(exceptionDetails.exception?.description);
    if (result.value != null) return result.value;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error(`page timeout: ${url}`);
}

try {
  const product = (await call('Browser.getVersion')).product;
  console.log('Engine:', product);
  assert.equal(product, 'Chrome/' + baseline.chromium);
  const sandbox = await page('chrome://sandbox/', 'document.body.innerText');
  console.log(sandbox);
  assert.match(sandbox, /Seccomp-BPF sandbox\s+Yes/);
  assert.match(sandbox, /PID namespaces\s+Yes/);
  assert.match(sandbox, /Network namespaces\s+Yes/);
  const origin = `http://fixture.test:${server.address().port}/`;
  await page(origin + 'tls', `document.title === 'tls' || null`);
  const {targetId} = (await call('Target.getTargets')).targetInfos.find(t => t.url === origin + 'tls');
  const {sessionId} = await call('Target.attachToTarget', {targetId, flatten:true});
  await call('Network.enable', {}, sessionId);
  await call('Runtime.evaluate', {expression:`new Promise(resolve => {
    const script = document.createElement('script');
    script.src = 'https://fixture.test:${tls.address().port}/cert.js';
    script.onerror = script.onload = () => resolve(true);
    document.head.appendChild(script);
  })`, awaitPromise:true}, sessionId);
  const sop = await page(origin, `(() => {
    if (document.title !== 'parent') return null;
    try { return frames[0].document.title; } catch (e) { return e.name; }
  })()`);
  const {targetInfos} = await call('Target.getTargets');
  const isolated = targetInfos.some(t => t.type === 'iframe' &&
    t.url === `http://127.0.0.1:${server.address().port}/frame`);
  console.log('Cross-origin DOM:', sop, 'separate iframe target:', isolated);
  const processes = (await call('SystemInfo.getProcessInfo')).processInfo;
  const renderers = processes.filter(p => p.type === 'renderer');
  const flags = renderers.map(({id}) => {
    const status = readFileSync(`/proc/${id}/status`, 'utf8');
    return ['NoNewPrivs', 'Seccomp'].map(k => status.match(new RegExp(`^${k}:\\s*(\\d+)`, 'm'))?.[1]);
  });
  console.log('Renderer [NoNewPrivs, Seccomp]:', JSON.stringify(flags));
  const extensions = await page('chrome://extensions/', `chrome.developerPrivate.getExtensionsInfo(
    {includeDisabled:true}).then(list => ${trial} && !list.some(x => x.id === '${baseline.extension_id}')
      ? null : list.map(e => ({
      name:e.name, version:e.version, id:e.id, state:e.state, location:e.location,
      mustRemainInstalled:e.mustRemainInstalled, userMayModify:e.userMayModify
    })))`);
  console.log('Extensions:', JSON.stringify(extensions));
  console.log('Background pages:', targetInfos.filter(t => t.type === 'background_page').map(t => t.url));
  assert.equal(sop, 'SecurityError');
  assert(isolated);
  assert(flags.length >= 2 && flags.every(([priv, mode]) => priv === '1' && mode === '2'));
  const component = extensions.find(e => e.location === 'HELIUM_COMPONENT' && e.name === 'uBlock Origin');
  const external = extensions.find(e => e.id === baseline.extension_id);
  assert.equal(Boolean(external), trial);
  const ubo = external ?? component;
  assert.equal(ubo?.state, 'ENABLED');
  if (external) {
    assert.equal(external.version, '1.77.4');
    assert.equal(external.mustRemainInstalled, false);
    if (component?.state === 'ENABLED') {
      const state = await page('chrome://extensions/', `(async () => {
        await chrome.management.setEnabled('${component.id}', false);
        return (await chrome.management.get('${component.id}')).enabled;
      })()`);
      console.log('Original component enabled after disable:', state);
      assert.equal(state, false);
    }
  }
  const dashboard = `chrome-extension://${ubo.id}/1p-filters.html`;
  const manifest = await page(dashboard, `(() => {
    const m = chrome.runtime.getManifest();
    return [m.manifest_version, m.permissions.includes('webRequestBlocking')];
  })()`);
  console.log('Manifest version, blocking permission:', manifest);
  assert.deepEqual(manifest, [2, true]);
  async function testScript(label, expected) {
    const start = hits;
    const loaded = await page(origin + 'test?' + label,
      `document.title === 'test' ? Boolean(window.probeLoaded) : null`);
    console.log(label, 'loaded:', loaded, 'server hits:', hits - start);
    assert.equal(loaded, expected);
    assert.equal(hits - start, Number(expected));
  }
  await testScript('baseline', true);
  async function setRule(rule) {
    await page(dashboard, `(() => {
    const editor = document.querySelector('#userFilters .CodeMirror')?.CodeMirror;
    if (!editor || !document.querySelector('#userFiltersApply')) return null;
    editor.setValue(${JSON.stringify(rule)});
    document.querySelector('#userFiltersApply').click();
    return true;
  })()`);
    await page(dashboard, `document.querySelector('#userFilters .CodeMirror')?.CodeMirror
    ?.getValue().includes(${JSON.stringify(rule)}) || null`);
  }
  await setRule('||fixture.test^*probe.js$script');
  await testScript('filtered', false);
  await setRule('! test rule removed');
  await testScript('restored', true);
  console.log('Removal policy:', ubo.mustRemainInstalled ? 'FAIL: required component' : 'requires manual verification');
  const tlsError = failures.get(sessionId);
  console.log('Untrusted certificate:', tlsError);
  assert.equal(tlsError, 'net::ERR_CERT_AUTHORITY_INVALID');
  if (trial) {
    await closeBrowser();
    stage('/new.crx', '1.78.2');
    browser = launch();
    const inspect = () => page('chrome://extensions/', `chrome.management.getAll().then(list => {
      const e = list.find(x => x.id === '${external.id}');
      if (e?.version !== '1.78.2') return null;
      return {id:e.id, version:e.version, enabled:e.enabled,
        componentEnabled:list.some(x => x.id === '${component?.id}' && x.enabled)};
    })`);
    const updated = await inspect();
    console.log('After restart:', updated);
    assert(updated.enabled && !updated.componentEnabled);
    await page('chrome://extensions/', `chrome.management.setEnabled('${external.id}', false).then(() => true)`);
    await closeBrowser();
    browser = launch();
    const disabled = await inspect();
    console.log('After disable and restart:', disabled);
    assert(!disabled.enabled);
    await closeBrowser();
    browser = launch('other-profile');
    const fresh = await inspect();
    console.log('Separate user data directory:', fresh);
    assert(fresh.enabled);
  }
} finally {
  server.close();
  tls.close();
  browser.kill();
}
