# 回声镇 · Echo Town

**如果一位证人接到不同的电话，他还会说出同样的话吗？**

1932 年，海港小镇停电五分钟。电灯亮起时，博物馆里的机械夜莺已经不见了。你可以搜查现场，询问五位居民，拿着相互矛盾的证词请他们解释。时间往前走，居民也会移动、碰面，把从别人那里听来的消息继续传下去。

[**直接试玩**](https://bryantzjq.github.io/echo-town/)　·　[下载离线版和本机版](https://github.com/BryantZJQ/echo-town/releases/latest)　·　[English](README.en.md)　·　[一次真实模型调用记录](assets/example-trace.json)

[![回声镇雾夜地图，点击进入试玩](assets/showcase/town.jpg)](https://bryantzjq.github.io/echo-town/)

> 试玩页使用本地决策，完整案件无需注册或密钥。上图是本机接入 DeepSeek 时的界面。点击右上角「智能体观察室」可以复现对照实验，也可以查看有明确标记的 DeepSeek 实录。

## 第一分钟可以做什么

1. **试一次调查。** 点地图上「回声博物馆」的地名搜查空展柜。再点林见秋的头像，点「出示」，选中刚找到的物证并发送。回到手账，看看她愿意确认什么。
2. **试一次记忆隔离。** 告诉一位居民「我叫阿鸣」。分别问这位居民和另一位居民「你还记得我的名字吗？」。观察室的「独立记忆」会标出称呼的来源。
3. **试一次干预。** 打开「智能体观察室 → 对照实验」。两条时间线里，信使都给守塔人打电话，区别只在于是否透露消息。保持提问不变，把信任调为 0，再看哪一条证词还能解锁。

![同一条消息在两个世界里的影响](assets/showcase/experiment.jpg)

## 模型在哪些地方做决定

| 场景 | DeepSeek 参与的部分 | 引擎负责的部分 |
| --- | --- | --- |
| 自由问话 | 理解问题，从当下可用的行动里选择回应，生成语气或闲谈 | 按已出示物证、听闻、信任和问题判定哪些证词可以说 |
| 居民通话 | 发起人决定打给谁、透露什么，接听人用独立上下文回应 | 限制可传消息和联系人，标记来源、传播次数与重复消息 |
| 居民碰面 | 无模型调用 | 每十分钟模拟出行，按关系、当前目标与已知信息选地点，碰面时有条件交换记忆 |
| 证据与结案 | 无模型调用 | 核验已持有的三件不同证据，对照人物、去向与动机，十条线索可解锁额外尾声 |

五名居民共享同一个模型服务，各自拥有独立的记忆、目标、情绪、关系和交谈记录。当前只有一个手写案件。模型的措辞和通话决定可以变化，关键事实、证词文本与结案规则固定。没有后台轮询模型的任务。

<details>
<summary>展开查看问话、通话、追踪与手机界面</summary>

![一次问话](assets/showcase/interview.jpg)
![一次居民通话](assets/showcase/conversation.jpg)
![追踪一次问话的记忆、候选动作与耗时](assets/showcase/trace.jpg)
<img src="assets/showcase/mobile.jpg" width="300" alt="手机竖屏地图">

</details>

## 运行

| 方式 | 需要准备什么 | 存档在哪里 |
| --- | --- | --- |
| [网页](https://bryantzjq.github.io/echo-town/) | 现代浏览器 | 当前站点的浏览器存储 |
| [单文件](https://github.com/BryantZJQ/echo-town/releases/latest/download/EchoTown.html) | 下载后用浏览器打开，资源均已嵌入 | 当前浏览器的本地存储，受文件路径与浏览器策略影响 |
| [本机版压缩包](https://github.com/BryantZJQ/echo-town/releases/latest/download/EchoTown-local.zip) | Node.js 22.13+，完整解压后运行 `start.cmd` 或 `node dist/server.mjs` | 本机 SQLite，调查笔记保存在浏览器 |
| 源码 | Node.js 22.13+、npm | 与本机版一致 |

从源码运行时执行以下命令。

```sh
git clone https://github.com/BryantZJQ/echo-town.git
cd echo-town
npm ci
npm run build
npm start
```

打开 [http://127.0.0.1:4317/](http://127.0.0.1:4317/)。Windows 也可以双击 `start.cmd`，首次缺少构建产物时会安装依赖并编译。修改源码后请重新运行 `npm run build`。Node.js 22 可能显示内置 SQLite 的实验性功能提示。

### 可选的 DeepSeek 实时对话

在启动服务前设置环境变量 `DEEPSEEK_API_KEY`，或复制 [配置样例](.env.example) 为根目录的 `.env` 并在本机填写。默认使用 `deepseek-flash`，也可配置 `deepseek-v4-pro`。已有环境变量优先。没有密钥时自动使用本地决策。已配置密钥也可在设置中切回本地模式，或用 `npm start -- --offline` 启动。

- 密钥只由本地 Node 服务读取。公开网页和单文件没有模型服务端。请勿在前端、问题、截图或仓库中粘贴密钥。
- 实时问话会发送当前问题、该居民最近三轮交谈、召回的记忆标题、角色信息与候选摘要。通话只传角色的情境、听闻、候选消息和刚刚的来电。不要在对话里输入敏感信息。笔记不发送给模型。
- 一次询问最多请求一次模型，一通电话最多两次，按服务商用量计费。默认每分钟最多预留 20 次请求。模型不可用、超时或选项无效时改用规则回应。格式或内容校验无法保证所有自由措辞都正确。
- 服务只监听本机。默认数据文件为 `.data/town.sqlite`，可用 `ECHO_DATA_DIR` 指定目录，用 `PORT` 改端口。浏览器保存存档标识，清理浏览器数据会丢失关联。它是单机应用，请勿直接暴露到公网。

## 从一个问题追到证词

```mermaid
flowchart LR
  A[搜查或询问] --> B[校验存档版本和已持有物证]
  B --> C[只检索当前居民的记忆]
  C --> D[生成允许的行动]
  D --> E[DeepSeek 或本地策略]
  E --> F[校验行动和措辞]
  F --> G[登记证词与事件]
  G --> H[推进时钟和居民关系]
  H --> I[返回可见状态与追踪记录]
```

- [游戏状态与行动](engine/game.ts) 在副本上计算一个回合。每次搜查、交谈或通话推进五分钟，推理失败后可以继续调查。
- [居民系统](engine/residents.ts) 在碰面前拍下各自的记忆快照，防止消息同一时刻一路传遍全镇。每条听闻最多转述两次，接收者保留来源和时间。私聊原文不属于可转述事实。
- [对话逻辑](engine/dialogue.ts) 按物证匹配、关键词、消息来源与时间选择至多三条记忆。[模型适配器](server/deepseek.ts) 接收有限的选项并要求结构化 JSON。角色不能通过模型输出直接写入证据。
- [通话](engine/telephone.ts) 串行执行两个角色的决定。[对照实验](engine/experiment.ts) 复制同一初始世界，使用固定的本地策略改变一次信息传递，随后调用游戏中的同一套问话逻辑。实验不会访问玩家存档，也不返回未解锁的证词正文。
- [HTTP 服务](server/http.ts) 与 [存档](server/store.ts) 用存档级互斥、版本比较和最近一次请求回放处理重复提交。相同请求重试可复用最近一次结果，旧版本返回 409。它无法消除进程在模型返回后、事务写入前崩溃造成的重复计费风险。
- [客户端](src/client.ts) 根据构建模式调用本机 API 或直接运行同一套规则。公开静态版包含完整剧本，阅读源码可以看到答案。观察室展示的是应用记录的输入摘要、选择、判定、耗时与用量。

## 复验

```sh
npm run check
npm run e2e
npm run format:check
```

`npm run check` 执行类型检查、打包、程序测试和离线评测。浏览器测试使用独立存档并强制关闭模型。Windows 默认使用已安装的 Chrome，其他平台先运行 `npx playwright install chromium`。也可以用 `PLAYWRIGHT_CHANNEL` 指定已安装的浏览器通道。

| 验证 | 本版本结果与边界 |
| --- | --- |
| [程序测试](tests) | 30 项，覆盖知识边界、传闻与信任、故障回退、并发、重试、跨进程存档恢复等 |
| [浏览器测试](tests/adventure.e2e.ts) | 10 个场景，包括服务版与单文件通关、错误推理后重试、完整尾声、手机界面、多标签页和实录回放 |
| [离线评测](scripts/evaluate.ts) | 遍历五个地点的 120 种搜查顺序，其后用固定取证路线通关。校验 120 组证据与 100 种人物、地点和动机组合，共 12,000 个判定 |
| [隔离检查](scripts/evaluate.ts) | 用受控模型替身检查 20 个有方向的居民对，验证上下文隔离和越界选项拒绝。另推进 750 个模拟时钟刻度检查传播限制 |

以上是规则与工程回归结果。真实模型的表现需要另外验证。已配置密钥时，`npm run live` 会在独立内存存档中发起两次问话和一通电话，共四次模型请求。

[这次浏览器实录](assets/example-trace.json) 中四次请求合计 2,073 Token，记录了问题、回答、耗时和可见选项，供检查模型与规则如何配合。单次样本不能代表平均延迟或任务成功率。

## 素材

故事和角色为本项目原创。场景、人物及物证使用 OpenAI 内置图像生成工具制作，保留了[提示词](assets/prompts.txt)和 [PNG 原画](assets/original)。`npm run encode` 可用浏览器重新生成 WebP 发布资源，常规构建无需此步骤。海浪环境音由 Web Audio 合成，默认关闭。

标题字体 Harbor Title SC 是 Noto Serif SC 的项目字形子集，遵循 [SIL OFL 1.1](assets/OFL.txt)。界面采用 React 与 Lucide。第三方组件声明见 [THIRD_PARTY.txt](assets/THIRD_PARTY.txt)。
