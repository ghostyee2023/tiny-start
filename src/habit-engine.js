const taskPatterns = [
  { type: 'family', pattern: /孩子|家庭|睡前|晨间|出门|陪伴/ },
  { type: 'learning', pattern: /英语|单词|外语|语言|学习|课程|考证|复习|备考|读书|阅读/ },
  { type: 'writing', pattern: /写作|文章|文案|方案|报告|汇报|日记|复盘|作品集|简历/ },
  { type: 'movement', pattern: /运动|跑步|健身|瑜伽|锻炼|拉伸/ },
  { type: 'organizing', pattern: /整理|收纳|家务|打扫|清理/ },
];

const templates = {
  learning: {
    label: '学习型任务',
    summary: '这类事情常卡在“总量很大、入口不清楚”。先找到材料和一个知识点，比安排完整学习计划更有效。',
    difficulty: '中等',
    risk: '容易把准备当成学习，或一开始就要求自己学很久。',
    items: [
      ['把要用的材料打开', '只打开书、课程或文档，不要求马上学完。', '消除寻找入口的阻力。', '1 分钟'],
      ['选出一个最小知识点', '只选一页、一道题或一个小节。', '把模糊的“学习”变成明确对象。', '1 分钟'],
      ['专注两分钟', '只看、听或练两分钟，到点可以停。', '跨过最难的启动门槛。', '2 分钟'],
      ['用一句话说出刚学到的内容', '不用完整，只说出你记住的一个点。', '让输入留下可见结果。', '1 分钟'],
      ['把下次入口留在眼前', '停在明确的位置，写下下次从哪里继续。', '减少下一次重新启动的成本。', '1 分钟'],
    ],
  },
  writing: {
    label: '输出型任务',
    summary: '这类事情常卡在“脑子里有很多，但第一句话写不出来”。先形成粗糙骨架，再考虑质量。',
    difficulty: '偏高',
    risk: '容易在动笔前反复构思、查资料和修改。',
    items: [
      ['打开文档，先写一个临时标题', '标题可以很差，它只负责给页面一个方向。', '把空白页面变成已经开始的页面。', '1 分钟'],
      ['写下这份内容要回答的问题', '只写一个问题，不急着写答案。', '确定本次输出的边界。', '1 分钟'],
      ['列出三个要点', '用短语即可，不要求句子完整。', '把脑内信息变成可处理的结构。', '2 分钟'],
      ['写第一句话', '从最容易说清的一点开始。', '让任务从规划进入真实产出。', '2 分钟'],
      ['留一句“下一步写什么”', '关闭文档前写下后续入口。', '避免下次重新回忆上下文。', '1 分钟'],
    ],
  },
  movement: {
    label: '身体行动',
    summary: '这类事情通常不是不知道怎么做，而是换状态的成本太高。第一步应该是进入场地和姿势。',
    difficulty: '中等',
    risk: '容易把一次完整训练当作最低标准。',
    items: [
      ['换上运动需要的衣服或鞋', '只换装备，暂时不要求完成训练。', '用环境动作切换身体状态。', '2 分钟'],
      ['站到准备开始的位置', '走到空地、楼下或器械旁边。', '减少“要不要开始”的选择。', '1 分钟'],
      ['活动身体两分钟', '做最熟悉的热身或拉伸。', '用极低门槛完成首次启动。', '2 分钟'],
      ['完成一组最简单的动作', '选择你完全能做到的一组。', '获得一次清楚的完成反馈。', '2 分钟'],
      ['把装备放到下次容易拿到的地方', '不要收得太深。', '为下一次行动降低阻力。', '1 分钟'],
    ],
  },
  organizing: {
    label: '整理型任务',
    summary: '这类事情常因为范围不断扩大而迟迟不开始。只处理一个小区域和一件物品。',
    difficulty: '较低',
    risk: '容易从一个抽屉扩展成整个房间。',
    items: [
      ['圈定一个手掌大小的范围', '只选桌面一角、一个抽屉或一个袋子。', '阻止任务范围继续膨胀。', '1 分钟'],
      ['拿起第一件物品', '不要先分类全部东西。', '让整理从观察进入动作。', '少于 1 分钟'],
      ['决定它留下、移动还是丢弃', '只做一个明确决定。', '消除悬而未决的状态。', '1 分钟'],
      ['把它放到固定位置', '位置不必完美，但要明确。', '让环境出现一次可见改善。', '1 分钟'],
      ['看一眼结果，然后决定是否继续', '今天停在这里也算完成。', '用小成果代替“必须全部整理完”。', '少于 1 分钟'],
    ],
  },
  family: {
    label: '家庭流程',
    summary: '家庭任务常卡在步骤只存在于一个人的脑子里。先把流程变得可见，再减少重复提醒。',
    difficulty: '偏高',
    risk: '容易一次调整太多步骤，或把流程问题理解成态度问题。',
    items: [
      ['只选一个最混乱的环节', '例如起床、出门或睡前，不同时改全部流程。', '把问题缩小到一个可观察场景。', '1 分钟'],
      ['把这个环节写成三个动作', '每个动作尽量具体。', '让流程不再只靠口头提醒。', '2 分钟'],
      ['提前放好第一步需要的东西', '只准备第一步。', '降低家庭成员开始行动的阻力。', '2 分钟'],
      ['今天只提示第一步', '先观察流程如何自然展开。', '减少一次抛出太多指令。', '1 分钟'],
      ['记录最容易卡住的位置', '不评价人，只记录发生了什么。', '给下一次调整留下真实依据。', '1 分钟'],
    ],
  },
  general: {
    label: '一般任务',
    summary: '这件事目前更像一个目标，还不是可以直接执行的动作。清单会先帮你确定边界和第一步。',
    difficulty: '中等',
    risk: '容易同时考虑太多结果，导致一直停留在计划阶段。',
    items: [
      ['写下“做到什么就算有进展”', '只定义今天能看见的结果。', '把抽象目标变成可判断的标准。', '1 分钟'],
      ['找出最先发生的一个动作', '不要列完整流程。', '把注意力从结果移到开始。', '1 分钟'],
      ['准备第一步唯一需要的东西', '只准备一个文件、工具或位置。', '减少开始前的选择和寻找。', '2 分钟'],
      ['实际做两分钟', '两分钟后可以停。', '完成从“想做”到“已经做”的转换。', '2 分钟'],
      ['写下下一次从哪里继续', '留一句足够明确的提示。', '让下一次不用重新理解任务。', '1 分钟'],
    ],
  },
};

const nextStepsByType = {
  learning: ['选出下一个最小知识点', '做一次不看答案的简单应用', '把下次学习入口留在眼前'],
  writing: ['补出下一段粗稿', '为一个要点补充证据', '列出下一轮修改清单'],
  movement: ['再完成一组轻量动作', '记录身体最舒服的动作', '把下次运动入口提前放好'],
  organizing: ['再圈定一个同样大小的区域', '给留下的物品确定固定位置', '拍下整理后的状态作为参照'],
  family: ['观察一次真实流程', '只调整最容易卡住的一步', '把新流程写成一张简短提示'],
  general: ['把成果推进到下一个可见状态', '记录本轮最顺手的一步', '为下一次留下明确入口'],
};

const sequenceByType = {
  learning: ['ordered', '前一步为下一步提供材料或明确入口。'],
  writing: ['ordered', '先形成结构，再进入正文，步骤存在依赖。'],
  movement: ['ordered', '先进入场地和姿势，再逐步增加动作。'],
  organizing: ['flexible', '这些小区域可以按当下最顺手的顺序处理。'],
  family: ['ordered', '先观察和缩小范围，再调整具体流程。'],
  general: ['ordered', '先确定边界和入口，再进入真实行动。'],
};

function compact(value, maxLength = 120) {
  const normalized = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength - 1)}…` : normalized;
}

function detectTaskType(goal) {
  return taskPatterns.find((item) => item.pattern.test(goal))?.type ?? 'general';
}

export function createTaskBreakdown(rawGoal) {
  const goal = compact(rawGoal);
  if (goal.length < 2) throw new Error('请写下一件具体想推进的事。');

  const type = detectTaskType(goal);
  const template = templates[type];
  const [sequenceMode, sequenceReason] = sequenceByType[type];
  const items = template.items.map(([title, note, analysis, effort], index) => ({
    id: `${type}-${index + 1}`,
    title,
    note,
    analysis,
    effort,
  }));

  return {
    goal,
    type,
    source: 'local',
    typeLabel: template.label,
    sequenceMode,
    sequenceReason,
    summary: template.summary,
    evaluation: [
      { label: '启动难度', value: template.difficulty, note: '评估的是开始这件事的阻力，不是任务本身的价值。' },
      { label: '当前清晰度', value: '已拆到动作', note: '每一项都有明确动作和完成边界。' },
      { label: '今天的标准', value: '完成 1 项', note: '先获得一次行动证据，再决定是否继续。' },
      { label: '主要风险', value: template.risk, note: '复盘时优先观察这一点。' },
    ],
    items,
    nextSteps: nextStepsByType[type],
  };
}

function cleanField(value, fallback, maxLength) {
  const cleaned = compact(value, maxLength);
  return cleaned || fallback;
}

export function normalizeAiBreakdown(raw, rawGoal, model = '') {
  const goal = compact(rawGoal);
  if (goal.length < 2) throw new Error('请写下一件具体想推进的事。');

  const items = Array.isArray(raw?.items)
    ? raw.items
        .slice(0, 5)
        .map((item, index) => ({
          id: `ai-${index + 1}`,
          title: cleanField(item?.title, '', 32),
          note: cleanField(item?.note, '完成这个具体动作。', 60),
          analysis: cleanField(item?.analysis, '减少下一步的启动阻力。', 60),
          effort: cleanField(item?.effort, '2 分钟', 12),
        }))
        .filter((item) => item.title)
    : [];

  if (items.length < 3) throw new Error('AI 返回的动作数量不足。');

  const nextSteps = Array.isArray(raw?.nextSteps)
    ? raw.nextSteps
        .slice(0, 3)
        .map((item) => cleanField(item, '', 40))
        .filter(Boolean)
    : [];
  const sequenceMode = raw?.sequenceMode === 'flexible' ? 'flexible' : 'ordered';

  return {
    goal,
    type: 'ai',
    source: 'ai',
    model: cleanField(model, '', 40),
    typeLabel: cleanField(raw?.typeLabel, '具体任务', 12),
    sequenceMode,
    sequenceReason: cleanField(
      raw?.sequenceReason,
      sequenceMode === 'ordered' ? '前一步会为下一步创造明确入口。' : '这些动作可以按当下状态自由选择。',
      60,
    ),
    summary: cleanField(raw?.summary, '先完成一个最小动作，再决定是否继续。', 100),
    evaluation: [
      { label: '启动难度', value: cleanField(raw?.difficulty, '中等', 8) },
      { label: '当前清晰度', value: cleanField(raw?.clarity, '需少量假设', 12) },
      { label: '今天的标准', value: cleanField(raw?.todayStandard, '完成第 1 项', 24) },
      { label: '主要风险', value: cleanField(raw?.risk, '一开始就要求全部完成。', 60) },
    ],
    items,
    nextSteps:
      nextSteps.length >= 2
        ? nextSteps
        : ['把成果推进到下一个可见状态', '记录本轮最顺手的一步', '为下一次留下明确入口'],
  };
}

export function getInitialUnlockedCount(breakdown) {
  return breakdown.sequenceMode === 'flexible' ? breakdown.items.length : Math.min(1, breakdown.items.length);
}

export function createProgressFeedback(breakdown, completedIds = []) {
  const count = completedIds.length;
  const total = breakdown.items.length;
  if (!count || !total) return null;

  if (count === total) {
    return {
      key: 'complete',
      kicker: `${total} 项全部完成`,
      title: '这一轮完成了。',
      message: '你已经把这次拆出的动作全部做完，可以看看自己完成了什么，再决定要不要继续一小步。',
      modal: true,
    };
  }

  if (count === 1) {
    return {
      key: 'start',
      kicker: '从 0 到 1',
      title: '开个头了。',
      message: '最难的部分已经过去：这件事不再是零进度。',
      modal: true,
    };
  }

  if (count === total - 1) {
    return {
      key: 'closing',
      kicker: '还剩 1 项',
      title: '快收尾了。',
      message: '只剩最后一个动作。现在完成很好，留给下一次也可以。',
      modal: true,
    };
  }

  if (count / total >= 0.5) {
    return {
      key: 'half',
      kicker: `${count} / ${total}`,
      title: '已经过半。',
      message: '节奏已经建立，后面的动作会比开头更轻。',
      modal: true,
    };
  }

  return {
    key: 'moving',
    kicker: `${count} / ${total}`,
    title: '又推进了一步。',
    message: '保持现在这个粒度就好。',
    modal: false,
  };
}

export function createReview(breakdown, completedIds = []) {
  const completed = completedIds
    .map((id) => breakdown.items.find((item) => item.id === id))
    .filter(Boolean);
  if (!completed.length) return null;

  const latest = completed[completed.length - 1];
  const count = completed.length;
  const encouragements = [
    '今天最重要的变化已经发生：这件事不再是零进度。',
    '不用用一次完成证明自己。稳定的开始，比偶尔的冲刺更有价值。',
    '你已经给下一步留下了证据。现在停下，也是一种清楚的完成。',
  ];

  return {
    title: count === 1 ? '你完成了第一项，已经足够。' : `你已经完成 ${count} 项。`,
    completedTitle: latest.title,
    analysis: latest.analysis,
    summary:
      count === 1
        ? '这次复盘的重点不是完成量，而是你找到了一个愿意执行的入口。'
        : `你连续完成了 ${count} 个小动作，说明清单的粒度适合当前状态。`,
    next: count === breakdown.items.length ? '这轮清单已经完成。先休息，再决定是否生成下一件事。' : '如果还有精力，可以顺手做下一项；如果没有，今天就在这里收尾。',
    encouragement: encouragements[(count - 1) % encouragements.length],
  };
}
