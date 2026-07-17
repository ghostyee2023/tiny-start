import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createProgressFeedback,
  createReview,
  createTaskBreakdown,
  getInitialUnlockedCount,
  normalizeAiBreakdown,
} from '../src/habit-engine.js';

test('学习任务会拆成五个可勾选动作', () => {
  const breakdown = createTaskBreakdown('准备下个月的英语面试');

  assert.equal(breakdown.type, 'learning');
  assert.equal(breakdown.items.length, 5);
  assert.match(breakdown.items[2].title, /两分钟/);
});

test('写作任务优先消除空白文档阻力', () => {
  const breakdown = createTaskBreakdown('把客户方案第一版写出来');

  assert.equal(breakdown.type, 'writing');
  assert.match(breakdown.items[0].title, /打开文档/);
  assert.match(breakdown.summary, /第一句话/);
});

test('家庭场景会先缩小到一个流程环节', () => {
  const breakdown = createTaskBreakdown('整理孩子每天的睡前流程');

  assert.equal(breakdown.type, 'family');
  assert.match(breakdown.items[0].title, /一个最混乱的环节/);
});

test('完成任意一项就生成复盘和鼓励', () => {
  const breakdown = createTaskBreakdown('开始准备作品集');
  const review = createReview(breakdown, [breakdown.items[0].id]);

  assert.match(review.title, /已经足够/);
  assert.equal(review.completedTitle, breakdown.items[0].title);
  assert.ok(review.encouragement.length > 10);
});

test('复盘指向用户刚刚完成的动作，而不是清单中的固定顺序', () => {
  const breakdown = createTaskBreakdown('把客户方案第一版写出来');
  const first = breakdown.items[0];
  const last = breakdown.items[4];
  const review = createReview(breakdown, [last.id, first.id]);

  assert.equal(review.completedTitle, first.title);
});

test('空输入不会生成清单', () => {
  assert.throws(() => createTaskBreakdown(' '), /具体想推进/);
});

test('AI 结果会被整理成前端可直接使用的数据结构', () => {
  const breakdown = normalizeAiBreakdown(
    {
      typeLabel: '方案写作',
      summary: '先确定交付边界，再写出一个粗糙开头。',
      difficulty: '偏高',
      clarity: '需少量假设',
      todayStandard: '写出标题和三个要点',
      risk: '继续查资料而不进入文档。',
      sequenceMode: 'ordered',
      sequenceReason: '先打开文档并形成结构，才能继续正文。',
      nextSteps: ['补出第一段正文', '为核心观点补一个证据', '列出下一轮修改清单'],
      items: [
        { title: '打开方案文档', note: '定位到正文第一页。', analysis: '消除寻找入口的阻力。', effort: '1 分钟' },
        { title: '写一个临时标题', note: '只表达本次方案主题。', analysis: '给空白页面一个方向。', effort: '1 分钟' },
        { title: '列出三个要点', note: '每个要点只写一个短句。', analysis: '把脑内信息变成结构。', effort: '3 分钟' },
      ],
    },
    '把客户方案第一版写出来',
    'test-model',
  );

  assert.equal(breakdown.source, 'ai');
  assert.equal(breakdown.items.length, 3);
  assert.equal(breakdown.items[0].id, 'ai-1');
  assert.equal(breakdown.model, 'test-model');
  assert.equal(breakdown.nextSteps.length, 3);
  assert.equal(breakdown.sequenceMode, 'ordered');
});

test('AI 少于三个有效动作时拒绝结果', () => {
  assert.throws(
    () => normalizeAiBreakdown({ items: [{ title: '打开文档' }] }, '开始写方案'),
    /动作数量不足/,
  );
});

test('进度反馈按开头、过半、收尾和完成分阶段', () => {
  const breakdown = createTaskBreakdown('准备下个月的英语面试');
  const ids = breakdown.items.map((item) => item.id);

  assert.equal(createProgressFeedback(breakdown, [ids[0]]).key, 'start');
  assert.equal(createProgressFeedback(breakdown, ids.slice(0, 2)).key, 'moving');
  assert.equal(createProgressFeedback(breakdown, ids.slice(0, 3)).key, 'half');
  assert.equal(createProgressFeedback(breakdown, ids.slice(0, 4)).key, 'closing');
  assert.equal(createProgressFeedback(breakdown, ids).key, 'complete');
});

test('只有存在依赖的任务才逐步解锁', () => {
  const writing = createTaskBreakdown('把客户方案第一版写出来');
  const organizing = createTaskBreakdown('整理书桌上的文件');

  assert.equal(writing.sequenceMode, 'ordered');
  assert.equal(getInitialUnlockedCount(writing), 1);
  assert.equal(organizing.sequenceMode, 'flexible');
  assert.equal(getInitialUnlockedCount(organizing), organizing.items.length);
});
