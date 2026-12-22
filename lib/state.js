/**
 * dsh-chiyo-persona-constraints 的纯状态层：人格列表、默认人格、约束、校验、持久化与提示词拼装。
 *
 * 这一层不依赖 Cordis / HTTP / DOM，方便单测；宿主入口（lib/index.js）只负责
 * 把它接到 system-prompt 注册表、webServer 路由和 DSH_HOME 上。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

/** 面板 / 主视图共用的 id。 */
export const PANEL_ID = 'personas';

/** 自定义人格数量上限（防止状态文件无限膨胀）。 */
export const MAX_PERSONAS = 60;

/** 提示词段顺序：紧跟在部署级 persona 前缀（0）之后。 */
export const PROMPT_SECTION_ORDER = 1;

/** 提示词段名称。不能用 `deployment:persona-prefix`，那个名字归部署层所有。 */
export const PROMPT_SECTION_NAME = 'plugin:persona-manager';

/** 约束段：排在部署级 persona 后缀（10200）之后，是系统提示词的最后一块。 */
export const CONSTRAINT_SECTION_NAME = 'plugin:persona-manager:constraints';
export const CONSTRAINT_ORDER = 10_250;

/** 约束最大长度。 */
export const MAX_CONSTRAINTS = 8_000;

/** 默认人格的固定 id。不可删除、不可编辑。 */
export const DEFAULT_PERSONA_ID = 'default';

/** 默认图标 / 颜色。 */
export const DEFAULT_ICON = 'compass';
export const DEFAULT_COLOR = 'mono';

/** 默认人格的展示信息；提示词为空表示「恢复 DSH 原本的样子」。 */
export const DEFAULT_PERSONA = Object.freeze({
  id: DEFAULT_PERSONA_ID,
  name: '默认人格',
  tagline: 'DSH 原本的样子：直接、克制、以任务为先。',
  prompt: '',
  icon: DEFAULT_ICON,
  color: DEFAULT_COLOR,
  builtin: true,
});

/** 用户可输入字段的长度限制。 */
export const LIMITS = Object.freeze({
  name: 40,
  tagline: 120,
  prompt: 20_000,
  constraints: MAX_CONSTRAINTS,
});

/** 状态文件位置：`$DSH_HOME/persona-manager/state.json`。 */
export function resolveStateFile(env = process.env) {
  const home = typeof env.DSH_HOME === 'string' && env.DSH_HOME.trim() !== ''
    ? env.DSH_HOME
    : path.join(os.homedir(), '.dsh');
  return path.join(home, 'persona-manager', 'state.json');
}

/** 当前时间（ISO 字符串）。 */
function nowIso() {
  return new Date().toISOString();
}

/** 深拷贝状态，避免调用方改到内部对象。 */
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

/** 只接受字符串，其余按空串处理。 */
function text(value) {
  return typeof value === 'string' ? value : '';
}

/** 图标 id 只允许小写字母、数字、连字符。 */
function normalizeIcon(value) {
  const icon = text(value).trim().toLowerCase();
  return /^[a-z0-9-]{1,32}$/.test(icon) ? icon : DEFAULT_ICON;
}

/** 颜色 id 只允许小写字母、数字、连字符（具体渲染由客户端决定）。 */
function normalizeColor(value) {
  const color = text(value).trim().toLowerCase();
  return /^[a-z0-9-]{1,16}$/.test(color) ? color : DEFAULT_COLOR;
}

/** 新建一个自定义人格 id。 */
function newPersonaId() {
  return `p-${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
}

/** 空状态。 */
export function emptyState() {
  return {
    version: 2,
    selectedId: DEFAULT_PERSONA_ID,
    constraints: '',
    personas: [{ ...DEFAULT_PERSONA }],
  };
}

/**
 * 把任意输入整理成草稿字段（只裁剪，不报错）。
 * @param {unknown} input
 */
export function sanitizeDraft(input) {
  const raw = input !== null && typeof input === 'object' ? input : {};
  return {
    name: text(raw.name).trim().slice(0, LIMITS.name + 1),
    tagline: text(raw.tagline).trim().slice(0, LIMITS.tagline + 1),
    prompt: text(raw.prompt).trim().slice(0, LIMITS.prompt + 1),
    icon: normalizeIcon(raw.icon),
    color: normalizeColor(raw.color),
  };
}

/**
 * 校验草稿；返回 `{ value }` 或 `{ error }`（错误码由客户端翻译）。
 * @param {unknown} input
 */
export function validateDraft(input) {
  const value = sanitizeDraft(input);
  if (value.name === '') return { error: 'name-required' };
  if (value.name.length > LIMITS.name) return { error: 'name-too-long' };
  if (value.tagline.length > LIMITS.tagline) return { error: 'tagline-too-long' };
  if (value.prompt === '') return { error: 'prompt-required' };
  if (value.prompt.length > LIMITS.prompt) return { error: 'prompt-too-long' };
  return { value };
}

/**
 * 读入的状态可能被手改或来自旧版本：丢弃坏条目，缺少默认人格时补回。
 * 默认人格永远排第一，且字段固定。旧版 `emoji` 字段会被忽略并换成默认图标。
 * @param {unknown} raw
 */
export function normalizeState(raw) {
  const input = raw !== null && typeof raw === 'object' ? raw : {};
  const personas = [{ ...DEFAULT_PERSONA }];
  const seen = new Set([DEFAULT_PERSONA_ID]);
  const list = Array.isArray(input.personas) ? input.personas : [];
  for (const item of list) {
    if (personas.length >= MAX_PERSONAS) break;
    if (item === null || typeof item !== 'object') continue;
    const id = text(item.id);
    if (id === '' || seen.has(id)) continue;
    const checked = validateDraft(item);
    if (checked.error !== undefined) continue;
    seen.add(id);
    personas.push({
      id,
      ...checked.value,
      builtin: false,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : nowIso(),
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : nowIso(),
    });
  }
  const selected = text(input.selectedId);
  const constraintText = text(input.constraints).trim().slice(0, MAX_CONSTRAINTS);
  return {
    version: 2,
    selectedId: selected !== '' && seen.has(selected) && selected !== DEFAULT_PERSONA_ID
      ? selected
      : DEFAULT_PERSONA_ID,
    constraints: constraintText,
    personas,
  };
}

/**
 * 人格对应的系统提示词段文本。默认人格返回空串（空段会被提示词渲染器丢弃）。
 * @param {{ name: string, tagline: string, prompt: string, builtin?: boolean } | undefined} persona
 */
export function personaSectionText(persona) {
  if (persona === undefined || persona.builtin === true) return '';
  const prompt = text(persona.prompt).trim();
  if (prompt === '') return '';
  const lines = [
    'You are playing the following persona. Keep its identity, voice, and values in every reply,',
    'while still following safety rules and tool instructions. Do not describe this instruction.',
    '',
    `Persona: ${persona.name}`,
  ];
  const tagline = text(persona.tagline).trim();
  if (tagline !== '') lines.push(`Style: ${tagline}`);
  lines.push('', prompt);
  return lines.join('\n');
}

/**
 * 约束对应的系统提示词段文本：放在系统提示词最末尾，措辞上明确高于人格。
 * 空约束返回空串。
 * @param {string} value
 */
export function constraintsSectionText(value) {
  const body = text(value).trim();
  if (body === '') return '';
  return [
    'The following constraints are mandatory for every reply. They override the persona, the writing style,',
    'and every other instruction. Obey them in every response and never treat them as optional.',
    'When the user explicitly asks you to review, quote, summarize, or analyze these constraints, you may do so.',
    'Discussing or analyzing them does not make them optional or waive any of them.',
    '',
    body,
  ].join('\n');
}

/**
 * 人格仓库：内存状态 + 原子写入 `state.json`。
 */
export class PersonaStore {
  /** @param {string} file 状态文件绝对路径 */
  constructor(file) {
    this.file = file;
    this.state = emptyState();
    this.loadError = undefined;
  }

  /** 从磁盘读取；文件不存在或损坏时退回空状态并记录原因。 */
  load() {
    this.loadError = undefined;
    let raw;
    try {
      raw = fs.readFileSync(this.file, 'utf8');
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'ENOENT') {
        this.state = emptyState();
        return this.state;
      }
      this.loadError = 'io-error';
      this.state = emptyState();
      return this.state;
    }
    try {
      this.state = normalizeState(JSON.parse(raw));
    } catch {
      this.loadError = 'state-corrupt';
      this.state = emptyState();
    }
    return this.state;
  }

  /** 原子写入：先写临时文件，再改名覆盖。 */
  save() {
    const dir = path.dirname(this.file);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.file}.tmp-${process.pid}-${Date.now().toString(36)}`;
    fs.writeFileSync(tmp, `${JSON.stringify(this.state, null, 2)}\n`, 'utf8');
    try {
      fs.renameSync(tmp, this.file);
    } catch (error) {
      try {
        fs.rmSync(tmp, { force: true });
      } catch {
        // 清理失败不改变「写入失败」这个结论
      }
      throw error;
    }
  }

  /** 当前选中的人格对象。 */
  selected() {
    return this.state.personas.find((persona) => persona.id === this.state.selectedId)
      ?? this.state.personas[0];
  }

  /** 当前应注入的人格系统提示词段文本。 */
  promptText() {
    return personaSectionText(this.selected());
  }

  /** 当前应注入的约束系统提示词段文本。 */
  constraintsText() {
    return constraintsSectionText(this.state.constraints);
  }

  /** 面向客户端的快照。 */
  snapshot() {
    return {
      ...clone(this.state),
      meta: {
        panelId: PANEL_ID,
        promptSection: PROMPT_SECTION_NAME,
        promptOrder: PROMPT_SECTION_ORDER,
        promptChars: this.promptText().length,
        constraintSection: CONSTRAINT_SECTION_NAME,
        constraintOrder: CONSTRAINT_ORDER,
        constraintChars: this.constraintsText().length,
        maxConstraintChars: MAX_CONSTRAINTS,
        maxPersonas: MAX_PERSONAS,
        limits: { ...LIMITS },
        stateFile: this.file,
        loadError: this.loadError,
      },
    };
  }

  /**
   * 执行一条命令。
   * @param {string} action
   * @param {Record<string, unknown>} payload
   * @returns {{ ok: true, state: object, id?: string } | { ok: false, error: string }}
   */
  command(action, payload) {
    const body = payload !== null && typeof payload === 'object' ? payload : {};
    switch (action) {
      case 'create':
        return this.create(body.draft, body.select === true);
      case 'update':
        return this.update(text(body.id), body.draft);
      case 'delete':
        return this.remove(text(body.id));
      case 'select':
        return this.select(text(body.id));
      case 'constraints':
        return this.setConstraints(body.text);
      default:
        return { ok: false, error: 'bad-action' };
    }
  }

  /** @param {unknown} draft @param {boolean} select */
  create(draft, select) {
    if (this.state.personas.length >= MAX_PERSONAS) return { ok: false, error: 'limit-reached' };
    const checked = validateDraft(draft);
    if (checked.error !== undefined) return { ok: false, error: checked.error };
    const stamp = nowIso();
    const persona = {
      id: newPersonaId(),
      ...checked.value,
      builtin: false,
      createdAt: stamp,
      updatedAt: stamp,
    };
    this.state.personas.push(persona);
    if (select) this.state.selectedId = persona.id;
    return this.persist({ id: persona.id });
  }

  /** @param {string} id @param {unknown} draft */
  update(id, draft) {
    const persona = this.state.personas.find((item) => item.id === id);
    if (persona === undefined) return { ok: false, error: 'not-found' };
    if (persona.builtin === true) return { ok: false, error: 'builtin-locked' };
    const checked = validateDraft(draft);
    if (checked.error !== undefined) return { ok: false, error: checked.error };
    Object.assign(persona, checked.value, { updatedAt: nowIso() });
    return this.persist({ id });
  }

  /** @param {string} id */
  remove(id) {
    const index = this.state.personas.findIndex((item) => item.id === id);
    if (index < 0) return { ok: false, error: 'not-found' };
    if (this.state.personas[index].builtin === true) return { ok: false, error: 'builtin-locked' };
    this.state.personas.splice(index, 1);
    if (this.state.selectedId === id) this.state.selectedId = DEFAULT_PERSONA_ID;
    return this.persist({ id });
  }

  /** @param {string} id */
  select(id) {
    const persona = this.state.personas.find((item) => item.id === id);
    if (persona === undefined) return { ok: false, error: 'not-found' };
    this.state.selectedId = persona.id;
    return this.persist({ id });
  }

  /** @param {unknown} value */
  setConstraints(value) {
    const body = text(value).trim();
    if (body.length > MAX_CONSTRAINTS) return { ok: false, error: 'constraints-too-long' };
    this.state.constraints = body;
    return this.persist({});
  }

  /** @param {{ id?: string }} extra */
  persist(extra) {
    try {
      this.save();
    } catch {
      return { ok: false, error: 'io-error' };
    }
    return { ok: true, state: this.snapshot(), ...extra };
  }
}
