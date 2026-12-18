[English](../../README.md) · **简体中文**

# GH Desktop Plus

**[下载 Desktop Plus Custom（Windows x64）](https://github.com/IceLune/desktop-plus/releases/latest)** · [行为准则](CODE_OF_CONDUCT.md) · [贡献指南](CONTRIBUTING.md) · [MIT 许可证](LICENSE.md) · [安全政策](SECURITY.md)

本仓库维护 Desktop Plus 的 Custom 版本。下载以 `-windows-x64.exe` 结尾的安装包，在「文件 → 选项 → 外观 → 显示语言」中切换简体中文和 English。下方的跨平台安装命令和签名说明适用于上游 Desktop Plus。

Desktop Plus 从 [GitHub Desktop](https://desktop.github.com) 分支而来，持续跟进上游更新，并在此基础上增加功能、改进使用体验。

> [!IMPORTANT]
> 本项目由社区维护，未经 GitHub 官方发布或背书。

## 功能亮点 👀
| <h4>按提交信息、标签、哈希值或作者搜索提交</h4> | <h4>深度集成主流 Git 托管平台 [^1]</h4> |
| :---: | :---: |
| <img src="../assets/desktop-plus-demo-search.webp" alt="搜索提交" width="450"> | <img src="../assets/desktop-plus-demo-multiaccount.webp" alt="同时登录多个账号" width="450"> |
| <h4>同一分支可保存多份暂存记录（stash）</h4> | <h4>通过提交图查看分支和合并历史</h4> |
| <img src="../assets/desktop-plus-demo-stashes.webp" alt="管理多份暂存记录" width="450"> | <img src="../assets/desktop-plus-demo-commit-graph.webp" alt="提交图" width="450"> |
| <h4>更易辨认的操作按钮</h4> | <h4>快速找到尚未推送的分支</h4> |
| <img src="../assets/desktop-plus-demo-stash-header.webp" alt="暂存操作栏" width="450"> | <img src="../assets/desktop-plus-demo-push-indicator.webp" alt="分支推送状态" width="450"> |

[^1]: 支持 GitHub、GitHub Enterprise、Bitbucket Cloud、GitLab Cloud、自托管 GitLab、Codeberg Cloud、自托管 Forgejo、Gitea Cloud 和自托管 Gitea。每个平台都可以同时登录多个账号。

## Desktop Plus 的更多功能 ✨

**[查看完整功能列表](https://desktop-plus.org/#feature-list)**

<details>
<summary>查看演示视频</summary>

<video src="https://github.com/user-attachments/assets/a1be6c03-8773-4608-be13-152b5e12c5a9"></video>

</details>

## 下载与安装上游 Desktop Plus 📦

### Windows

<details>
<summary>展开安装步骤</summary>

#### 方式一：使用 WinGet（推荐）

```powershell
winget install DesktopPlus.DesktopPlus
```

#### 方式二：手动下载

在[上游发布页](https://github.com/desktop-plus/desktop-plus/releases/latest)下载并运行适合电脑架构的安装程序。

| | **64 位 x86** | **64 位 ARM** |
| --- | --- | --- |
| **EXE 安装程序** | `-win-x64.exe` | `-win-arm64.exe` |
| **MSI 安装程序 ⚠️** | `-win-x64.msi` | `-win-arm64.msi` |

无论选择哪种安装方式，应用都会在后台自动更新。如需关闭，请前往「选项 → 高级 → 应用」，取消勾选「自动下载并安装更新」。

⚠️ MSI 安装程序面向企业部署，普通用户建议使用 EXE。MSI 只会注册一个登录时执行的安装任务，需要重启电脑并登录才能完成安装。

---

</details>

### macOS

<details>
<summary>展开安装步骤</summary>

#### 方式一：使用 Homebrew（推荐）

```bash
brew install desktop-plus/tap/desktop-plus
```

请定期运行 `brew update` 和 `brew upgrade`，让 Desktop Plus 保持最新。

#### 方式二：手动下载（不推荐）

从[上游发布页](https://github.com/desktop-plus/desktop-plus/releases/latest)下载 ZIP 压缩包，解压后打开应用。
如果出现「Apple 无法验证此应用是否包含恶意软件」的提示，请先确认下载来源可信，再前往「系统设置 → 隐私与安全性」，在「安全性」中找到 Desktop Plus，点击「仍要打开」。

| **64 位 x86** | **64 位 ARM（Apple 芯片）** |
| --- | --- |
| `-macOS-x64.zip` | `-macOS-arm64.zip` |

与官方 GitHub Desktop 不同，手动下载的 macOS 版不会自动更新，每次升级都需要重新下载。
因此建议使用 Homebrew 安装。

---

</details>

### Debian · Ubuntu · Mint · Pop!_OS · Zorin · elementary OS (APT)

<details>

<summary>展开安装步骤</summary>
<br>

创建软件源配置文件。

```bash
sudo curl https://gpg.desktop-plus.org/public.key | sudo gpg --dearmor -o /usr/share/keyrings/desktop-plus.gpg
echo "deb [arch=amd64,arm64 signed-by=/usr/share/keyrings/desktop-plus.gpg] https://apt.desktop-plus.org/ stable main" | sudo tee /etc/apt/sources.list.d/desktop-plus.list
```

更新软件包列表并安装。
```bash
sudo apt update
sudo apt install -y desktop-plus
```

---

</details>


### Fedora · RHEL · CentOS Stream · Rocky Linux · AlmaLinux (RPM)

<details>
<summary>展开安装步骤</summary>

#### 方式一：使用官方软件源（推荐）

创建软件源配置文件。

```bash
sudo rpm --import https://gpg.desktop-plus.org/public.key
echo -e "[desktop-plus]\nname=Desktop Plus\nbaseurl=https://rpm.desktop-plus.org/\nenabled=1\ngpgcheck=1\nrepo_gpgcheck=1\ngpgkey=https://gpg.desktop-plus.org/public.key" | sudo tee /etc/yum.repos.d/desktop-plus.repo
```

更新软件包列表并安装。

```bash
sudo dnf check-update --refresh
sudo dnf install -y desktop-plus
```

#### 方式二：使用 [Terra](https://terrapkg.com/)

请先[安装](https://docs.terrapkg.com/usage/installing/)或启用 Terra 软件源，然后执行以下命令。
```bash
sudo dnf install -y desktop-plus-bin
```

> **注意**：Terra 软件包由第三方提供，请自行评估使用风险。


---

</details>

### OpenSUSE (RPM)

<details>
<summary>展开安装步骤</summary>
<br>

创建软件源配置文件。

```bash
sudo rpm --import https://gpg.desktop-plus.org/public.key
echo -e "[desktop-plus]\nname=Desktop Plus\nbaseurl=https://rpm.desktop-plus.org/\nenabled=1\ngpgcheck=1\nrepo_gpgcheck=1\ngpgkey=https://gpg.desktop-plus.org/public.key" | sudo tee /etc/zypp/repos.d/desktop-plus.repo
```

更新软件包列表并安装。

```bash
sudo zypper refresh
sudo zypper install -y desktop-plus
```

---

</details>


### Arch Linux · EndeavourOS · Garuda Linux · Manjaro (AUR)

<details>
<summary>展开安装步骤</summary>
<br>

使用你习惯的 AUR 助手安装 `desktop-plus-bin` 即可。

```sh
yay -S desktop-plus-bin
```

也可以从 AUR 安装 `desktop-plus` 或 `desktop-plus-git`，在本机从源码构建。

> 保存登录凭据需要密钥环服务，例如 `gnome-keyring` 或 KWallet。该服务应在登录时或 X 服务器、Wayland 合成器启动时运行。显示管理器通常会自动处理。如果无法保存登录凭据，请参阅 [Arch Wiki](https://wiki.archlinux.org/index.php/GNOME/Keyring#Using_the_keyring_outside_GNOME) 手动配置。

---

</details>


### NixOS (Nix)

<details>
<summary>展开安装步骤</summary>

#### 方式一：安装非官方 Nix flake

在 `flake.nix` 的 `inputs` 中加入以下内容。

```nix
inputs = {
  # 现有的输入项……

  desktop-plus.url = "github:clinasama/desktop-plus-flake";
};
```

然后将 `desktop-plus` 加入 `environment.systemPackages` 或 `home.packages`。

```nix
{
  environment.systemPackages = [
    # 现有的软件包……
    inputs.desktop-plus.packages.${pkgs.stdenv.hostPlatform.system}.default
  ];
}
```

> **注意**：此 Nix flake 由社区维护，使用前请自行评估风险。


#### 方式二：安装 Flatpak 版

请先[配置 Flatpak 和 Flathub 软件源](https://flathub.org/en/setup/NixOS)，再按照下方的 [Flatpak 安装说明](#flatpak-适用于所有发行版)操作。

---

</details>

### Flatpak 适用于所有发行版

<details>
<summary>展开安装步骤</summary>
<br>

从 [Flathub](https://flathub.org/en/apps/org.desktop_plus.desktop-plus) 安装 Desktop Plus。

```bash
flatpak install -y flathub org.desktop_plus.desktop-plus
```

> **注意**：Git 钩子在 Flatpak 沙箱内运行，无法访问系统中的版本管理器、代码检查器等程序。
> 如果钩子依赖这些程序，请改用发行版的原生软件包。

---

</details>

### AppImage（适用于所有发行版，不推荐）

<details>
<summary>展开安装步骤</summary>
<br>

**重要提示**：AppImage 需要手动配置才能登录。建议优先使用上文介绍的原生软件包（APT、RPM、AUR）或 Flatpak。
如需使用 AppImage，请完成以下步骤。
1. 手动[创建 `desktop-plus.desktop` 桌面项](https://wiki.archlinux.org/title/Desktop_entries)。
2. 关联 MIME 类型。
   ```sh
   xdg-mime default desktop-plus.desktop x-scheme-handler/x-github-desktop-auth
   ```

- **桌面通知**依赖 `libnotify`。有些桌面环境已经预装该库，KDE Plasma 等环境默认可能未安装。
  Debian、Ubuntu 等发行版中的软件包名为 `libnotify4`，其他发行版通常为 `libnotify`。

#### 方式一：使用 [AM 或 AppMan](https://github.com/ivan-hc/AM)

```bash
# 使用 AM 时执行
am install github-desktop-plus
# 使用 AppMan 时执行
appman install github-desktop-plus
```

> **注意**：AM 和 AppMan 软件包由第三方提供，请自行评估使用风险。

#### 方式二：手动下载（不推荐）

从[上游发布页](https://github.com/desktop-plus/desktop-plus/releases/latest)下载对应架构的 AppImage。

| **64 位 x86** | **64 位 ARM** |
| --- | --- |
| `-linux-x86_64.AppImage` | `-linux-arm64.AppImage` |

为文件添加执行权限。

```bash
chmod +x DesktopPlus-*-linux-*.AppImage
```

最后，双击 `.AppImage` 文件即可运行。

---

</details>

## 常见问题 🛠️

提交新议题前，请先阅读[已知问题](../known-issues.md)，查看常见问题及解决方法。

## 命令行工具 💻

Desktop Plus 自带命令行工具 `desktop-plus-cli`，可以从终端打开和克隆仓库。用法和设置短别名的方法见[命令行文档](../cli.md)。

## 在本地运行应用 🏗️

### 从终端启动

```bash
npm install        # 安装依赖
npm run build:dev  # 首次构建
npm start          # 启动开发版并监听文件变化
```

- 应用启动需要一些时间，首次运行尤其如此。

- 启动时出现以下错误属于正常现象：`UnhandledPromiseRejectionWarning: Error: Invalid header: Does not start with Cr24`。

- 大部分改动只需重新加载窗口即可生效。快捷键为 `Ctrl + Alt + R` 或 `Cmd + Alt + R`。
- 如果修改了 `main-process` 中的代码，请停止应用并重新运行 `npm run build:dev`，完成完整构建。

- 开发环境配置详见[安装指南](../contributing/setup.md)。

### 从 VS Code 启动

首次打开项目时，运行以下命令安装依赖。
```bash
npm install
```

之后按 `F5` 即可构建并启动应用。
请在应用的开发者工具中设置断点，VS Code 编辑器中的断点不会生效。

### 运行测试

建议在 Docker 容器中运行测试，以便复现测试环境，并避免与本机 Git 配置冲突。
用 `npm` 安装依赖后，确认已安装 Docker，然后执行以下命令。

```bash
npm run test:docker
```

## 为什么创建 Desktop Plus 这个分支？

据上游作者介绍，[shiftkey 维护的分支](https://github.com/shiftkey/desktop) 最后一次提交在 2025 年 2 月，当时已停止维护，Linux 用户因此无法继续获得官方 GitHub Desktop 的新功能和修复。

上游作者还希望加快功能迭代，补充官方应用缺少的高级功能。Desktop Plus 对代码合入的要求相对宽松，便于作者和社区更快地改进应用。
作者工作中常用 Bitbucket，却一直没有找到合适的 Linux 图形客户端，因此也特别关注 Bitbucket 集成。

GitHub 未为这个版本背书。它主要面向具备一定技术经验的进阶用户。如果更看重产品成熟度和稳定性，上游作者建议选择官方 GitHub Desktop。

## 致谢 🙏

上游 Desktop Plus 的 Windows 代码签名服务由 [SignPath.io](https://signpath.io) 免费提供，证书由 [SignPath Foundation](https://signpath.org) 提供。详见[代码签名政策](../technical/code-signing-policy.md)。

上游应用图标改编自 [Lucide](https://lucide.dev) 的 [`git-branch-plus`](https://lucide.dev/icons/git-branch-plus)，采用 [ISC 许可证](https://github.com/lucide-icons/lucide/blob/main/LICENSE)。
