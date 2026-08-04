const addForm = document.getElementById('add-form');
const addFeedback = document.getElementById('add-feedback');
const platformSelect = addForm.elements.platform;
const filterPlatformSelect = document.getElementById('filter-platform');
const filterTagSelect = document.getElementById('filter-tag');
const filterStatusSelect = document.getElementById('filter-status');
const filterQInput = document.getElementById('filter-q');
const filterFromInput = document.getElementById('filter-from');
const filterToInput = document.getElementById('filter-to');
const tagSuggestions = document.getElementById('tag-suggestions');
const materialList = document.getElementById('material-list');
const listEmpty = document.getElementById('list-empty');
const cardTemplate = document.getElementById('material-card-template');
let platformOptions = [];

function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    });
  });
}

async function loadPlatforms() {
  platformOptions = await fetch('/api/platforms').then((r) => r.json());
  for (const select of [platformSelect, filterPlatformSelect]) {
    for (const p of platformOptions) {
      const opt = document.createElement('option');
      opt.value = p;
      opt.textContent = p;
      select.appendChild(opt);
    }
  }
}

async function loadTagSuggestions() {
  const tags = await fetch('/api/tags').then((r) => r.json());

  tagSuggestions.innerHTML = '';
  for (const t of tags) {
    const opt = document.createElement('option');
    opt.value = t;
    tagSuggestions.appendChild(opt);
  }

  const currentTagFilter = filterTagSelect.value;
  filterTagSelect.innerHTML = '<option value="">全部标签</option>';
  for (const t of tags) {
    const opt = document.createElement('option');
    opt.value = t;
    opt.textContent = t;
    filterTagSelect.appendChild(opt);
  }
  filterTagSelect.value = currentTagFilter;
}

function currentFilters() {
  const params = new URLSearchParams();
  params.set('status', filterStatusSelect.value);
  if (filterPlatformSelect.value) params.set('platform', filterPlatformSelect.value);
  if (filterTagSelect.value) params.set('tag', filterTagSelect.value);
  if (filterQInput.value.trim()) params.set('q', filterQInput.value.trim());
  if (filterFromInput.value) params.set('from', filterFromInput.value);
  if (filterToInput.value) params.set('to', filterToInput.value);
  return params;
}

function renderMaterial(material) {
  const node = cardTemplate.content.cloneNode(true);
  const card = node.querySelector('.card');
  card.dataset.id = material.id;

  node.querySelector('.platform-badge').textContent = material.platform;

  const statusBadge = node.querySelector('.status-badge');
  statusBadge.textContent = material.status === 'done' ? '已整理' : '待整理';
  statusBadge.dataset.status = material.status;

  const titleEl = node.querySelector('.card-title');
  const displayTitle = material.title || material.body.slice(0, 36);
  titleEl.textContent = displayTitle;

  node.querySelector('.card-body').textContent = material.body;

  const urlEl = node.querySelector('.card-url');
  if (material.url) {
    urlEl.href = material.url;
    urlEl.textContent = material.url;
  } else {
    urlEl.remove();
  }

  const imgEl = node.querySelector('.card-image');
  if (material.image_path) {
    imgEl.src = material.image_path;
    imgEl.alt = displayTitle;
    imgEl.classList.remove('hidden');
  } else {
    imgEl.remove();
  }

  const tagsEl = node.querySelector('.card-tags');
  for (const tag of material.tags) {
    const span = document.createElement('span');
    span.textContent = tag;
    tagsEl.appendChild(span);
  }

  const toggleBtn = node.querySelector('.btn-toggle-status');
  toggleBtn.textContent = material.status === 'done' ? '标记为待整理' : '标记为已整理';
  toggleBtn.addEventListener('click', async () => {
    const nextStatus = material.status === 'done' ? 'pending' : 'done';
    await fetch(`/api/materials/${material.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    refreshList();
  });

  node.querySelector('.btn-delete').addEventListener('click', async () => {
    if (!confirm('确定删除这条素材吗?')) return;
    await fetch(`/api/materials/${material.id}`, { method: 'DELETE' });
    refreshList();
  });

  const editForm = node.querySelector('.edit-form');
  const editPlatformSelect = editForm.elements.platform;
  for (const p of platformOptions) {
    const opt = document.createElement('option');
    opt.value = p;
    opt.textContent = p;
    editPlatformSelect.appendChild(opt);
  }

  node.querySelector('.btn-edit').addEventListener('click', () => {
    editForm.elements.title.value = material.title || '';
    editForm.elements.body.value = material.body;
    editForm.elements.url.value = material.url || '';
    editForm.elements.platform.value = material.platform;
    editForm.elements.tags.value = material.tags.join(',');
    editForm.classList.remove('hidden');
  });
  editForm.querySelector('.btn-cancel-edit').addEventListener('click', () => {
    editForm.classList.add('hidden');
  });
  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const tags = editForm.elements.tags.value
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    await fetch(`/api/materials/${material.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: editForm.elements.title.value || null,
        body: editForm.elements.body.value,
        url: editForm.elements.url.value || null,
        platform: editForm.elements.platform.value,
        tags,
      }),
    });
    refreshList();
    loadTagSuggestions();
  });

  return node;
}

async function refreshList() {
  const params = currentFilters();
  const materials = await fetch(`/api/materials?${params}`).then((r) => r.json());

  materialList.innerHTML = '';
  listEmpty.classList.toggle('hidden', materials.length > 0);
  for (const material of materials) {
    materialList.appendChild(renderMaterial(material));
  }
}

addForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  addFeedback.textContent = '';
  addFeedback.className = 'feedback';

  const formData = new FormData(addForm);
  const res = await fetch('/api/materials', { method: 'POST', body: formData });

  if (res.ok) {
    addForm.reset();
    addFeedback.textContent = '已保存';
    addFeedback.className = 'feedback success';
    loadTagSuggestions();
    refreshList();
  } else {
    const err = await res.json().catch(() => ({}));
    addFeedback.textContent = err.error || '保存失败';
    addFeedback.className = 'feedback error';
  }
});

filterStatusSelect.addEventListener('change', refreshList);
filterPlatformSelect.addEventListener('change', refreshList);
filterTagSelect.addEventListener('change', refreshList);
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

setupTabs();
(async () => {
  await loadPlatforms();
  await loadTagSuggestions();
  refreshList();
})();
