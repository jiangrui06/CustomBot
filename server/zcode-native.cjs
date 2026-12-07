// Version-gated reuse of the user's installed ZCode services. No vendor code is shipped.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { registerHooks } = require('node:module');
const { EventEmitter } = require('node:events');

function namedSymbol(source, name) {
  const match = source.match(new RegExp('\\b\\w+\\((\\w+),"' + name + '"\\)'));
  if (!match) throw Error('ZCode runtime changed: missing ' + name + '. Update the CustomBot adapter.');
  return match[1];
}
function copyNativeDeviceIdentity(original, own) {
  const file = path.join(original, 'telemetry-state.json');
  if (!fs.existsSync(file)) return;
  const state = JSON.parse(fs.readFileSync(file, 'utf8'));
  // Native billing/model headers require this installation's existing device identity.
  // Preserve it, never synthesize a different device or copy telemetry queues/history.
  if (typeof state.deviceMid === 'string' && state.deviceMid.trim()) {
    fs.writeFileSync(path.join(own, 'telemetry-state.json'), JSON.stringify({ deviceMid: state.deviceMid }));
  }
}
function cleanupRuns(dataRoot) {
  // Windows may force-kill a whole CLI tree. Reap only our marked, dead runtimes.
  for (const entry of fs.readdirSync(dataRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^run-[A-Za-z0-9]+$/.test(entry.name)) continue;
    const dir = path.join(dataRoot, entry.name);
    try {
      const lease = JSON.parse(fs.readFileSync(path.join(dir, 'owner.json'), 'utf8'));
      if (lease.kind !== 'custombot-zcode' || !Number.isInteger(lease.pid) || lease.pid <= 1) continue;
      try { process.kill(lease.pid, 0); continue; } catch (error) { if (error.code !== 'ESRCH') continue; }
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    } catch { /* Unknown or live directories are never removed. */ }
  }
}
async function loadZCode(executable, dataRoot) {
  const resources = path.join(path.dirname(executable), 'resources');
  const asar = path.join(resources, 'app.asar');
  const manifest = JSON.parse(fs.readFileSync(path.join(asar, 'package.json'), 'utf8'));
  if (manifest.version !== '4.0.0') throw Error('ZCode ' + manifest.version + ' is not validated. This adapter currently supports 4.0.0.');
  fs.mkdirSync(dataRoot, { recursive: true });
  cleanupRuns(dataRoot);
  const root = fs.mkdtempSync(path.join(dataRoot, 'run-'));
  fs.writeFileSync(path.join(root, 'owner.json'), JSON.stringify({ kind: 'custombot-zcode', pid: process.pid }));
  const originalHome = os.homedir();
  const original = path.join(originalHome, '.zcode', 'v2');
  const own = path.join(root, '.zcode', 'v2');
  fs.mkdirSync(own, { recursive: true });
  let services, native, hook;
  const dispose = async () => {
    try { if (services) await native.disposeServiceResourcesAndWait(services); }
    finally { hook?.deregister(); fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 }); }
  };
  try {
    // Preserve native encryption; no token parsing, printing or custom decryption.
    for (const name of ['provider_config.json', 'credentials.json', 'credential-source']) {
      const source = path.join(original, name);
      if (fs.existsSync(source)) fs.copyFileSync(source, path.join(own, name));
    }
    copyNativeDeviceIdentity(original, own);
    const settingsFile = path.join(original, 'setting.json');
    const settings = fs.existsSync(settingsFile) ? JSON.parse(fs.readFileSync(settingsFile, 'utf8')) : {};
    const selected = {};
    for (const key of ['providerFamilyConnectionSelections', 'providerFamilyDomain', 'language']) {
      if (settings[key] !== undefined) selected[key] = settings[key];
    }
    fs.writeFileSync(path.join(own, 'setting.json'), JSON.stringify(selected));
    Object.assign(process.env, { HOME: root, USERPROFILE: root, ZCODE_DATA_BASE_DIR: root,
      ZCODE_APP_VERSION: manifest.version,
      GLM_BINARY_PATH: path.join(resources, 'glm', 'zcode.cjs'),
      ZCODE_BUILTIN_PROVIDER_CONFIG_FILE: path.join(resources, 'config', 'provider', 'zcode-builtin.json'),
      ZCODE_PERSONAL_PROVIDER_CONFIG_FILE: path.join(own, 'provider_config.json') });
    // Never inherit a caller's alternative credential store into this isolated runtime.
    delete process.env.ZCODE_CREDENTIALS_FILE;
    const hostDir = path.join(asar, 'out', 'host');
    const file = path.join(hostDir, 'index.js');
    const nativeUrl = pathToFileURL(file).href;
    let source = fs.readFileSync(file, 'utf8');
    const names = ['createLocalServices', 'disposeServiceResourcesAndWait'];
    const exports = names.map(name => namedSymbol(source, name) + ' as ' + name);
    source = source.replaceAll('import.meta.url', JSON.stringify(nativeUrl)) + '\nexport {' + exports.join(',') + '};';
    const patched = path.join(root, 'native.mjs');
    const patchedUrl = pathToFileURL(patched).href;
    fs.writeFileSync(patched, source);
    // Resolve the untouched native ESM graph with its original package conditions.
    hook = registerHooks({ resolve(specifier, context, next) {
      return next(specifier, context.parentURL === patchedUrl ? { ...context, parentURL: nativeUrl } : context);
    } });
    process.parentPort = new EventEmitter();
    process.parentPort.postMessage = () => {};
    native = await import(patchedUrl);
    let cipher;
    for (const name of fs.readdirSync(hostDir).filter(n => /^chunk-.*\.js$/.test(n))) {
      const code = fs.readFileSync(path.join(hostDir, name), 'utf8');
      if (!code.includes('"createSystemCredentialCipher"')) continue;
      const symbol = namedSymbol(code, 'createSystemCredentialCipher');
      const alias = code.slice(code.lastIndexOf('export{')).match(new RegExp('\\b' + symbol + ' as (\\w+)'))?.[1];
      if (!alias) throw Error('ZCode credential service export changed.');
      cipher = (await import(pathToFileURL(path.join(hostDir, name)).href))[alias]({ filePath: path.join(original, 'credentials.json') });
      break;
    }
    if (!cipher) throw Error('ZCode native credential service is unavailable.');
    services = native.createLocalServices({ credentialCipherProvider: cipher,
      zcodeBuiltinProviderConfigFilePath: process.env.ZCODE_BUILTIN_PROVIDER_CONFIG_FILE });
    return { services, dispose };
  } catch (error) { await dispose(); throw error; }
}
module.exports = { loadZCode, namedSymbol, cleanupRuns, copyNativeDeviceIdentity };
