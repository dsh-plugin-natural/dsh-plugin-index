# dsh-plugin-natural 插件索引源

[dsh-plugin-natural](https://github.com/orgs/dsh-plugin-natural/repositories) 组织的 **DeepSeek Harness (DSH)** 插件市场索引源（Format 1）。

## 索引源地址

```text
https://dsh-plugin-natural.github.io/dsh-plugin-index/index.json
```

预览页：[https://dsh-plugin-natural.github.io/dsh-plugin-index/](https://dsh-plugin-natural.github.io/dsh-plugin-index/)

## 在 DSH 中添加

1. 打开 DeepSeek Harness（`v0.2.1+`），进入 **插件（Plugins） → 发现（Discover） → 添加 / 管理索引源**。
2. 粘贴上方 `index.json` 链接并保存，即可在发现页搜索、查看更新并一键安装本组织下的插件。

## 工作原理

- **自动收录**：GitHub Actions 每天定时（及每次推送到 `main` 或手动触发时）通过 GitHub API 拉取 `dsh-plugin-natural` 组织下所有公开、未归档的仓库（自动排除本索引仓库）。
- **官方生成器与校验**：内置来自 [`deepseek-ai/deepseek-harness`](https://github.com/deepseek-ai/deepseek-harness)（MIT 协议）的官方 `plugin-market-generator` 源码，自动扫描各仓库默认分支与 SemVer Tag，提取 `dsh.bundle`、`locale/*.json` 多语言元数据与图标，并由官方 `@deepseek-ai/dsh-plugin-market-index` 严格校验后发布至 GitHub Pages。
- **附加源支持**：如需额外收录 npm 包或其他仓库，可在根目录新建 `extra-sources.txt`（每行一个包名或 HTTPS Git 仓库地址，`#` 开头为注释）。

## 本地开发与构建

```bash
npm ci
npm run build
```

构建产物位于 `site/index.json`（及 `site/index.html`、`site/icons/`）。

## 致谢与许可

- 本仓库代码采用 MIT 协议。
- `vendor/plugin-market-generator/` 同步自 `deepseek-ai/deepseek-harness`（MIT License），可使用 `npm run sync-generator` 同步上游更新。
