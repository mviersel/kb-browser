// Linux offline smoke test. Run only inside the disposable namespace described in docs.
import { spawn, execFileSync } from 'node:child_process';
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
const candidate = process.env.KB_CANDIDATE === '1';
const graphical = process.env.DISPLAY === ':90';
let listVersion = 1;
const served = [];
let lists;
if (graphical) {
  lists = createTLS({key: readFileSync('/tmp/listkey'), cert: readFileSync('/tmp/listcert')},
    (req, res) => {
      if (!req.url.startsWith('/rules.txt')) return res.writeHead(404).end();
      served.push(listVersion);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'text/plain');
      const rule = listVersion === 2 ? '||fixture.test^*probe.js$script' : '';
      res.end(`! Title: kb fixture\n! Version: ${listVersion}\n||unused.invalid^\n${rule}\n`);
    });
  lists.listen(0, '127.0.0.1');
  await once(lists, 'listening');
}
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
if (candidate) {
  const dir = '/opt/helium/extensions';
  const descriptor = JSON.parse(readFileSync(`${dir}/${baseline.extension_id}.json`));
  assert.deepEqual(descriptor, {external_crx:'ubo.crx', external_version:'1.78.2'});
  const bytes = readFileSync(`${dir}/ubo.crx`);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), baseline.fixtures['1.78.2'].sha256);
}
function launch(profile = 'test-profile') {
  const child = spawn(candidate ? '/opt/helium/chrome' : '/opt/helium/helium-wrapper', [
    ...(graphical ? ['--ozone-platform=x11'] : ['--headless']),
    '--no-first-run', `--user-data-dir=/tmp/${profile}`,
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
async function evaluate(sessionId, expression) {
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
  const {result} = await call('Runtime.evaluate', {
    expression: '[location.href,document.title,document.readyState]', returnByValue:true
  }, sessionId);
  throw Error(`evaluation timeout: ${expression.slice(0, 100)} at ${JSON.stringify(result.value)}`);
}
async function open(url) {
  const {targetId} = await call('Target.createTarget', {url});
  const {sessionId} = await call('Target.attachToTarget', {targetId, flatten:true});
  return sessionId;
}
async function page(url, expression) {
  return evaluate(await open(url), expression);
}
async function waitForBlocker(id) {
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    const {targetInfos} = await call('Target.getTargets');
    const background = targetInfos.find(t => t.type === 'background_page' &&
      t.url === `chrome-extension://${id}/background.html`);
    if (background) {
      const {sessionId} = await call('Target.attachToTarget', {
        targetId: background.targetId, flatten:true
      });
      await evaluate(sessionId, 'self.µBlock?.readyToFilter || null');
      await call('Target.detachFromTarget', {sessionId});
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error('uBO background page did not start');
}
async function checkList(id, testScript) {
  const url = `https://lists.test:${lists.address().port}/rules.txt`;
  const session = await open(`chrome-extension://${id}/3p-filters.html`);
  const run = expression => evaluate(session, expression);
  await run(`(() => {
    const row = document.querySelector('#lists [data-role="import"]');
    if (!row?.querySelector('textarea')) return null;
    if (!row.classList.contains('expanded')) row.querySelector('.listname').click();
    const field = row.querySelector('textarea');
    field.value = ${JSON.stringify(url)};
    field.dispatchEvent(new Event('input', {bubbles:true}));
    document.querySelector('#buttonApply').click();
    return true;
  })()`);
  const entry = `document.querySelector('[data-key="${url}"]')`;
  for (listVersion = 1; listVersion <= 3; listVersion++) {
    if (listVersion > 1) {
      await run(`(() => {
        const cache = ${entry}?.querySelector('span.cache');
        if (!cache) return null;
        cache.click();
        return true;
      })()`);
    }
    await run(`(${entry}?.classList.contains('cached') &&
      !document.body.matches('.working,.updating')) || null`);
    console.log('List revisions served:', served);
    assert(served.includes(listVersion));
    await testScript('subscription-' + listVersion, listVersion !== 2);
  }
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
    {includeDisabled:true}).then(list => ${trial || candidate} && !list.some(x => x.id === '${baseline.extension_id}')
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
  assert.equal(Boolean(external), trial || candidate);
  if (candidate) {
    assert(!component, 'Candidate still includes the mandatory component');
    assert.equal(extensions.filter(e => e.name === 'uBlock Origin').length, 1);
    assert.equal(external.userMayModify, true);
  }
  const ubo = external ?? component;
  assert.equal(ubo?.state, 'ENABLED');
  if (external) {
    assert.equal(external.version, candidate ? '1.78.2' : '1.77.4');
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
  await waitForBlocker(ubo.id);
  const manifest = await page(dashboard, `(() => {
    const m = chrome.runtime.getManifest();
    return [m.manifest_version, m.permissions.includes('webRequestBlocking')];
  })()`);
  console.log('Manifest version, blocking permission:', manifest);
  assert.deepEqual(manifest, [2, true]);
  async function scriptResult(label) {
    const start = hits;
    const loaded = await page(origin + 'test?' + label,
      `document.title === 'test' ? Boolean(window.probeLoaded) : null`);
    console.log(label, 'loaded:', loaded, 'server hits:', hits - start);
    assert.equal(hits - start, Number(loaded));
    return loaded;
  }
  async function testScript(label, expected) {
    assert.equal(await scriptResult(label), expected);
  }
  await testScript('baseline', true);
  async function setRule(rule) {
    await page(dashboard, `(() => {
      const editor = document.querySelector('#userFilters .CodeMirror')?.CodeMirror;
      const apply = document.querySelector('#userFiltersApply');
      if (!editor || !apply || !document.querySelector('#enableMyFilters input')?.checked) return null;
      editor.setValue(${JSON.stringify(rule)});
      if (apply.disabled) return null;
      // Saving the text and activating the compiled filters are separate operations.
      return new Promise(resolve => {
        const channel = new BroadcastChannel('uBO');
        channel.onmessage = ({data}) => {
          if (data.what !== 'staticFilteringDataChanged') return;
          channel.close();
          resolve(true);
        };
        apply.click();
      });
    })()`);
    await page(dashboard, `document.querySelector('#userFilters .CodeMirror')?.CodeMirror
    ?.getValue().includes(${JSON.stringify(rule)}) || null`);
  }
  await setRule('||fixture.test^*probe.js$script');
  await testScript('filtered', false);
  let firstRequestLoaded = false;
  if (candidate) {
    await closeBrowser();
    browser = launch();
    const first = scriptResult('first-request-after-restart');
    const started = Date.now();
    await waitForBlocker(ubo.id);
    console.log('Blocker startup ms:', Date.now() - started);
    firstRequestLoaded = await first;
    await testScript('after-blocker-ready', false);
  }
  await setRule('! test rule removed');
  await testScript('restored', true);
  if (graphical) await checkList(ubo.id, testScript);
  console.log('Removal policy:', ubo.mustRemainInstalled ? 'FAIL: required component' : 'removal permitted');
  const tlsError = failures.get(sessionId);
  console.log('Untrusted certificate:', tlsError);
  assert.equal(tlsError, 'net::ERR_CERT_AUTHORITY_INVALID');
  if (trial || candidate) {
    await closeBrowser();
    if (trial) stage('/new.crx', '1.78.2');
    browser = launch();
    const inspect = (version = '1.78.2') => page('chrome://extensions/', `chrome.management.getAll().then(list => {
      const e = list.find(x => x.id === '${external.id}');
      if (e?.version !== '${version}') return null;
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
    if (candidate) await testScript('disabled-navigation', true);
    await closeBrowser();
    if (graphical && trial) stage('/old.crx', '1.77.4');
    browser = launch('other-profile');
    const fresh = await inspect(graphical && trial ? '1.77.4' : '1.78.2');
    console.log('Separate user data directory:', fresh);
    assert(fresh.enabled);
    if (graphical) {
      const session = await open('chrome://extensions/');
      const position = await evaluate(session, `(() => {
        const manager = document.querySelector('extensions-manager')?.shadowRoot;
        const list = manager?.querySelector('extensions-item-list')?.shadowRoot;
        const item = list?.getElementById('${external.id}')?.shadowRoot;
        const button = item?.querySelector('#removeButton');
        if (!button?.offsetWidth) return null;
        const {x,y,width,height} = button.getBoundingClientRect();
        return {x:x+width/2,y:y+height/2};
      })()`);
      for (const type of ['mousePressed','mouseReleased']) {
        await call('Input.dispatchMouseEvent', {...position, type, button:'left', clickCount:1}, session);
      }
      // Only the isolated Xvfb server can receive this native dialog confirmation.
      await new Promise(resolve => setTimeout(resolve, 1000));
      execFileSync('python3', ['-c', `
from ctypes import CDLL, c_void_p
x = CDLL('libX11.so.6')
xt = CDLL('libXtst.so.6')
x.XOpenDisplay.restype = c_void_p
d = c_void_p(x.XOpenDisplay(b':90'))
assert d
key = x.XKeysymToKeycode(d, 0xff0d)
for down in (1, 0):
    assert xt.XTestFakeKeyEvent(d, key, down, 0)
x.XSync(d, 0)
x.XCloseDisplay(d)
`]);
      await evaluate(session, `chrome.management.getAll().then(list =>
        list.some(e => e.id === '${external.id}') ? null : true)`);
      await closeBrowser();
      if (trial) stage('/new.crx', '1.78.2');
      browser = launch('other-profile');
      const afterRemoval = await page('chrome://extensions/', `new Promise(resolve =>
        setTimeout(() => chrome.management.getAll().then(list =>
          resolve(list.some(e => e.id === '${external.id}'))), 3000))`);
      console.log('External blocker present after removal and restart:', afterRemoval);
      assert.equal(afterRemoval, false);
      if (candidate) await testScript('removed-navigation', true);
    }
  }
  assert.equal(firstRequestLoaded, false, 'First request escaped blocking during startup');
} finally {
  server.close();
  tls.close();
  lists?.close();
  browser.kill();
}
