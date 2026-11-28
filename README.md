# 单县一中资源站 · 多页面版

由原来的单文件 `index.html`（约 24 万字节、4882 行）拆分而来。功能、样式、数据逻辑与单页版一致，只是把「一个 HTML 里塞 6 个页面」改成了「6 个 HTML 共用一套 CSS/JS」。

## 目录结构

```
保存站/
├── index.html          主页（原 #pageHome）
├── forum.html          讨论区（原 #pageForum）
├── messages.html       私信（原 #pageMessages）
├── files.html          文件中心（原 #pageFiles）
├── ostracism.html      陶片放逐（原 #pageOstracism）
├── admin.html          管理面板（原 #pageAdmin）
├── assets/
│   ├── css/main.css    全部样式（原 <style> 内容，一行未改）
│   └── js/app.js       全部脚本（原内联 <script> + 顶部的多页面兼容层）
├── backup/
│   └── 单页版-index.html   拆分前的完整备份
├── 改动清单.md          历史改动记录
└── showdown/           原有的 Markdown 解析库（与本改造无关）
```

## 怎么部署

整个文件夹直接上传到静态托管（GitHub Pages、Nginx、对象存储、Gitee Pages 等都行），或本地双击 `index.html` 打开。
页面之间、页面与 `assets/` 之间全部用相对路径，**不要单独把某个 HTML 拷出去**，要连 `assets/` 一起部署。

## 和单页版的行为差别

1. **一个页面只放自己的内容区块**，其余区块不再藏在 DOM 里，所以每个 HTML 只有 14–20 KB（原来是 247 KB）。
2. **侧边栏导航改成了真链接**（`<a href="forum.html">`，JS 失效也能点）。点击时由 `switchPage()` 判断：
   - 本页有目标容器 → 原地切换（和以前一样）；
   - 本页没有 → 跳转到对应 HTML。
3. **`byId()` 兼容层**：原代码里 180 多处 `document.getElementById()` 换成了 `byId()`。某个节点属于别的页面时返回一个"空元素"代理，所以跨页面的初始化/渲染代码不会因为找不到节点而报错。
4. **登录状态跨页保持**：会话仍在 `localStorage`（`class_resource_session`），换页不掉登录。
5. **访问限制依旧**：
   - 未登录点「私信」→ 提示后留在原页；
   - 未登录直接打开 `messages.html`、非管理员直接打开 `admin.html` → 提示并自动返回主页。
6. 数据加载逻辑没动：每个页面仍会一次性拉取文件/公告/帖子，用来填充侧边栏的角标数字。

## 切页面不重复拉数据（缓存）

多页面版每跳一页都会重新执行一遍脚本，所以加了两层缓存，避免"每进一页就把侧边栏重刷一遍"：

1. **数据缓存**：`files / announcements / forumPosts / ostracism / users / 封禁状态` 存进 `sessionStorage`（键 `sxyz_portal_data_v1`），5 分钟内切页面直接复用、不发请求。首页公告、讨论区帖子、文件列表等也一并从缓存渲染，不会先空一下再出内容。
2. **侧边栏快照**：用户名、角色、各角标、私信红点、管理入口的显示状态存进 `sxyz_portal_ui_v1`。脚本一执行就先按快照把侧边栏画出来，再让数据校准——数据没变就完全看不到跳动。

细节：

- 有效期是 `assets/js/app.js` 顶部的 `PORTAL_CACHE_TTL`（默认 5 分钟）：调大更省请求，调小数据更及时。
- 每页的「刷新」按钮，以及发布/删除/登录/登出等操作，都会调 `clearCache()` 把两层缓存一起清掉再重新拉，所以不会卡在旧数据上。
- `sessionStorage` 只活在当前标签页，关掉标签即失效；开多个标签互不影响。
- 私信未读数为了保证准确，仍然每页查一次（红点本身先按快照显示，所以不会闪）。

## 以后改哪儿

| 想改的东西 | 改这个文件 |
| --- | --- |
| 颜色、间距、动画等样式 | `assets/css/main.css` |
| 业务逻辑、Supabase 请求、角色权限 | `assets/js/app.js` |
| 某个页面显示的内容 | 对应 `.html` 里的 `.page-container` 区块 |
| 侧边栏菜单项 | 6 个 HTML 里各有一份（`<a class="nav-item" data-page="...">`），要一起改 |

新增页面的话：复制一份最接近的 HTML，改 `<title>`、`<body data-page="新名字">`、页面区块和导航；再到 `assets/js/app.js` 顶部的 `PAGE_URLS` 里补一条映射。
