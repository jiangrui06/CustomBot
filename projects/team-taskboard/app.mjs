import {
  STATUSES,
  ValidationError,
  createTask,
  exportTasksCsv,
  filterTasks,
  getStats,
  parseImport,
  serializeTasks,
  updateTask,
} from './domain.mjs';

const STORAGE_KEY = 'team-taskboard.tasks.v1';
const STORAGE_BACKUP_PREFIX = `${STORAGE_KEY}.backup.`;
const STATUS_LABELS = { todo: '待办', doing: '进行中', done: '已完成' };
const PRIORITY_LABELS = { low: '低', medium: '中', high: '高' };
const MOVE_ACTIONS = {
  todo: [{ target: 'doing', label: '开始' }],
  doing: [
    { target: 'done', label: '完成' },
    { target: 'todo', label: '退回' },
  ],
  done: [{ target: 'todo', label: '重开' }],
};

const state = {
  tasks: [],
  view: 'all',
  query: '',
  priority: 'all',
  editingId: null,
};

const el = {
  board: document.querySelector('.board'),
  nav: document.querySelector('.nav'),
  search: document.querySelector('#search-input'),
  priority: document.querySelector('#priority-filter'),
  newTask: document.querySelector('#new-task-btn'),
  dialog: document.querySelector('#task-dialog'),
  dialogTitle: document.querySelector('#dialog-title'),
  form: document.querySelector('#task-form'),
  formError: document.querySelector('#form-error'),
  title: document.querySelector('#field-title'),
  description: document.querySelector('#field-description'),
  status: document.querySelector('#field-status'),
  taskPriority: document.querySelector('#field-priority'),
  cancel: document.querySelector('#cancel-btn'),
  importTrigger: document.querySelector('#import-trigger'),
  importInput: document.querySelector('#import-input'),
  exportBtn: document.querySelector('#export-btn'),
  exportCsvBtn: document.querySelector('#export-csv-btn'),
  toast: document.querySelector('#toast'),
};

let toastTimer = null;

/* ---------- 存储 ---------- */

function readStorage() {
  let raw = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return { tasks: [], warning: '浏览器存储不可用，本次修改不会被保存。' };
  }
  if (!raw) return { tasks: [], warning: '' };
  try {
    return { tasks: parseImport(raw), warning: '' };
  } catch {
    // 本地数据损坏时先备份原始内容，再以空列表启动，绝不静默覆盖。
    try {
      window.localStorage.setItem(`${STORAGE_BACKUP_PREFIX}${Date.now()}`, raw);
    } catch {
      /* 备份失败也保留原数据 */
    }
    return { tasks: [], warning: '本地数据格式异常，已备份并重置列表。' };
  }
}

function writeStorage(tasks) {
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeTasks(tasks));
    return true;
  } catch {
    showToast('保存失败：浏览器存储不可用', 'error');
    return false;
  }
}

function persist() {
  writeStorage(state.tasks);
}

/* ---------- 渲染 ---------- */

function formatDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function render() {
  const stats = getStats(state.tasks);

  for (const node of document.querySelectorAll('[data-stat]')) {
    const key = node.dataset.stat;
    node.textContent = key === 'completionRate' ? `${stats.completionRate}%` : String(stats[key]);
  }

  for (const node of document.querySelectorAll('[data-count]')) {
    const key = node.dataset.count;
    node.textContent = String(key === 'all' ? stats.total : stats[key]);
  }

  for (const button of el.nav.querySelectorAll('[data-view]')) {
    const active = button.dataset.view === state.view;
    button.classList.toggle('is-active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }

  renderBoard();
}

function getVisibleTasks() {
  return filterTasks(state.tasks, {
    query: state.query,
    status: state.view === 'all' ? undefined : state.view,
    priority: state.priority === 'all' ? undefined : state.priority,
  });
}

function renderBoard() {
  const visible = getVisibleTasks();

  const grouped = { todo: [], doing: [], done: [] };
  for (const task of visible) {
    grouped[task.status].push(task);
  }

  const filtering = state.query.trim() !== '' || state.priority !== 'all';

  for (const status of STATUSES) {
    const list = document.querySelector(`[data-list="${status}"]`);
    const items = grouped[status].map(createCard);
    if (items.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty-state';
      empty.textContent = filtering ? '没有符合条件的任务' : '暂无任务';
      items.push(empty);
    }
    list.replaceChildren(...items);
    document.querySelector(`[data-column-count="${status}"]`).textContent =
      String(grouped[status].length);
  }
}

function createCard(task) {
  const item = document.createElement('li');
  item.className = `task-card priority-${task.priority}`;
  item.dataset.id = task.id;

  const head = document.createElement('div');
  head.className = 'task-head';

  const chip = document.createElement('span');
  chip.className = `chip chip-${task.priority}`;
  chip.textContent = `${PRIORITY_LABELS[task.priority]}优先级`;

  const time = document.createElement('span');
  time.className = 'task-date';
  time.textContent = formatDate(task.updatedAt);
  time.title = `更新于 ${new Date(task.updatedAt).toLocaleString('zh-CN')}`;

  head.append(chip, time);

  const title = document.createElement('h3');
  title.className = 'task-title';
  title.textContent = task.title;

  item.append(head, title);

  if (task.description) {
    const desc = document.createElement('p');
    desc.className = 'task-desc';
    desc.textContent = task.description;
    item.append(desc);
  }

  const actions = document.createElement('div');
  actions.className = 'task-actions';

  for (const action of MOVE_ACTIONS[task.status] ?? []) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'icon-btn';
    button.dataset.action = 'move';
    button.dataset.target = action.target;
    button.textContent = action.label;
    button.title = `移到${STATUS_LABELS[action.target]}`;
    actions.append(button);
  }

  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'icon-btn';
  edit.dataset.action = 'edit';
  edit.textContent = '编辑';

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'icon-btn danger';
  remove.dataset.action = 'delete';
  remove.textContent = '删除';

  actions.append(edit, remove);
  item.append(actions);
  return item;
}

/* ---------- 提示 ---------- */

function showToast(message, tone = 'info') {
  el.toast.textContent = message;
  el.toast.dataset.tone = tone;
  el.toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.toast.classList.remove('is-visible');
  }, 2600);
}

/* ---------- 任务操作 ---------- */

function replaceTask(next) {
  state.tasks = state.tasks.map((task) => (task.id === next.id ? next : task));
}

function moveTask(task, target) {
  if (!STATUSES.includes(target)) return;
  try {
    replaceTask(updateTask(task, { status: target }));
    persist();
    render();
    showToast(`已移到「${STATUS_LABELS[target]}」`);
  } catch (error) {
    showToast(toMessage(error, '移动失败'), 'error');
  }
}

function deleteTask(task) {
  state.tasks = state.tasks.filter((item) => item.id !== task.id);
  persist();
  render();
  showToast(`已删除「${task.title}」`);
}

function toMessage(error, fallback) {
  if (error instanceof ValidationError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/* ---------- 弹窗 ---------- */

function openCreateDialog() {
  state.editingId = null;
  el.form.reset();
  el.formError.textContent = '';
  el.dialogTitle.textContent = '新建任务';
  el.status.value = state.view === 'all' ? 'todo' : state.view;
  el.taskPriority.value = 'medium';
  el.dialog.showModal();
  el.title.focus();
}

function openEditDialog(task) {
  state.editingId = task.id;
  el.form.reset();
  el.formError.textContent = '';
  el.dialogTitle.textContent = '编辑任务';
  el.title.value = task.title;
  el.description.value = task.description;
  el.status.value = task.status;
  el.taskPriority.value = task.priority;
  el.dialog.showModal();
  el.title.focus();
  el.title.select();
}

/* ---------- 下载 ---------- */

function todayStamp() {
  return new Date().toISOString().slice(0, 10);
}

function downloadFile(content, type, filename) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/* ---------- 事件 ---------- */

function bindEvents() {
  el.newTask.addEventListener('click', openCreateDialog);
  el.cancel.addEventListener('click', () => el.dialog.close());

  el.dialog.addEventListener('click', (event) => {
    if (event.target === el.dialog) el.dialog.close();
  });

  el.dialog.addEventListener('close', () => {
    state.editingId = null;
    el.formError.textContent = '';
  });

  el.form.addEventListener('submit', (event) => {
    event.preventDefault();
    el.formError.textContent = '';

    const payload = {
      title: el.title.value,
      description: el.description.value,
      status: el.status.value,
      priority: el.taskPriority.value,
    };

    try {
      if (state.editingId) {
        const current = state.tasks.find((task) => task.id === state.editingId);
        if (!current) throw new ValidationError('要编辑的任务已不存在');
        replaceTask(updateTask(current, payload));
        showToast('任务已更新');
      } else {
        state.tasks = [createTask(payload), ...state.tasks];
        showToast('任务已创建');
      }
      persist();
      render();
      el.dialog.close();
    } catch (error) {
      el.formError.textContent = toMessage(error, '保存失败，请重试');
    }
  });

  el.board.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const card = button.closest('[data-id]');
    if (!card) return;
    const task = state.tasks.find((item) => item.id === card.dataset.id);
    if (!task) return;

    const action = button.dataset.action;
    if (action === 'edit') openEditDialog(task);
    else if (action === 'delete') deleteTask(task);
    else if (action === 'move') moveTask(task, button.dataset.target);
  });

  el.nav.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-view]');
    if (!button) return;
    state.view = button.dataset.view;
    render();
  });

  el.search.addEventListener('input', () => {
    state.query = el.search.value;
    renderBoard();
  });

  el.priority.addEventListener('change', () => {
    state.priority = el.priority.value;
    renderBoard();
  });

  el.importTrigger.addEventListener('click', () => el.importInput.click());

  el.importInput.addEventListener('change', async () => {
    const file = el.importInput.files?.[0];
    el.importInput.value = '';
    if (!file) return;
    try {
      const imported = parseImport(await file.text());
      state.tasks = imported;
      persist();
      render();
      showToast(`已导入 ${imported.length} 条任务（已替换原有数据）`);
    } catch (error) {
      showToast(`导入失败：${toMessage(error, '文件无法解析')}`, 'error');
    }
  });

  el.exportBtn.addEventListener('click', () => {
    try {
      downloadFile(serializeTasks(state.tasks), 'application/json', `tasks-${todayStamp()}.json`);
      showToast(`已导出 ${state.tasks.length} 条任务`);
    } catch (error) {
      showToast(toMessage(error, '导出失败'), 'error');
    }
  });

  el.exportCsvBtn.addEventListener('click', () => {
    try {
      const visible = getVisibleTasks();
      downloadFile(exportTasksCsv(visible), 'text/csv;charset=utf-8', `tasks-${todayStamp()}.csv`);
      showToast(`已导出 ${visible.length} 条可见任务 CSV`);
    } catch (error) {
      showToast(toMessage(error, 'CSV 导出失败'), 'error');
    }
  });
}

/* ---------- 启动 ---------- */

const loaded = readStorage();
state.tasks = loaded.tasks;
bindEvents();
render();
if (loaded.warning) showToast(loaded.warning, 'error');
