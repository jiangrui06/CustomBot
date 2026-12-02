// Thin ACP projection of ZCode's native session service (4.0.0 compatibility API).
const { randomUUID, createHash } = require('node:crypto');
const { isAbsolute } = require('node:path');
const { statSync } = require('node:fs');
const legacyModelKey = m => JSON.stringify([m.providerId, m.modelId]);
// ACP discovery accepts bounded, shell-safe opaque IDs, not JSON strings.
// Include the provider to distinguish identically named models from different accounts.
const modelKey = m => 'zcode-' + createHash('sha256').update(legacyModelKey(m)).digest('hex');
function createZCodeAcp(services, notify, timeoutMs = 180000) {
  const agent = services.get({ channelName: 'zcode-agent' });
  const sessions = new Map();
  const preferenceSubscription = agent.onDynamicSessionRuntimePreferencesRequest()(request => {
    void agent.respondSessionRuntimePreferences({ requestId: request.requestId, resolution: { status: 'resolved',
      preferences: { nativeSearchEnhancementsEnabled: false, askUserQuestionAutoResolutionEnabled: false } } }).catch(() => {});
  });
  const update = (sessionId, value) => notify({ method: 'session/update', params: { sessionId, update: value } });
  async function models() {
    const view = await services.get({ channelName: 'model-selection' }).getView();
    const choices = view.providers.flatMap(p => p.models.map(m => {
      const selection = { providerId: p.providerId, modelId: m.modelId };
      const levels = m.config?.optionSpecs?.reasoningLevel?.values;
      // Native completeNewModelSelection uses the last advertised level for a new
      // selection. Preserve the native preferred selection's explicit level instead.
      const preferred = modelKey(selection) === modelKey(view.preferredSelection || {}) ? view.preferredSelection.options?.reasoningLevel : undefined;
      const reasoningLevel = Array.isArray(levels) && levels.includes(preferred) ? preferred : levels?.at(-1);
      return { ...selection, ...(reasoningLevel ? { options: { reasoningLevel } } : {}) };
    }));
    if (!choices.length) throw Error('ZCode has no executable models / ZCode 当前没有可调用模型。请先在 ZCode 登录并确认套餐权限或配置可用的模型服务，再重新验证。');
    return { choices, selected: choices.find(m => modelKey(m) === modelKey(view.preferredSelection || {})) || choices[0] };
  }
  const metadata = session => ({ models: { currentModelId: modelKey(session.selected), availableModels: session.choices.map(m => ({ modelId: modelKey(m), name: m.modelId + ' · ' + m.providerId })) } });
  function event(session, message) {
    const active = session.active;
    if (!active) return;
    if (['permission.request', 'userInput.request', 'providerRuntimeHeaders.request'].includes(message.type)) {
      active.reject(Error('ZCode requires native interactive confirmation. This experimental connection cannot complete that interaction; open ZCode to resolve it.'));
      void agent.stopSessionRuntime(session.target).catch(() => {});
      return;
    }
    const e = message.type === 'session.event' ? message.event : null;
    if (!e || e.sessionId !== session.target.sessionId) return;
    const p = e.payload || {};
    if (e.type === 'turn.started' && p.inputId === active.inputId) active.turnId = e.turnId;
    if (!active.turnId || e.turnId !== active.turnId) return;
    if (e.type === 'tool.updated' && p.toolCallId) {
      const fresh = !active.tools.has(p.toolCallId); active.tools.add(p.toolCallId);
      update(e.sessionId, { sessionUpdate: fresh ? 'tool_call' : 'tool_call_update', toolCallId: p.toolCallId,
        title: p.toolName || 'ZCode tool', kind: 'other',
        status: p.kind === 'error' ? 'failed' : p.kind === 'result' ? 'completed' : 'in_progress',
        ...(p.input !== undefined ? { rawInput: p.input } : {}) });
    }
    // Use the authoritative final response once; no duplicate streamed/upserted text.
    if (e.type === 'turn.completed') {
      if (p.resultType === 'cancelled') active.resolve({ stopReason: 'cancelled' });
      else if (p.resultType !== 'success') active.reject(Error('ZCode turn failed: ' + p.resultType));
      else if (typeof p.response !== 'string' || !p.response.trim()) active.reject(Error('ZCode completed without a model response.'));
      else { update(e.sessionId, { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: p.response } }); active.resolve({ stopReason: 'end_turn' }); }
    }
    if (e.type === 'turn.failed') active.reject(Error(p.error?.message || 'ZCode turn failed.'));
    if (e.type === 'session.closed') active.reject(Error('ZCode session closed before completion.'));
  }
  async function request(method, params = {}) {
    if (method === 'initialize') return { protocolVersion: 1, agentInfo: { name: 'custombot-zcode', version: '0.1.0' }, authMethods: [],
      agentCapabilities: { loadSession: false, promptCapabilities: { image: false, audio: false, embeddedContext: false }, mcpCapabilities: { http: true, sse: true } } };
    if (method === 'session/new') {
      if (typeof params.cwd !== 'string' || !isAbsolute(params.cwd) || !statSync(params.cwd).isDirectory()) throw Error('ZCode needs a valid local project directory.');
      const catalog = await models();
      const snapshot = await agent.createSession({ workspacePath: params.cwd, model: catalog.selected,
        mode: 'build', titleGenerationEnabled: false, mcpServers: params.mcpServers || [] });
      const sessionId = snapshot.session.sessionId;
      if (!sessionId) throw Error('ZCode returned an invalid session.');
      const session = { ...catalog, target: { workspacePath: params.cwd, sessionId }, active: null };
      sessions.set(sessionId, session);
      session.subscription = agent.onDynamicSessionEvent({ ...session.target, deliveryKind: 'desktop-continuous', includeSnapshot: false })(m => event(session, m));
      return { sessionId, ...metadata(session) };
    }
    const session = sessions.get(params.sessionId);
    if (!session) throw Error('Unknown ZCode session.');
    if (method === 'session/cancel') {
      if (session.active) { session.active.resolve({ stopReason: 'cancelled' }); await agent.stopSessionRuntime(session.target); }
      return {};
    }
    if (session.active) throw Error('ZCode is already processing a request.');
    if (method === 'session/set_model') {
      const selected = session.choices.find(m => modelKey(m) === params.modelId || legacyModelKey(m) === params.modelId);
      if (!selected) throw Error('Unknown ZCode model.');
      await agent.setModel({ ...session.target, model: selected }); session.selected = selected;
      return {};
    }
    if (method !== 'session/prompt') throw Error('Unsupported ZCode ACP method: ' + method);
    if (!Array.isArray(params.prompt) || !params.prompt.length || params.prompt.some(p => p.type !== 'text' || typeof p.text !== 'string')) throw Error('ZCode connection currently supports text prompts only.');
    const content = params.prompt.map(p => p.text).join('\n');
    if (!content.trim()) throw Error('Empty ZCode prompt.');
    let timer;
    const inputId = randomUUID();
    try {
      return await new Promise((resolve, reject) => {
        session.active = { inputId, turnId: null, tools: new Set(), resolve, reject };
        timer = setTimeout(() => { reject(Error('ZCode did not complete within the response timeout.')); void agent.stopSessionRuntime(session.target).catch(() => {}); }, timeoutMs);
        // ACK only means accepted; completion is exclusively driven by native turn events.
        Promise.resolve().then(() => agent.sendPrompt({ ...session.target, content, inputId, modelSelection: session.selected })).catch(reject);
      });
    } finally { clearTimeout(timer); session.active = null; }
  }
  function dispose() {
    preferenceSubscription?.dispose();
    for (const session of sessions.values()) { session.active?.reject(Error('ZCode connection closed.')); session.subscription?.dispose(); }
    sessions.clear();
  }
  return { request, dispose };
}
module.exports = { createZCodeAcp, modelKey };
