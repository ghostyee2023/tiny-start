import './styles.css';
import {
  createProgressFeedback,
  createReview,
  createTaskBreakdown,
  getInitialUnlockedCount,
} from './habit-engine.js';

const state = {
  breakdown: null,
  completed: new Set(),
  deepseekConfigured: false,
  providerSource: null,
  configurationChecked: false,
  resumeAfterConfig: false,
  pendingFallback: null,
  shownStages: new Set(),
  currentFeedback: null,
  toastTimer: null,
  unlockedCount: 0,
  nextRoundLoading: false,
};

const elements = {
  startView: document.querySelector('#startView'),
  resultView: document.querySelector('#resultView'),
  taskForm: document.querySelector('#taskForm'),
  taskInput: document.querySelector('#taskInput'),
  formError: document.querySelector('#formError'),
  submitButton: document.querySelector('#submitButton'),
  submitLabel: document.querySelector('#submitLabel'),
  breakdownLoader: document.querySelector('#breakdownLoader'),
  resultTitle: document.querySelector('#resultTitle'),
  checklist: document.querySelector('#checklist'),
  progressText: document.querySelector('#progressText'),
  progressFill: document.querySelector('#progressFill'),
  sourceBadge: document.querySelector('#sourceBadge'),
  sequenceNote: document.querySelector('#sequenceNote'),
  sequenceMark: document.querySelector('#sequenceMark'),
  sequenceLabel: document.querySelector('#sequenceLabel'),
  sequenceDescription: document.querySelector('#sequenceDescription'),
  analysisSummary: document.querySelector('#analysisSummary'),
  evaluationGrid: document.querySelector('#evaluationGrid'),
  analysisList: document.querySelector('#analysisList'),
  reviewSection: document.querySelector('#reviewSection'),
  reviewCard: document.querySelector('#reviewCard'),
  newTaskButton: document.querySelector('#newTaskButton'),
  celebrationDialog: document.querySelector('#celebrationDialog'),
  celebrationTitle: document.querySelector('#celebrationTitle'),
  celebrationProgress: document.querySelector('#celebrationProgress'),
  celebrationAction: document.querySelector('#celebrationAction'),
  celebrationAnalysis: document.querySelector('#celebrationAnalysis'),
  successMark: document.querySelector('#successMark'),
  completionSummary: document.querySelector('#completionSummary'),
  unlockReveal: document.querySelector('#unlockReveal'),
  unlockedTaskTitle: document.querySelector('#unlockedTaskTitle'),
  completedSummaryList: document.querySelector('#completedSummaryList'),
  nextStepsList: document.querySelector('#nextStepsList'),
  dialogCloseButton: document.querySelector('#dialogCloseButton'),
  continueButton: document.querySelector('#continueButton'),
  finishButton: document.querySelector('#finishButton'),
  settingsButton: document.querySelector('#settingsButton'),
  providerDot: document.querySelector('#providerDot'),
  providerLabel: document.querySelector('#providerLabel'),
  settingsDialog: document.querySelector('#settingsDialog'),
  settingsCloseButton: document.querySelector('#settingsCloseButton'),
  settingsForm: document.querySelector('#settingsForm'),
  deepseekKey: document.querySelector('#deepseekKey'),
  toggleKeyButton: document.querySelector('#toggleKeyButton'),
  settingsStatus: document.querySelector('#settingsStatus'),
  saveKeyButton: document.querySelector('#saveKeyButton'),
  localFallbackButton: document.querySelector('#localFallbackButton'),
  removeKeyButton: document.querySelector('#removeKeyButton'),
  progressToast: document.querySelector('#progressToast'),
  progressToastTitle: document.querySelector('#progressToastTitle'),
  progressToastMessage: document.querySelector('#progressToastMessage'),
};

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function renderChecklist() {
  elements.checklist.innerHTML = state.breakdown.items
    .map(
      (item, index) => {
        const isLocked = index >= state.unlockedCount;
        return `
        <label
          class="checklist-item ${state.completed.has(item.id) ? 'is-complete' : ''} ${isLocked ? 'is-locked' : ''}"
          data-index="${index}"
          ${isLocked ? 'aria-disabled="true"' : ''}
        >
          <input
            type="checkbox"
            value="${item.id}"
            ${state.completed.has(item.id) ? 'checked' : ''}
            ${isLocked ? 'disabled' : ''}
          />
          <span class="check-control" aria-hidden="true"></span>
          <span class="check-number">${String(index + 1).padStart(2, '0')}</span>
          <span class="check-copy">
            <strong>${escapeHtml(item.title)}</strong>
          </span>
          <span class="check-effort">${isLocked ? '待解锁' : escapeHtml(item.effort)}</span>
        </label>
      `;
      },
    )
    .join('');
}

function renderEvaluation() {
  const difficulty = state.breakdown.evaluation.find((item) => item.label === '启动难度');
  elements.analysisSummary.textContent = `${difficulty.value} · ${state.breakdown.typeLabel}`;

  elements.evaluationGrid.innerHTML = state.breakdown.evaluation
    .map(
      (item) => `
        <article class="evaluation-item">
          <p>${escapeHtml(item.label)}</p>
          <strong>${escapeHtml(item.value)}</strong>
        </article>
      `,
    )
    .join('');

  elements.analysisList.innerHTML = state.breakdown.items
    .map(
      (item, index) => `
        <li>
          <span>${String(index + 1).padStart(2, '0')}</span>
          <div>
            <strong>${escapeHtml(item.title)}</strong>
            <p>${escapeHtml(item.analysis)}</p>
          </div>
        </li>
      `,
    )
    .join('');
}

function renderProgress() {
  const count = state.completed.size;
  const total = state.breakdown.items.length;
  elements.progressText.textContent = `${count} / ${total}`;
  elements.progressFill.style.transform = `scaleX(${count / total})`;
}

function renderSource() {
  const isComplete = state.completed.size === state.breakdown.items.length;
  const isAi = state.breakdown.source === 'ai';
  elements.sourceBadge.textContent = isComplete ? '达成了' : isAi ? 'DeepSeek' : '本地拆解';
  elements.sourceBadge.classList.toggle('is-fallback', !isAi && !isComplete);
  elements.sourceBadge.classList.toggle('is-achieved', isComplete);
  elements.sourceBadge.title = isComplete
    ? '本轮清单已经全部完成'
    : isAi
      ? `由 ${state.breakdown.model || 'DeepSeek'} 根据当前任务生成`
      : '本次使用本地规则拆解';
}

function renderSequence() {
  const isOrdered = state.breakdown.sequenceMode === 'ordered';
  elements.sequenceNote.classList.toggle('is-flexible', !isOrdered);
  elements.sequenceMark.textContent = isOrdered ? '↳' : '✦';
  elements.sequenceLabel.textContent = isOrdered ? '逐步解锁' : '自由选择';
  elements.sequenceDescription.textContent = isOrdered
    ? '完成当前项，解锁下一项'
    : '这些动作可以任意选择';
  elements.sequenceNote.title = state.breakdown.sequenceReason;
}

function renderReview() {
  const review = createReview(state.breakdown, [...state.completed]);
  elements.reviewSection.hidden = !review;
  if (!review) return;

  if (state.completed.size === state.breakdown.items.length) {
    elements.reviewCard.innerHTML = `
      <strong>这一轮完成了。</strong>
      <p>你已经完成 ${state.breakdown.items.length} 个动作。</p>
      <div class="review-summary-grid">
        <section>
          <h3>已经做完</h3>
          <ul class="done-summary-list">
            ${state.breakdown.items
              .map(
                (item) => `
                  <li><span aria-hidden="true">✓</span><strong>${escapeHtml(item.title)}</strong></li>
                `,
              )
              .join('')}
          </ul>
        </section>
        <section>
          <h3>再进一步</h3>
          <ul class="next-summary-list">
            ${state.breakdown.nextSteps
              .map(
                (item, index) => `
                  <li><span>${String(index + 1).padStart(2, '0')}</span><strong>${escapeHtml(item)}</strong></li>
                `,
              )
              .join('')}
          </ul>
        </section>
      </div>
      <div class="next-round-action">
        <button class="primary-button next-round-button" type="button" data-action="next-round">
          <span>进入下一轮</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    `;
    return;
  }

  elements.reviewCard.innerHTML = `
    <strong>${escapeHtml(review.title)}</strong>
    <p>${escapeHtml(review.summary)}</p>
    <small>${escapeHtml(review.encouragement)}</small>
  `;
}

function renderCompletionSummary() {
  elements.completedSummaryList.innerHTML = state.breakdown.items
    .map(
      (item) => `
        <li><span aria-hidden="true">✓</span><strong>${escapeHtml(item.title)}</strong></li>
      `,
    )
    .join('');
  elements.nextStepsList.innerHTML = state.breakdown.nextSteps
    .map(
      (item, index) => `
        <li><span>${String(index + 1).padStart(2, '0')}</span><strong>${escapeHtml(item)}</strong></li>
      `,
    )
    .join('');
}

function showProgressToast(feedback, unlockedItem = null) {
  clearTimeout(state.toastTimer);
  elements.progressToastTitle.textContent = unlockedItem ? '新任务解锁' : feedback.title;
  elements.progressToastMessage.textContent = unlockedItem ? unlockedItem.title : feedback.message;
  elements.progressToast.hidden = false;
  elements.progressToast.classList.remove('is-visible');
  requestAnimationFrame(() => elements.progressToast.classList.add('is-visible'));
  state.toastTimer = setTimeout(() => {
    elements.progressToast.classList.remove('is-visible');
    setTimeout(() => {
      elements.progressToast.hidden = true;
    }, 220);
  }, 2200);
}

function showNextRoundLoading(nextGoal) {
  clearTimeout(state.toastTimer);
  elements.progressToastTitle.textContent = '正在准备下一轮';
  elements.progressToastMessage.textContent = nextGoal;
  elements.progressToast.hidden = false;
  elements.progressToast.classList.remove('is-visible');
  requestAnimationFrame(() => elements.progressToast.classList.add('is-visible'));
}

function renderResult() {
  elements.resultTitle.textContent = state.breakdown.goal;
  renderChecklist();
  renderEvaluation();
  renderProgress();
  renderSource();
  renderSequence();
  renderReview();
}

function updateProviderStatus() {
  elements.providerDot.classList.toggle('is-connected', state.deepseekConfigured);
  elements.providerLabel.textContent = state.deepseekConfigured ? 'DeepSeek 已连接' : '配置 DeepSeek';
  elements.settingsButton.setAttribute('aria-label', elements.providerLabel.textContent);
}

async function loadProviderStatus() {
  try {
    const response = await fetch('/api/health', { cache: 'no-store' });
    const payload = await response.json();
    state.deepseekConfigured = Boolean(payload.aiConfigured);
    state.providerSource = payload.source || null;
  } catch {
    state.deepseekConfigured = false;
    state.providerSource = null;
  } finally {
    state.configurationChecked = true;
    updateProviderStatus();
  }
}

function setLoading(isLoading) {
  elements.taskForm.setAttribute('aria-busy', String(isLoading));
  elements.taskInput.disabled = isLoading;
  elements.submitButton.disabled = isLoading;
  elements.breakdownLoader.hidden = !isLoading;
  elements.submitLabel.textContent = isLoading ? '正在拆解' : '拆成小步骤';
}

async function requestTaskBreakdown(goal, fallback) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35_000);

  try {
    const response = await fetch('/api/breakdown', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ goal }),
      signal: controller.signal,
    });
    if (!response.ok) return fallback;
    const payload = await response.json();
    return payload.breakdown || fallback;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}

async function runBreakdown(fallback, useLocal = false) {
  setLoading(true);
  try {
    const breakdownPromise = useLocal
      ? Promise.resolve(fallback)
      : requestTaskBreakdown(fallback.goal, fallback);
    const [breakdown] = await Promise.all([breakdownPromise, wait(420)]);
    state.breakdown = breakdown;
    state.completed.clear();
    state.unlockedCount = getInitialUnlockedCount(breakdown);
    state.shownStages.clear();
    state.currentFeedback = null;
    clearTimeout(state.toastTimer);
    elements.progressToast.hidden = true;
    elements.formError.textContent = '';
    elements.startView.hidden = true;
    elements.resultView.hidden = false;
    renderResult();
    elements.resultView.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } finally {
    setLoading(false);
  }
}

function openSettings({ resumeAfterConfig = false } = {}) {
  state.resumeAfterConfig = resumeAfterConfig;
  elements.localFallbackButton.hidden = !resumeAfterConfig;
  elements.removeKeyButton.hidden = state.providerSource !== 'session';
  elements.settingsStatus.textContent = state.deepseekConfigured ? '当前已连接。' : '';
  elements.settingsStatus.className = 'settings-status';
  elements.deepseekKey.value = '';
  elements.deepseekKey.type = 'password';
  elements.toggleKeyButton.textContent = '显示';
  elements.toggleKeyButton.setAttribute('aria-label', '显示 API Key');
  elements.settingsDialog.showModal();
  elements.deepseekKey.focus();
}

function closeSettings() {
  elements.settingsDialog.close();
  state.resumeAfterConfig = false;
  state.pendingFallback = null;
}

function showCelebration(review, feedback, unlockedItem = null) {
  const isComplete = feedback.key === 'complete';
  state.currentFeedback = feedback;
  elements.celebrationProgress.textContent = feedback.kicker;
  elements.celebrationTitle.textContent = feedback.title;
  elements.celebrationAction.textContent = review.completedTitle;
  elements.celebrationAnalysis.textContent = feedback.message;
  elements.celebrationAction.hidden = isComplete;
  elements.completionSummary.hidden = !isComplete;
  elements.unlockReveal.hidden = !unlockedItem || isComplete;
  elements.unlockedTaskTitle.textContent = unlockedItem?.title || '';
  elements.successMark.classList.toggle('is-complete', isComplete);

  if (isComplete) {
    renderCompletionSummary();
    elements.continueButton.textContent = '进入下一轮';
    elements.finishButton.textContent = '查看复盘';
    elements.finishButton.hidden = false;
  } else {
    elements.continueButton.textContent = feedback.key === 'closing' ? '继续最后一项' : '继续下一项';
    elements.finishButton.textContent = '今天就到这';
    elements.finishButton.hidden = false;
  }
  if (!elements.celebrationDialog.open) elements.celebrationDialog.showModal();
}

function unlockNextItem(completedIndex) {
  if (state.breakdown.sequenceMode !== 'ordered') return null;
  const nextIndex = completedIndex + 1;
  if (nextIndex >= state.breakdown.items.length || nextIndex < state.unlockedCount) return null;

  state.unlockedCount = nextIndex + 1;
  const nextItem = state.breakdown.items[nextIndex];
  const nextElement = elements.checklist.querySelector(`[data-index="${nextIndex}"]`);
  if (nextElement) {
    nextElement.classList.remove('is-locked');
    nextElement.classList.add('is-unlocking');
    nextElement.removeAttribute('aria-disabled');
    const input = nextElement.querySelector('input');
    const effort = nextElement.querySelector('.check-effort');
    if (input) input.disabled = false;
    if (effort) effort.textContent = nextItem.effort;
    setTimeout(() => nextElement.classList.remove('is-unlocking'), 700);
  }
  return nextItem;
}

function closeCelebration(destination = 'checklist') {
  elements.celebrationDialog.close();
  state.currentFeedback = null;
  if (destination === 'review') {
    elements.reviewSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const nextInput = elements.checklist.querySelector('input:not(:checked):not(:disabled)');
  if (nextInput) nextInput.focus();
  else elements.reviewSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function startNextRound() {
  const isComplete =
    state.breakdown && state.completed.size === state.breakdown.items.length;
  if (state.nextRoundLoading || !isComplete) return;
  const nextGoal = state.breakdown.nextSteps?.[0];
  if (!nextGoal) return;

  state.nextRoundLoading = true;
  state.currentFeedback = null;
  elements.resultView.setAttribute('aria-busy', 'true');
  elements.continueButton.disabled = true;
  const reviewButton = elements.reviewCard.querySelector('[data-action="next-round"]');
  if (reviewButton) reviewButton.disabled = true;
  if (elements.celebrationDialog.open) elements.celebrationDialog.close();
  showNextRoundLoading(nextGoal);

  try {
    const fallback = createTaskBreakdown(nextGoal);
    if (!state.configurationChecked) await loadProviderStatus();
    await runBreakdown(fallback, !state.deepseekConfigured);
  } catch (error) {
    showProgressToast({
      title: '下一轮暂时没有开始',
      message: error.message || '请稍后再试。',
    });
  } finally {
    state.nextRoundLoading = false;
    elements.resultView.removeAttribute('aria-busy');
    elements.continueButton.disabled = false;
    if (reviewButton?.isConnected) reviewButton.disabled = false;
  }
}

function resetApp() {
  if (elements.celebrationDialog.open) elements.celebrationDialog.close();
  state.breakdown = null;
  state.completed.clear();
  state.unlockedCount = 0;
  state.nextRoundLoading = false;
  state.shownStages.clear();
  state.currentFeedback = null;
  clearTimeout(state.toastTimer);
  elements.progressToast.hidden = true;
  elements.resultView.hidden = true;
  elements.startView.hidden = false;
  elements.taskInput.value = '';
  elements.formError.textContent = '';
  elements.startView.scrollIntoView({ behavior: 'smooth', block: 'start' });
  elements.taskInput.focus();
}

function closeDialogFromBackdrop(event, dialog, closeAction) {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  const clickedInside =
    event.clientX >= rect.left &&
    event.clientX <= rect.right &&
    event.clientY >= rect.top &&
    event.clientY <= rect.bottom;
  if (!clickedInside) closeAction();
}

elements.taskForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const fallback = createTaskBreakdown(elements.taskInput.value);
    if (!state.configurationChecked) await loadProviderStatus();
    if (!state.deepseekConfigured) {
      state.pendingFallback = fallback;
      openSettings({ resumeAfterConfig: true });
      return;
    }
    await runBreakdown(fallback);
  } catch (error) {
    elements.formError.textContent = error.message;
    elements.taskInput.focus();
  }
});

elements.settingsForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const apiKey = elements.deepseekKey.value.trim();
  if (apiKey.length < 16) {
    elements.settingsStatus.textContent = '请输入有效的 API Key。';
    elements.settingsStatus.className = 'settings-status is-error';
    elements.deepseekKey.focus();
    return;
  }

  elements.saveKeyButton.disabled = true;
  elements.deepseekKey.disabled = true;
  elements.settingsStatus.textContent = '正在验证连接…';
  elements.settingsStatus.className = 'settings-status';

  try {
    const response = await fetch('/api/settings/deepseek', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || '连接失败。');

    state.deepseekConfigured = true;
    state.providerSource = 'session';
    state.configurationChecked = true;
    updateProviderStatus();
    elements.settingsStatus.textContent = '连接成功。';
    elements.settingsStatus.className = 'settings-status is-success';
    const shouldResume = state.resumeAfterConfig;
    state.resumeAfterConfig = false;
    await wait(360);
    elements.settingsDialog.close();
    elements.deepseekKey.value = '';
    if (shouldResume && state.pendingFallback) {
      const fallback = state.pendingFallback;
      state.pendingFallback = null;
      await runBreakdown(fallback);
    }
  } catch (error) {
    elements.settingsStatus.textContent = error.message;
    elements.settingsStatus.className = 'settings-status is-error';
  } finally {
    elements.saveKeyButton.disabled = false;
    elements.deepseekKey.disabled = false;
  }
});

elements.removeKeyButton.addEventListener('click', async () => {
  elements.removeKeyButton.disabled = true;
  try {
    const response = await fetch('/api/settings/deepseek', { method: 'DELETE' });
    const payload = await response.json();
    state.deepseekConfigured = Boolean(payload.configured);
    state.providerSource = state.deepseekConfigured ? 'environment' : null;
    updateProviderStatus();
    elements.settingsStatus.textContent = state.deepseekConfigured ? '已恢复环境配置。' : '配置已移除。';
    elements.settingsStatus.className = 'settings-status is-success';
    elements.removeKeyButton.hidden = true;
  } catch {
    elements.settingsStatus.textContent = '暂时无法移除配置。';
    elements.settingsStatus.className = 'settings-status is-error';
  } finally {
    elements.removeKeyButton.disabled = false;
  }
});

elements.localFallbackButton.addEventListener('click', async () => {
  const fallback = state.pendingFallback;
  elements.settingsDialog.close();
  state.resumeAfterConfig = false;
  state.pendingFallback = null;
  if (fallback) await runBreakdown(fallback, true);
});

elements.toggleKeyButton.addEventListener('click', () => {
  const shouldShow = elements.deepseekKey.type === 'password';
  elements.deepseekKey.type = shouldShow ? 'text' : 'password';
  elements.toggleKeyButton.textContent = shouldShow ? '隐藏' : '显示';
  elements.toggleKeyButton.setAttribute('aria-label', shouldShow ? '隐藏 API Key' : '显示 API Key');
  elements.deepseekKey.focus();
});

elements.taskInput.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    elements.taskForm.requestSubmit();
  }
});

elements.checklist.addEventListener('change', (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.type !== 'checkbox') return;
  if (input.checked) state.completed.add(input.value);
  else state.completed.delete(input.value);

  input.closest('.checklist-item')?.classList.toggle('is-complete', input.checked);
  renderProgress();
  renderSource();
  renderReview();
  if (!input.checked) return;

  const completedIndex = Number(input.closest('.checklist-item')?.dataset.index);
  const unlockedItem = unlockNextItem(completedIndex);
  const completedIds = [...state.completed];
  const feedback = createProgressFeedback(state.breakdown, completedIds);
  const review = createReview(state.breakdown, completedIds);
  if (feedback.modal && !state.shownStages.has(feedback.key)) {
    state.shownStages.add(feedback.key);
    showCelebration(review, feedback, unlockedItem);
  } else {
    showProgressToast(feedback, unlockedItem);
  }
});

elements.reviewCard.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest('[data-action="next-round"]');
  if (!button) return;
  startNextRound();
});

elements.settingsButton.addEventListener('click', () => openSettings());
elements.settingsCloseButton.addEventListener('click', closeSettings);
elements.newTaskButton.addEventListener('click', resetApp);
elements.dialogCloseButton.addEventListener('click', () => closeCelebration());
elements.continueButton.addEventListener('click', () => {
  if (state.currentFeedback?.key === 'complete') {
    startNextRound();
    return;
  }
  closeCelebration('checklist');
});
elements.finishButton.addEventListener('click', () => closeCelebration('review'));

elements.settingsDialog.addEventListener('close', () => {
  if (!state.deepseekConfigured) {
    state.resumeAfterConfig = false;
    state.pendingFallback = null;
  }
});

elements.settingsDialog.addEventListener('click', (event) =>
  closeDialogFromBackdrop(event, elements.settingsDialog, closeSettings),
);
elements.celebrationDialog.addEventListener('click', (event) =>
  closeDialogFromBackdrop(event, elements.celebrationDialog, () => closeCelebration()),
);

loadProviderStatus();
