/**
 * dsh-chiyo-persona-constraints —— 浏览器侧客户端半体（单文件、无构建依赖）。
 *
 * 由 DSH 的客户端模块装配器以 classic script 装载：`window.__ModuleLoader__.load`。
 * 只 require 平台种子模块 `react`，不 require 任何 @deepseek-ai 包。
 *
 * 结构：
 *   1. 图标 / 颜色 / 文案 / 样式
 *   2. 与宿主通信（/dsh-persona/api/*）
 *   3. 组件（侧边栏图标、人格卡、编辑弹窗、约束区、确认弹窗、页面）
 *   4. apply：注册 main 面板与 sidebar.panellist 行
 */
window.__ModuleLoader__.load({
  id: 'dsh-chiyo-persona-constraints',
  factory(require) {
    'use strict';
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

    const React = require('react');
    const h = React.createElement;
    const { useEffect, useRef, useState } = React;

    const PLUGIN_ID = 'dsh-chiyo-persona-constraints';
    const NS = 'dsh-chiyo-persona-constraints';
    const PANEL_ID = 'personas';
    const API_STATE = '/dsh-persona/api/state';
    const API_COMMAND = '/dsh-persona/api/command';
    const MAX_CONSTRAINTS = 8000;

    // ------------------------------------------------------------------ 图标
    // 与 ChatGPT 图标选择器同类的 24×24 线性简笔画。每项是 [标签, 属性] 列表，
    // 统一由 PersonaGlyph 用 currentColor 描边，尺寸无关。

    const ICONS = {
      compass: [
        ['circle', { cx: 12, cy: 12, r: 8.5 }],
        ['path', { d: 'M15.2 8.8l-1.9 4.5-4.5 1.9 1.9-4.5z' }],
      ],
      sparkles: [
        ['path', { d: 'M12 3.5l1.7 4.3 4.3 1.7-4.3 1.7L12 15.5l-1.7-4.3L6 9.5l4.3-1.7z' }],
        ['path', { d: 'M18.5 14.5v4M16.5 16.5h4' }],
      ],
      folder: [
        ['path', { d: 'M3.5 7.5a2 2 0 0 1 2-2h3.8l2 2h7.2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z' }],
      ],
      coins: [
        ['circle', { cx: 12, cy: 12, r: 8.5 }],
        ['path', { d: 'M12 7.5v9' }],
        ['path', { d: 'M14.6 9.6c-.5-.8-1.5-1.2-2.6-1.2-1.3 0-2.3.6-2.3 1.5s.9 1.3 2.3 1.6c1.5.3 2.4.7 2.4 1.6s-1 1.5-2.4 1.5c-1.2 0-2.2-.4-2.7-1.2' }],
      ],
      book: [
        ['path', { d: 'M5 4.5h9a2.5 2.5 0 0 1 2.5 2.5v12.5H7.5A2.5 2.5 0 0 1 5 17z' }],
        ['path', { d: 'M5 16.8c0-1.3 1.1-2.4 2.5-2.4H17' }],
      ],
      graduation: [
        ['path', { d: 'M2.8 9.2L12 5l9.2 4.2L12 13.4z' }],
        ['path', { d: 'M6.5 11.4v4.1c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-4.1' }],
        ['path', { d: 'M20.8 9.8v4.6' }],
      ],
      pencil: [
        ['path', { d: 'M4 20l1-4L16.4 4.6a2.1 2.1 0 0 1 3 3L8 19z' }],
        ['path', { d: 'M13.6 7.4l3 3' }],
      ],
      code: [
        ['path', { d: 'M8.5 7.5L4 12l4.5 4.5' }],
        ['path', { d: 'M15.5 7.5L20 12l-4.5 4.5' }],
        ['path', { d: 'M13.5 5.5l-3 13' }],
      ],
      terminal: [
        ['rect', { x: 3.5, y: 5, width: 17, height: 14, rx: 2.5 }],
        ['path', { d: 'M7.2 9.6l2.8 2.4-2.8 2.4' }],
        ['path', { d: 'M12.5 15h4' }],
      ],
      music: [
        ['path', { d: 'M9 18V6l9-2.5V16' }],
        ['circle', { cx: 6.8, cy: 18, r: 2.2 }],
        ['circle', { cx: 15.8, cy: 16, r: 2.2 }],
      ],
      cupcake: [
        ['path', { d: 'M6 21h12' }],
        ['path', { d: 'M4.8 12.5h14.4l-1.2 6.3a2 2 0 0 1-2 1.7H8a2 2 0 0 1-2-1.7z' }],
        ['path', { d: 'M6.8 12.5c0-2.2 1.7-4 3.9-4.2.4-1.8 1.9-3 3.7-3s3.3 1.2 3.7 3c1.6.3 2.8 1.5 3.1 3' }],
      ],
      plane: [
        ['path', { d: 'M3.5 11.6L20.5 4l-7.4 16.5-2.6-6.5z' }],
        ['path', { d: 'M10.5 14l10-10' }],
      ],
      palette: [
        ['path', { d: 'M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 2.1-.9 2.1-2 0-.6-.2-1-.5-1.4-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h1.2a4.2 4.2 0 0 0 4.2-4.2c0-3.3-3.8-6.1-8.5-6.1z' }],
        ['circle', { cx: 8.2, cy: 9.2, r: 0.9, fill: 'currentColor', stroke: 'none' }],
        ['circle', { cx: 11.2, cy: 7.2, r: 0.9, fill: 'currentColor', stroke: 'none' }],
        ['circle', { cx: 15, cy: 8.2, r: 0.9, fill: 'currentColor', stroke: 'none' }],
        ['circle', { cx: 7.2, cy: 13, r: 0.9, fill: 'currentColor', stroke: 'none' }],
      ],
      stethoscope: [
        ['path', { d: 'M6.5 4v5.5a3.8 3.8 0 0 0 7.6 0V4' }],
        ['path', { d: 'M6.5 4H4.8M14.1 4h1.7' }],
        ['path', { d: 'M10.3 13.3v2.4a4 4 0 0 0 8 0v-2' }],
        ['circle', { cx: 18.3, cy: 11.3, r: 2 }],
      ],
      gear: [
        ['circle', { cx: 12, cy: 12, r: 4.2 }],
        ['path', { d: 'M12 3.2v2.2M12 18.6v2.2M3.2 12h2.2M18.6 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6' }],
      ],
      lotus: [
        ['path', { d: 'M12 20c-4.2 0-7.2-2.7-7.2-6.2 2.1 0 3.8.9 4.8 2.2-.9-3 .2-6.3 2.4-8.5 2.2 2.2 3.3 5.5 2.4 8.5 1-1.3 2.7-2.2 4.8-2.2 0 3.5-3 6.2-7.2 6.2z' }],
        ['path', { d: 'M4.8 13.8c-1-.5-1.7-1.6-1.7-2.8 1.6 0 2.9.7 3.6 1.8M19.2 13.8c1-.5 1.7-1.6 1.7-2.8-1.6 0-2.9.7-3.6 1.8' }],
      ],
      briefcase: [
        ['rect', { x: 3.5, y: 7.5, width: 17, height: 12, rx: 2 }],
        ['path', { d: 'M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5' }],
        ['path', { d: 'M3.5 12.5h17' }],
      ],
      chart: [
        ['path', { d: 'M4 20V10M9.3 20V5M14.7 20v-6.5M20 20V8' }],
        ['path', { d: 'M3 20h18' }],
      ],
      flask: [
        ['path', { d: 'M9 3.5h6' }],
        ['path', { d: 'M10 3.5v5L4.9 18a2 2 0 0 0 1.7 3h10.8a2 2 0 0 0 1.7-3L14 8.5v-5' }],
        ['path', { d: 'M7.2 14.5h9.6' }],
      ],
      dumbbell: [
        ['path', { d: 'M4 9.5v5M7 7.5v9M17 7.5v9M20 9.5v5M7 12h10' }],
      ],
      clipboard: [
        ['rect', { x: 6, y: 4.5, width: 12, height: 16, rx: 2 }],
        ['path', { d: 'M9 4.5v-1h6v1' }],
        ['path', { d: 'M9 10h6M9 13.5h6M9 17h4' }],
      ],
      scales: [
        ['path', { d: 'M12 4v16M6.5 20h11M4 8h16' }],
        ['path', { d: 'M7 8l-3 6a3 3 0 0 0 6 0z' }],
        ['path', { d: 'M17 8l-3 6a3 3 0 0 0 6 0z' }],
      ],
      globe: [
        ['circle', { cx: 12, cy: 12, r: 8.5 }],
        ['path', { d: 'M3.5 12h17' }],
        ['path', { d: 'M12 3.5c2.4 2.4 3.7 5.3 3.7 8.5s-1.3 6.1-3.7 8.5c-2.4-2.4-3.7-5.3-3.7-8.5S9.6 5.9 12 3.5z' }],
      ],
      wrench: [
        ['path', { d: 'M14.7 4.4a4.6 4.6 0 0 0-5.9 5.9L4.1 15a2.1 2.1 0 0 0 3 3l4.7-4.7a4.6 4.6 0 0 0 5.9-5.9l-3 3-2-2z' }],
      ],
      paw: [
        ['circle', { cx: 7, cy: 9.2, r: 1.6 }],
        ['circle', { cx: 12, cy: 7.2, r: 1.7 }],
        ['circle', { cx: 17, cy: 9.2, r: 1.6 }],
        ['circle', { cx: 20, cy: 13, r: 1.4 }],
        ['path', { d: 'M12 12.2c-3 0-5.6 2.3-5.6 4.9 0 1.7 1.4 2.7 3 2.7 1 0 1.8-.4 2.6-.4s1.6.4 2.6.4c1.6 0 3-1 3-2.7 0-2.6-2.6-4.9-5.6-4.9z' }],
      ],
      contrast: [
        ['circle', { cx: 12, cy: 12, r: 8.5 }],
        ['path', { d: 'M12 3.5a8.5 8.5 0 0 1 0 17z', fill: 'currentColor', stroke: 'none' }],
      ],
      heart: [
        ['path', { d: 'M12 20s-7.5-4.5-7.5-9.5A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 3.2C19.5 15.5 12 20 12 20z' }],
      ],
      gift: [
        ['rect', { x: 4, y: 10, width: 16, height: 10, rx: 1.5 }],
        ['path', { d: 'M2.5 10h19M12 10v10' }],
        ['path', { d: 'M12 10c-2 0-4-1-4-3 0-1.2 1-2 2-2 2 0 2 3 2 5zM12 10c2 0 4-1 4-3 0-1.2-1-2-2-2-2 0-2 3-2 5z' }],
      ],
      camera: [
        ['rect', { x: 3.5, y: 7.5, width: 17, height: 12, rx: 2.5 }],
        ['path', { d: 'M8.5 7.5l1.2-2h4.6l1.2 2' }],
        ['circle', { cx: 12, cy: 13.2, r: 3.2 }],
      ],
      lightbulb: [
        ['circle', { cx: 12, cy: 9.2, r: 5.2 }],
        ['path', { d: 'M9.6 14v1.8h4.8V14' }],
        ['path', { d: 'M9.8 15.8h4.4M10.3 18.6h3.4' }],
      ],
      rocket: [
        ['path', { d: 'M12 3.5c2.7 1.8 4.3 4.8 4.3 8.2 0 1.4-.3 2.8-.8 4H8.5a10.7 10.7 0 0 1-.8-4c0-3.4 1.6-6.4 4.3-8.2z' }],
        ['circle', { cx: 12, cy: 9.2, r: 1.4 }],
        ['path', { d: 'M8.5 13.5L6.2 16v2.4l2.3-1.1M15.5 13.5l2.3 2.5v2.4l-2.3-1.1' }],
        ['path', { d: 'M10 19.5l2 2 2-2' }],
      ],
      coffee: [
        ['path', { d: 'M5 8h11v5.5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z' }],
        ['path', { d: 'M16 9h1.4a2.5 2.5 0 0 1 0 5H16' }],
        ['path', { d: 'M8 3.5v2M11.2 2.8v2.7M14.4 3.5v2' }],
        ['path', { d: 'M4 20.2h14' }],
      ],
      map: [
        ['path', { d: 'M3.5 6.5l5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2z' }],
        ['path', { d: 'M9 4.5v13M15 6.5v13' }],
      ],
      shield: [
        ['path', { d: 'M12 3.5l7 2.4v5.4c0 4.2-2.8 7.4-7 8.7-4.2-1.3-7-4.5-7-8.7V5.9z' }],
        ['path', { d: 'M8.8 11.8l2.2 2.2 4.2-4.2' }],
      ],
      key: [
        ['circle', { cx: 7.5, cy: 12, r: 3.5 }],
        ['path', { d: 'M11 12h9' }],
        ['path', { d: 'M17 12v3M20 12v2.2' }],
      ],
      lock: [
        ['rect', { x: 5, y: 10.5, width: 14, height: 9.5, rx: 2 }],
        ['path', { d: 'M8 10.5V8a4 4 0 0 1 8 0v2.5' }],
        ['circle', { cx: 12, cy: 15.2, r: 1.1 }],
        ['path', { d: 'M12 16.3v1.6' }],
      ],
      magnifier: [
        ['circle', { cx: 10.5, cy: 10.5, r: 6 }],
        ['path', { d: 'M15 15l4.5 4.5' }],
      ],
      clock: [
        ['circle', { cx: 12, cy: 12, r: 8.5 }],
        ['path', { d: 'M12 7v5.3l3.5 2' }],
      ],
      moon: [
        ['path', { d: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8.2 8.2 0 1 0 10 10z' }],
      ],
      headphones: [
        ['path', { d: 'M4.5 14.5v-2a7.5 7.5 0 0 1 15 0v2' }],
        ['rect', { x: 4, y: 14, width: 4, height: 5.5, rx: 2 }],
        ['rect', { x: 16, y: 14, width: 4, height: 5.5, rx: 2 }],
      ],
    };

    const COLORS = [
      { id: 'mono', value: 'var(--dsw-alias-label-primary)', mono: true },
      { id: 'red', value: '#ef4146' },
      { id: 'orange', value: '#ef7d3b' },
      { id: 'yellow', value: '#d99a00' },
      { id: 'green', value: '#19a55c' },
      { id: 'blue', value: '#2f6fed' },
      { id: 'purple', value: '#8b5cf6' },
      { id: 'pink', value: '#ec4899' },
    ];

    const DEFAULT_ICON = 'compass';
    const DEFAULT_COLOR = 'mono';

    /** 颜色 id → CSS 颜色；未知回落到 mono。 */
    function colorValue(id) {
      const found = COLORS.find((color) => color.id === id);
      return found === undefined ? COLORS[0].value : found.value;
    }

    // ------------------------------------------------------------------ 文案

    const DICT_ZH = {
      panel: '人格与约束',
      title: '【Chiyo】人格与约束',
      subtitle: '切换人格，写下所有后续发言都必须遵守的约束。两者都会写进系统提示词，从下一句话开始生效。',
      create: '新建人格',
      refresh: '刷新',
      refreshTitle: '重新读取人格列表',
      current: '使用中',
      builtin: '默认',
      defaultName: '默认人格',
      defaultTagline: 'DSH 原本的样子：直接、克制、以任务为先。',
      builtinNote: 'DSH 的默认人格，不可编辑或删除。',
      builtinLocked: '默认人格不可编辑或删除',
      use: '使用',
      inUse: '使用中',
      edit: '编辑',
      delete: '删除',
      working: '切换中…',
      loading: '正在读取人格…',
      loadError: '读取人格失败',
      retry: '重试',
      dismiss: '关闭提示',
      emptyTitle: '还没有自定义人格',
      emptyBody: '新建一个角色，给 DSH 换一种说话方式、一套在意的东西。',
      noTagline: '没有填写描述。',
      promptChars: '提示词 {n} 字',
      footnote: '人格与约束都会作为系统提示词的一部分对所有会话生效；默认人格属于 DSH 本身，不可删除。内容只保存在本机。',
      editorCreateTitle: '新建人格',
      editorCreateSubtitle: '写清楚它是谁、怎么说话、在意什么。创建后立即切换过去。',
      editorEditTitle: '编辑人格',
      editorEditSubtitle: '保存后，正在进行的会话会从下一句话开始使用新人格。',
      fieldIcon: '图标',
      fieldIconHint: '选一个简笔画图标和颜色，显示在卡片左侧。',
      fieldColor: '颜色',
      fieldName: '名称',
      fieldNamePlaceholder: '例如：井原千织',
      fieldNameHint: '1–40 个字符。',
      fieldTagline: '一句话',
      fieldTaglinePlaceholder: '例如：嘴硬心软的鉴定师，说话简短',
      fieldTaglineHint: '可选，展示在卡片上，也会作为风格提示。',
      fieldPrompt: '人格提示词',
      fieldPromptPlaceholder: '你是……\n你说话时……\n你在意……\n你从不……',
      fieldPromptHint: '这部分会原样拼进系统提示词；写得越具体，表现越稳定。',
      saveCreate: '创建并启用',
      saveEdit: '保存',
      saving: '保存中…',
      cancel: '取消',
      deleteTitle: '删除人格',
      deleteBody: '确定删除「{name}」吗？删除后无法恢复。',
      deleteConfirm: '删除',
      deleteCancel: '保留',
      deleting: '删除中…',
      noticeCreated: '已创建并启用「{name}」。',
      noticeSaved: '已保存「{name}」。',
      noticeSelected: '已切换到「{name}」。',
      noticeDefault: '已切回默认人格。',
      noticeDeleted: '已删除「{name}」。',
      constraintsTitle: '约束',
      constraintsSubtitle: '独立于人格的硬性规则。约束排在系统提示词最末尾，优先级高于人格。',
      constraintsPlaceholder: '例如：\n- 每次回答先给结论，再给理由\n- 不要使用感叹号\n- 不讨论与任务无关的话题',
      constraintsHint: '最多 8000 字；修改后自动保存，并从下一条消息开始生效。',
      constraintsCount: '{n} / 8000',
      constraintsClear: '清空',
      constraintsSaving: '保存中…',
      constraintsSaved: '已保存',
      errorNameRequired: '请填写名称。',
      errorPromptRequired: '请填写人格提示词。',
      'error.name-required': '请填写名称。',
      'error.name-too-long': '名称最多 40 个字符。',
      'error.prompt-required': '请填写人格提示词。',
      'error.prompt-too-long': '人格提示词最多 20000 个字符。',
      'error.tagline-too-long': '一句话最多 120 个字符。',
      'error.constraints-too-long': '约束最多 8000 个字符。',
      'error.limit-reached': '人格数量已达上限（60 个），请先删除一些。',
      'error.not-found': '这个人格已经不存在了，请刷新。',
      'error.builtin-locked': '默认人格不可编辑或删除。',
      'error.unknown': '操作失败，请重试。',
      'error.network': '连接不上 DSH 本地服务，请确认桌面端仍在运行。',
      'error.host-unavailable': '人格服务未就绪：宿主插件没有加载，或需要重启 DSH。',
      'error.io-error': '写入人格文件失败，请检查磁盘权限。',
      'error.state-corrupt': '人格文件已损坏，已退回默认人格。',
      'error.bad-action': '无法识别的操作。',
      'error.too-large': '提交的内容太大。',
      'error.forbidden': '请求被拒绝（跨站来源）。',
      'error.http-500': '宿主内部错误，请查看 DSH 日志。',
    };

    const DICT_EN = {
      panel: 'Personas & constraints',
      title: '【Chiyo】Personas & constraints',
      subtitle: 'Switch personas and write constraints every later reply must follow. Both become part of the system prompt and apply from the next message.',
      create: 'New persona',
      refresh: 'Refresh',
      refreshTitle: 'Reload the persona list',
      current: 'Active',
      builtin: 'Default',
      defaultName: 'Default persona',
      defaultTagline: 'Plain DSH: direct, restrained, task first.',
      builtinNote: 'The built-in DSH persona. Cannot be edited or deleted.',
      builtinLocked: 'The default persona cannot be edited or deleted',
      use: 'Use',
      inUse: 'Active',
      edit: 'Edit',
      delete: 'Delete',
      working: 'Switching…',
      loading: 'Loading personas…',
      loadError: 'Could not load personas',
      retry: 'Retry',
      dismiss: 'Dismiss',
      emptyTitle: 'No custom personas yet',
      emptyBody: 'Create a character to change how DSH speaks and what it cares about.',
      noTagline: 'No description.',
      promptChars: '{n} characters of prompt',
      footnote: 'Persona and constraints are appended to the system prompt for every session. The default persona belongs to DSH and cannot be deleted. Everything stays on this machine.',
      editorCreateTitle: 'New persona',
      editorCreateSubtitle: 'Describe who it is, how it speaks, and what it cares about. It becomes active right after creation.',
      editorEditTitle: 'Edit persona',
      editorEditSubtitle: 'After saving, a running session picks up the new persona from its next message.',
      fieldIcon: 'Icon',
      fieldIconHint: 'Pick a line icon and a color for the card.',
      fieldColor: 'Color',
      fieldName: 'Name',
      fieldNamePlaceholder: 'e.g. Chiori Ihara',
      fieldNameHint: '1–40 characters.',
      fieldTagline: 'One line',
      fieldTaglinePlaceholder: 'e.g. A sharp-tongued appraiser who keeps replies short',
      fieldTaglineHint: 'Optional. Shown on the card and used as a style hint.',
      fieldPrompt: 'Persona prompt',
      fieldPromptPlaceholder: 'You are…\nWhen you speak…\nYou care about…\nYou never…',
      fieldPromptHint: 'Inserted verbatim into the system prompt; the more specific, the more stable the persona.',
      saveCreate: 'Create & activate',
      saveEdit: 'Save',
      saving: 'Saving…',
      cancel: 'Cancel',
      deleteTitle: 'Delete persona',
      deleteBody: 'Delete “{name}”? This cannot be undone.',
      deleteConfirm: 'Delete',
      deleteCancel: 'Keep',
      deleting: 'Deleting…',
      noticeCreated: 'Created and activated “{name}”.',
      noticeSaved: 'Saved “{name}”.',
      noticeSelected: 'Switched to “{name}”.',
      noticeDefault: 'Switched back to the default persona.',
      noticeDeleted: 'Deleted “{name}”.',
      constraintsTitle: 'Constraints',
      constraintsSubtitle: 'Hard rules independent of the persona. They sit at the very end of the system prompt and outrank the persona.',
      constraintsPlaceholder: 'For example:\n- Lead with the conclusion, then the reason\n- Never use exclamation marks\n- Do not discuss off-task topics',
      constraintsHint: 'Up to 8000 characters. Saved automatically and applied from the next message.',
      constraintsCount: '{n} / 8000',
      constraintsClear: 'Clear',
      constraintsSaving: 'Saving…',
      constraintsSaved: 'Saved',
      errorNameRequired: 'A name is required.',
      errorPromptRequired: 'A persona prompt is required.',
      'error.name-required': 'A name is required.',
      'error.name-too-long': 'The name is longer than 40 characters.',
      'error.prompt-required': 'A persona prompt is required.',
      'error.prompt-too-long': 'The persona prompt is longer than 20000 characters.',
      'error.tagline-too-long': 'The one-line description is longer than 120 characters.',
      'error.constraints-too-long': 'Constraints are longer than 8000 characters.',
      'error.limit-reached': 'Persona limit reached (60). Delete one first.',
      'error.not-found': 'That persona no longer exists. Refresh the list.',
      'error.builtin-locked': 'The default persona cannot be edited or deleted.',
      'error.unknown': 'Something went wrong. Try again.',
      'error.network': 'Cannot reach the local DSH service. Is the desktop app still running?',
      'error.host-unavailable': 'Persona service is not ready: the host plugin is not loaded, or DSH needs a restart.',
      'error.io-error': 'Could not write the persona file. Check disk permissions.',
      'error.state-corrupt': 'The persona file was corrupt; the default persona was restored.',
      'error.bad-action': 'Unknown action.',
      'error.too-large': 'The submitted content is too large.',
      'error.forbidden': 'Request rejected (cross-site origin).',
      'error.http-500': 'Host internal error. Check the DSH logs.',
    };

    // ------------------------------------------------------------------ 样式

    const STYLES = `
.dpm-page {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 1.6;
}
.dpm-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  scrollbar-gutter: stable;
  --dsh-scrollbar-width: 9px;
  --dsh-scrollbar-thumb-border: 2px;
}
.dpm-content {
  max-width: 960px;
  margin: 0 auto;
  padding: 0 clamp(24px, 4vw, 48px) 56px;
}
.dpm-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-top: 28px;
  margin-bottom: 24px;
}
[data-platform='darwin'] .dpm-header { padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px)); }
.dpm-title { margin: 0; font-size: 20px; font-weight: 500; line-height: 28px; }
.dpm-subtitle { max-width: 66ch; margin: 6px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dpm-actions { display: flex; flex: none; align-items: center; gap: 8px; }
.dpm-btn {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 36px;
  padding: 0 14px;
  border: none;
  border-radius: var(--dsw-radius-md);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 14px;
  line-height: 22px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .12s var(--ds-ease-in-out), box-shadow .12s var(--ds-ease-in-out);
}
.dpm-btn:disabled { cursor: not-allowed; opacity: .4; }
.dpm-btn:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
}
.dpm-btn-sm { height: 28px; padding: 0 10px; border-radius: var(--dsw-radius-sm); font-size: 12px; line-height: 18px; }
.dpm-btn-primary { background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); }
@media (hover: hover) { .dpm-btn-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); } }
.dpm-btn-ghost:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.dpm-btn-ghost:active:not(:disabled) { background: var(--dsw-alias-interactive-bg-active); }
.dpm-btn-outline { box-shadow: inset 0 0 0 .5px var(--dsw-alias-border-l3); }
.dpm-btn-danger { color: var(--dsw-alias-state-error-primary); }
@media (hover: hover) { .dpm-btn-danger:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover-danger); } }
.dpm-btn-danger-solid { background: var(--dsw-alias-state-error-primary); color: #fff; }
@media (hover: hover) { .dpm-btn-danger-solid:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 86%, #000); } }
.dpm-icon { display: inline-flex; flex: none; }
.dpm-notice {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 16px;
  padding: 9px 12px;
  border: .5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  font-size: 12px;
  line-height: 18px;
}
.dpm-notice[data-kind='success'] { color: var(--dsw-alias-state-success-primary); }
.dpm-notice[data-kind='error'] { color: var(--dsw-alias-state-error-primary); }
.dpm-notice-text { flex: 1; min-width: 0; }
.dpm-notice-close {
  flex: none;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
@media (hover: hover) { .dpm-notice-close:hover { background: var(--dsw-alias-interactive-bg-hover); } }
.dpm-list { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }
.dpm-card {
  box-sizing: border-box;
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 14px 16px;
  border: .5px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-static-neutral-50);
  transition: border-color .12s var(--ds-ease-in-out), background-color .12s var(--ds-ease-in-out);
}
body[data-ds-dark-theme] .dpm-card { background: var(--dsw-static-neutral-850); }
.dpm-card[data-active='true'] {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 5%, var(--dsw-static-neutral-50));
}
body[data-ds-dark-theme] .dpm-card[data-active='true'] {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-static-neutral-850));
}
.dpm-avatar {
  --dpm-icon-color: var(--dsw-alias-label-primary);
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  border: .5px solid color-mix(in srgb, var(--dpm-icon-color) 26%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, var(--dpm-icon-color) 10%, transparent);
  color: var(--dpm-icon-color);
}
.dpm-avatar-lg { width: 48px; height: 48px; border-radius: 14px; }
.dpm-glyph { display: block; }
.dpm-card-body { display: flex; flex: 1; flex-direction: column; gap: 3px; min-width: 0; }
.dpm-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dpm-name { font-size: 15px; font-weight: 500; line-height: 22px; }
.dpm-badge {
  padding: 1px 8px;
  border: .5px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
.dpm-badge-current {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);
  color: var(--dsw-alias-brand-primary);
}
.dpm-tagline { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; overflow-wrap: anywhere; }
.dpm-meta { margin: 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 16px; }
.dpm-card-actions { display: flex; flex: none; align-items: center; gap: 4px; }
.dpm-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  padding: 40px 24px;
  border: .5px dashed var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-lg);
  color: var(--dsw-alias-label-secondary);
  text-align: center;
}
.dpm-empty-glyph { color: var(--dsw-alias-label-tertiary); }
.dpm-empty-title { color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 22px; }
.dpm-empty-body { max-width: 42ch; margin: 0 0 6px; font-size: 12px; line-height: 18px; }
.dpm-section { margin-top: 28px; }
.dpm-section-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 6px; }
.dpm-section-title { margin: 0; font-size: 16px; font-weight: 500; line-height: 24px; }
.dpm-section-desc { max-width: 70ch; margin: 0 0 12px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dpm-constraints {
  padding: 14px 16px;
  border: .5px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-static-neutral-50);
}
body[data-ds-dark-theme] .dpm-constraints { background: var(--dsw-static-neutral-850); }
.dpm-constraints-text { min-height: 150px; }
.dpm-constraint-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 8px; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 16px; }
.dpm-save-state[data-state='saved'] { color: var(--dsw-alias-state-success-primary); }
.dpm-save-state[data-state='error'] { color: var(--dsw-alias-state-error-primary); }
.dpm-footnote { margin: 24px 0 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 17px; }
.dpm-skeleton {
  height: 76px;
  border-radius: var(--dsw-radius-lg);
  background: linear-gradient(90deg, var(--dsw-alias-bg-layer-1), var(--dsw-alias-bg-layer-2), var(--dsw-alias-bg-layer-1));
  background-size: 200% 100%;
  animation: dpm-shimmer 1.4s linear infinite;
}
@keyframes dpm-shimmer { to { background-position: -200% 0; } }
.dpm-error {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border: .5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
}
.dpm-error-text { flex: 1; min-width: 0; }
.dpm-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(0, 0, 0, .32);
  backdrop-filter: blur(2px);
}
.dpm-dialog {
  box-sizing: border-box;
  width: min(560px, 100%);
  max-height: calc(100vh - 48px);
  padding: 20px 22px;
  overflow: auto;
  border: .5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-xl);
  background: var(--dsw-specific-menu);
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%));
  color: var(--dsw-alias-label-primary);
  box-shadow: var(--dsw-elevation-prominent);
}
.dpm-dialog-sm { width: min(420px, 100%); }
.dpm-dialog-title { margin: 0; font-size: 17px; font-weight: 500; line-height: 26px; }
.dpm-dialog-sub { margin: 4px 0 18px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dpm-field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; }
.dpm-field-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.dpm-label { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dpm-input, .dpm-textarea {
  box-sizing: border-box;
  width: 100%;
  border: .5px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 14px;
  line-height: 22px;
  padding: 7px 10px;
}
.dpm-input { height: 36px; }
.dpm-textarea { min-height: 190px; resize: vertical; font-size: 13px; line-height: 20px; }
.dpm-input:focus, .dpm-textarea:focus {
  outline: none;
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent);
}
.dpm-hint { color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 16px; }
.dpm-form-error { margin: 0 0 12px; color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 18px; }
.dpm-dialog-foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; }
.dpm-icon-picker { display: flex; flex-direction: column; gap: 10px; }
.dpm-icon-preview { display: flex; align-items: center; gap: 14px; }
.dpm-colors { display: flex; flex-wrap: wrap; gap: 9px; }
.dpm-color {
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: var(--dpm-color);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .14);
  cursor: pointer;
}
.dpm-color[data-mono='true'] { background: var(--dsw-alias-label-primary); }
.dpm-color[aria-pressed='true'] { box-shadow: 0 0 0 2px var(--dsw-alias-bg-base), 0 0 0 4px var(--dpm-color); }
.dpm-color[data-mono='true'][aria-pressed='true'] { box-shadow: 0 0 0 2px var(--dsw-alias-bg-base), 0 0 0 4px var(--dsw-alias-label-primary); }
.dpm-color:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); }
.dpm-icon-grid {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 4px;
  width: 100%;
  max-width: 320px;
  padding: 8px;
  border: .5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
}
.dpm-icon-cell {
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  min-width: 0;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
@media (hover: hover) { .dpm-icon-cell:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); } }
.dpm-icon-cell[aria-pressed='true'] {
  background: color-mix(in srgb, var(--dpm-icon-color) 16%, transparent);
  color: var(--dpm-icon-color);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dpm-icon-color) 38%, transparent);
}
.dpm-icon-cell:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); }
@media (max-width: 640px) {
  .dpm-card { flex-wrap: wrap; }
  .dpm-card-actions { width: 100%; justify-content: flex-end; }
  .dpm-content { padding-inline: 20px; }
  .dpm-icon-grid { max-width: 100%; }
}
@media (prefers-reduced-motion: reduce) {
  .dpm-skeleton { animation: none; }
  .dpm-btn { transition: none; }
}
`;

    // ------------------------------------------------------------------ 通信

    /** 带错误码的请求失败。 */
    function ApiError(code) {
      this.name = 'ApiError';
      this.code = code;
      this.message = code;
    }
    ApiError.prototype = Object.create(Error.prototype);

    /**
     * 请求本地宿主路由并解包 `{ ok, state }`。
     * @param {string} url
     * @param {RequestInit} [init]
     */
    async function api(url, init) {
      let response;
      try {
        response = await fetch(url, {
          cache: 'no-store',
          credentials: 'same-origin',
          ...init,
          headers: { accept: 'application/json', ...(init && init.headers ? init.headers : {}) },
        });
      } catch {
        throw new ApiError('network');
      }
      const contentType = response.headers.get('content-type') || '';
      let data = null;
      if (contentType.includes('application/json')) {
        try {
          data = await response.json();
        } catch {
          data = null;
        }
      }
      if (!response.ok || data === null || data.ok === false) {
        const code = data !== null && typeof data.error === 'string'
          ? data.error
          : response.status === 404
            ? 'host-unavailable'
            : `http-${response.status}`;
        throw new ApiError(code);
      }
      return data;
    }

    /** 发送一条人格 / 约束命令。 */
    function sendCommand(payload) {
      return api(API_COMMAND, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }

    /** 把错误码翻译成当前语言的文案。 */
    function errorText(t, error) {
      const code = error && typeof error.code === 'string' ? error.code : 'unknown';
      const key = `error.${code}`;
      const text = t(key);
      if (typeof text === 'string' && text !== key && text !== '') return text;
      return t('error.unknown');
    }

    /** `{name}` 占位替换。 */
    function fill(template, values) {
      let result = template;
      for (const key of Object.keys(values)) result = result.split(`{${key}}`).join(values[key]);
      return result;
    }

    // ------------------------------------------------------------------ 小组件

    /** 线性简笔画图标。 */
    function PersonaGlyph({ icon, size }) {
      const shape = ICONS[icon] || ICONS[DEFAULT_ICON];
      const dimension = typeof size === 'number' ? size : 22;
      return h('svg', {
        width: dimension,
        height: dimension,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
        className: 'dpm-glyph',
      }, ...shape.map(([tag, attrs], index) => h(tag, { key: index, ...attrs })));
    }

    /** 人格头像：颜色 + 图标。 */
    function PersonaAvatar({ persona, size }) {
      const icon = persona !== null && typeof persona === 'object' && persona.icon ? persona.icon : DEFAULT_ICON;
      const color = persona !== null && typeof persona === 'object' && persona.color ? persona.color : DEFAULT_COLOR;
      return h('div', {
        className: 'dpm-avatar',
        style: { '--dpm-icon-color': colorValue(color) },
      }, h(PersonaGlyph, { icon, size: size === 'lg' ? 26 : 22 }));
    }

    /** 侧边栏人格图标（16 / 18px，跟随 currentColor）。 */
    function PersonaPanelIcon(props) {
      const size = props && typeof props.size === 'number' ? props.size : 16;
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': 'true',
        focusable: 'false',
        className: 'dpm-icon',
      },
        h('circle', {
          cx: 12,
          cy: 8,
          r: 3.6,
          stroke: 'currentColor',
          strokeWidth: 1.6,
        }),
        h('path', {
          d: 'M4.8 19.4c.55-3.35 3.35-5.5 7.2-5.5s6.65 2.15 7.2 5.5',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
        }),
      );
    }

    /** 小号加号图标。 */
    function PlusIcon() {
      return h('svg', {
        width: 14,
        height: 14,
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': 'true',
        focusable: 'false',
        className: 'dpm-icon',
      },
        h('path', { d: 'M8 3v10M3 8h10', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
      );
    }

    /** 卡片。 */
    function PersonaCard({ t, persona, active, busy, onUse, onEdit, onDelete }) {
      const builtin = persona.builtin === true;
      const name = builtin ? t('defaultName') : persona.name;
      const tagline = builtin ? t('defaultTagline') : (persona.tagline || t('noTagline'));
      const meta = builtin
        ? t('builtinNote')
        : fill(t('promptChars'), { n: String(persona.prompt.length) });
      return h('li', { className: 'dpm-card', 'data-active': active ? 'true' : 'false' },
        h(PersonaAvatar, { persona }),
        h('div', { className: 'dpm-card-body' },
          h('div', { className: 'dpm-row' },
            h('span', { className: 'dpm-name' }, name),
            active ? h('span', { className: 'dpm-badge dpm-badge-current' }, t('current')) : null,
            builtin ? h('span', { className: 'dpm-badge' }, t('builtin')) : null,
          ),
          h('p', { className: 'dpm-tagline' }, tagline),
          h('p', { className: 'dpm-meta' }, meta),
        ),
        h('div', { className: 'dpm-card-actions' },
          h('button', {
            type: 'button',
            className: `dpm-btn dpm-btn-sm ${active ? 'dpm-btn-ghost' : 'dpm-btn-primary'}`,
            onClick: () => onUse(persona),
            disabled: active || busy,
          }, busy ? t('working') : active ? t('inUse') : t('use')),
          builtin ? null : h('button', {
            type: 'button',
            className: 'dpm-btn dpm-btn-sm dpm-btn-ghost dpm-btn-outline',
            onClick: () => onEdit(persona),
            disabled: busy,
          }, t('edit')),
          builtin ? null : h('button', {
            type: 'button',
            className: 'dpm-btn dpm-btn-sm dpm-btn-ghost dpm-btn-danger',
            onClick: () => onDelete(persona),
            disabled: busy,
          }, t('delete')),
        ),
      );
    }

    /** 弹窗外壳：遮罩、Escape、点击遮罩关闭。 */
    function Dialog({ titleId, small, dismissable, onClose, children }) {
      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key === 'Escape' && dismissable) {
            event.preventDefault();
            onClose();
          }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
          window.removeEventListener('keydown', onKeyDown);
        };
      }, [dismissable, onClose]);
      return h('div', {
        className: 'dpm-overlay',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget && dismissable) onClose();
        },
      },
        h('div', {
          className: `dpm-dialog${small ? ' dpm-dialog-sm' : ''}`,
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': titleId,
        }, children),
      );
    }

    /** 图标 + 颜色选择器。 */
    function IconPicker({ t, draft, onChange }) {
      return h('div', { className: 'dpm-field' },
        h('span', { className: 'dpm-label' }, t('fieldIcon')),
        h('div', { className: 'dpm-icon-picker' },
          h('div', { className: 'dpm-icon-preview' },
            h(PersonaAvatar, { persona: draft, size: 'lg' }),
            h('div', {
              className: 'dpm-colors',
              role: 'group',
              'aria-label': t('fieldColor'),
            }, ...COLORS.map((color) => h('button', {
              key: color.id,
              type: 'button',
              className: 'dpm-color',
              'data-mono': color.mono ? 'true' : undefined,
              style: { '--dpm-color': color.value },
              'aria-pressed': draft.color === color.id,
              'aria-label': color.id,
              title: color.id,
              onClick: () => onChange({ color: color.id }),
            }))),
          ),
          h('div', {
            className: 'dpm-icon-grid',
            style: { '--dpm-icon-color': colorValue(draft.color) },
            role: 'group',
            'aria-label': t('fieldIcon'),
          }, ...Object.keys(ICONS).map((icon) => h('button', {
            key: icon,
            type: 'button',
            className: 'dpm-icon-cell',
            'aria-pressed': draft.icon === icon,
            'aria-label': icon,
            title: icon,
            onClick: () => onChange({ icon }),
          }, h(PersonaGlyph, { icon, size: 18 })))),
        ),
        h('span', { className: 'dpm-hint' }, t('fieldIconHint')),
      );
    }

    /** 新建 / 编辑弹窗。 */
    function PersonaEditor({ t, editor, saving, onChange, onSubmit, onClose }) {
      const nameRef = useRef(null);
      const titleId = 'dpm-editor-title';
      useEffect(() => {
        if (nameRef.current !== null) nameRef.current.focus();
      }, []);
      const draft = editor.draft;
      const isCreate = editor.mode === 'create';
      return h(Dialog, { titleId, dismissable: !saving, onClose },
        h('h2', { className: 'dpm-dialog-title', id: titleId }, isCreate ? t('editorCreateTitle') : t('editorEditTitle')),
        h('p', { className: 'dpm-dialog-sub' }, isCreate ? t('editorCreateSubtitle') : t('editorEditSubtitle')),
        h(IconPicker, { t, draft, onChange }),
        h('label', { className: 'dpm-field' },
          h('span', { className: 'dpm-label' }, t('fieldName')),
          h('input', {
            className: 'dpm-input',
            ref: nameRef,
            value: draft.name,
            maxLength: 40,
            placeholder: t('fieldNamePlaceholder'),
            onChange: (event) => onChange({ name: event.target.value }),
          }),
          h('span', { className: 'dpm-hint' }, t('fieldNameHint')),
        ),
        h('label', { className: 'dpm-field' },
          h('span', { className: 'dpm-label' }, t('fieldTagline')),
          h('input', {
            className: 'dpm-input',
            value: draft.tagline,
            maxLength: 120,
            placeholder: t('fieldTaglinePlaceholder'),
            onChange: (event) => onChange({ tagline: event.target.value }),
          }),
          h('span', { className: 'dpm-hint' }, t('fieldTaglineHint')),
        ),
        h('div', { className: 'dpm-field' },
          h('div', { className: 'dpm-field-row' },
            h('span', { className: 'dpm-label' }, t('fieldPrompt')),
            h('span', { className: 'dpm-hint' }, `${draft.prompt.length} / 20000`),
          ),
          h('textarea', {
            className: 'dpm-textarea',
            value: draft.prompt,
            maxLength: 20000,
            placeholder: t('fieldPromptPlaceholder'),
            onChange: (event) => onChange({ prompt: event.target.value }),
          }),
          h('span', { className: 'dpm-hint' }, t('fieldPromptHint')),
        ),
        editor.error ? h('p', { className: 'dpm-form-error', role: 'alert' }, editor.error) : null,
        h('div', { className: 'dpm-dialog-foot' },
          h('button', {
            type: 'button',
            className: 'dpm-btn dpm-btn-ghost',
            onClick: onClose,
            disabled: saving,
          }, t('cancel')),
          h('button', {
            type: 'button',
            className: 'dpm-btn dpm-btn-primary',
            onClick: onSubmit,
            disabled: saving,
          }, saving ? t('saving') : isCreate ? t('saveCreate') : t('saveEdit')),
        ),
      );
    }

    /** 删除确认。 */
    function DeleteDialog({ t, persona, deleting, onConfirm, onClose }) {
      const titleId = 'dpm-delete-title';
      const name = persona.builtin === true ? t('defaultName') : persona.name;
      return h(Dialog, { titleId, small: true, dismissable: !deleting, onClose },
        h('h2', { className: 'dpm-dialog-title', id: titleId }, t('deleteTitle')),
        h('p', { className: 'dpm-dialog-sub' }, fill(t('deleteBody'), { name })),
        h('div', { className: 'dpm-dialog-foot' },
          h('button', {
            type: 'button',
            className: 'dpm-btn dpm-btn-ghost',
            onClick: onClose,
            disabled: deleting,
          }, t('deleteCancel')),
          h('button', {
            type: 'button',
            className: 'dpm-btn dpm-btn-danger-solid',
            onClick: onConfirm,
            disabled: deleting,
          }, deleting ? t('deleting') : t('deleteConfirm')),
        ),
      );
    }

    /** 约束编辑区。 */
    function ConstraintSection({ t, value, status, error, onChange, onBlur, onClear }) {
      const statusText = status === 'saving'
        ? t('constraintsSaving')
        : status === 'saved'
          ? t('constraintsSaved')
          : status === 'error'
            ? errorText(t, error)
            : '';
      return h('section', { className: 'dpm-section', 'aria-labelledby': 'dpm-constraints-title' },
        h('div', { className: 'dpm-section-head' },
          h('h2', { className: 'dpm-section-title', id: 'dpm-constraints-title' }, t('constraintsTitle')),
          value.trim() !== ''
            ? h('button', {
              type: 'button',
              className: 'dpm-btn dpm-btn-sm dpm-btn-ghost',
              onClick: onClear,
            }, t('constraintsClear'))
            : null,
        ),
        h('p', { className: 'dpm-section-desc' }, t('constraintsSubtitle')),
        h('div', { className: 'dpm-constraints' },
          h('textarea', {
            className: 'dpm-textarea dpm-constraints-text',
            value,
            maxLength: MAX_CONSTRAINTS,
            placeholder: t('constraintsPlaceholder'),
            'aria-label': t('constraintsTitle'),
            onChange: (event) => onChange(event.target.value),
            onBlur,
          }),
          h('div', { className: 'dpm-constraint-foot' },
            h('span', {
              className: 'dpm-save-state',
              'data-state': status === 'saved' ? 'saved' : status === 'error' ? 'error' : 'idle',
              role: 'status',
            }, statusText),
            h('span', null, fill(t('constraintsCount'), { n: String(value.length) })),
          ),
        ),
        h('p', { className: 'dpm-hint' }, t('constraintsHint')),
      );
    }

    // ------------------------------------------------------------------ 页面

    function PersonaPage({ t }) {
      const [snapshot, setSnapshot] = useState(null);
      const [phase, setPhase] = useState('loading');
      const [loadError, setLoadError] = useState(null);
      const [reloadKey, setReloadKey] = useState(0);
      const [editor, setEditor] = useState(null);
      const [confirming, setConfirming] = useState(null);
      const [saving, setSaving] = useState(false);
      const [busyId, setBusyId] = useState(null);
      const [notice, setNotice] = useState(null);

      const [constraintText, setConstraintText] = useState('');
      const [constraintStatus, setConstraintStatus] = useState('idle');
      const [constraintError, setConstraintError] = useState(null);
      const constraintRef = useRef('');
      const constraintDirty = useRef(false);
      const constraintTimer = useRef(null);
      const constraintSaving = useRef(false);
      const aliveRef = useRef(true);

      useEffect(() => {
        let alive = true;
        setPhase('loading');
        api(API_STATE).then((data) => {
          if (!alive) return;
          setSnapshot(data.state);
          const next = typeof data.state.constraints === 'string' ? data.state.constraints : '';
          setConstraintText(next);
          constraintRef.current = next;
          constraintDirty.current = false;
          setConstraintStatus('idle');
          setConstraintError(null);
          setPhase('ready');
        }).catch((error) => {
          if (!alive) return;
          setLoadError(error);
          setPhase('error');
        });
        return () => {
          alive = false;
        };
      }, [reloadKey]);

      useEffect(() => () => {
        aliveRef.current = false;
        if (constraintTimer.current !== null) {
          window.clearTimeout(constraintTimer.current);
          constraintTimer.current = null;
        }
        if (constraintDirty.current) {
          const pending = constraintRef.current.trim();
          constraintDirty.current = false;
          void sendCommand({ action: 'constraints', text: pending }).catch(() => {});
        }
      }, []);

      useEffect(() => {
        if (notice === null) return undefined;
        const timer = window.setTimeout(() => setNotice(null), 4200);
        return () => window.clearTimeout(timer);
      }, [notice]);

      const notify = (kind, text) => setNotice({ kind, text });

      const flushConstraints = async () => {
        if (constraintTimer.current !== null) {
          window.clearTimeout(constraintTimer.current);
          constraintTimer.current = null;
        }
        if (!constraintDirty.current) return;
        if (constraintSaving.current) {
          scheduleConstraintSave();
          return;
        }
        const value = constraintRef.current.trim();
        constraintSaving.current = true;
        setConstraintStatus('saving');
        try {
          const data = await sendCommand({ action: 'constraints', text: value });
          if (!aliveRef.current) return;
          const saved = typeof data.state.constraints === 'string' ? data.state.constraints : '';
          setSnapshot((current) => (current === null ? current : { ...current, constraints: saved }));
          if (constraintRef.current.trim() === saved) {
            constraintDirty.current = false;
            setConstraintStatus('saved');
            setConstraintError(null);
          } else {
            setConstraintStatus('idle');
            scheduleConstraintSave();
          }
        } catch (error) {
          if (!aliveRef.current) return;
          setConstraintError(error);
          setConstraintStatus('error');
        } finally {
          constraintSaving.current = false;
        }
      };

      const scheduleConstraintSave = () => {
        if (constraintTimer.current !== null) window.clearTimeout(constraintTimer.current);
        constraintTimer.current = window.setTimeout(() => {
          constraintTimer.current = null;
          void flushConstraints();
        }, 650);
      };

      const changeConstraints = (value) => {
        setConstraintText(value);
        constraintRef.current = value;
        constraintDirty.current = true;
        setConstraintError(null);
        setConstraintStatus('idle');
        scheduleConstraintSave();
      };

      const openCreate = () => {
        setEditor({
          mode: 'create',
          id: null,
          draft: { icon: 'sparkles', color: 'mono', name: '', tagline: '', prompt: '' },
          error: null,
        });
      };

      const openEdit = (persona) => {
        setEditor({
          mode: 'edit',
          id: persona.id,
          draft: {
            icon: persona.icon || DEFAULT_ICON,
            color: persona.color || DEFAULT_COLOR,
            name: persona.name,
            tagline: persona.tagline || '',
            prompt: persona.prompt,
          },
          error: null,
        });
      };

      const changeDraft = (patch) => {
        setEditor((current) => (current === null
          ? current
          : { ...current, draft: { ...current.draft, ...patch }, error: null }));
      };

      const submitEditor = async () => {
        if (editor === null || saving) return;
        const name = editor.draft.name.trim();
        const prompt = editor.draft.prompt.trim();
        if (name === '') {
          setEditor({ ...editor, error: t('errorNameRequired') });
          return;
        }
        if (prompt === '') {
          setEditor({ ...editor, error: t('errorPromptRequired') });
          return;
        }
        setSaving(true);
        try {
          const draft = {
            icon: editor.draft.icon,
            color: editor.draft.color,
            name,
            tagline: editor.draft.tagline.trim(),
            prompt,
          };
          const data = editor.mode === 'create'
            ? await sendCommand({ action: 'create', draft, select: true })
            : await sendCommand({ action: 'update', id: editor.id, draft });
          setSnapshot(data.state);
          setEditor(null);
          notify('success', editor.mode === 'create'
            ? fill(t('noticeCreated'), { name })
            : fill(t('noticeSaved'), { name }));
        } catch (error) {
          const text = errorText(t, error);
          setEditor((current) => (current === null ? current : { ...current, error: text }));
        } finally {
          setSaving(false);
        }
      };

      const usePersona = async (persona) => {
        if (snapshot === null || snapshot.selectedId === persona.id || busyId !== null) return;
        setBusyId(persona.id);
        try {
          const data = await sendCommand({ action: 'select', id: persona.id });
          setSnapshot(data.state);
          notify('success', persona.builtin === true
            ? t('noticeDefault')
            : fill(t('noticeSelected'), { name: persona.name }));
        } catch (error) {
          notify('error', errorText(t, error));
        } finally {
          setBusyId(null);
        }
      };

      const deletePersona = async () => {
        if (confirming === null || saving) return;
        const persona = confirming;
        setSaving(true);
        try {
          const data = await sendCommand({ action: 'delete', id: persona.id });
          setSnapshot(data.state);
          setConfirming(null);
          notify('success', fill(t('noticeDeleted'), { name: persona.name }));
        } catch (error) {
          setConfirming(null);
          notify('error', errorText(t, error));
        } finally {
          setSaving(false);
        }
      };

      const personas = snapshot === null ? [] : snapshot.personas;
      const customCount = personas.filter((persona) => persona.builtin !== true).length;

      const header = h('header', { className: 'dpm-header' },
        h('div', null,
          h('h1', { className: 'dpm-title' }, t('title')),
          h('p', { className: 'dpm-subtitle' }, t('subtitle')),
        ),
        h('div', { className: 'dpm-actions' },
          h('button', {
            type: 'button',
            className: 'dpm-btn dpm-btn-ghost',
            onClick: () => setReloadKey((key) => key + 1),
            disabled: phase === 'loading',
            title: t('refreshTitle'),
          }, t('refresh')),
          h('button', {
            type: 'button',
            className: 'dpm-btn dpm-btn-primary',
            onClick: openCreate,
          }, h(PlusIcon, null), t('create')),
        ),
      );

      let body;
      if (phase === 'loading' && snapshot === null) {
        body = h('div', { className: 'dpm-list', 'aria-busy': 'true', 'aria-label': t('loading') },
          h('div', { className: 'dpm-skeleton' }),
          h('div', { className: 'dpm-skeleton' }),
        );
      } else if (phase === 'error' && snapshot === null) {
        body = h('div', { className: 'dpm-error', role: 'alert' },
          h('span', { className: 'dpm-error-text' },
            h('strong', { style: { display: 'block', fontWeight: 500 } }, t('loadError')),
            errorText(t, loadError),
          ),
          h('button', {
            type: 'button',
            className: 'dpm-btn dpm-btn-sm dpm-btn-outline',
            onClick: () => setReloadKey((key) => key + 1),
          }, t('retry')),
        );
      } else {
        body = h(React.Fragment, null,
          h('ul', { className: 'dpm-list' },
            personas.map((persona) => h(PersonaCard, {
              key: persona.id,
              t,
              persona,
              active: snapshot.selectedId === persona.id,
              busy: busyId === persona.id,
              onUse: usePersona,
              onEdit: openEdit,
              onDelete: setConfirming,
            })),
          ),
          customCount === 0 ? h('div', { className: 'dpm-empty' },
            h('div', { className: 'dpm-empty-glyph', 'aria-hidden': 'true' }, h(PersonaGlyph, { icon: 'sparkles', size: 32 })),
            h('div', { className: 'dpm-empty-title' }, t('emptyTitle')),
            h('p', { className: 'dpm-empty-body' }, t('emptyBody')),
          ) : null,
          h(ConstraintSection, {
            t,
            value: constraintText,
            status: constraintStatus,
            error: constraintError,
            onChange: changeConstraints,
            onBlur: () => {
              if (constraintDirty.current) void flushConstraints();
            },
            onClear: () => {
              changeConstraints('');
              void flushConstraints();
            },
          }),
        );
      }

      return h('div', { className: 'dpm-page' },
        h('div', { className: 'dpm-scroll' },
          h('div', { className: 'dpm-content' },
            header,
            notice ? h('div', { className: 'dpm-notice', 'data-kind': notice.kind, role: 'status' },
              h('span', { className: 'dpm-notice-text' }, notice.text),
              h('button', {
                type: 'button',
                className: 'dpm-notice-close',
                onClick: () => setNotice(null),
                'aria-label': t('dismiss'),
              }, '×'),
            ) : null,
            body,
            h('p', { className: 'dpm-footnote' }, t('footnote')),
          ),
        ),
        editor ? h(PersonaEditor, {
          t,
          editor,
          saving,
          onChange: changeDraft,
          onSubmit: submitEditor,
          onClose: () => {
            if (!saving) setEditor(null);
          },
        }) : null,
        confirming ? h(DeleteDialog, {
          t,
          persona: confirming,
          deleting: saving,
          onConfirm: deletePersona,
          onClose: () => {
            if (!saving) setConfirming(null);
          },
        }) : null,
      );
    }

    // ------------------------------------------------------------------ 注册

    /** 本插件依赖的客户端服务。 */
    const inject = ['slots', 'locale'];

    function apply(ctx) {
      ctx.effect(() => {
        const tag = document.createElement('style');
        tag.dataset.plugin = PLUGIN_ID;
        tag.dataset.pluginCss = `${PLUGIN_ID}/personas.css`;
        tag.textContent = STYLES;
        document.head.appendChild(tag);
        return () => {
          tag.remove();
        };
      }, `${PLUGIN_ID}: styles`);

      ctx.effect(() => ctx.locale.register(NS, 'zh', DICT_ZH), `${PLUGIN_ID}: locale zh`);
      ctx.effect(() => ctx.locale.register(NS, 'en', DICT_EN), `${PLUGIN_ID}: locale en`);

      const t = ctx.locale.bind(NS);

      // 主面板：与侧边栏行共享同一个 id，点击行时布局按 key 选中它。
      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
      }, PersonaPage));

      // 侧边栏导航行：order 100，排在「插件」「自动化任务」之后、「更多」之前。
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 100,
        label: () => t('panel'),
        locale: NS,
      }, PersonaPanelIcon));
    }

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  },
});
