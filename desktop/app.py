# -*- coding: utf-8 -*-
"""物理实验台 · Physics Bench —— 桌面版启动器（pywebview + Edge WebView2）
版本：v1.0（与 index.html「关于」、desktop/version_info.txt、README.md、CHANGELOG.md 保持一致）

用系统自带的 WebView2 内核把本目录的 index.html 装进一个独立原生窗口里，
和浏览器打开完全同源同逻辑（经典 <script>、file:// 直接加载，无需服务器）。

运行方式
--------
- 直接运行（开发调试）：   python desktop/app.py [--debug]
- 打包为单文件 EXE：       powershell -ExecutionPolicy Bypass -File desktop/build.ps1
- 打包后的 EXE 双击即用，已内嵌 index.html / style.css / js / assets，不依赖外部文件。

说明
----
- 使用 --windowed 打包后没有控制台；启动失败时可临时用 `python desktop/app.py` 查看报错。
- 图标：窗口图标取自 assets/app_icon.ico；EXE 自身图标在打包时由 --icon 写入资源。
- 「保存画面」：WebView2 里页面的 <a download> 不会触发保存，main.js 检测到
  window.pywebview.api.save_png 时会改调这里的 Api.save_png → 弹原生「另存为」对话框写入 PNG。
"""
from __future__ import annotations

import base64
import pathlib
import re
import sys

APP_TITLE = "物理实验台 · Physics Bench"
WIN_W, WIN_H = 1440, 900          # 期望的初始窗口大小（逻辑像素）
WIN_MIN = (1000, 640)             # 最小窗口（保证三栏布局 + 时间轴不拥挤）
BG_COLOR = "#070b16"              # 与页面底色一致，避免启动白闪


def resource_dir() -> pathlib.Path:
    """资源根目录：打包后为 PyInstaller 的 _MEIPASS，源码运行时为本文件所在目录或其上一级。"""
    meipass = getattr(sys, "_MEIPASS", None)
    if meipass:
        return pathlib.Path(meipass)
    here = pathlib.Path(__file__).resolve().parent
    for cand in (here, here.parent, pathlib.Path.cwd()):
        if (cand / "index.html").is_file():
            return cand
    return here


def initial_size() -> tuple[int, int]:
    """按屏幕大小自适应初始窗口：默认 1440×900，小屏幕上收紧到 94% / 92%，避免超出桌面。"""
    try:
        import ctypes
        user32 = ctypes.windll.user32
        sw, sh = user32.GetSystemMetrics(0), user32.GetSystemMetrics(1)  # 主屏宽、高
        if sw > 0 and sh > 0:
            w = max(WIN_MIN[0], min(WIN_W, int(sw * 0.94)))
            h = max(WIN_MIN[1], min(WIN_H, int(sh * 0.92)))
            return w, h
    except Exception:
        pass
    return WIN_W, WIN_H


def _fatal(msg: str) -> None:
    """无控制台环境下也能看到的报错弹窗。"""
    try:
        import ctypes
        ctypes.windll.user32.MessageBoxW(0, msg, APP_TITLE, 0x10)
    except Exception:
        print(msg, file=sys.stderr)


class Api:
    """暴露给页面 JS 的原生能力（window.pywebview.api.*）。"""

    def __init__(self) -> None:
        # 下划线开头：pywebview 只暴露公开方法，不会把窗口对象递归塞进 api 里
        self._window = None

    def save_png(self, data_url: str, filename: str = "") -> dict:
        """把画布导出的 data:image/png;base64,... 存成 PNG：弹原生「另存为」对话框，用户选位置。"""
        import webview

        m = re.match(r"^data:image/png;base64,(.+)$", data_url or "", re.S)
        if not m:
            return {"ok": False, "error": "bad-image"}
        try:
            raw = base64.b64decode(m.group(1))
        except Exception:
            return {"ok": False, "error": "bad-base64"}

        win = self._window or (webview.windows[0] if webview.windows else None)
        if win is None:
            return {"ok": False, "error": "no-window"}

        fname = re.sub(r'[\\/:*?"<>|]+', "_", filename or "物理实验台.png")
        if not fname.lower().endswith(".png"):
            fname += ".png"

        # 默认落在「图片」文件夹（没有就用用户主目录）
        home = pathlib.Path.home()
        start_dir = home / "Pictures"
        if not start_dir.is_dir():
            start_dir = home

        try:
            picked = win.create_file_dialog(
                webview.FileDialog.SAVE,
                directory=str(start_dir),
                save_filename=fname,
                file_types=("PNG 图片 (*.png)",),
            )
        except Exception as exc:
            return {"ok": False, "error": f"dialog: {exc}"}

        if not picked:
            return {"ok": False, "canceled": True}
        path = pathlib.Path(picked[0] if not isinstance(picked, str) else picked)
        if path.suffix.lower() != ".png":
            path = path.with_suffix(".png")
        try:
            path.write_bytes(raw)
        except Exception as exc:
            return {"ok": False, "error": f"write: {exc}"}
        return {"ok": True, "name": path.name, "path": str(path)}


def main() -> int:
    import webview  # 延迟导入：找不到依赖时上面的报错提示才有机会显示

    base = resource_dir()
    index = base / "index.html"
    icon = base / "assets" / "app_icon.ico"
    if not index.is_file():
        _fatal(f"找不到界面文件：\n{index}\n\n请确认 index.html 与 EXE 一起分发，或重新打包。")
        return 1

    debug = "--debug" in sys.argv
    w, h = initial_size()
    api = Api()

    # Windows 下 Path.as_uri() 会把中文路径、空格正确转义为 file:///... 形式
    window = webview.create_window(
        APP_TITLE,
        url=index.as_uri(),
        width=w,
        height=h,
        min_size=WIN_MIN,
        background_color=BG_COLOR,
        js_api=api,
        text_select=True,      # 允许选中/复制右侧读数与文字
        zoomable=False,        # 关闭 Ctrl+滚轮缩放，避免误触
        confirm_close=False,
    )
    api._window = window

    try:
        webview.start(icon=str(icon) if icon.is_file() else None, debug=debug)
    except Exception as exc:  # 例如系统缺少 WebView2 Runtime
        _fatal(
            "物理实验台启动失败：\n"
            f"{type(exc).__name__}: {exc}\n\n"
            "请确认系统已安装 Microsoft Edge WebView2 Runtime（Win11 默认自带），\n"
            "或改用 Chrome / Edge 直接打开文件夹里的 index.html。"
        )
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
