# GitHub 发布指南（写给作者本人）

> 本文件记录「物理实验台 · Physics Bench」发到 GitHub 的步骤与约定，方便以后发新版本时照着做；访客可以忽略。
>
> 仓库地址：<https://github.com/1159279429-bot/physics-bench> ｜ 在线体验：<https://1159279429-bot.github.io/physics-bench/>

## 一、仓库里有什么、没什么

- 仓库根目录就是**离线网页版源码**（`index.html` / `style.css` / `js/` / `assets/`）+ `desktop/` 打包脚本 + 文档；
- `物理实验台.exe` **不进仓库**（`.gitignore` 已忽略 `*.exe`），而是作为 **GitHub Releases 附件**上传——这样仓库只有约 1.5 MB 文本，用户从 Releases 页直接下载 EXE；
- 在线体验：GitHub Pages 从 `main` 分支根目录发布，`index.html` 即首页。

```
物理实验台离线网页版/            ← GitHub 仓库（main 分支）
├─ index.html / style.css / js/ / assets/   在线版本体，也是 EXE 内嵌的资源
├─ desktop/                                 桌面版启动器与打包脚本（app.py / build.ps1 / version_info.txt）
├─ 启动.bat                                 本地双击用浏览器打开 index.html
├─ LICENSE                                  原创许可协议（非商业分享）
├─ CHANGELOG.md                             更新日志（发新版时在最上面加一节）
├─ 第三方组件声明.txt                        原创声明 + 第三方开源组件许可与原文
├─ README.md                                项目主页
├─ GitHub发布指南.md                        本文件
└─ .gitignore                               忽略 exe / 临时目录 / 编辑器杂项
```

## 二、发新版本（每次更新照着做）

**版本号约定**：`v主版本.次版本`（如 v1.0 → v1.1 → v1.2），下列 4 处保持一致：

| 位置 | 改什么 |
| --- | --- |
| `desktop/version_info.txt` | `filevers` / `prodvers`（如 `(1, 1, 0, 0)`）、`FileVersion`、`ProductVersion`（如 `'1.1'`） |
| `index.html` | 关于弹窗 `<h2>… <small>Physics Bench · v1.0</small>`、`about-foot` 里的 `v1.0`、`<meta name="version">` |
| `CHANGELOG.md` | 最上面加一节 `## v1.1 — YYYY-MM-DD` |
| `README.md` | 顶部的「当前版本」行、「更新」小节与「质量自测记录」 |

**然后重新打包并发布**（PowerShell，在项目文件夹里）：

```powershell
cd "C:\Users\shanechaoxi\Desktop\个人开发成果\物理实验台离线网页版"

# 1) 重新打包 EXE（产物生成在本文件夹；先确认旧 EXE 没在运行）
powershell -ExecutionPolicy Bypass -File desktop\build.ps1
# 2) 把新 EXE 放到「个人开发成果」根目录（覆盖旧版）
Move-Item -LiteralPath .\物理实验台.exe -Destination ..\物理实验台.exe -Force

# 3) 提交、打标签、推送
git add -A
git commit -m "v1.1: 简述本次改动"
git tag -a v1.1 -m "v1.1"
git push origin main
git push origin v1.1

# 4) 建 Release 并上传 EXE 附件
#    命名约定：附件叫 PhysicsBench-v<版本>-win-x64.exe
#    ⚠ gh 在 Windows 下上传「中文文件名」时，GitHub 上的附件名会变成 default.exe，
#      所以先复制一份 ASCII 名字的临时副本再上传（*.exe 已被 .gitignore 忽略，不会进仓库）
Copy-Item -LiteralPath ..\物理实验台.exe -Destination .\PhysicsBench-v1.1-win-x64.exe -Force
gh release create v1.1 ".\PhysicsBench-v1.1-win-x64.exe" --title "v1.1 — 物理实验台 · Physics Bench" --notes "本次更新：…"
Remove-Item -LiteralPath .\PhysicsBench-v1.1-win-x64.exe
```

**不想敲命令**（用 GitHub Desktop）：打开本仓库 → 左下角填 Summary → Commit to main → Push origin → 在 History 里右键本次提交 → Create tag（填 `v1.1`）→ Push → 浏览器进仓库 Releases → Draft a new release → 选 `v1.1` 标签 → 把 `物理实验台.exe` 拖进附件区（网页上传可以保留中文名，也可以手动把附件名改成 `PhysicsBench-v1.1-win-x64.exe`）→ Publish release。

> 注意：GitHub 网页上传单个附件上限 2 GB，EXE 只有约 14 MB，直接传即可。

## 三、GitHub Pages（在线版）

已启用：仓库 **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `/ (root)` → Save**。
约 1 分钟后 <https://1159279429-bot.github.io/physics-bench/> 即为在线版（打开后地址栏加 `#projectile`、`#refraction` 等可直接定位实验）。此后每次 push 到 `main` 会自动重新发布，不用再动 Settings。

- Pages 免费额度：仓库 ≤ 1 GB、每月 100 GB 流量，本项目约 1.5 MB 纯静态，足够；
- 中国大陆访问 `*.github.io` 偶尔偏慢；以后若想要更稳的国内访问，可换 Cloudflare Pages / Gitee Pages（需实名）或自己备案的域名。

## 四、仓库设置（About）

- **Description**：物理实验台 · Physics Bench —— 20 个离线交互式物理仿真（HTML + Canvas），附 Windows 桌面版 EXE
- **Website**：<https://1159279429-bot.github.io/physics-bench/>
- **Topics**：`physics` `physics-simulation` `interactive-simulation` `education` `teaching` `html5-canvas` `vanilla-javascript` `offline` `windows` `pywebview` `pyinstaller`
- 可选项：Settings → Features 勾选 Issues，方便收集反馈（当前程序内没有做在线反馈入口）。

## 五、首次发布已在本机完成的事（2026-12-30）

- [x] 版本号统一为 **v1.0**（`version_info.txt`、`index.html` 关于弹窗、`README.md`、`CHANGELOG.md`、`desktop/app.py` 文档串）
- [x] 新增 `LICENSE`（非商业分享许可）、`CHANGELOG.md`、`.gitignore`、本指南
- [x] 重新打包 EXE（PE 版本 1.0）并放到 `..\物理实验台.exe`
- [x] `git init -b main` + 首个提交 + 标签 `v1.0`
- [x] `gh repo create` 创建公开仓库 `1159279429-bot/physics-bench` 并推送 `main` 与 `v1.0`
- [x] `gh release create v1.0`，附件 `PhysicsBench-v1.0-win-x64.exe`（与本地 `物理实验台.exe` 同一文件，14,846,165 B，SHA-256 `f1edd329e573d2e4bcd8737ed73dfcaeada67dd06ff878d0d06db2d4dd87f5e5`）
- [x] 开启 GitHub Pages（main / root）并验证在线版可访问
- [x] 仓库 About 填好 Description / Website / Topics

## 六、以后要做的（其他平台，到时候再弄）

- **itch.io**：把仓库（或 zip）作为 HTML5 项目上传，EXE 作为 Windows build 上传，可同时保留“源码下载”；
- **Microsoft Store**：PWABuilder 用在线版 URL 走 PWA 打包，或 MSIX 包装 EXE；
- **winget**：先做一个 Inno Setup 安装器（带卸载、静默参数），再向 `microsoft/winget-pkgs` 提 PR。
