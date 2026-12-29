# dsh-plugin-workspace-organizer

[English](README.md) | 简体中文

给 DeepSeek Harness（DSH）侧边栏的工作区列表加上**虚拟分类**、**置顶**、拖拽排序、搜索和会话状态指示，并在设置页提供**总览与分类编辑**的本地插件。

分类、置顶、排序、归属以及各分区的收起/展开状态只保存在插件自己的状态文件里，**按 DSH profile 隔离**。插件**不会移动任何真实工作区目录，也不会改写 DSH 的工作区注册表**。

## 功能

### 侧边栏工作区列表

- **自建工作区浏览器**：以插件自己的浏览器替换默认的 `sidebar.workspaces` 区域（单槽位阴影注册，优先级 `-1`）。
- **分类**：可在标题栏按钮、列表底部的「＋ 新建分类」或设置页创建分类。每个工作区至多属于一个分类，未归类的进入「未分类」；分类可重命名、删除、上移/下移，或拖动分类手柄重排。「已置顶」「未分类」「其他会话」为保留分区名。
- **置顶**：顶部「已置顶」区域。置顶的工作区只显示在置顶区，取消置顶后回到原分类（置顶期间保留其分类归属）。置顶区内可拖拽排序。
- **拖拽**：把工作区拖到某个分类 / 未分类 / 已置顶区，或拖到另一个工作区行的上半/下半以插入到该位置；拖动分类手柄可重排分类。
- **右键菜单 / 「⋯」菜单**：工作区支持新建会话、重命名、置顶/取消置顶、移动到分类、删除；会话支持打开、置顶/取消置顶、归档/取消归档。
- **搜索**：标题栏搜索按钮或 `Ctrl+K`（macOS 为 `Cmd+K`）调用 DSH 的会话搜索流（`searchStream`）；宿主未提供或调用失败时回退为按会话标题本地过滤，并在结果上方说明。搜索栏内可切换是否显示已归档会话。
- **快捷键**：`Ctrl+K` / `Cmd+K` 打开搜索；`Ctrl+O` / `Cmd+O` 添加工作区。
- **其他会话**：不属于任何工作区的会话收在可折叠的「其他会话」分区里。
- **记住折叠状态**：「已置顶」「未分类」「其他会话」和每个分类分区的收起/展开状态随整理数据一起保存，重启 DSH 后保持你退出前的样子。新建分类默认展开；删除分类时一并清理该分类的折叠记录。
- **字体**：工作区行标题为 14px / 20px，与左下角账户名称（14px）一致；下属会话标题为 13px，并相对工作区名称缩进；工作区行无论收起还是展开都保留小文件夹图标。
- **会话状态点**（每行会话标题前的圆点）：
  - **正在工作**：蓝点缓慢变成空心蓝圈再变回蓝点（3 秒循环）。
  - **需要处理**（审批、计划确认或提问）：缓慢闪烁的黄色圆点（2.4 秒）。
  - **已完成且未读**：静止的绿色圆点；**失败且未读**：静止的红色圆点。
  - 空闲或已读会话不显示圆点；已归档会话不加标记。状态点带无障碍标签，并遵循 `prefers-reduced-motion`。
- **中文 / English**：跟随 DSH 当前语言（`ctx.locale` 命名空间 `workspaceOrganizer`）。
- **壁纸引擎兼容**：只使用 DSH 主题令牌（`--dsw-*`）和半透明表面；不写不透明底色、不覆盖全局样式，也不改动 `[data-slot="sidebar"]` 元素和壁纸引擎插件注入的玻璃样式。菜单和对话框使用主题的菜单表面令牌与 `--dsw-menu-backdrop-filter`。除文档化的 `sidebar.workspaces` 槽位外，不与其他插件共享 DOM 或 CSS 选择器。

### 设置页「工作区整理」

注册在 `settings.section`（id `workspace-organizer`，order 30）并带导航图标，显示在设置页（以及插件页中本插件的条目旁）：

- **总览**：工作区、分类、已置顶、未分类的数量；各分区分布条；宿主提供会话状态时的会话状态统计（正在工作 / 需要处理 / 已完成未读 / 失败）；以及按与侧边栏相同方式分组的工作区清单。
- **编辑分类**：新建分类（去空白、40 字符上限、保留名与重名校验）、重命名、上移/下移、经确认后删除（该分类下的工作区移至「未分类」，不会删除任何工作区、文件夹或会话）。每个工作区可在下拉框中移到某个分类（或移回「未分类」），也可在同一行置顶/取消置顶。选择分类与侧边栏的「移到分类」含义一致：工作区移到那里；若它原先已置顶，会同时取消置顶（操作反馈会说明）。仅在置顶/取消置顶时保留其分类归属。改动与侧边栏实时共享，并通过同一个 store 保存。

## 兼容性

- 目标宿主：DeepSeek Harness `0.4.0-rc.1`（`engines.dsh: >=0.4.0-rc.1`）；其他宿主版本未测试。
- 仅使用 DSH 已加载的内置客户端包：`@deepseek-ai/dsh-client-runtime`、`@deepseek-ai/dsh-client-locale`、`@deepseek-ai/dsh-client-ui-slots`、`@deepseek-ai/dsh-client-ui-sidebar`、`@deepseek-ai/dsh-client-ui-workspace`、`@deepseek-ai/dsh-api-session-controller`、`@deepseek-ai/dsh-api-workspace-controller`。
- 无第三方 npm 依赖、无构建步骤；`index.js`（宿主，ESM）与 `client.js`（浏览器模块）直接加载。

## 安装

包目录为 `dsh-plugin-workspace-organizer`。

- 用 DSH 的插件管理把它作为本地 bundle 安装（`plugin_manager` → `install_bundle`，传入本目录的绝对路径），未自动启用时再启用。
- 宿主入口 `index.js` 导出 `inject = ['webServer']` 与 `apply(ctx)`，通过 `cordis.patch.yml` 以 id `workspace-organizer` 挂载。客户端入口 `client.js` 作为 `./client` 导出，模块的服务注入为 `['slots', 'locale', 'sessions', 'workspaces', 'uiWorkspace']`。
- 更新或卸载都会保留状态文件；在插件管理中停用即可回到内置工作区浏览器。若页面没有自动接收改动，刷新 DSH 页面。
- 安装后打开「设置 → 工作区整理」查看总览与分类编辑，侧边栏的工作区列表照常使用。

## 数据与隐私

- 状态**按 DSH profile** 保存在 `<profileDir>/.dsh-workspace-organizer/state.json`。`profileDir` 依次取 `DSH_PROFILE_DIR`、`ctx.baseDir`（绝对路径时）、`$DSH_HOME/profiles/$DSH_PROFILE`，最后回退到 `~/.dsh/profiles/desktop`，因此 `web` 与 `desktop` profile 的数据互不影响。
- 状态结构：`{ version: 1, categories: [{ id, name }], assignments: { [workspaceId]: categoryId }, pinnedWorkspaceIds: [...], order: { [sectionKey]: [...] }, collapsedSections: [sectionKey, ...] }`。`sectionKey` 为分类 id 或 `__uncategorized__`；置顶区顺序由 `pinnedWorkspaceIds` 表达；`collapsedSections` 记录处于收起状态的分区（分类 id，或 `__pinned__`、`__uncategorized__`、`__other__`），缺省视为空数组（全部展开）。
- 写入是原子的（同目录临时文件再 `rename`），并经队列串行化。插件每次写入都携带所基于的修订号和严格递增的写入序号（stamp）；宿主只在序号比已存序号新时才应用。因此迟到的旧请求或其他标签页的旧状态无法覆盖更新的数据。损坏的状态文件在首次成功写入前会保留为 `state.corrupt-<时间戳>.json`，不会被静默删除。
- 若状态读取失败（HTTP 错误、网络错误或响应格式异常），侧边栏列表与设置页都会保持**只读**并显示明确的错误和「重试」按钮；插件不会把整理数据伪装成空的可编辑状态，避免第一次修改就覆盖已存数据。
- 删除工作区或分类只移除插件状态里对应的 id / 归属记录；真实目录与 DSH 会话数据不会被动到。重命名、删除工作区、创建或归档会话调用的是 DSH 官方客户端 API，与内置浏览器一致。
- 插件唯一的网络请求是同源 `fetch` 到自己的 `/api/workspace-organizer/state` 路由，沿用 DSH Web 的常规认证。

## 接口

- `GET /api/workspace-organizer/state` → `200 { ok: true, state, exists, corrupt, writeStamp }`（文件不存在时 `exists: false`、`writeStamp: 0` 并返回空状态；文件损坏时返回空状态且 `corrupt: true`）。`writeStamp` 是当前存储状态的序号，未带序号的旧文件为 `0`。
- `PUT /api/workspace-organizer/state`，请求体为 `state`、`{ "state": ... }` 或 `{ "state": ..., "stamp": 123 }` → `200 { ok: true, state, applied, writeStamp }`。带合法正安全整数 `stamp` 时，只有严格大于已存序号才会应用；否则仍返回 `200`，`applied: false` 并附带当前存储状态。插件自己的客户端始终带序号；不带序号的旧式写入仍然接受且保持已存序号不变。错误：`400 invalid-state`、`400 invalid-stamp`、`400 invalid-json`、`413 payload-too-large`、`405 method-not-allowed`（带 `Allow: GET, PUT`）、`404 not-found`。默认要求认证（浏览器同源请求会自动携带凭据）。
- 请求体上限 256 KB；分类名去空白后截断到 40 个字符；最多 500 个分类；`order` 最多 1000 个 key、每个 key 最多 5000 个 id；`collapsedSections` 最多 5000 项、每项为 1–256 个字符的字符串，重复项会被去重。

## 已知边界

- 插件阴影替换了 `sidebar.workspaces` 单槽位：由内置浏览器声明的子槽位上的第三方扩展（例如 `sidebar.workspaces.header.action`、`sidebar.session.row.action` 上的条目）不会在插件列表中渲染；插件也不会重新声明这些已被占用的子槽位。
- 侧边栏收起为 rail（窄图标模式）时只显示「展开侧边栏」「搜索」「添加工作区」三个按钮；点搜索会先展开侧边栏。
- 与内置浏览器相比，插件不提供：内置视图选项（按工作区分组 / 工作区树 / 平铺；手动或按更新时间排序；显示开关之外的归档筛选）、当前选中会话高亮与自动展开其工作区、置顶会话前置排序、会话重命名与派生、通过内置「添加工作区」流程选择最近目录，以及内置浏览器子槽位上的第三方按钮。停用插件即可回到内置列表，整理数据会保留。
- 会话状态点遵循内置浏览器的判定：存在 `approval`、`plan-review` 或 `question` 类型的等待交互时显示黄点（其他等待类型与内置侧边栏一致，忽略不显示）；否则当宿主实时状态的 `running: true`（实时状态尚未到达时回退到会话摘要的 `running`）或存在正在运行的子代理会话时显示正在工作；否则未读的完成提醒显示静止绿点，同时报告失败则显示静止红点。空闲或已读会话不显示圆点。在 `prefers-reduced-motion: reduce` 下动画停止：正在工作显示静态空心圈，需要处理显示静态黄点。
- 在状态成功加载前插件保持只读。加载中或加载失败后，侧边栏显示错误与「重试」而不是工作区列表，设置页显示同样的错误；不会静默地按空状态处理。
- 写入序号只约束插件自己带序号的写入；未带序号的写入（例如通过接口手工改状态文件）仍按原有方式接受，不要在插件运行时混用不带序号的写入方。
- 搜索依赖宿主的 `sessions.searchStream`；回退只按会话标题本地过滤，没有消息片段。
- 分类名超过 40 个字符会被截断而不是拒绝保存。
- 不提供在 profile 之间迁移整理数据的导入/导出 UI；可直接复制状态文件。
- 折叠状态只记录分区级别（分类、已置顶、未分类、其他会话）的收起/展开；单个工作区下会话列表的展开状态不会持久化。`collapsedSections` 中已不存在的分类 id 会在下次加载后自动清理。

## 验证

- 宿主状态模块：28 项自动化用例全部通过（状态校验含 `collapsedSections` 的去重与非法形状拒绝、原子写入、并发写入、损坏恢复、路由鉴权与错误码，以及写入序号协议：较新序号被应用并持久化、过期或相同序号被拒且不改文件、迟到的旧序号无法胜出、非法序号被拒、不带序号的旧式写入保持已存序号、大安全整数序号往返）。
- 客户端与宿主脚本均通过 `node --check`；中英文词典各 103 个键一一对应。
- 在 DSH `0.4.0-rc.1` 上实时检查插槽：`sidebar.workspaces` 上优先级 `-1` 的占用项、`settings.section` 的 `workspace-organizer` 条目（order 30）以及对应的 `settings.section.icon` 条目均为活动状态。
- 本环境**未在**真实桌面会话中实测视觉外观、动画节奏、鼠标/键盘交互以及壁纸引擎叠加下的玻璃观感，需在运行中的 DSH 窗口里确认。

## 许可证

[MIT](LICENSE)
