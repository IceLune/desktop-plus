Windows x64 中英文版，基于 Desktop Plus。可在「选项 → 外观」切换语言。

关闭自动更新后，可在“关于”中先查看新版说明和安装包大小，再决定何时下载和安装。下载时可查看进度和速度，也可以取消。

With automatic updates off, review release notes and installer size in About before choosing when to download and install. Track download progress and speed or cancel a download.

- 下载以 `-windows-x64.exe` 结尾的安装程序。安装包未签名，请先核对 SHA256SUMS.txt，Windows 可能显示安全提示。
- 从 1.0.0 迁移时，先退出 Custom 和 Preview，再从 Windows「已安装的应用」卸载 Desktop Plus Custom 1.0.0。卸载保留共享配置。无需卸载原版 Desktop Plus。
- 运行安装向导，选择语言和目标盘符，确认最终安装目录及是否创建桌面快捷方式。请选择专用空目录。
- Custom 与 Preview 共用本机配置和登录凭据，请勿同时运行。
- 升级到 1.0.3 仍由旧版下载完整安装包。1.0.3 起，后续更新会尝试增量下载，缺少缓存或增量文件时回退到完整安装包。只需手动下载 .exe，更新时沿用原安装目录。
- 自动更新默认开启，后台下载后可立即重启安装，或等正常退出时静默安装。可在「选项 → 高级」中关闭。
