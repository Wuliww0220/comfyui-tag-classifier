# -*- coding: utf-8 -*-
"""Tag 分类器节点：先选「分类预设」，再选该分类下的「档位」，改 JSON 内容即时生效。

界面：
  1) 下拉「分类预设」（category）—— 自动列出 presets/ 下所有 json 预设库
  2) 下拉「档位」（preset）—— 前端按当前分类过滤，只显示该分类下的档位（标签格式「分类 · 档位名」）
  3) 输出 tag（接 H3 提示词）
  4) 输出 label / info（可选接，方便看当前选的是哪档）

为什么这样设计（对应用户反馈「不懂用」）：
  - 不再手打文件名、不再手打档位名，全部下拉点选；
  - 删掉了巨大的 extra_json 空框，界面干净；
  - 改 presets/*.json 里的 tag 内容，**立即生效不用重启**（执行时实时读盘）；
  - 新增/删除档位或新增 json 文件后，需要重启一次才能刷新下拉选项（ComfyUI 下拉是启动时生成的）。

JSON 格式（二选一）：
  1) 数组： [{"name":"清晨","tag":"……","note":"5000K"}, ...]
  2) 对象： {"title":"时间转换","presets":[ {...}, ... ]}
  title 会显示在下拉里（没写就用文件名）。
"""
import json
import os
from typing import List, Tuple

_PKG_DIR = os.path.dirname(os.path.abspath(__file__))
_PRESET_DIR = os.path.join(_PKG_DIR, "presets")
EMPTY = "（presets 目录为空，请放入 json）"


def _preset_files() -> List[str]:
    """列出可用预设库；下划线开头的 json（如 _template.json）视为模板，不进下拉。"""
    try:
        return sorted(f for f in os.listdir(_PRESET_DIR)
                      if f.lower().endswith(".json") and not f.startswith("_"))
    except Exception:
        return []


def _read_lib(fn: str):
    """返回 (库标题, [(name, tag, note), ...])"""
    path = fn if os.path.isabs(fn) else os.path.join(_PRESET_DIR, fn)
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, dict):
        items = data.get("presets") or data.get("items") or []
        title = str(data.get("title") or "").strip()
    elif isinstance(data, list):
        items, title = data, ""
    else:
        raise ValueError("预设格式错误：需为数组或含 presets 的对象")
    if not title:
        title = os.path.splitext(os.path.basename(path))[0]
    out = []
    for i, it in enumerate(items):
        if isinstance(it, str):
            out.append((str(it), "", ""))
        elif isinstance(it, dict):
            name = str(it.get("name") or it.get("title") or ("档位%d" % (i + 1))).strip()
            tag = str(it.get("tag") or it.get("prompt") or "")
            note = str(it.get("note") or it.get("label") or "").strip()
            out.append((name, tag, note))
    return title, out


def _libraries():
    """返回 [(文件名, 分类名, [(档位名, tag, note), ...])]，分类名自动去重、空库跳过。"""
    libs, used = [], set()
    for fn in _preset_files():
        try:
            title, items = _read_lib(fn)
        except Exception:
            continue
        if not items:
            continue
        cat, i = title, 2
        while cat in used:
            cat = "%s (%d)" % (title, i)
            i += 1
        used.add(cat)
        libs.append((fn, cat, items))
    return libs


def _categories() -> List[str]:
    """分类预设（预设库）下拉选项。"""
    cats = [cat for _fn, cat, _items in _libraries()]
    return cats if cats else [EMPTY]


def _rows():
    """返回 [(档位完整标签, 文件名, 档位名, note, 分类名)]，标签自动去重。"""
    rows, used = [], set()
    for fn, cat, items in _libraries():
        for name, _tag, note in items:
            label = "%s · %s" % (cat, name)
            if label in used:
                i = 2
                while "%s (%d)" % (label, i) in used:
                    i += 1
                label = "%s (%d)" % (label, i)
            used.add(label)
            rows.append((label, fn, name, note, cat))
    return rows


def _choices() -> List[str]:
    labels = [r[0] for r in _rows()]
    return labels if labels else [EMPTY]


class PresetSwitch:
    """一个下拉选档位；预设内容全在 presets/*.json，改文件即时生效。"""

    @classmethod
    def INPUT_TYPES(cls):
        cats = _categories()
        choices = _choices()
        return {
            "required": {
                "category": (cats, {
                    "default": cats[0],
                    "tooltip": "第一步：选分类预设（预设库）。下面的「档位」下拉只显示这个分类下的 tag",
                }),
                "preset": (choices, {
                    "default": choices[0],
                    "tooltip": "第二步：选该分类下的档位。改 presets/*.json 里的 tag 内容立即生效；新增档位/文件需重启一次",
                }),
            }
        }

    RETURN_TYPES = ("STRING", "STRING", "STRING")
    RETURN_NAMES = ("tag", "label", "info")
    FUNCTION = "select"
    CATEGORY = "tag分类器"

    def select(self, category, preset) -> dict:
        rows = _rows()
        if not rows:
            raise RuntimeError("presets 目录里没有任何可用预设，请放入 json 文件")
        labels = [r[0] for r in rows]
        want = (preset or "").strip()
        idx = None
        if want in labels:
            idx = labels.index(want)
        else:  # 宽松：去空格、忽略大小写
            w = want.replace(" ", "").lower()
            for i, lb in enumerate(labels):
                if lb.replace(" ", "").lower() == w:
                    idx = i
                    break
        if idx is None and (category or "").strip():  # 只给了档位名（未带分类前缀）时按分类找
            cat_w = (category or "").strip()
            for i, (_lb, _fn, name, _nt, cat) in enumerate(rows):
                if cat == cat_w and name == want:
                    idx = i
                    break
        if idx is None:  # 旧存档/手填的「文件名::档位名」也兼容
            if "::" in want:
                fn_w, name_w = [x.strip() for x in want.split("::", 1)]
                for i, (_lb, fn, name, _nt, _cat) in enumerate(rows):
                    if fn == fn_w and name == name_w:
                        idx = i
                        break
        if idx is None:
            raise RuntimeError("找不到档位「%s」，当前可选：%s" % (want, " / ".join(labels)))

        label, fn, name, note, _cat = rows[idx]
        _title, items = _read_lib(fn)          # 重新读盘，确保拿到最新 tag
        tag = next((t for n, t, _ in items if n == name), "")
        out_label = ("%s · %s" % (name, note)) if note else name
        info = "%d 档可选 | 当前: %s | 来自 %s" % (len(rows), label, fn)
        # ui.text 会把内容显示在节点上，方便直接看到当前 tag
        return {"ui": {"text": [tag]}, "result": (tag, out_label, info)}


# --------------------------------------------------------------------------
# 供前端「编辑预设」面板调用的 HTTP 接口（ComfyUI 内置 aiohttp 路由）
# --------------------------------------------------------------------------
def _safe_name(fn: str) -> bool:
    return bool(fn) and fn.lower().endswith(".json") and "/" not in fn and "\\" not in fn \
        and not fn.startswith(".")


try:
    from aiohttp import web
    from server import PromptServer

    _routes = PromptServer.instance.routes

    @_routes.get("/preset_switch/files")
    async def _api_files(request):
        return web.json_response({
            "files": _preset_files(),
            "choices": _choices(),
            "categories": _categories(),
            # rows: 每个下拉项对应的分类 / 库文件，供前端做「分类 → 档位」二级联动
            "rows": [{"label": lb, "file": fn, "name": nm, "title": cat} for lb, fn, nm, _nt, cat in _rows()],
        })

    @_routes.get("/preset_switch/load")
    async def _api_load(request):
        fn = request.query.get("file", "")
        if not _safe_name(fn):
            return web.json_response({"error": "文件名不合法"}, status=400)
        path = os.path.join(_PRESET_DIR, fn)
        if not os.path.isfile(path):
            return web.json_response({"error": "文件不存在: %s" % fn}, status=404)
        title, items = _read_lib(fn)
        return web.json_response({
            "file": fn, "title": title,
            "presets": [{"name": n, "note": nt, "tag": t} for n, t, nt in items],
        })

    @_routes.post("/preset_switch/save")
    async def _api_save(request):
        try:
            data = await request.json()
        except Exception:
            return web.json_response({"error": "请求不是合法 JSON"}, status=400)
        fn = str(data.get("file") or "").strip()
        title = str(data.get("title") or "").strip()
        presets = data.get("presets")
        if not _safe_name(fn):
            return web.json_response({"error": "文件名不合法（需以 .json 结尾，不能带路径）"}, status=400)
        if not isinstance(presets, list) or not presets:
            return web.json_response({"error": "至少保留一个档位"}, status=400)
        clean = []
        for i, p in enumerate(presets):
            name = str((p or {}).get("name") or "").strip()
            if not name:
                return web.json_response({"error": "第 %d 档缺少档位名称" % (i + 1)}, status=400)
            clean.append({
                "name": name,
                "note": str((p or {}).get("note") or "").strip(),
                "tag": str((p or {}).get("tag") or ""),
            })
        doc = {"title": title or os.path.splitext(fn)[0], "presets": clean}
        os.makedirs(_PRESET_DIR, exist_ok=True)
        with open(os.path.join(_PRESET_DIR, fn), "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, indent=1)
        return web.json_response({"ok": True, "file": fn, "count": len(clean), "choices": _choices()})

    @_routes.post("/preset_switch/delete")
    async def _api_delete(request):
        try:
            data = await request.json()
        except Exception:
            return web.json_response({"error": "请求不是合法 JSON"}, status=400)
        fn = str(data.get("file") or "").strip()
        if not _safe_name(fn) or fn == "_template.json":
            return web.json_response({"error": "该文件不允许删除"}, status=400)
        path = os.path.join(_PRESET_DIR, fn)
        if os.path.isfile(path):
            os.remove(path)
        return web.json_response({"ok": True, "choices": _choices()})

except Exception as _e:  # 非 ComfyUI 环境（本地脚本测试）下忽略路由注册
    print("[preset-switch] 跳过 HTTP 路由注册:", _e)


NODE_CLASS_MAPPINGS = {"PresetSwitch": PresetSwitch}
NODE_DISPLAY_NAME_MAPPINGS = {"PresetSwitch": "Tag 分类器（选档位即可）"}
