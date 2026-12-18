Windows x64 中英文版，基于 Desktop Plus。可在「选项 → 外观」切换语言。

本版改进了更新失败时的中英文提示。检查失败时可在「关于」中重试，界面不再显示原始 HTTP 响应头。

- 下载以 `-windows-x64.exe` 结尾的安装程序。安装包未签名，请先核对 SHA256SUMS.txt，Windows 可能显示安全提示。
- 从 1.0.0 迁移时，先退出 Custom 和 Preview，再从 Windows「已安装的应用」卸载 Desktop Plus Custom 1.0.0。卸载保留共享配置。无需卸载原版 Desktop Plus。
- 运行安装向导，选择语言和目标盘符，确认最终安装目录及是否创建桌面快捷方式。请选择专用空目录。
- Custom 与 Preview 共用本机配置和登录凭据，请勿同时运行。
- 从 1.0.1 开始，更新使用 latest.yml 和完整安装包，沿用安装目录。自动更新仅指向 IceLune/desktop-plus 的最新正式发行版。
