# Desktop Plus 维护中心

在 Windows 上双击仓库根目录的 [Start-Maintenance.cmd](../../Start-Maintenance.cmd)。
工具使用本仓库的 Electron 依赖，独立运行，无需安装 Desktop Plus 客户端。
新克隆的目录请先按仓库开发说明安装 Git、`.nvmrc` 指定的 Node.js 及构建依赖，
在仓库根目录运行 `npm ci`。合并预检需要 Git 2.38 或更高版本。

## 日常维护

1. 切换到 `custom` 分支，在工作台点击「检查上游更新」。该操作会获取
   `desktop-plus/desktop-plus` 的 `main`，但不会合并、提交或推送。
   「刷新状态」只重读本地工作区和上次报告。
2. 在「上游变更」查看变更文件、冲突及英文候选。可按行号定位新增文案，
   核对是否为用户可见文本。词库有同名记录也需要确认实际界面调用了翻译。
3. 有待同步提交时，先保存本地工作，再点击「同步上游」。确认后会重新拉取并预检。
   如有冲突会停止。合并成功后自动执行全量汉化检查，保留未提交的合并结果。
   请检查 `git status`、审阅暂存差异、补齐翻译并完成测试，再自行提交和推送。
   如需放弃尚未提交的合并，可在检查工作区后执行 `git merge --abort`。
4. 在「汉化检查」运行扫描和测试。检查失败时可在「运行记录」查阅本次会话输出。
   本地报告保存在 `coverage/upstream-report.json` 和 `coverage/i18n-report.json`。

左下方的「每日检查记录」打开 [GitHub Actions](https://github.com/IceLune/desktop-plus/actions/workflows/watch-upstream.yml)。
每日任务计划于北京时间 09:23 运行。云端检查针对远端分支，本地工作台显示本地报告。

## 构建与发布

- 「构建测试版本」调用 `npm run build:preview`，会重新生成预览构建。
  先退出正在使用该输出目录的预览程序。输出在 `dist/preview`。
- 「创建发布草稿」和「复验已有草稿」通过 GitHub CLI 指定对应的任务。
  首次使用请运行 `gh auth login`。也可点击「打开 Windows 工作流」进入
  [Windows 构建与发布草稿](https://github.com/IceLune/desktop-plus/actions/workflows/custom-release.yml)，
  点击 Run workflow，选择 `custom` 和对应操作。默认操作是「构建预览版」。
  需要有对应仓库的工作流执行权限。
- 草稿使用 **远端 custom** 的源码和版本号。本地未推送的改动不会进入草稿。
  原有工作流也会在 `app/custom.json` 的修改推送到 `custom` 时自动触发。
  请先查看已有任务，避免重复运行。版本号需高于最新正式版，且不能已有同名发布或草稿。
  维护中心不会自动修改版本号或公开发布。

运行 `node --test tools/maintenance/core.test.cjs` 可在临时仓库验证合并及冲突保护。
更多细节见[汉化维护说明](../../docs/technical/i18n.md)。
