/**
 * dsh-chiyo-persona-constraints —— 宿主半体。
 *
 * 做三件事：
 * 1. 把「当前人格」与「约束」注册成两个全局系统提示词段（空时为空段，等于不生效）；
 * 2. 在 DSH 的 webServer 上挂两条本机路由，供浏览器半体读写人格、约束与选中项；
 * 3. 由 PersonaStore 把状态持久化到 `$DSH_HOME/persona-manager/state.json`。
 *
 * 人格与约束都是部署级全局设置：所有会话、所有 preset 都会带上这两段（会话自带的
 * scoped persona 仍然优先于同名段，但本插件用的是独立段名，不会被遮蔽）。
 */

import {
  CONSTRAINT_ORDER,
  CONSTRAINT_SECTION_NAME,
  PROMPT_SECTION_NAME,
  PROMPT_SECTION_ORDER,
  PersonaStore,
  resolveStateFile,
} from './state.js';

/** 本插件依赖的 Cordis 服务：缺一个就不激活，避免半截状态。 */
export const inject = ['systemPrompt', 'webServer'];

/** API 根路径。 */
const API_ROOT = '/dsh-persona/api/';

/** POST 请求体上限：人格提示词本身最多 2 万字符，256 KiB 足够。 */
const MAX_BODY_BYTES = 256 * 1024;

/**
 * 只接受同源浏览器请求（跨站页面无法读取响应，但写操作必须挡掉）。
 * 没有 Origin 的请求（curl / 本机脚本）放行；`Origin: null`（file://）拒绝。
 * @param {import('node:http').IncomingMessage} req
 */
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (typeof origin !== 'string' || origin === '') return true;
  try {
    const parsed = new URL(origin);
    const host = req.headers.host;
    return typeof host === 'string' && parsed.host === host;
  } catch {
    return false;
  }
}

/**
 * 发送 JSON 响应。
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {unknown} body
 */
function reply(res, status, body) {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.end(payload);
}

/**
 * 读取并解析 JSON 请求体。
 * @param {import('node:http').IncomingMessage} req
 * @returns {Promise<unknown>}
 */
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        fail(Object.assign(new Error('body too large'), { code: 'too-large' }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8');
      if (raw.trim() === '') {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('invalid json'), { code: 'bad-request' }));
      }
    });
    req.on('error', fail);
  });
}

/**
 * 生成一条路由的 handler。
 * @param {PersonaStore} store
 * @param {'state' | 'command'} mode
 */
function makeHandler(store, mode) {
  return async (req, res) => {
    try {
      if (!sameOrigin(req)) {
        reply(res, 403, { ok: false, error: 'forbidden' });
        return;
      }
      if (mode === 'state') {
        if (req.method !== 'GET') {
          res.setHeader('allow', 'GET');
          reply(res, 405, { ok: false, error: 'method-not-allowed' });
          return;
        }
        reply(res, 200, { ok: true, state: store.snapshot() });
        return;
      }
      if (req.method !== 'POST') {
        res.setHeader('allow', 'POST');
        reply(res, 405, { ok: false, error: 'method-not-allowed' });
        return;
      }
      const contentType = req.headers['content-type'];
      if (typeof contentType !== 'string' || !contentType.toLowerCase().startsWith('application/json')) {
        reply(res, 415, { ok: false, error: 'unsupported-media-type' });
        return;
      }
      const body = await readJsonBody(req);
      if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        reply(res, 400, { ok: false, error: 'bad-request' });
        return;
      }
      const result = store.command(
        typeof body.action === 'string' ? body.action : '',
        body,
      );
      if (result.ok === false) {
        reply(res, result.error === 'io-error' ? 500 : 400, result);
        return;
      }
      reply(res, 200, result);
    } catch (error) {
      const code = error !== null && typeof error === 'object' && typeof error.code === 'string'
        ? error.code
        : 'bad-request';
      const status = code === 'too-large' ? 413 : 400;
      reply(res, status, { ok: false, error: code === 'too-large' ? 'too-large' : 'bad-request' });
    }
  };
}

/**
 * 插件入口。
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  const stateFile = resolveStateFile();
  const store = new PersonaStore(stateFile);
  store.load();
  if (store.loadError !== undefined) {
    console.warn(`[dsh-persona-manager] 人格状态读取失败（${store.loadError}）：${stateFile}，已退回默认人格。`);
  }

  // 1) 系统提示词段。text 是函数，每次组装都读当前选中人格，切换后下一步即生效。
  //    interpolate 必须为 false：人格提示词是用户自由文本，不能当作 {{变量}} 模板渲染。
  ctx.effect(() => ctx.systemPrompt.section({
    name: PROMPT_SECTION_NAME,
    order: PROMPT_SECTION_ORDER,
    text: () => store.promptText(),
    interpolate: false,
  }), 'dsh-chiyo-persona-constraints: persona prompt section');

  // 2) 约束段。放在系统提示词最末尾（部署级 persona 后缀 10200 之后），
  //    措辞上明确「高于人格」；同样是动态读取，改完下一步即生效。
  ctx.effect(() => ctx.systemPrompt.section({
    name: CONSTRAINT_SECTION_NAME,
    order: CONSTRAINT_ORDER,
    text: () => store.constraintsText(),
    interpolate: false,
  }), 'dsh-chiyo-persona-constraints: constraints prompt section');

  // 3) 本机 HTTP 路由，供浏览器半体读写。
  ctx.effect(() => {
    const disposeState = ctx.webServer.register({
      kind: 'exact',
      path: `${API_ROOT}state`,
      handler: makeHandler(store, 'state'),
    });
    const disposeCommand = ctx.webServer.register({
      kind: 'exact',
      path: `${API_ROOT}command`,
      handler: makeHandler(store, 'command'),
    });
    return () => {
      disposeState();
      disposeCommand();
    };
  }, 'dsh-chiyo-persona-constraints: persona api routes');
}
