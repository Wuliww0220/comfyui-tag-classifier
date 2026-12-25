# ComfyUI Tag 分类器 · ComfyUI Tag Classifier

一个 ComfyUI 自定义节点：把常用提示词 tag 按「预设库」分类放进下拉框，点选即输出对应 tag 文本，不用手打。
A ComfyUI custom node that classifies prompt tags into preset libraries: pick one from the dropdown and the node outputs the matching tag text — no more typing tags by hand.

自带示例 / Bundled examples: 人物 people (`1girl` / `1boy`)、场景 Scene (`city` / `garden`)。

## 项目简介 / About

**中文**：「ComfyUI Tag 分类器」把提示词 tag 按分类整理成 JSON 预设库（一个 JSON = 一个分类库，一个档位 = 一条 tag）。画布节点提供**两级下拉**：先选「分类预设」（分类库），再在「档位」下拉里选该分类下的 tag（选项形如 `人物 people · 1girl`），选中后直接输出对应 tag 文本；节点上还提供「⚙ 编辑预设（增删改档位）」面板，可可视化增删改档位，保存即生效。

**English**: *ComfyUI Tag Classifier* keeps prompt tags in JSON preset libraries (one JSON file = one library, one entry = one tag). The canvas node offers **two-level dropdowns**: pick a "分类预设" (library) first, then pick one of its tags from the "档位" dropdown (options look like `人物 people · 1girl`), and the node outputs the matching tag text. An in-canvas "⚙ 编辑预设（增删改档位）" panel lets you add, edit and delete entries visually; changes take effect on save.

### 功能特性 / Features

- 两级下拉：先选分类预设，档位下拉只列该分类下的 tag，不再把所有分类的 tag 混在一张长列表里。 / Two-level dropdowns: pick the category (preset library) first; the tag dropdown then lists only that category's entries instead of mixing every category into one long list.
- 输出 `tag` / `label` / `info` 三路字符串。 / Outputs three strings: `tag`, `label`, `info`.
- 改 `presets/*.json` 里的 tag 内容即时生效，无需重启 ComfyUI。 / Editing tag text in `presets/*.json` takes effect immediately — no ComfyUI restart needed.
- 增删档位或新增 JSON 文件后，重启一次 ComfyUI 刷新下拉列表。 / Adding/removing entries or JSON files requires one ComfyUI restart to refresh the dropdown.
- 节点界面直接显示当前档位的 tag 文本。 / The node UI displays the current tag text directly.
- 零第三方依赖：只用 Python 标准库和 ComfyUI 自带的 aiohttp / server。 / No third-party dependencies: only the Python standard library plus ComfyUI's bundled `aiohttp` / `server`.

## 目录结构 / Repository Layout

```text
comfyui-tag-classifier/
├── __init__.py                 # 节点入口 / entry point
├── tag_classifier_nodes.py     # 节点实现 / node implementation
├── presets/
│   ├── people.json             # 人物 people: 1girl / 1boy
│   └── scene.json              # 场景 Scene: city / garden
├── web/
│   └── tag_classifier.js       # 画布前端扩展（编辑预设面板）/ canvas frontend extension
└── README.md
```

## 安装 / Installation

**中文**
1. 把本仓库放进 ComfyUI 的 `custom_nodes/` 目录：
   ```bash
   cd ComfyUI/custom_nodes
   git clone https://github.com/liuyanfu10086-hue/comfyui-tag-classifier.git
   ```
   也可以直接下载仓库 ZIP，解压后确保文件夹名为 `comfyui-tag-classifier`。
2. 重启 ComfyUI。
3. 在画布里搜索节点 **Tag 分类器（选档位即可）**（分类 `tag分类器`，类名 `PresetSwitch`）。
4. 页面若未刷新出来，按 `F5` 刷新浏览器即可。

**English**
1. Put this repository into ComfyUI's `custom_nodes/` folder:
   ```bash
   cd ComfyUI/custom_nodes
   git clone https://github.com/liuyanfu10086-hue/comfyui-tag-classifier.git
   ```
   Or download the repository ZIP, extract it and keep the folder named `comfyui-tag-classifier`.
2. Restart ComfyUI.
3. Search for the node **Tag 分类器（选档位即可）** in the canvas (category `tag分类器`, class `PresetSwitch`).
4. If the node does not appear, press `F5` to refresh the browser.

## 使用说明 / Usage

**中文**
- 节点有两个下拉参数，**先分类、后档位**：
  1. `category`（分类预设）：列出所有预设库，如 `人物 people`、`场景 Scene`。
  2. `preset`（档位）：只列出当前分类下的档位，选项格式为「分类 · 档位名」：
     - `人物 people · 1girl` → 输出 `1girl`
     - `人物 people · 1boy` → 输出 `1boy`
     - `场景 Scene · city` → 输出 `city`
     - `场景 Scene · garden` → 输出 `garden`
  - 切换分类后，档位下拉会立刻只显示新分类下的 tag。
- 输出端：
  - `tag`：完整 tag 文本（接到后面的提示词节点）
  - `label`：档位名（有 `note` 时显示 `档位名 · 备注`）
  - `info`：可选档位数量 / 当前下拉标签 / 来源文件
- 改档位内容：打开 `presets/*.json` 直接改并保存，回到画布重新排队即可（无需重启）。
- 可视化编辑：在节点上点「⚙ 编辑预设（增删改档位）」，可在面板里增删改档位、新建或删除预设库文件，保存后下拉立即刷新。
- 增删档位或新增 JSON 文件后，需要重启一次 ComfyUI 才会刷新下拉列表。

**English**
- The node has two dropdown inputs — **category first, then entry**:
  1. `category` (preset library): lists all libraries, e.g. `人物 people`, `场景 Scene`.
  2. `preset` (entry): lists only the entries under the current category, labelled `Category · entry name`:
     - `人物 people · 1girl` → outputs `1girl`
     - `人物 people · 1boy` → outputs `1boy`
     - `场景 Scene · city` → outputs `city`
     - `场景 Scene · garden` → outputs `garden`
  - Switching the category immediately filters the entry dropdown to that category's tags.
- Outputs:
  - `tag`: full tag text (connect to downstream prompt nodes)
  - `label`: entry name (or `entry name · note` when `note` is set)
  - `info`: number of available entries / current dropdown label / source file
- To change tag text: edit `presets/*.json` and save; re-run the queue in the canvas (no restart needed).
- Visual editing: click "⚙ 编辑预设（增删改档位）" on the node to add / edit / delete entries, or to create / delete preset library files. The dropdown refreshes right after saving.
- After adding or removing entries or JSON files, restart ComfyUI once to refresh the dropdown list.

## 预设库 JSON 格式 / Preset Format

对象格式（推荐）或纯数组格式都支持。 / Both the object form (recommended) and a plain array form are supported.

```json
{
 "title": "人物 people",
 "presets": [
  {"name": "1girl", "note": "", "tag": "1girl"},
  {"name": "1boy", "note": "", "tag": "1boy"}
 ]
}
```

| 字段 / Field | 必填 / Required | 说明 / Description |
|---|---|---|
| `title` | 否 / No | 预设库显示名，缺省用文件名 / library display name (defaults to the file name) |
| `presets[].name` | 是 / Yes | 档位名（唯一，下拉显示）/ entry name (unique, shown in the dropdown) |
| `presets[].tag` | 是 / Yes | 该档位输出的提示词文本 / prompt text output for this entry |
| `presets[].note` | 否 / No | 备注（显示在 `label` 输出中）/ note (shown in the `label` output) |

- 文件名以 `_` 开头的 JSON（如 `_template.json`）会被当作模板，不出现在下拉里。 / JSON files whose names start with `_` are treated as templates and skipped in the dropdown.
- 一个 JSON 文件就是一个预设库；把新文件放进 `presets/` 后重启即可出现新分类。 / One JSON file = one preset library; drop a new file into `presets/` and restart to add a category.

## 中英文对照 / Chinese–English Glossary

| 中文 | English | 说明 / Notes |
|---|---|---|
| Tag 分类器 | Tag Classifier | 项目名（仓库 `comfyui-tag-classifier`）/ project name (repo `comfyui-tag-classifier`) |
| 预设库 | Preset library | 一个 JSON 文件 / one JSON file |
| 档位 / 预设 | Preset entry | 下拉里的一个选项 / one dropdown option |
| 提示词 tag | Prompt tag | 节点输出的文本 / the text output by the node |
| 节点类名 | Node class name | `PresetSwitch` |
| 标签（label） | Label | 输出端：档位名 · 备注 / output: entry name · note |
| 信息（info） | Info | 输出端：档位数量 / 来源文件 / output: entry count / source file |
