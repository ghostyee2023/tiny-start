# 开个头 · Tiny Start

[![CI](https://github.com/ghostyee2023/tiny-start/actions/workflows/ci.yml/badge.svg)](https://github.com/ghostyee2023/tiny-start/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.12-2f855a)
![DeepSeek](https://img.shields.io/badge/AI-DeepSeek-5b5bd6)

把一件迟迟没有推进的事，变成现在就能完成的第一步。

Tiny Start 是一个轻量、响应式的行动拆解工具。输入一件想推进的事情，DeepSeek 会将它拆成 3 至 5 个可直接勾选的小动作；每完成一个动作，应用会给出阶段反馈、解锁后续任务，并在全部完成后生成复盘和下一轮建议。

## 核心体验

- **一个输入框开始**：首页只保留任务输入和一个主按钮。
- **AI 动态拆解**：根据任务上下文生成动作、预计时间、顺序关系和风险判断。
- **两分钟入口**：第一步优先设计成无需继续规划、可以立即执行的物理动作。
- **按依赖解锁**：有真实先后关系时逐步解锁；彼此独立时允许自由选择。
- **阶段反馈**：第一次完成、过半、只剩一项和全部完成使用不同反馈。
- **完成复盘**：汇总已经做完的动作，提供 2 至 3 条“再进一步”建议。
- **进入下一轮**：本轮完成后，点击按钮即可将首条建议作为新目标继续拆解。
- **本地兜底**：未配置、超时或接口失败时，自动回退到本地规则。
- **移动端友好**：适配手机浏览器、安全区和触控操作。

## 行动逻辑

```text
输入目标
  ↓
识别可观察结果
  ↓
拆成 3–5 个具体动作
  ↓
判断“逐步解锁 / 自由选择”
  ↓
完成动作 → 即时反馈 → 简短复盘
  ↓
全部完成 → 总结 → 进入下一轮
```

产品借鉴了《掌控习惯》中的通用行为设计思想：让提示更清楚、让第一步更容易、让进度可见、让完成带来即时满足。应用不会复制原书长段文字、插图或案例。

## 快速开始

### 环境要求

- Node.js 20.12 或更高版本
- pnpm 10

### 安装与运行

```powershell
git clone https://github.com/ghostyee2023/tiny-start.git
Set-Location tiny-start
corepack enable
pnpm install
pnpm dev
```

打开 <http://localhost:5173/>。

## 配置 DeepSeek

### 方式一：在页面中配置

点击右上角“配置 DeepSeek”，输入 API Key 并验证。Key 只保存在当前 Node 服务的内存会话中：

- 不写入浏览器 `localStorage`。
- 不写入项目文件或数据库。
- 浏览器只保存不含 Key 的 HttpOnly 会话标识。
- 服务重启、会话过期或主动移除后需要重新配置。

### 方式二：使用环境变量

```powershell
Copy-Item .env.example .env
```

编辑 `.env`：

```dotenv
DEEPSEEK_API_KEY=your_api_key
DEEPSEEK_MODEL=deepseek-v4-flash
DEEPSEEK_BASE_URL=https://api.deepseek.com
TINY_START_SESSION_SECRET=replace-with-at-least-32-random-characters
```

`.env` 已被 Git 忽略，请勿提交真实 Key。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `pnpm dev` | 启动开发服务 |
| `pnpm test` | 运行领域与接口测试 |
| `pnpm build` | 构建生产静态资源 |
| `pnpm start` | 使用 Node 服务运行生产版本 |
| `pnpm preview` | 等同生产运行，用于本地预览 |

## 项目结构

```text
tiny-start/
├─ public/                  favicon 等公开资源
├─ src/
│  ├─ app.js               页面状态、清单、弹窗与下一轮交互
│  ├─ habit-engine.js      本地拆解、AI 数据归一化与复盘逻辑
│  └─ styles.css           响应式漫画视觉与动效
├─ tests/                  Node 内置测试
├─ index.html              页面结构
├─ server.js               静态服务、会话配置与 DeepSeek 接口
└─ vite.config.js          Vite 构建配置
```

## 服务端接口

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/health` | `GET` | 查询 AI 是否已配置 |
| `/api/settings/deepseek` | `POST` | 验证并保存当前会话的 Key |
| `/api/settings/deepseek` | `DELETE` | 移除当前会话配置 |
| `/api/breakdown` | `POST` | 生成结构化行动清单 |

服务端包含同源检查、请求体限制、频率限制、模型超时和字段归一化。上游详细错误不会直接暴露给浏览器。

## 测试与构建

```powershell
pnpm test
pnpm build
```

GitHub Actions 会在推送和 Pull Request 时自动执行安装、测试与构建。

## 部署说明

线上版本：[tiny-start-three.vercel.app](https://tiny-start-three.vercel.app)

### Vercel

项目包含 `vercel.json` 和 `api/` Serverless Functions，可直接连接 GitHub 或使用 Vercel CLI 部署：

```powershell
npx vercel --prod
```

生产环境必须配置一个至少 32 位的随机 `TINY_START_SESSION_SECRET`。用户在页面输入的 DeepSeek Key 会被加密后保存为 HttpOnly Cookie，不会写入仓库或浏览器本地存储。

### 常驻 Node.js 服务

```powershell
pnpm build
pnpm start
```

应用需要能够持续运行 Node.js 的部署环境。只托管 `dist/` 可以显示前端页面，但无法保存会话配置或调用 DeepSeek 接口。

可用环境变量：

```dotenv
PORT=5173
HOST=0.0.0.0
DEEPSEEK_API_KEY=
DEEPSEEK_MODEL=deepseek-v4-flash
DEEPSEEK_BASE_URL=https://api.deepseek.com
TINY_START_SESSION_SECRET=replace-with-at-least-32-random-characters
```

## 当前边界

- 不提供账户、云同步或长期任务历史。
- 本地 Node 服务使用内存会话；Vercel 版本使用 12 小时加密 HttpOnly Cookie。
- AI 拆解质量取决于输入清晰度和所配置模型。
- 调用 DeepSeek API 可能产生由服务提供方收取的费用。

## 致谢

产品概念受到 James Clear《Atomic Habits / 掌控习惯》中“两分钟规则”、降低行动阻力和即时反馈等思想启发。
