# saveToPost

自媒体人的碎片信息收集与整理工具。一个本地服务，支持手动录入和 API 录入，把来自不同平台的文字、链接、图片统一存成「素材」，方便后续检索和创作。

## 核心概念

- **素材 (Material)**：系统唯一核心实体。不区分「文字素材」「链接素材」等子类型，统一承载正文 + 可选标题/链接/图片。字段是否为空决定它呈现为什么形态。
- **标签 (Tag)**：开放式自由分类，第一次使用即创建，没有预设分类库。一条素材可挂多个。
- **处理状态 (Processing Status)**：只有「待整理 / 已整理」两档，表达"有没有处理过"，不是分类、不是优先级。
- **录入方式 (Entry Method)**：`manual` / `api` 元数据，与「来源平台」是独立维度。

术语约束参见 [`CONTEXT.md`](./CONTEXT.md)。

## 技术栈

| 层 | 选型 |
|---|---|
| 运行时 | Node.js 18+（建议 22） |
| Web 框架 | Express 4 |
| 存储 | SQLite (better-sqlite3, WAL 模式) |
| 上传 | multer，文件落到 `public/uploads/` |
| 前端 | 原生 HTML/CSS/JS，无构建步骤 |
| 测试 | vitest + supertest |

无 ORM、无前端框架、单进程单用户。详见 [`docs/adr/`](./docs/adr/)。

## 启动

```bash
./start.sh            # 默认端口 3000
./start.sh 8080       # 指定端口
./start.sh --no-open  # 只起服务不开浏览器
```

`start.sh` 会做：杀占用端口的旧进程 → 缺依赖时自动安装 → 启动服务并等就绪 → 打开浏览器。

> ⚠️ **必须从项目根目录启动**。`src/app.js` 用 `process.cwd()` 定位 `public/`，`server.js` 默认使用 `data/savetopost.sqlite`——从别处启动会找不到静态资源、并在错误位置新建空库。为避免品牌改名造成数据丢失，如果检测到旧版 `data/opcwise.sqlite` 且新库不存在，服务会继续使用旧库。脚本已经内部 `cd` 到项目根。

也可以手动启动：

```bash
pnpm install   # 或 npm install
node src/server.js
```

端口和库位置可通过环境变量覆盖：`PORT=8080 DB_PATH=/tmp/abc.sqlite node src/server.js`。

## 项目结构

```
src/
  server.js            启动入口
  app.js               Express 应用工厂
  db/
    schema.sql         建表语句（启动时自动执行）
    index.js           better-sqlite3 封装，启用 WAL + 外键
  routes/
    materials.js       /api/materials CRUD
    tags.js            /api/tags
  services/
    materials.js       业务逻辑 + PLATFORMS 枚举
    imageDownload.js   远端图片下载（API 录入用）
    imageTypes.js      允许的图片 MIME 白名单
public/
  index.html, style.css, app.js   前端
  uploads/                        multer 落盘目录
data/
  savetopost.sqlite                数据库文件（启动时自动创建）
tests/                             vitest 测试
docs/adr/                          架构决策记录
```

## 数据库

启动时自动执行 `schema.sql` 建表（`CREATE TABLE IF NOT EXISTS`），无需手动迁移。

- `materials`：主表，状态字段用 `pending` / `done` 枚举
- `tags`：标签名唯一，保存管理页中的自定义排序
- `material_tags`：多对多关联，素材删除时级联

`src/services/materials.js` 的 `PLATFORMS` 仅提供常用平台列表供筛选和兼容旧 API，录入时不限制来源平台；快速笔记不填写来源平台时默认记为「其他」。

## API

所有响应均为 JSON。

| Method | Path | 说明 |
|---|---|---|
| `GET` | `/api/materials` | 列表（支持 `status`、`platform`、`tag` 查询参数） |
| `POST` | `/api/materials` | 创建（multipart/form-data 支持图片上传；JSON 走 API 路径） |
| `PATCH` | `/api/materials/:id` | 更新（编辑正文 / 改状态 / 改标签等） |
| `DELETE` | `/api/materials/:id` | 删除（同时清理落盘的图片文件） |
| `GET` | `/api/tags` | 全部标签（按自定义顺序） |
| `GET` | `/api/tags/manage` | 标签管理数据（id / 使用次数 / 排序） |
| `POST` | `/api/tags` | 新增标签 |
| `PATCH` | `/api/tags/:id` | 重命名标签 |
| `DELETE` | `/api/tags/:id` | 删除标签及其素材关联 |
| `PUT` | `/api/tags/order` | 保存标签排序 |
| `GET` | `/api/platforms` | 平台列表（兼容 API） |
| `GET` | `/` | 前端页面 |
| `GET` | `/uploads/<file>` | 上传后的图片 |

错误返回 `{ "error": "..." }`，参数校验失败为 400，未知错误为 500。

## 测试

```bash
pnpm test
```

测试运行后不会污染 `data/savetopost.sqlite`——`tests/` 下用临时库。

## 开发注意

- 修改 schema 后，启动时会对已存在的数据库执行必要的轻量迁移；复杂结构变更仍需谨慎处理。
- `public/uploads/` 里的文件名是 UUID + 扩展名，没有反向映射到素材表——删素材的逻辑会按引用清文件，但若手动删表/绕过服务删除可能留孤文件。
- 前端无构建，`public/app.js` 直接由浏览器加载，改完刷新即可。