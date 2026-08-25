const STORAGE_KEY = 'saveToPost-quick-notes-playground-state';
const DEFAULT_TAGS = ['灵感', '选题', '结构', '待验证'];
const DEFAULT_NOTES = [
  {
    title: '好的内容，先从一个小切口开始',
    body: '不要一上来就试图讲完所有事情。一个具体的观察，往往比一个宏大的观点更容易让人记住。',
    tags: ['灵感', '选题'],
    time: '12 分钟前',
  },
  {
    title: '把复杂的事情说简单',
    body: '表达不是增加信息，而是帮读者找到一条能走进去的路径。',
    tags: ['结构'],
    time: '昨天',
  },
  {
    title: '记录工作流里的瞬间',
    body: '每次觉得“这个以后可能有用”的时候，就先把它留下来。',
    tags: ['待验证', '灵感'],
    time: '周一',
  },
];

function cleanTag(value) {
  return String(value ?? '').trim();
}

function uniqueTags(values) {
  const seen = new Set();
  const result = [];
  for (const value of values ?? []) {
    const tag = cleanTag(value);
    const key = tag.toLocaleLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
  }
  return result;
}

function normalizeNotes(values) {
  if (!Array.isArray(values)) return null;
  return values
    .filter((note) => note && typeof note.body === 'string')
    .map((note) => ({
      title: typeof note.title === 'string' ? note.title : '',
      body: note.body,
      tags: uniqueTags(note.tags),
      time: typeof note.time === 'string' ? note.time : '刚刚',
    }));
}

function loadPlaygroundState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    const savedNotes = normalizeNotes(saved?.notes);
    if (Array.isArray(savedNotes) && Array.isArray(saved?.tags)) {
      return {
        notes: savedNotes,
        tags: uniqueTags([
          ...saved.tags,
          ...savedNotes.flatMap((note) => note.tags),
        ]),
      };
    }
  } catch {
    // 使用演示数据即可，不让本地存储异常影响 Playground。
  }

  return {
    notes: DEFAULT_NOTES.map((note) => ({ ...note, tags: [...note.tags] })),
    tags: [...DEFAULT_TAGS],
  };
}

const initialState = loadPlaygroundState();
let notes = initialState.notes;
let tagNames = initialState.tags;
let selectedTags = new Set(tagNames.includes('灵感') ? ['灵感'] : []);
let activeFilterTag = '';
let draggedTag = null;
let toastTimer;

const viewButtons = document.querySelectorAll('.view-button');
const viewPanels = document.querySelectorAll('.view-panel');
const addForm = document.getElementById('playground-form');
const noteTitle = document.getElementById('note-title');
const noteBody = document.getElementById('note-body');
const tagList = document.getElementById('tag-list');
const tagCreator = document.getElementById('tag-creator');
const newTagInput = document.getElementById('new-tag');
const confirmTagButton = document.getElementById('confirm-tag');
const notesList = document.getElementById('notes-list');
const noteTotal = document.getElementById('note-total');
const viewCount = document.querySelector('.view-count');
const listTagFilters = document.getElementById('list-tag-filters');
const toast = document.getElementById('toast');
const managerButton = document.getElementById('manage-tags');
const managerBackdrop = document.getElementById('tag-manager-backdrop');
const closeManagerButton = document.getElementById('close-tag-manager');
const managerSearchInput = document.getElementById('manager-search-input');
const managerAddForm = document.getElementById('manager-add-form');
const managerNewTagInput = document.getElementById('manager-new-tag');
const managedTags = document.getElementById('managed-tags');
const managedTagCount = document.getElementById('managed-tag-count');

function savePlaygroundState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ notes, tags: tagNames }));
  } catch {
    // Private browsing or disabled storage should not break the preview.
  }
}

function switchView(viewName) {
  viewButtons.forEach((button) => {
    button.classList.toggle('active', button.dataset.view === viewName);
  });
  viewPanels.forEach((panel) => {
    panel.hidden = panel.dataset.panel !== viewName;
    panel.classList.toggle('active', panel.dataset.panel === viewName);
  });
}

function syncTagButton(button, selected) {
  button.classList.toggle('is-selected', selected);
  button.setAttribute('aria-pressed', String(selected));
}

function renderComposerTags() {
  const addButton = document.getElementById('open-tag-creator');
  tagList.querySelectorAll('.tag-choice, .tag-empty').forEach((button) => button.remove());

  if (tagNames.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'tag-empty';
    empty.textContent = '还没有标签';
    tagList.insertBefore(empty, addButton);
  }

  tagNames.forEach((tag) => {
    const button = document.createElement('button');
    button.className = 'tag-choice';
    button.type = 'button';
    button.dataset.tag = tag;
    button.textContent = tag;
    syncTagButton(button, selectedTags.has(tag));
    tagList.insertBefore(button, addButton);
  });
}

function findTag(name) {
  const key = cleanTag(name).toLocaleLowerCase();
  return tagNames.find((tag) => tag.toLocaleLowerCase() === key) || null;
}

function addTagToLibrary(name) {
  const normalizedName = cleanTag(name);
  if (!normalizedName) return null;

  const existing = findTag(normalizedName);
  if (existing) return existing;

  tagNames.push(normalizedName);
  savePlaygroundState();
  renderAll();
  return normalizedName;
}

function toggleTag(button) {
  const name = button.dataset.tag;
  if (selectedTags.has(name)) {
    selectedTags.delete(name);
  } else {
    selectedTags.add(name);
  }
  syncTagButton(button, selectedTags.has(name));
}

function addTag(name) {
  const normalizedName = cleanTag(name);
  if (!normalizedName) return;

  const actualName = addTagToLibrary(normalizedName) || findTag(normalizedName);
  if (actualName) selectedTags.add(actualName);
  renderComposerTags();
}

function closeTagCreator() {
  tagCreator.classList.add('hidden');
  newTagInput.value = '';
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('show');
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2600);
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

function renderTagFilters() {
  if (activeFilterTag && !tagNames.includes(activeFilterTag)) activeFilterTag = '';
  listTagFilters.innerHTML = '';
  listTagFilters.appendChild(createFilterButton('', '全部'));
  tagNames.forEach((tag) => listTagFilters.appendChild(createFilterButton(tag, tag)));
}

function createNoteRow(note) {
  const row = document.createElement('article');
  row.className = 'note-row';

  const top = document.createElement('div');
  top.className = 'note-row-top';
  const title = document.createElement('h3');
  title.className = 'note-row-title';
  title.textContent = note.title || note.body.slice(0, 28);
  const time = document.createElement('span');
  time.className = 'note-row-time';
  time.textContent = note.time;
  top.append(title, time);

  const body = document.createElement('p');
  body.className = 'note-row-body';
  body.textContent = note.body;

  const bottom = document.createElement('div');
  bottom.className = 'note-row-bottom';
  const tags = document.createElement('div');
  tags.className = 'note-row-tags';
  note.tags.forEach((tag) => {
    const tagElement = document.createElement('span');
    tagElement.textContent = tag;
    tags.appendChild(tagElement);
  });
  const status = document.createElement('span');
  status.className = 'note-row-status';
  status.textContent = '待整理';
  bottom.append(tags, status);

  row.append(top, body, bottom);
  return row;
}

function renderNotes() {
  const visibleNotes = activeFilterTag
    ? notes.filter((note) => note.tags.includes(activeFilterTag))
    : notes;

  notesList.innerHTML = '';
  if (visibleNotes.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'notes-empty';
    empty.textContent = '没有匹配这个标签的笔记';
    notesList.appendChild(empty);
  } else {
    visibleNotes.forEach((note) => notesList.appendChild(createNoteRow(note)));
  }
  noteTotal.textContent = visibleNotes.length;
  viewCount.textContent = notes.length;
}

function tagColorClass(tag) {
  const colors = ['violet', 'blue', 'amber', 'green'];
  let hash = 0;
  for (const character of tag) hash = character.charCodeAt(0) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

function tagUsage(tag) {
  return notes.reduce((total, note) => total + (note.tags.includes(tag) ? 1 : 0), 0);
}

function createManagedTagRow(tag) {
  const row = document.createElement('div');
  row.className = 'managed-tag-row';
  row.draggable = true;
  row.dataset.tag = tag;

  const handle = document.createElement('span');
  handle.className = 'drag-handle';
  handle.textContent = '⠿';
  handle.title = '拖动调整顺序';
  handle.setAttribute('aria-hidden', 'true');

  const dot = document.createElement('span');
  dot.className = `managed-tag-dot ${tagColorClass(tag)}`;

  const main = document.createElement('div');
  main.className = 'managed-tag-main';
  const name = document.createElement('span');
  name.className = 'managed-tag-name';
  name.textContent = tag;
  const usage = document.createElement('span');
  usage.className = 'managed-tag-usage';
  usage.textContent = `${tagUsage(tag)} 条笔记`;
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
  const visibleTags = tagNames.filter((tag) => tag.toLocaleLowerCase().includes(query));
  managedTagCount.textContent = tagNames.length;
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

function renderAll() {
  renderComposerTags();
  renderTagFilters();
  renderNotes();
  if (!managerBackdrop.classList.contains('hidden')) renderManagerTags();
}

function startEditingTag(row, oldName) {
  row.classList.add('editing');
  row.draggable = false;
  row.innerHTML = '';

  const handle = document.createElement('span');
  handle.className = 'drag-handle';
  handle.textContent = '⠿';
  handle.setAttribute('aria-hidden', 'true');

  const dot = document.createElement('span');
  dot.className = `managed-tag-dot ${tagColorClass(oldName)}`;
  const form = document.createElement('form');
  form.className = 'managed-tag-edit';
  const input = document.createElement('input');
  input.type = 'text';
  input.value = oldName;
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

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    renameTag(oldName, input.value);
  });
}

function renameTag(oldName, nextName) {
  const normalizedName = cleanTag(nextName);
  if (!normalizedName) {
    showToast('标签名称不能为空');
    return;
  }

  const duplicate = tagNames.find(
    (tag) => tag !== oldName && tag.toLocaleLowerCase() === normalizedName.toLocaleLowerCase()
  );
  if (duplicate) {
    showToast('已经有同名标签了');
    return;
  }

  tagNames = tagNames.map((tag) => (tag === oldName ? normalizedName : tag));
  notes = notes.map((note) => ({
    ...note,
    tags: note.tags.map((tag) => (tag === oldName ? normalizedName : tag)),
  }));
  if (selectedTags.has(oldName)) {
    selectedTags.delete(oldName);
    selectedTags.add(normalizedName);
  }
  if (activeFilterTag === oldName) activeFilterTag = normalizedName;
  savePlaygroundState();
  renderAll();
  showToast(`已将“${oldName}”改为“${normalizedName}”`);
}

function deleteTag(tag) {
  if (!window.confirm(`删除“${tag}”？它在笔记上的关联也会被移除。`)) return;

  tagNames = tagNames.filter((item) => item !== tag);
  notes = notes.map((note) => ({
    ...note,
    tags: note.tags.filter((item) => item !== tag),
  }));
  selectedTags.delete(tag);
  if (activeFilterTag === tag) activeFilterTag = '';
  savePlaygroundState();
  renderAll();
  showToast(`已删除标签“${tag}”`);
}

function resetComposer() {
  addForm.reset();
  selectedTags = new Set();
  renderComposerTags();
  closeTagCreator();
}

viewButtons.forEach((button) => {
  button.addEventListener('click', () => switchView(button.dataset.view));
});

document.querySelectorAll('[data-switch-to]').forEach((button) => {
  button.addEventListener('click', () => switchView(button.dataset.switchTo));
});

tagList.addEventListener('click', (event) => {
  const button = event.target.closest('.tag-choice');
  if (button) toggleTag(button);
});

listTagFilters.addEventListener('click', (event) => {
  const button = event.target.closest('.tag-filter');
  if (!button) return;
  activeFilterTag = button.dataset.tag;
  renderTagFilters();
  renderNotes();
});

document.getElementById('open-tag-creator').addEventListener('click', () => {
  tagCreator.classList.remove('hidden');
  newTagInput.focus();
});

function confirmNewTag() {
  const name = newTagInput.value.trim();
  if (!name) {
    newTagInput.focus();
    return;
  }
  addTag(name);
  closeTagCreator();
}

confirmTagButton.addEventListener('click', confirmNewTag);
newTagInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    confirmNewTag();
  }
  if (event.key === 'Escape') closeTagCreator();
});

managerButton.addEventListener('click', () => {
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
managerAddForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = managerNewTagInput.value.trim();
  if (!name) {
    managerNewTagInput.focus();
    return;
  }
  const existing = findTag(name);
  const added = addTagToLibrary(name);
  managerNewTagInput.value = '';
  if (existing) {
    showToast(`“${existing}”已经存在`);
  } else if (added) {
    showToast(`已新增标签“${added}”`);
  }
});

managedTags.addEventListener('click', (event) => {
  const actionButton = event.target.closest('[data-action]');
  if (!actionButton) return;
  const row = actionButton.closest('.managed-tag-row');
  if (!row) return;
  const tag = row.dataset.tag;

  if (actionButton.dataset.action === 'edit') startEditingTag(row, tag);
  if (actionButton.dataset.action === 'delete') deleteTag(tag);
  if (actionButton.dataset.action === 'cancel') renderManagerTags();
});

function clearDropIndicators() {
  managedTags.querySelectorAll('.drag-over-before, .drag-over-after').forEach((row) => {
    row.classList.remove('drag-over-before', 'drag-over-after');
  });
}

function clearDragIndicators() {
  clearDropIndicators();
  managedTags.querySelectorAll('.dragging').forEach((row) => row.classList.remove('dragging'));
}

function reorderTag(sourceTag, targetTag, insertBefore) {
  if (!sourceTag || !targetTag || sourceTag === targetTag) return;
  const sourceIndex = tagNames.indexOf(sourceTag);
  if (sourceIndex < 0) return;

  tagNames.splice(sourceIndex, 1);
  const targetIndex = tagNames.indexOf(targetTag);
  if (targetIndex < 0) return;
  tagNames.splice(targetIndex + (insertBefore ? 0 : 1), 0, sourceTag);
  savePlaygroundState();
  renderAll();
  showToast('标签顺序已更新');
}

managedTags.addEventListener('dragstart', (event) => {
  const row = event.target.closest('.managed-tag-row');
  if (!row || !row.draggable || row.classList.contains('editing')) return;
  draggedTag = row.dataset.tag;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', draggedTag);
  window.requestAnimationFrame(() => row.classList.add('dragging'));
});

managedTags.addEventListener('dragover', (event) => {
  const row = event.target.closest('.managed-tag-row');
  if (!draggedTag || !row || row.dataset.tag === draggedTag || row.classList.contains('editing')) return;
  event.preventDefault();
  clearDropIndicators();
  const insertBefore = event.clientY < row.getBoundingClientRect().top + row.offsetHeight / 2;
  row.classList.add(insertBefore ? 'drag-over-before' : 'drag-over-after');
});

managedTags.addEventListener('drop', (event) => {
  const row = event.target.closest('.managed-tag-row');
  if (!draggedTag || !row || row.dataset.tag === draggedTag) return;
  event.preventDefault();
  const insertBefore = event.clientY < row.getBoundingClientRect().top + row.offsetHeight / 2;
  const sourceTag = draggedTag;
  clearDragIndicators();
  draggedTag = null;
  reorderTag(sourceTag, row.dataset.tag, insertBefore);
});

managedTags.addEventListener('dragend', () => {
  draggedTag = null;
  clearDragIndicators();
});

addForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const body = noteBody.value.trim();
  if (!body) {
    noteBody.focus();
    showToast('先写下一点内容吧');
    return;
  }

  notes.unshift({
    title: noteTitle.value.trim(),
    body,
    tags: [...selectedTags],
    time: '刚刚',
  });
  savePlaygroundState();
  renderAll();
  resetComposer();
  switchView('list');
  showToast('笔记已保存到 Playground');
});

document.querySelector('.sort-button').addEventListener('click', () => {
  showToast('当前按最近更新排序');
});

document.getElementById('theme-toggle').addEventListener('click', () => {
  const isDark = document.documentElement.dataset.theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'light' : 'dark';
  try {
    localStorage.setItem('quick-notes-playground-theme', isDark ? 'light' : 'dark');
  } catch {
    // Playground 在无痕模式下也应正常使用。
  }
});

try {
  const savedTheme = localStorage.getItem('quick-notes-playground-theme');
  if (savedTheme === 'dark') document.documentElement.dataset.theme = 'dark';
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
    if (!tagCreator.classList.contains('hidden')) closeTagCreator();
  }

  if (event.key.toLowerCase() === 'n' && !editing) {
    event.preventDefault();
    switchView('add');
    noteBody.focus();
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

document.getElementById('current-time').textContent = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  minute: '2-digit',
}).format(new Date());

renderAll();
switchView('add');
