import { api } from '../api.js';
import { icon } from '../icons.js';
import { modal } from './overlay.js';
import { toast } from './toast.js';
import { escapeHtml, formatBytes } from '../ui/sanitize.js';

const taskStore = new Map();
let chipHost = null;

function ensureChipHost() {
  if (chipHost) return chipHost;
  chipHost = document.createElement('div');
  chipHost.className = 'background-task-stack';
  document.body.appendChild(chipHost);
  return chipHost;
}

function statusIcon(status) {
  if (status === 'running') return icon('refresh');
  if (status === 'done') return icon('check');
  if (status === 'failed') return icon('fail');
  return icon('hourglass');
}

function renderRows(tasks) {
  return tasks.map(task => `<div class="task-row ${task.status === 'running' ? 'active' : ''} ${task.status}"><span class="task-status">${statusIcon(task.status)}</span><span>${escapeHtml(task.label)}</span><b>${escapeHtml(task.detail || '')}</b></div>`).join('');
}

function progressValue(tasks) {
  if (!tasks.length) return 0;
  const done = tasks.filter(task => task.status === 'done').length;
  const running = tasks.some(task => task.status === 'running') ? 0.4 : 0;
  return Math.min(100, Math.round(((done + running) / tasks.length) * 100));
}

function updateTask(id, patch) {
  const task = taskStore.get(id);
  if (!task) return;
  Object.assign(task, patch);
  if (task.panel && task.panel.isConnected) renderTaskPanel(task);
  renderChip(task);
}

function setTaskItems(id, tasks) {
  const task = taskStore.get(id);
  if (!task) return;
  task.tasks = tasks;
  if (task.panel && task.panel.isConnected) renderTaskPanel(task);
  renderChip(task);
}

function setStep(id, key, status, detail = '') {
  const task = taskStore.get(id);
  if (!task) return;
  task.tasks = task.tasks.map(item => item.key === key ? { ...item, status, detail } : item);
  updateTask(id, { progress: progressValue(task.tasks) });
}

function renderChip(task) {
  const host = ensureChipHost();
  let chip = host.querySelector(`[data-task-chip="${task.id}"]`);
  if (!chip) {
    chip = document.createElement('button');
    chip.className = 'background-task-chip';
    chip.dataset.taskChip = task.id;
    chip.addEventListener('click', () => openTaskPanel(task));
    host.appendChild(chip);
  }
  chip.innerHTML = `${statusIcon(task.finished ? (task.error ? 'failed' : 'done') : 'running')}<span>${escapeHtml(task.title)}</span><b>${Math.round(task.progress || 0)}%</b>`;
  if (task.finished) setTimeout(() => chip.remove(), task.error ? 7000 : 3600);
}

function renderTaskPanel(task) {
  const panel = task.panel;
  if (!panel) return;
  const progress = Math.max(0, Math.min(100, Math.round(task.progress || progressValue(task.tasks))));
  panel.innerHTML = `
    <header class="dialog-header task-dialog-header"><strong>${escapeHtml(task.title)}</strong><button class="text-action" data-background>后台运行</button></header>
    <section class="task-list">${renderRows(task.tasks)}</section>
    <div class="task-progress"><span style="width:${progress}%"></span></div>
    <div class="task-percent">${progress}%</div>
    <div class="dialog-actions task-actions"><button class="pill-button" data-cancel>取消</button></div>`;
  panel.querySelector('[data-background]').addEventListener('click', () => {
    panel.closest('.modal-backdrop')?.remove();
    renderChip(task);
  });
  panel.querySelector('[data-cancel]').addEventListener('click', async () => {
    task.cancelled = true;
    if (task.cancel) await task.cancel().catch(error => toast(error.message, 4200));
    panel.closest('.modal-backdrop')?.remove();
  });
}

function openTaskPanel(task) {
  modal(panel => {
    task.panel = panel;
    renderTaskPanel(task);
  }, { size: 'wide', draggable: true, preventBackdropClose: true });
}

function createTask(title, tasks, cancel) {
  const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const task = { id, title, tasks, progress: 0, cancel, panel: null, finished: false, error: '', cancelled: false };
  taskStore.set(id, task);
  openTaskPanel(task);
  return task;
}

function finishTask(task, error = '') {
  task.finished = true;
  task.error = error;
  task.progress = error ? task.progress : 100;
  for (const item of task.tasks) {
    if (item.status === 'running' || item.status === 'waiting') item.status = error ? 'failed' : 'done';
  }
  if (task.panel?.isConnected) renderTaskPanel(task);
  renderChip(task);
}

async function pollDownloads(task, matcher) {
  const seen = new Map();
  for (let index = 0; index < 720 && !task.finished && !task.cancelled; index += 1) {
    const jobs = await api.downloads().catch(() => []);
    const matched = jobs.filter(job => matcher(job));
    for (const job of matched) seen.set(job.id, job);
    const items = [...seen.values()].slice(-80);
    if (items.length) {
      const total = items.reduce((sum, job) => sum + Number(job.totalBytes || 0), 0);
      const done = items.reduce((sum, job) => sum + Number(job.receivedBytes || 0), 0);
      const percent = total > 0 ? Math.round((done / total) * 100) : task.progress;
      const rows = items.map(job => ({
        key: job.id,
        label: job.name,
        status: job.status === 'complete' ? 'done' : job.status === 'failed' || job.status === 'cancelled' ? 'failed' : job.status === 'downloading' ? 'running' : 'waiting',
        detail: job.status === 'downloading' ? `${formatBytes(job.speedBytesPerSecond || 0)}/s` : job.status
      }));
      setTaskItems(task.id, rows);
      updateTask(task.id, { progress: percent });
      if (items.length && items.every(job => ['complete', 'failed', 'cancelled'].includes(job.status))) return items;
    }
    await new Promise(resolve => setTimeout(resolve, 700));
  }
  return [];
}

export async function showLaunchDetails({ versionId, instanceId }) {
  const task = createTask('启动游戏', [
    { key: 'java', label: '检查Java环境', status: 'waiting', detail: '' },
    { key: 'mods', label: '加载模组', status: 'waiting', detail: '' },
    { key: 'plan', label: '生成启动命令', status: 'waiting', detail: '' },
    { key: 'core', label: '启动游戏核心', status: 'waiting', detail: '' }
  ]);
  try {
    setStep(task.id, 'java', 'running');
    const plan = await api.launchPlan({ versionId, instanceId });
    setStep(task.id, 'java', 'done', plan.java?.version || plan.java?.executable || 'ready');
    setStep(task.id, 'mods', 'running');
    setStep(task.id, 'mods', 'done', `${Array.isArray(plan.classpath) ? plan.classpath.length : 0} libraries`);
    setStep(task.id, 'plan', 'running');
    setStep(task.id, 'plan', 'done', `${plan.memory?.min || 0}-${plan.memory?.max || 0} MB`);
    setStep(task.id, 'core', 'running');
    const result = await api.launch({ versionId, instanceId });
    setStep(task.id, 'core', 'done', `PID ${result.pid}`);
    finishTask(task);
    toast('游戏启动流程已完成');
  } catch (error) {
    setStep(task.id, task.tasks.find(item => item.status === 'running')?.key || 'core', 'failed', error.message);
    finishTask(task, error.message);
    toast(error.message, 5200);
  }
}

export async function showVersionDownloadDetails(versionId, onDone) {
  let jobIds = [];
  const task = createTask('正在下载', [
    { key: 'plan', label: '解析版本文件', status: 'waiting', detail: '' },
    { key: 'queue', label: '创建下载队列', status: 'waiting', detail: '' },
    { key: 'verify', label: '校验资源完整性', status: 'waiting', detail: '' }
  ], async () => Promise.all(jobIds.map(id => api.downloadAction({ action: 'cancel', id }))));
  try {
    setStep(task.id, 'plan', 'running');
    const plan = await api.installPlan(versionId);
    const visible = plan.items.slice(0, 24).map((item, index) => ({ key: `planned-${index}`, label: item.name, status: 'waiting', detail: formatBytes(item.size || 0) }));
    setTaskItems(task.id, visible.length ? visible : task.tasks);
    setStep(task.id, visible[0]?.key || 'plan', 'done', `${plan.fileCount} files`);
    setStep(task.id, 'queue', 'running');
    const installPromise = api.install(versionId);
    await new Promise(resolve => setTimeout(resolve, 300));
    const jobs = await api.downloads().catch(() => []);
    jobIds = jobs.filter(job => job.name === 'client.jar' || job.path?.includes(`/versions/${versionId}/`) || job.type === 'asset' || job.type === 'library' || job.type === 'native').map(job => job.id);
    await Promise.race([installPromise, pollDownloads(task, job => jobIds.includes(job.id) || job.path?.includes(`/versions/${versionId}/`) || job.type === 'asset' || job.type === 'library' || job.type === 'native')]);
    const result = await installPromise;
    setTaskItems(task.id, [
      { key: 'complete-client', label: 'client.jar', status: 'done', detail: versionId },
      { key: 'complete-files', label: 'libraries and assets', status: 'done', detail: `${result.files} files` },
      { key: 'complete-native', label: 'native libraries', status: 'done', detail: 'ready' }
    ]);
    finishTask(task);
    toast(`${versionId}下载完毕`);
    if (onDone) await onDone(result);
  } catch (error) {
    finishTask(task, error.message);
    toast(error.message, 5200);
  }
}

export async function showResourceDownloadDetails(resource, options, onDone) {
  let jobId = '';
  const task = createTask('正在下载', [
    { key: 'resource', label: resource.name || resource.id, status: 'waiting', detail: resource.source || '' },
    { key: 'file', label: '解析资源版本', status: 'waiting', detail: '' },
    { key: 'install', label: '写入内容目录', status: 'waiting', detail: '' }
  ], async () => jobId ? api.downloadAction({ action: 'cancel', id: jobId }) : null);
  try {
    setStep(task.id, 'resource', 'running');
    const installPromise = api.installResource(options);
    await new Promise(resolve => setTimeout(resolve, 300));
    const before = await api.downloads().catch(() => []);
    const matched = before.find(job => job.name === resource.name || job.type === options.category);
    jobId = matched?.id || '';
    setStep(task.id, 'resource', 'done', resource.source || '');
    setStep(task.id, 'file', 'running');
    await Promise.race([installPromise, pollDownloads(task, job => job.id === jobId || job.name === resource.name || job.type === options.category)]);
    const result = await installPromise;
    setTaskItems(task.id, [
      { key: 'done-name', label: result.record.name, status: 'done', detail: result.record.version || '' },
      { key: 'done-path', label: result.record.filename, status: 'done', detail: '已下载' },
      { key: 'done-install', label: '写入内容目录', status: 'done', detail: 'ready' }
    ]);
    finishTask(task);
    toast(`${result.record.name}下载完毕`);
    if (onDone) await onDone(result);
  } catch (error) {
    finishTask(task, error.message);
    toast(error.message, 5200);
  }
}
