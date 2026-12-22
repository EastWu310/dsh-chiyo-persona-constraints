/**
 * 离线自检：
 *   ELECTRON_RUN_AS_NODE=1 "<DeepSeek Harness.exe>" test/selftest.mjs
 *
 * 覆盖三块：
 *   1. 宿主状态层（校验、默认人格保护、约束、持久化、提示词拼装）
 *   2. 旧版 emoji 状态迁移到图标 / 颜色
 *   3. 浏览器半体的模块契约（能装载、apply 能注册 main + sidebar.panellist）
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  DEFAULT_PERSONA_ID,
  MAX_CONSTRAINTS,
  MAX_PERSONAS,
  PersonaStore,
  constraintsSectionText,
  normalizeState,
  personaSectionText,
  validateDraft,
} from '../lib/state.js';

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`ok - ${name}`);
  } catch (error) {
    console.error(`not ok - ${name}`);
    console.error(`  test state kept for diagnosis: ${tmpRoot}`);
    throw error;
  }
}

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-persona-'));

await test('空状态包含默认人格、图标和空约束', () => {
  const state = normalizeState(undefined);
  assert.equal(state.version, 2);
  assert.equal(state.constraints, '');
  assert.equal(state.personas.length, 1);
  assert.equal(state.personas[0].id, DEFAULT_PERSONA_ID);
  assert.equal(state.personas[0].builtin, true);
  assert.equal(state.personas[0].icon, 'compass');
  assert.equal(state.personas[0].color, 'mono');
  assert.equal(state.selectedId, DEFAULT_PERSONA_ID);
});

await test('旧版 emoji 状态可以迁移，默认人格与约束被保留', () => {
  const state = normalizeState({
    version: 1,
    constraints: '  不要用感叹号  ',
    selectedId: 'a',
    personas: [
      { id: 'a', name: 'A', emoji: '🎀', prompt: 'prompt-a' },
      { id: 'a', name: 'dup', prompt: 'dup' },
      { id: 'b', name: '', prompt: 'x' },
      { id: 'c', name: 'C', prompt: '' },
      { id: DEFAULT_PERSONA_ID, name: 'hacked', prompt: 'hacked', emoji: '🐋' },
    ],
  });
  assert.deepEqual(state.personas.map((persona) => persona.id), ['default', 'a']);
  assert.equal(state.personas[0].icon, 'compass');
  assert.equal(state.personas[0].color, 'mono');
  assert.equal(state.personas[1].icon, 'compass');
  assert.equal(state.selectedId, 'a');
  assert.equal(state.constraints, '不要用感叹号');
});

await test('草稿校验给出稳定错误码，图标 / 颜色被规范化', () => {
  assert.equal(validateDraft({ name: '', prompt: 'x' }).error, 'name-required');
  assert.equal(validateDraft({ name: 'x', prompt: '' }).error, 'prompt-required');
  assert.equal(validateDraft({ name: 'x'.repeat(41), prompt: 'x' }).error, 'name-too-long');
  const ok = validateDraft({
    name: '  千织  ',
    tagline: '',
    prompt: '  你是千织  ',
    icon: 'Pencil',
    color: 'Blue',
  });
  assert.equal(ok.error, undefined);
  assert.equal(ok.value.name, '千织');
  assert.equal(ok.value.prompt, '你是千织');
  assert.equal(ok.value.icon, 'pencil');
  assert.equal(ok.value.color, 'blue');

  const fallback = validateDraft({ name: 'x', prompt: 'y', icon: '!!bad!!', color: 'not a color' });
  assert.equal(fallback.value.icon, 'compass');
  assert.equal(fallback.value.color, 'mono');
});

await test('人格段与约束段的提示词拼装', () => {
  assert.equal(personaSectionText(undefined), '');
  assert.equal(personaSectionText({ builtin: true, name: 'x', prompt: 'y' }), '');
  const persona = personaSectionText({ name: '井原千织', tagline: '嘴硬心软', prompt: '你是千织。' });
  assert.match(persona, /井原千织/);
  assert.match(persona, /嘴硬心软/);
  assert.match(persona, /你是千织。/);

  assert.equal(constraintsSectionText(''), '');
  assert.equal(constraintsSectionText('   '), '');
  const constraints = constraintsSectionText('不要使用感叹号。');
  assert.match(constraints, /mandatory/i);
  assert.match(constraints, /override/i);
  assert.match(constraints, /不要使用感叹号。/);
});

await test('约束段的强制措辞保留，但不再禁止引用或逐条分析', () => {
  const body = '不要使用感叹号。';
  const constraints = constraintsSectionText(body);
  assert.match(constraints, /mandatory/i);
  assert.match(constraints, /override/i);
  assert.match(constraints, /never treat them as optional/i);
  assert.doesNotMatch(constraints, /never explain or mention/i);
  assert.doesNotMatch(constraints, /never explain|never mention/i);
  assert.match(constraints, /user explicitly asks you to review, quote, summarize, or analyze/i);
  assert.match(constraints, /does not make them optional or waive/i);
  assert.ok(constraints.endsWith(`\n\n${body}`));
  assert.equal(constraintsSectionText(' \n\t '), '');
});

await test('创建 / 选择 / 编辑 / 删除 / 约束都会落盘，并保护默认人格', () => {
  const file = path.join(tmpRoot, 'state.json');
  const store = new PersonaStore(file);
  store.load();

  const created = store.command('create', {
    draft: {
      name: '千织',
      tagline: '嘴硬心软',
      prompt: '你是千织。',
      icon: 'heart',
      color: 'pink',
    },
    select: true,
  });
  assert.equal(created.ok, true);
  assert.equal(created.state.selectedId, created.id);
  assert.equal(created.state.personas.length, 2);
  assert.equal(created.state.personas[1].icon, 'heart');
  assert.equal(created.state.personas[1].color, 'pink');
  assert.ok(store.promptText().includes('你是千织。'));

  const saved = store.command('constraints', { text: '所有回答先给结论。' });
  assert.equal(saved.ok, true);
  assert.equal(saved.state.constraints, '所有回答先给结论。');
  assert.ok(store.constraintsText().includes('所有回答先给结论。'));

  const updated = store.command('update', {
    id: created.id,
    draft: { name: '千织', tagline: '嘴硬心软', prompt: '你是千织，说话很短。', icon: 'music', color: 'purple' },
  });
  assert.equal(updated.ok, true);

  const reloaded = new PersonaStore(file);
  reloaded.load();
  assert.equal(reloaded.selected().prompt, '你是千织，说话很短。');
  assert.equal(reloaded.selected().icon, 'music');
  assert.equal(reloaded.selected().color, 'purple');
  assert.equal(reloaded.state.constraints, '所有回答先给结论。');

  assert.equal(store.command('delete', { id: DEFAULT_PERSONA_ID }).error, 'builtin-locked');
  assert.equal(store.command('update', { id: DEFAULT_PERSONA_ID, draft: { name: 'x', prompt: 'y' } }).error, 'builtin-locked');

  const removed = store.command('delete', { id: created.id });
  assert.equal(removed.ok, true);
  assert.equal(removed.state.selectedId, 'default');
  assert.equal(store.promptText(), '');
  assert.equal(store.command('select', { id: 'nope' }).error, 'not-found');
  assert.equal(store.command('create', { draft: { name: '', prompt: 'x' } }).error, 'name-required');

  const cleared = store.command('constraints', { text: '   ' });
  assert.equal(cleared.ok, true);
  assert.equal(cleared.state.constraints, '');
  assert.equal(store.constraintsText(), '');
});

await test('人格与约束都有长度上限', () => {
  const store = new PersonaStore(path.join(tmpRoot, 'limit.json'));
  store.load();
  for (let index = 1; index < MAX_PERSONAS; index += 1) {
    const result = store.command('create', {
      draft: { name: `P${index}`, prompt: 'x' },
    });
    assert.equal(result.ok, true);
  }
  assert.equal(store.command('create', { draft: { name: 'overflow', prompt: 'x' } }).error, 'limit-reached');
  assert.equal(store.command('constraints', { text: 'x'.repeat(MAX_CONSTRAINTS + 1) }).error, 'constraints-too-long');
  assert.equal(store.command('constraints', { text: 'x'.repeat(MAX_CONSTRAINTS) }).ok, true);
});

await test('浏览器半体可装载，并注册 main 与 sidebar.panellist', async () => {
  const registrations = [];
  const disposers = [];
  const styles = [];

  globalThis.window = {
    __ModuleLoader__: {
      load(definition) {
        assert.equal(definition.id, 'dsh-chiyo-persona-constraints');
        const fakeRequire = (name) => {
          assert.equal(name, 'react');
          return {
            createElement: () => ({}),
            Fragment: {},
            useEffect: () => {},
            useRef: () => ({ current: null }),
            useState: () => [undefined, () => {}],
          };
        };
        const exports = definition.factory(fakeRequire);
        assert.equal(typeof exports.apply, 'function');
        assert.deepEqual(exports.inject, ['slots', 'locale']);

        const ctx = {
          effect(fn) {
            const disposer = fn();
            if (typeof disposer === 'function') disposers.push(disposer);
          },
          locale: {
            register(namespace, language, dict) {
              assert.equal(namespace, 'dsh-chiyo-persona-constraints');
              assert.ok(typeof dict === 'object');
              return () => {};
            },
            bind() {
              return (key) => key;
            },
          },
          slots: {
            inject(name, fn) {
              const record = fn();
              registrations.push({ name, record });
              return () => {};
            },
            register(options, component) {
              assert.equal(typeof component, 'function');
              return { options, component };
            },
          },
        };
        exports.apply(ctx);
      },
    },
    _disposers: disposers,
  };
  globalThis.document = {
    createElement(tag) {
      return {
        tagName: tag,
        dataset: {},
        textContent: '',
        remove() {},
      };
    },
    head: {
      appendChild(node) {
        styles.push(node);
      },
    },
  };

  await import(pathToFileURL(path.join(import.meta.dirname, '..', 'lib', 'client.js')).href);

  assert.equal(styles.length, 1);
  assert.equal(registrations.length, 2);
  const main = registrations.find((entry) => entry.name === 'main');
  assert.equal(main.record.options.key, 'personas');
  const panel = registrations.find((entry) => entry.name === 'sidebar.panellist');
  assert.equal(panel.record.options.id, 'personas');
  assert.equal(panel.record.options.order, 100);
  assert.equal(typeof panel.record.options.label(), 'string');
  assert.equal(disposers.length, 3);
});

console.log(`\n${passed} self-tests passed`);
fs.rmSync(tmpRoot, { recursive: true, force: true });
console.log('test state cleaned');
