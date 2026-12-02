/**
 * 离线任务看板 · 领域逻辑
 *
 * 不依赖 DOM 与 localStorage，可同时在浏览器与 Node.js 中运行。
 * 对外接口：
 *   createTask(input)
 *   updateTask(task, patch)
 *   filterTasks(tasks, { query, status, priority })
 *   getStats(tasks)
 *   parseImport(json)
 *   serializeTasks(tasks)
 */

export const STATUSES = Object.freeze(['todo', 'doing', 'done']);
export const PRIORITIES = Object.freeze(['low', 'medium', 'high']);
export const TITLE_MIN_LENGTH = 1;
export const TITLE_MAX_LENGTH = 100;
export const DEFAULT_STATUS = 'todo';
export const DEFAULT_PRIORITY = 'medium';

const STATUS_SET = new Set(STATUSES);
const PRIORITY_SET = new Set(PRIORITIES);
const NO_FILTER_VALUES = new Set(['', 'all', null, undefined]);

export class ValidationError extends Error {
  constructor(message, field = null) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
  }
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function charLength(text) {
  return [...text].length;
}

function normalizeTitle(value, context = '任务') {
  if (typeof value !== 'string') {
    throw new ValidationError(`${context}的标题必须是字符串`, 'title');
  }
  const title = value.trim();
  const length = charLength(title);
  if (length < TITLE_MIN_LENGTH) {
    throw new ValidationError(`${context}的标题不能为空`, 'title');
  }
  if (length > TITLE_MAX_LENGTH) {
    throw new ValidationError(
      `${context}的标题最多 ${TITLE_MAX_LENGTH} 个字符，当前 ${length} 个`,
      'title',
    );
  }
  return title;
}

function normalizeDescription(value, context = '任务') {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') {
    throw new ValidationError(`${context}的描述必须是字符串`, 'description');
  }
  return value.trim();
}

function normalizeStatus(value, context = '任务', required = false) {
  if (!required && (value === undefined || value === null || value === '')) {
    return DEFAULT_STATUS;
  }
  if (!STATUS_SET.has(value)) {
    throw new ValidationError(`${context}的状态必须是 ${STATUSES.join(' / ')} 之一`, 'status');
  }
  return value;
}

function normalizePriority(value, context = '任务', required = false) {
  if (!required && (value === undefined || value === null || value === '')) {
    return DEFAULT_PRIORITY;
  }
  if (!PRIORITY_SET.has(value)) {
    throw new ValidationError(`${context}的优先级必须是 ${PRIORITIES.join(' / ')} 之一`, 'priority');
  }
  return value;
}

function normalizeTimestamp(value, context = '时间') {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Date(value).toISOString();
  }
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ValidationError(`${context}必须是合法的日期字符串`, 'timestamp');
  }
  const text = value.trim();
  if (Number.isNaN(Date.parse(text))) {
    throw new ValidationError(`${context}必须是合法的日期字符串`, 'timestamp');
  }
  return text;
}

function createId() {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  return `task_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function assertTask(task, context = '任务') {
  if (!isPlainObject(task)) {
    throw new ValidationError(`${context}必须是对象`);
  }
  if (typeof task.id !== 'string' || task.id.trim() === '') {
    throw new ValidationError(`${context}缺少合法的 id`, 'id');
  }
  if (!STATUS_SET.has(task.status)) {
    throw new ValidationError(`${context}的状态不合法`, 'status');
  }
  if (!PRIORITY_SET.has(task.priority)) {
    throw new ValidationError(`${context}的优先级不合法`, 'priority');
  }
  return task;
}

/**
 * 新建任务。id、createdAt、updatedAt 由本函数生成，忽略输入中的同名字段。
 * @param {{title?: string, description?: string, status?: string, priority?: string}} input
 */
export function createTask(input = {}) {
  if (!isPlainObject(input)) {
    throw new ValidationError('createTask 需要对象参数');
  }
  const title = normalizeTitle(input.title);
  const description = normalizeDescription(input.description);
  const status = normalizeStatus(input.status);
  const priority = normalizePriority(input.priority);
  const now = new Date().toISOString();
  return {
    id: createId(),
    title,
    description,
    status,
    priority,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * 更新任务，返回新对象，不修改入参。
 * 只接受 title / description / status / priority；id 与 createdAt 保持不变。
 * @param {object} task
 * @param {{title?: string, description?: string, status?: string, priority?: string}} patch
 */
export function updateTask(task, patch = {}) {
  assertTask(task);
  if (!isPlainObject(patch)) {
    throw new ValidationError('updateTask 的 patch 必须是对象');
  }
  const next = { ...task };
  if (patch.title !== undefined) next.title = normalizeTitle(patch.title);
  if (patch.description !== undefined) next.description = normalizeDescription(patch.description);
  if (patch.status !== undefined) next.status = normalizeStatus(patch.status, '任务', true);
  if (patch.priority !== undefined) next.priority = normalizePriority(patch.priority, '任务', true);
  next.updatedAt = new Date().toISOString();
  return next;
}

/**
 * 过滤任务，返回新数组，不修改入参。
 * status / priority 传入 ''、'all'、undefined 或 null 时不参与筛选。
 * @param {object[]} tasks
 * @param {{query?: string, status?: string, priority?: string}} filters
 */
export function filterTasks(tasks, filters = {}) {
  if (!Array.isArray(tasks)) {
    throw new ValidationError('filterTasks 需要任务数组');
  }
  const options = isPlainObject(filters) ? filters : {};
  const statusFilter = resolveFilterValue(options.status, 'status', STATUS_SET);
  const priorityFilter = resolveFilterValue(options.priority, 'priority', PRIORITY_SET);
  const keyword = typeof options.query === 'string' ? options.query.trim().toLowerCase() : '';

  return tasks.filter((task) => {
    if (statusFilter !== null && task.status !== statusFilter) return false;
    if (priorityFilter !== null && task.priority !== priorityFilter) return false;
    if (keyword.length > 0) {
      const haystack = `${task.title ?? ''}\n${task.description ?? ''}`.toLowerCase();
      if (!haystack.includes(keyword)) return false;
    }
    return true;
  });
}

function resolveFilterValue(value, field, allowed) {
  if (NO_FILTER_VALUES.has(value)) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  if (!allowed.has(value)) {
    throw new ValidationError(`筛选条件 ${field} 的值不合法：${String(value)}`, field);
  }
  return value;
}

/**
 * 统计任务数量。completionRate 为 0–100 的整数百分比（无任务时为 0）。
 * @param {object[]} tasks
 * @returns {{total: number, todo: number, doing: number, done: number, completionRate: number}}
 */
export function getStats(tasks) {
  if (!Array.isArray(tasks)) {
    throw new ValidationError('getStats 需要任务数组');
  }
  const stats = { total: tasks.length, todo: 0, doing: 0, done: 0, completionRate: 0 };
  for (const task of tasks) {
    if (task && STATUS_SET.has(task.status)) stats[task.status] += 1;
  }
  stats.completionRate = stats.total === 0 ? 0 : Math.round((stats.done / stats.total) * 100);
  return stats;
}

/**
 * 解析导入的 JSON，返回规范化后的任务数组；任何一条不合法都会抛错且不返回部分结果。
 * 必须为数组，id 不能重复，六个字段必须齐全且合法。
 * @param {string} json
 */
export function parseImport(json) {
  let data = json;
  if (typeof json === 'string') {
    const text = json.trim();
    if (text === '') {
      throw new ValidationError('导入内容为空');
    }
    try {
      data = JSON.parse(text);
    } catch {
      throw new ValidationError('导入内容不是合法的 JSON');
    }
  }
  if (!Array.isArray(data)) {
    throw new ValidationError('导入内容必须是任务数组');
  }

  const seen = new Set();
  return data.map((raw, index) => {
    const context = `第 ${index + 1} 条任务`;
    if (!isPlainObject(raw)) {
      throw new ValidationError(`${context}必须是对象`);
    }
    if (typeof raw.id !== 'string' || raw.id.trim() === '') {
      throw new ValidationError(`${context}缺少合法的 id`, 'id');
    }
    const id = raw.id.trim();
    if (seen.has(id)) {
      throw new ValidationError(`${context}的 id 与前面的任务重复：${id}`, 'id');
    }
    seen.add(id);
    return {
      id,
      title: normalizeTitle(raw.title, context),
      description: normalizeDescription(raw.description, context),
      status: normalizeStatus(raw.status, context, true),
      priority: normalizePriority(raw.priority, context, true),
      createdAt: normalizeTimestamp(raw.createdAt, `${context}的 createdAt`),
      updatedAt: normalizeTimestamp(raw.updatedAt, `${context}的 updatedAt`),
    };
  });
}

/**
 * 序列化为格式化 JSON 数组字符串，可被 parseImport 原样导入。
 * @param {object[]} tasks
 * @returns {string}
 */
export function serializeTasks(tasks) {
  if (!Array.isArray(tasks)) {
    throw new ValidationError('serializeTasks 需要任务数组');
  }
  const normalized = tasks.map((task) => ({
    id: task.id,
    title: task.title,
    description: task.description ?? '',
    status: task.status,
    priority: task.priority,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  }));
  return JSON.stringify(normalized, null, 2);
}

/* ---------- CSV 导出 ---------- */

const CSV_COLUMNS = Object.freeze([
  'id',
  'title',
  'description',
  'status',
  'priority',
  'createdAt',
  'updatedAt',
]);

const FORMULA_TRIGGER_CHARS = new Set(['=', '+', '-', '@']);
const FORMULA_PREFIX_CHARS = new Set(['\t', '\r', '\n']);

function assertCsvTask(task, context) {
  assertTask(task, context);
  if (typeof task.title !== 'string') {
    throw new ValidationError(`${context}的标题必须是字符串`, 'title');
  }
  if (task.description !== undefined && task.description !== null && typeof task.description !== 'string') {
    throw new ValidationError(`${context}的描述必须是字符串`, 'description');
  }
}

function protectCsvFormula(value) {
  if (value === '') return value;
  if (FORMULA_PREFIX_CHARS.has(value[0])) return `'${value}`;
  const trimmed = value.trimStart();
  if (trimmed !== '' && FORMULA_TRIGGER_CHARS.has(trimmed[0])) return `'${value}`;
  return value;
}

function escapeCsvCell(value) {
  const needsQuote = /[",\r\n]/.test(value);
  const escaped = value.replaceAll('"', '""');
  return needsQuote ? `"${escaped}"` : escaped;
}

/**
 * 导出 CSV 字符串：UTF-8 BOM 前缀、CRLF 行尾、RFC 4180 转义，并防公式注入。
 * 列顺序固定为 id,title,description,status,priority,createdAt,updatedAt。
 * 仅用于导出，不用于导回；JSON 导入导出不受影响。
 * @param {object[]} tasks
 * @returns {string}
 */
export function exportTasksCsv(tasks) {
  if (!Array.isArray(tasks)) {
    throw new ValidationError('exportTasksCsv 需要任务数组');
  }

  const lines = [CSV_COLUMNS.join(',')];
  tasks.forEach((task, index) => {
    const context = `第 ${index + 1} 条任务`;
    assertCsvTask(task, context);
    const cells = CSV_COLUMNS.map((column) => {
      const raw = task[column];
      const text = raw === undefined || raw === null ? '' : String(raw);
      return escapeCsvCell(protectCsvFormula(text));
    });
    lines.push(cells.join(','));
  });

  return `\uFEFF${lines.map((line) => `${line}\r\n`).join('')}`;
}

