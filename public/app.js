const addForm = document.getElementById('add-form');
const addBody = document.getElementById('add-body');
const addFeedback = document.getElementById('add-feedback');
const filterStatusSelect = document.getElementById('filter-status');
const filterQInput = document.getElementById('filter-q');
const filterFromInput = document.getElementById('filter-from');
const filterToInput = document.getElementById('filter-to');
const materialList = document.getElementById('material-list');
const listEmpty = document.getElementById('list-empty');
const cardTemplate = document.getElementById('material-card-template');
const noteTotal = document.getElementById('note-total');
const viewCount = document.querySelector('.view-count');
const listTagFilters = document.getElementById('list-tag-filters');
const currentTime = document.getElementById('current-time');
const toast = document.getElementById('toast');
const managerButton = document.getElementById('manage-tags');
const managerBackdrop = document.getElementById('tag-manager-backdrop');
const closeManagerButton = document.getElementById('close-tag-manager');
const managerSearchInput = document.getElementById('manager-search-input');
const managerAddForm = document.getElementById('manager-add-form');
const managerNewTagInput = document.getElementById('manager-new-tag');
const managedTags = document.getElementById('managed-tags');
const managedTagCount = document.getElementById('managed-tag-count');
const frequentTags = document.getElementById('frequent-tags');
const todayCount = document.getElementById('today-count');
const todayProgress = document.getElementById('today-progress');
const todayPercent = document.getElementById('today-percent');

let availableTags = [];
let tagDetails = [];
let materials = [];
let activeFilterTag = '';
let draggedTagId = null;
let toastTimer;

function normalizeTags(tags) {
  return (tags ?? [])
    .map((tag) => String(tag).trim())
    .filter(Boolean);
}

async function createTag(name) {
  const response = await fetch('/api/tags', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || '标签新增失败');
  }
  return response.json();
}

function createTagPicker(root, initialSelected = []) {
  const optionsEl = root.querySelector('.tag-options');
  const addButton = root.querySelector('.tag-add-button');
  const inputRow = root.querySelector('.tag-input-row');
  const input = root.querySelector('.tag-new-input');
  const confirmButton = root.querySelector('.tag-confirm-button');
  const valuesInput = root.querySelector('.tag-values');
  const state = {
    available: new Set(availableTags),
    selected: new Set(normalizeTags(initialSelected)),
  };

  for (const tag of state.selected) state.available.add(tag);

  function render() {
    optionsEl.innerHTML = '';
    const names = [
      ...state.available,
      ...[...state.selected].filter((tag) => !state.available.has(tag)),
    ];

    if (names.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'tag-empty';
      empty.textContent = '还没有标签';
      optionsEl.appendChild(empty);
    }

    for (const name of names) {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'tag-choice';
      option.textContent = name;
      option.setAttribute('aria-pressed', String(state.selected.has(name)));
      option.classList.toggle('is-selected', state.selected.has(name));
      option.addEventListener('click', () => {
        if (state.selected.has(name)) {
          state.selected.delete(name);
        } else {
          state.selected.add(name);
        }
        render();
      });
      optionsEl.appendChild(option);
    }

    valuesInput.value = [...state.selected].join(',');
  }

  async function addTag() {
    const name = input.value.trim();
    if (!name) {
      input.focus();
      return;
    }
    if (confirmButton.disabled) return;

    confirmButton.disabled = true;
    try {
      const existing = [...state.available].find(
        (tag) => tag.toLocaleLowerCase() === name.toLocaleLowerCase()
      );
      let actualName = existing;

      if (!actualName) {
        const tag = await createTag(name);
        actualName = tag.name || name;
        syncCreatedTag(tag);
      }

      state.available.add(actualName);
      state.selected.add(actualName);
      input.value = '';
      inputRow.classList.add('hidden');
      render();
    } catch (error) {
      showToast(error.message || '标签新增失败');
    } finally {
      confirmButton.disabled = false;
    }
  }

  addButton.addEventListener('click', () => {
    const opening = inputRow.classList.contains('hidden');
    inputRow.classList.toggle('hidden', !opening);
    if (opening) input.focus();
    else input.value = '';
  });
  confirmButton.addEventListener('click', addTag);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addTag();
    }
    if (event.key === 'Escape') {
      input.value = '';
      inputRow.classList.add('hidden');
    }
  });

  render();

  return {
    setAvailableTags(tags) {
      state.available = new Set(normalizeTags(tags));
      for (const tag of state.selected) state.available.add(tag);
      render();
    },
    setSelectedTags(tags) {
      state.selected = new Set(normalizeTags(tags));
      for (const tag of state.selected) state.available.add(tag);
      render();
    },
    getSelectedTags() {
      return [...state.selected];
    },
    reset() {
      state.selected.clear();
      input.value = '';
      inputRow.classList.add('hidden');
      render();
    },
  };
}

const addTagPicker = createTagPicker(document.getElementById('add-tag-picker'));

function syncCreatedTag(tag) {
  const name = String(tag?.name ?? '').trim();
  if (!name) return;

  if (!availableTags.includes(name)) availableTags.push(name);
  const existingIndex = tagDetails.findIndex(
    (item) => String(item.id) === String(tag.id) || item.name === name
  );
  if (existingIndex >= 0) tagDetails[existingIndex] = tag;
  else tagDetails.push(tag);

  addTagPicker.setAvailableTags(availableTags);
  renderTagFilters();
  renderInsights();
  if (!managerBackdrop.classList.contains('hidden')) renderManagerTags();
}

function setupTabs() {
  const buttons = document.querySelectorAll('.view-button');
  const panels = document.querySelectorAll('.view-panel');

  function showView(viewName) {
    buttons.forEach((button) => button.classList.toggle('active', button.dataset.view === viewName));
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.panel !== viewName;
      panel.classList.toggle('active', panel.dataset.panel === viewName);
    });
  }

  buttons.forEach((button) => {
    button.addEventListener('click', () => showView(button.dataset.view));
  });
  document.querySelectorAll('[data-switch-to]').forEach((button) => {
    button.addEventListener('click', () => showView(button.dataset.switchTo));
  });

  window.showView = showView;
  showView('add');
}

async function loadTagData() {
  const [namesResponse, manageResponse] = await Promise.all([
    fetch('/api/tags'),
    fetch('/api/tags/manage'),
  ]);
  if (!namesResponse.ok || !manageResponse.ok) throw new Error('标签加载失败');

  availableTags = await namesResponse.json();
  tagDetails = await manageResponse.json();
  if (activeFilterTag && !availableTags.includes(activeFilterTag)) activeFilterTag = '';
  addTagPicker.setAvailableTags(availableTags);
  renderTagFilters();
  renderInsights();
  if (!managerBackdrop.classList.contains('hidden')) renderManagerTags();
}

function renderTagFilters() {
  listTagFilters.innerHTML = '';
  listTagFilters.appendChild(createFilterButton('', '全部'));
  availableTags.forEach((tag) => listTagFilters.appendChild(createFilterButton(tag, tag)));
}

function createFilterButton(tag, label) {
  const button = document.createElement('button');
  button.className = 'tag-filter';
  button.type = 'button';
  button.dataset.tag = tag;
  button.textContent = label;
  button.classList.toggle('active', activeFilterTag === tag);
  return button;
}

function currentFilters() {
  const params = new URLSearchParams();
  params.set('status', filterStatusSelect.value);
  if (activeFilterTag) params.set('tag', activeFilterTag);
  if (filterQInput.value.trim()) params.set('q', filterQInput.value.trim());
  if (filterFromInput.value) params.set('from', filterFromInput.value);
  if (filterToInput.value) params.set('to', filterToInput.value);
  return params;
}

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  if (diff < 60 * 1000) return '刚刚';
  if (diff < 60 * 60 * 1000) return `${Math.max(1, Math.floor(diff / 60000))} 分钟前`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)} 小时前`;
  if (date.toDateString() === new Date().toDateString()) return '今天';
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

function isToday(value) {
  const date = new Date(value);
  const today = new Date();
  return (
    !Number.isNaN(date.getTime()) &&
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

function renderMaterial(material) {
  const node = cardTemplate.content.cloneNode(true);
  const card = node.querySelector('.material-note-row');
  card.dataset.id = material.id;

  const displayTitle = material.title || material.body.slice(0, 32);
  node.querySelector('.note-row-title').textContent = displayTitle;
  node.querySelector('.note-row-time').textContent = formatTime(material.created_at);
  node.querySelector('.note-row-body').textContent = material.body;

  const tagsElement = node.querySelector('.note-row-tags');
  for (const tag of material.tags) {
    const tagElement = document.createElement('span');
    tagElement.textContent = tag;
    tagsElement.appendChild(tagElement);
  }

  const statusElement = node.querySelector('.note-row-status');
  statusElement.textContent = material.status === 'done' ? '已整理' : '待整理';
  statusElement.dataset.status = material.status;

  const statusButton = node.querySelector('.btn-toggle-status');
  statusButton.textContent = material.status === 'done' ? '标记为待整理' : '标记为已整理';
  statusButton.addEventListener('click', async () => {
    const nextStatus = material.status === 'done' ? 'pending' : 'done';
    const response = await fetch(`/api/materials/${material.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (!response.ok) {
      showToast('状态更新失败');
      return;
    }
    await refreshList();
  });

  node.querySelector('.btn-delete').addEventListener('click', async () => {
    if (!confirm('确定删除这条笔记吗？')) return;
    const response = await fetch(`/api/materials/${material.id}`, { method: 'DELETE' });
    if (!response.ok) {
      showToast('删除失败');
      return;
    }
    await refreshList();
    showToast('笔记已删除');
  });

  const editForm = node.querySelector('.material-edit-form');
  const editTagPicker = createTagPicker(editForm.querySelector('.tag-picker'), material.tags);
  editForm.elements.title.value = material.title || '';
  editForm.elements.body.value = material.body;

  node.querySelector('.btn-edit').addEventListener('click', () => {
    editTagPicker.setSelectedTags(material.tags);
    editForm.classList.remove('hidden');
  });
  node.querySelector('.btn-cancel-edit').addEventListener('click', () => {
    editForm.classList.add('hidden');
  });
  editForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const response = await fetch(`/api/materials/${material.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: editForm.elements.title.value || null,
        body: editForm.elements.body.value,
        tags: editTagPicker.getSelectedTags(),
      }),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      showToast(error.error || '保存失败');
      return;
    }
    await loadTagData();
    await refreshList();
    showToast('笔记已更新');
  });

  return node;
}

async function refreshList() {
  const response = await fetch(`/api/materials?${currentFilters()}`);
  if (!response.ok) throw new Error('笔记加载失败');
  materials = await response.json();

  materialList.innerHTML = '';
  listEmpty.classList.toggle('hidden', materials.length > 0);
  materials.forEach((material) => materialList.appendChild(renderMaterial(material)));
  noteTotal.textContent = materials.length;
  viewCount.textContent = materials.length;
  renderInsights();
}

function renderInsights() {
  const todayMaterials = materials.filter((material) => isToday(material.created_at));
  const count = todayMaterials.length;
  const percent = Math.min(100, Math.round((count / 5) * 100));
  todayCount.textContent = String(count).padStart(2, '0');
  todayProgress.style.width = `${percent}%`;
  todayPercent.textContent = `${percent}%`;

  frequentTags.innerHTML = '';
  const popularTags = [...tagDetails]
    .sort((a, b) => b.usage - a.usage || a.sort_order - b.sort_order)
    .filter((tag) => tag.usage > 0)
    .slice(0, 3);
  if (popularTags.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'tag-empty';
    empty.textContent = '还没有使用过标签';
    frequentTags.appendChild(empty);
    return;
  }
  popularTags.forEach((tag) => {
    const item = document.createElement('span');
    const dot = document.createElement('i');
    dot.className = `tag-dot ${tagColorClass(tag.name)}`;
    const name = document.createTextNode(` ${tag.name}`);
    const count = document.createElement('b');
    count.textContent = tag.usage;
    item.append(dot, name, count);
    frequentTags.appendChild(item);
  });
}

function tagColorClass(tag) {
  const colors = ['violet', 'blue', 'amber', 'green'];
  let hash = 0;
  for (const character of tag) hash = character.charCodeAt(0) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('show');
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2600);
}

function setFeedback(message, type = '') {
  addFeedback.textContent = message;
  addFeedback.className = `add-feedback${type ? ` ${type}` : ''}`;
}

function createManagedTagRow(tag) {
  const row = document.createElement('div');
  row.className = 'managed-tag-row';
  row.draggable = true;
  row.dataset.id = tag.id;
  row.dataset.tag = tag.name;

  const handle = document.createElement('span');
  handle.className = 'drag-handle';
  handle.textContent = '⠿';
  handle.title = '拖动调整顺序';
  handle.setAttribute('aria-hidden', 'true');

  const dot = document.createElement('span');
  dot.className = `managed-tag-dot ${tagColorClass(tag.name)}`;

  const main = document.createElement('div');
  main.className = 'managed-tag-main';
  const name = document.createElement('span');
  name.className = 'managed-tag-name';
  name.textContent = tag.name;
  const usage = document.createElement('span');
  usage.className = 'managed-tag-usage';
  usage.textContent = `${tag.usage} 条笔记`;
  main.append(name, usage);

  const actions = document.createElement('div');
  actions.className = 'managed-tag-actions';
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.dataset.action = 'edit';
  edit.textContent = '编辑';
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.dataset.action = 'delete';
  remove.textContent = '删除';
  actions.append(edit, remove);

  row.append(handle, dot, main, actions);
  return row;
}

function renderManagerTags() {
  const query = managerSearchInput.value.trim().toLocaleLowerCase();
  const visibleTags = tagDetails.filter((tag) => tag.name.toLocaleLowerCase().includes(query));
  managedTagCount.textContent = tagDetails.length;
  managedTags.innerHTML = '';

  if (visibleTags.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'manager-empty';
    empty.textContent = query ? '没有找到对应标签' : '还没有标签，先添加一个吧';
    managedTags.appendChild(empty);
    return;
  }
  visibleTags.forEach((tag) => managedTags.appendChild(createManagedTagRow(tag)));
}

function clearDropIndicators() {
  managedTags.querySelectorAll('.drag-over-before, .drag-over-after').forEach((row) => {
    row.classList.remove('drag-over-before', 'drag-over-after');
  });
}

function clearDragIndicators() {
  clearDropIndicators();
  managedTags.querySelectorAll('.dragging').forEach((row) => row.classList.remove('dragging'));
}

async function reorderTags(sourceId, targetId, insertBefore) {
  if (!sourceId || !targetId || sourceId === targetId) return;
  const sourceIndex = tagDetails.findIndex((tag) => String(tag.id) === String(sourceId));
  if (sourceIndex < 0) return;
  const reordered = [...tagDetails];
  const [source] = reordered.splice(sourceIndex, 1);
  const targetIndex = reordered.findIndex((tag) => String(tag.id) === String(targetId));
  if (targetIndex < 0) return;
  reordered.splice(targetIndex + (insertBefore ? 0 : 1), 0, source);
  tagDetails = reordered;
  renderManagerTags();

  const response = await fetch('/api/tags/order', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids: reordered.map((tag) => tag.id) }),
  });
  if (!response.ok) {
    await loadTagData();
    showToast('标签顺序保存失败');
    return;
  }
  availableTags = reordered.map((tag) => tag.name);
  addTagPicker.setAvailableTags(availableTags);
  renderTagFilters();
  showToast('标签顺序已更新');
}

function startEditingTag(row, tag) {
  row.classList.add('editing');
  row.draggable = false;
  row.innerHTML = '';

  const handle = document.createElement('span');
  handle.className = 'drag-handle';
  handle.textContent = '⠿';
  handle.setAttribute('aria-hidden', 'true');
  const dot = document.createElement('span');
  dot.className = `managed-tag-dot ${tagColorClass(tag.name)}`;
  const form = document.createElement('form');
  form.className = 'managed-tag-edit';
  const input = document.createElement('input');
  input.type = 'text';
  input.value = tag.name;
  input.maxLength = 24;
  input.setAttribute('aria-label', '编辑标签名称');
  const save = document.createElement('button');
  save.type = 'submit';
  save.textContent = '保存';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.dataset.action = 'cancel';
  cancel.textContent = '取消';
  form.append(input, save, cancel);
  row.append(handle, dot, form);
  input.focus();
  input.select();
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) {
      showToast('标签名称不能为空');
      return;
    }
    const response = await fetch(`/api/tags/${tag.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      showToast(error.error || '标签更新失败');
      return;
    }
    if (activeFilterTag === tag.name) activeFilterTag = name;
    await loadTagData();
    await refreshList();
    showToast('标签已更新');
  });
}

async function deleteTag(tag) {
  if (!confirm(`删除“${tag.name}”？它在笔记上的关联也会被移除。`)) return;
  const response = await fetch(`/api/tags/${tag.id}`, { method: 'DELETE' });
  if (!response.ok) {
    showToast('标签删除失败');
    return;
  }
  if (activeFilterTag === tag.name) activeFilterTag = '';
  await loadTagData();
  await refreshList();
  showToast(`已删除标签“${tag.name}”`);
}

function resetAddForm() {
  addForm.reset();
  addTagPicker.reset();
  setFeedback('');
}

setupTabs();

addForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = addBody.value.trim();
  if (!body) {
    addBody.focus();
    setFeedback('先写下一点内容吧', 'error');
    return;
  }

  setFeedback('保存中…');
  const response = await fetch('/api/materials', {
    method: 'POST',
    body: new FormData(addForm),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    setFeedback(error.error || '保存失败', 'error');
    return;
  }

  resetAddForm();
  await loadTagData();
  await refreshList();
  window.showView('list');
  showToast('笔记已保存');
});

listTagFilters.addEventListener('click', (event) => {
  const button = event.target.closest('.tag-filter');
  if (!button) return;
  activeFilterTag = button.dataset.tag;
  renderTagFilters();
  refreshList();
});

filterStatusSelect.addEventListener('change', refreshList);
filterFromInput.addEventListener('change', refreshList);
filterToInput.addEventListener('change', refreshList);
filterQInput.addEventListener('input', debounce(refreshList, 300));

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

managerButton.addEventListener('click', async () => {
  managerBackdrop.classList.remove('hidden');
  renderManagerTags();
  window.setTimeout(() => managerSearchInput.focus(), 0);
});

function closeTagManager() {
  managerBackdrop.classList.add('hidden');
}

closeManagerButton.addEventListener('click', closeTagManager);
managerBackdrop.addEventListener('click', (event) => {
  if (event.target === managerBackdrop) closeTagManager();
});
managerSearchInput.addEventListener('input', renderManagerTags);

managerAddForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = managerNewTagInput.value.trim();
  if (!name) {
    managerNewTagInput.focus();
    return;
  }
  const existing = tagDetails.find((tag) => tag.name.toLocaleLowerCase() === name.toLocaleLowerCase());
  if (existing) {
    showToast(`“${existing.name}”已经存在`);
    return;
  }
  const response = await fetch('/api/tags', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    showToast(error.error || '标签新增失败');
    return;
  }
  managerNewTagInput.value = '';
  await loadTagData();
  showToast(`已新增标签“${name}”`);
});

managedTags.addEventListener('click', (event) => {
  const actionButton = event.target.closest('[data-action]');
  if (!actionButton) return;
  const row = actionButton.closest('.managed-tag-row');
  if (!row) return;
  const tag = tagDetails.find((item) => String(item.id) === row.dataset.id);
  if (!tag) return;
  if (actionButton.dataset.action === 'edit') startEditingTag(row, tag);
  if (actionButton.dataset.action === 'delete') deleteTag(tag);
  if (actionButton.dataset.action === 'cancel') renderManagerTags();
});

managedTags.addEventListener('dragstart', (event) => {
  const row = event.target.closest('.managed-tag-row');
  if (!row || !row.draggable || row.classList.contains('editing')) return;
  draggedTagId = row.dataset.id;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', draggedTagId);
  window.requestAnimationFrame(() => row.classList.add('dragging'));
});

managedTags.addEventListener('dragover', (event) => {
  const row = event.target.closest('.managed-tag-row');
  if (!draggedTagId || !row || row.dataset.id === draggedTagId || row.classList.contains('editing')) return;
  event.preventDefault();
  clearDropIndicators();
  const insertBefore = event.clientY < row.getBoundingClientRect().top + row.offsetHeight / 2;
  row.classList.add(insertBefore ? 'drag-over-before' : 'drag-over-after');
});

managedTags.addEventListener('drop', (event) => {
  const row = event.target.closest('.managed-tag-row');
  if (!draggedTagId || !row || row.dataset.id === draggedTagId) return;
  event.preventDefault();
  const insertBefore = event.clientY < row.getBoundingClientRect().top + row.offsetHeight / 2;
  const sourceId = draggedTagId;
  clearDragIndicators();
  draggedTagId = null;
  reorderTags(sourceId, row.dataset.id, insertBefore);
});

managedTags.addEventListener('dragend', () => {
  draggedTagId = null;
  clearDragIndicators();
});

document.getElementById('theme-toggle').addEventListener('click', () => {
  const isDark = document.documentElement.dataset.theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'light' : 'dark';
  try {
    localStorage.setItem('saveToPost-theme', isDark ? 'light' : 'dark');
  } catch {
    // 无法使用 localStorage 时仍可正常切换本次会话主题。
  }
});

try {
  if (localStorage.getItem('saveToPost-theme') === 'dark') {
    document.documentElement.dataset.theme = 'dark';
  }
} catch {
  // Ignore unavailable localStorage.
}

document.addEventListener('keydown', (event) => {
  const target = event.target;
  const editing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

  if (event.key === 'Escape') {
    if (!managerBackdrop.classList.contains('hidden')) {
      closeTagManager();
      return;
    }
    document.getElementById('add-tag-picker').querySelector('.tag-input-row').classList.add('hidden');
  }

  if (event.key.toLowerCase() === 'n' && !editing) {
    event.preventDefault();
    window.showView('add');
    addBody.focus();
  }

  if (
    (event.metaKey || event.ctrlKey) &&
    event.key === 'Enter' &&
    managerBackdrop.classList.contains('hidden')
  ) {
    event.preventDefault();
    addForm.requestSubmit();
  }
});

currentTime.textContent = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  minute: '2-digit',
}).format(new Date());

(async () => {
  try {
    await loadTagData();
    await refreshList();
  } catch (error) {
    console.error(error);
    showToast('工作区加载失败，请刷新重试');
  }
})();
