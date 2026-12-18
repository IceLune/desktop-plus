[English](../../.github/CONTRIBUTING.md) · **简体中文**

# 为 GitHub Desktop 做贡献

感谢你愿意参与项目！🎉

这份指南介绍了如何参与 GitHub 上 [Desktop 组织](https://github.com/desktop)维护的 GitHub Desktop 及相关项目。请根据实际情况灵活运用这些建议。欢迎通过拉取请求改进本文档。

GitHub Desktop 一直在发展。团队也会持续听取社区反馈、总结经验，调整与社区协作的方式。

## 目录

- [参与前需要了解什么](#参与前需要了解什么)
  - [行为准则](#行为准则)
  - [项目路线图](#项目路线图)
- [如何参与](#如何参与)
  - [报告缺陷](#报告缺陷)
  - [提出改进建议](#提出改进建议)
  - [需要帮助的任务](#需要帮助的任务)
  - [配置开发环境](#配置开发环境)
- [项目流程文档](#项目流程文档)

## 参与前需要了解什么

### 行为准则

本项目遵循贡献者公约的[行为准则](CODE_OF_CONDUCT.md)。参与项目即应遵守本准则。发现不当行为时，请发送邮件至 [opensource+desktop@github.com](mailto:opensource+desktop@github.com)。

### 项目路线图

你可以查看团队正在制定的[项目路线图](https://github.com/desktop/desktop/blob/development/docs/process/roadmap.md)。近期里程碑的计划较为详细，远期规划仍有较大的调整空间。

如有想法或建议，请先阅读下方的[提出改进建议](#提出改进建议)，了解如何反馈。

## 如何参与

### 报告缺陷

涉及安全漏洞或其他安全疑虑与问题时，请遵循[安全政策](SECURITY.md)，不要创建公开议题。

下面介绍如何报告 GitHub Desktop 的缺陷。清晰的报告能帮助维护者和社区理解问题、复现异常并找到相关报告。

请先完成[提交缺陷报告前的检查](#提交缺陷报告前的检查)，看看是否已有相关议题。确需新建时，请按[缺陷报告的写法](#如何提交缺陷报告)尽可能详细地描述问题。请填完模板中的必填项，以便团队更快地解决问题。

#### 提交缺陷报告前的检查

先[搜索已有的缺陷报告](https://github.com/desktop/desktop/labels/bug)。如果其他人已经报告过同一问题，请在原议题上点 👍 表示你也遇到了这个问题。如有新的线索，请在原议题下补充评论。

#### 如何提交缺陷报告

项目通过 [GitHub 议题](https://guides.github.com/features/issues/)跟踪缺陷。请在 [GitHub Desktop 的缺陷报告页面](https://github.com/desktop/desktop/issues/new?template=bug_report.yaml)创建议题，并按模板填写以下信息。

- **运行环境**：应用构建版本和操作系统。
- **复现过程**：具体步骤、实际结果和发生频率。
- **相关材料**：日志文件、截图等。

### 提出改进建议

无论是全新的功能，还是对现有功能的小幅改进，都可以向 GitHub Desktop 提出建议。下面的做法能帮助维护者和社区理解你的想法，也方便他们查找类似建议。

请先完成[提交改进建议前的检查](#提交改进建议前的检查)。确需新建时，请参考[改进建议的写法](#如何提交改进建议)，尽可能详细地填写[功能请求模板](../../.github/ISSUE_TEMPLATE/feature_request.yaml)，包括你设想的使用步骤。

#### 提交改进建议前的检查

先[搜索已有的改进建议](https://github.com/desktop/desktop/labels/enhancement)。如果已经有人提出过相同的建议，可以点 👍 表示支持，也可以在原议题下补充信息。

#### 如何提交改进建议

项目通过 [GitHub 议题](https://guides.github.com/features/issues/)跟踪改进建议。请在 [GitHub Desktop 的功能请求页面](https://github.com/desktop/desktop/issues/new?template=feature_request.yaml)创建议题，并填写模板。

- **用清楚、具体的标题**概括希望增加或改进的功能。
- **逐步说明使用过程**，帮助维护者从你的角度理解需求。
- **解释这项改进对 GitHub Desktop 用户有什么帮助**。
- **酌情附上截图或 GIF 动图**，展示操作步骤或标出相关界面。可用 [LICEcap](http://www.cockos.com/licecap/) 在 macOS 和 Windows 上录制 GIF。
- **列举已有类似功能的其他应用**，方便团队参考。

### 需要帮助的任务

开发 GitHub Desktop 时，团队会挑选适合外部贡献者参与的任务。这些任务通常满足以下条件。

- 影响范围较小，或已有可行的替代方案。
- 值得解决。
- 范围明确，或容易复现。
- 可以独立完成，无须等待其他任务。

团队会为这些议题添加 [`help wanted` 标签](https://github.com/desktop/desktop/labels/help%20wanted)。如果你想接手，请在议题下留言，让核心团队和其他社区成员知道。

### 配置开发环境

请从[开发环境配置指南](https://github.com/desktop/desktop/blob/development/docs/contributing/setup.md)开始。

## 项目流程文档

下面的文档介绍了项目的组织方式和日常运作。

- [团队分工](https://github.com/desktop/desktop/blob/development/docs/process/teams.md)
- [版本发布规划](https://github.com/desktop/desktop/blob/development/docs/process/release-planning.md)
- [议题分流](https://github.com/desktop/desktop/blob/development/docs/process/issue-triage.md)
- [议题与拉取请求标签](https://github.com/desktop/desktop/blob/development/docs/process/labels.md)
- [拉取请求](https://github.com/desktop/desktop/blob/development/docs/process/pull-requests.md)
