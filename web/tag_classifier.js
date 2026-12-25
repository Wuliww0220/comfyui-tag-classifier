import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

/* =========================================================================
   预设切换 · 前端
   1) 每个节点可绑定一个预设库（node.properties.presetLibrary），
      下拉只列这个库的档位 → 不同工作流的预设互相独立。
   2) 「⚙ 编辑预设」按钮打开可视化面板，增删改档位，保存后立即刷新下拉。
   ========================================================================= */

const STYLE_ID = "ps-panel-style";

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const css = `
  .ps-mask{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:99999;display:flex;align-items:center;justify-content:center;}
  .ps-panel{width:min(720px,92vw);max-height:86vh;display:flex;flex-direction:column;
    background:#1e1e1e;color:#ddd;border:1px solid #444;border-radius:10px;
    box-shadow:0 12px 40px rgba(0,0,0,.6);font:13px/1.5 system-ui,"Microsoft YaHei",sans-serif;overflow:hidden;}
  .ps-head{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid #333;background:#252525;}
  .ps-head b{font-size:14px;font-weight:600;color:#eee;margin-right:6px;}
  .ps-body{padding:12px 14px;overflow:auto;display:flex;flex-direction:column;gap:10px;}
  .ps-foot{display:flex;gap:8px;padding:12px 14px;border-top:1px solid #333;background:#212121;}
  .ps-panel input,.ps-panel select,.ps-panel textarea{
    background:#2b2b2b;color:#e8e8e8;border:1px solid #454545;border-radius:6px;
    padding:6px 8px;font:inherit;outline:none;}
  .ps-panel input[type=checkbox]{padding:0;width:14px;height:14px;accent-color:#3f82c9;}
  .ps-panel input:focus,.ps-panel textarea:focus,.ps-panel select:focus{border-color:#5b9dd9;}
  .ps-panel button{background:#3a3a3a;color:#ddd;border:1px solid #505050;border-radius:6px;
    padding:6px 11px;cursor:pointer;font:inherit;}
  .ps-panel button:hover{background:#474747;}
  .ps-panel button:disabled{opacity:.45;cursor:not-allowed;}
  .ps-primary{background:#2f6fb0!important;border-color:#3f82c9!important;color:#fff!important;}
  .ps-primary:hover{background:#3a80c8!important;}
  .ps-danger{color:#ff8f8f!important;}
  .ps-item{border:1px solid #383838;border-radius:8px;background:#232323;padding:8px 10px;display:flex;flex-direction:column;gap:6px;}
  .ps-row{display:flex;gap:8px;align-items:center;}
  .ps-row .ps-name{flex:0 0 180px;}
  .ps-row .ps-note{flex:1 1 auto;}
  .ps-tag{width:100%;min-height:76px;resize:vertical;line-height:1.55;}
  .ps-hint{color:#8a8a8a;font-size:12px;}
  .ps-grow{flex:1 1 auto;min-width:60px;}
  .ps-err{color:#ff8686;font-size:12px;min-height:16px;}
  .ps-lab{display:flex;align-items:center;gap:6px;color:#cfcfcf;font-size:12px;cursor:pointer;}
  `;
  const s = document.createElement("style");
  s.id = STYLE_ID;
  s.textContent = css;
  document.head.appendChild(s);
}

async function jget(path) {
  const r = await api.fetchApi(path);
  return await r.json();
}
async function jpost(path, body) {
  const r = await api.fetchApi(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return await r.json();
}

/* ---------- 元数据缓存 + 二级联动：分类预设（category）→ 档位（preset） ---------- */
const PSMeta = { data: null };

async function ensureMeta(force) {
  if (!force && PSMeta.data) return PSMeta.data;
  try {
    PSMeta.data = await jget("/preset_switch/files");
  } catch (e) {
    console.error("[preset-switch] 读取预设列表失败", e);
    PSMeta.data = { files: [], choices: [], categories: [], rows: [] };
  }
  return PSMeta.data;
}

function libLabels(file) {
  const rows = PSMeta.data?.rows || [];
  return rows.filter((r) => r.file === file).map((r) => r.label);
}

function categoryTitles(rows) {
  const out = [];
  for (const r of rows) if (r.title && !out.includes(r.title)) out.push(r.title);
  return out;
}

/**
 * 二级联动：先在 category 里选分类预设，preset 下拉只列该分类下的档位。
 * 只改 options.values，不动合法的已保存值；分类不合法时从当前 preset 反查所属分类。
 */
function applyFilter(node, opts) {
  const meta = PSMeta.data;
  if (!meta) return;
  const rows = meta.rows || [];
  const wCat = node.widgets?.find((x) => x.name === "category");
  const wPreset = node.widgets?.find((x) => x.name === "preset");
  if (!wPreset) return;

  // 编辑面板勾了「本节点只显示这个库」时，分类下拉只留这一个分类
  const lib = node.properties?.presetLibrary || "";
  let cats = categoryTitles(rows);
  if (lib) {
    const sub = rows.filter((r) => r.file === lib);
    if (sub.length) cats = [sub[0].title];
  }
  if (!cats.length) cats = meta.categories || [];

  if (wCat) {
    wCat.options = wCat.options || {};
    wCat.options.values = cats.length ? cats : [""];
    if (cats.length && !cats.includes(wCat.value)) {
      const rowOfPreset = rows.find((r) => r.label === wPreset.value);
      if (rowOfPreset && cats.includes(rowOfPreset.title)) wCat.value = rowOfPreset.title;
      else wCat.value = cats[0];
    }
  }

  const catNow = wCat ? wCat.value : null;
  let vals = catNow ? rows.filter((r) => r.title === catNow).map((r) => r.label) : [];
  if (!vals.length) vals = meta.choices || [];
  wPreset.options = wPreset.options || {};
  wPreset.options.values = vals;
  if (opts?.forceFirst && vals.length && !vals.includes(wPreset.value)) {
    wPreset.value = vals[0];
  }
  node.setDirtyCanvas(true, true);
}

const PSNode = {
  state: { file: null, title: "", presets: [] },

  async open(node, widget) {
    injectStyle();
    const st = this.state;
    let meta;
    try {
      meta = await ensureMeta(true);
    } catch (e) {
      alert("读取预设列表失败：" + e);
      return;
    }
    const files = (meta.files || []).filter((f) => !f.startsWith("_"));
    if (!files.length) {
      alert("presets 目录里没有可编辑的 json 文件");
      return;
    }
    // 优先打开节点绑定的库；否则按当前下拉值反查；都没有就用第一个
    const bound = node.properties?.presetLibrary;
    const curRow = (meta.rows || []).find((r) => r.label === widget.value);
    st.file =
      bound && files.includes(bound)
        ? bound
        : curRow && files.includes(curRow.file)
        ? curRow.file
        : files[0];

    const mask = document.createElement("div");
    mask.className = "ps-mask";
    const panel = document.createElement("div");
    panel.className = "ps-panel";
    mask.appendChild(panel);

    // head
    const head = document.createElement("div");
    head.className = "ps-head";
    head.innerHTML = `<b>编辑预设</b>`;
    const sel = document.createElement("select");
    sel.className = "ps-grow";
    files.forEach((f) => {
      const o = document.createElement("option");
      o.value = f;
      o.textContent = f;
      sel.appendChild(o);
    });
    sel.value = st.file;
    const btnNew = document.createElement("button");
    btnNew.textContent = "＋新建库";
    const btnDelFile = document.createElement("button");
    btnDelFile.className = "ps-danger";
    btnDelFile.textContent = "删除此库";
    const btnClose = document.createElement("button");
    btnClose.textContent = "✕";
    head.append(sel, btnNew, btnDelFile, btnClose);

    // body
    const body = document.createElement("div");
    body.className = "ps-body";
    const titleInput = document.createElement("input");
    titleInput.placeholder = "预设库名称（显示在下拉里，如：四季转换）";

    // 只显示本库：勾上就把节点绑定到这个库
    const onlyLab = document.createElement("label");
    onlyLab.className = "ps-lab";
    const onlyCb = document.createElement("input");
    onlyCb.type = "checkbox";
    onlyCb.checked = !!bound;
    onlyLab.append(onlyCb, document.createTextNode("本节点只显示这个库的档位（每个工作流互不干扰）"));

    const hint = document.createElement("div");
    hint.className = "ps-hint";
    hint.textContent =
      "每档：档位名称 / 备注（可留空）/ 提示词。改完点「保存」，节点下拉立即刷新，不用重启。取消上面的勾选 = 这个节点恢复显示所有库。";
    const list = document.createElement("div");
    list.style.display = "flex";
    list.style.flexDirection = "column";
    list.style.gap = "10px";
    const err = document.createElement("div");
    err.className = "ps-err";
    body.append(titleInput, onlyLab, hint, list, err);

    // foot
    const foot = document.createElement("div");
    foot.className = "ps-foot";
    const btnAdd = document.createElement("button");
    btnAdd.textContent = "＋ 添加档位";
    const spacer = document.createElement("div");
    spacer.className = "ps-grow";
    const btnCancel = document.createElement("button");
    btnCancel.textContent = "取消";
    const btnSave = document.createElement("button");
    btnSave.className = "ps-primary";
    btnSave.textContent = "保存";
    foot.append(btnAdd, spacer, btnCancel, btnSave);

    panel.append(head, body, foot);
    document.body.appendChild(mask);

    const close = () => mask.remove();

    const renderItems = () => {
      list.innerHTML = "";
      st.presets.forEach((p, i) => {
        const item = document.createElement("div");
        item.className = "ps-item";
        const row = document.createElement("div");
        row.className = "ps-row";
        const nameI = document.createElement("input");
        nameI.className = "ps-name";
        nameI.placeholder = "档位名称（如 春）";
        nameI.value = p.name || "";
        nameI.oninput = () => (st.presets[i].name = nameI.value);
        const noteI = document.createElement("input");
        noteI.className = "ps-note";
        noteI.placeholder = "备注（可选，如 嫩绿新叶）";
        noteI.value = p.note || "";
        noteI.oninput = () => (st.presets[i].note = noteI.value);
        const del = document.createElement("button");
        del.className = "ps-danger";
        del.textContent = "删除";
        del.onclick = () => {
          st.presets.splice(i, 1);
          renderItems();
        };
        row.append(nameI, noteI, del);
        const tagI = document.createElement("textarea");
        tagI.className = "ps-tag";
        tagI.placeholder = "这一档的完整提示词（会直接发给模型）";
        tagI.value = p.tag || "";
        tagI.oninput = () => (st.presets[i].tag = tagI.value);
        item.append(row, tagI);
        list.appendChild(item);
      });
      if (!st.presets.length) {
        const empty = document.createElement("div");
        empty.className = "ps-hint";
        empty.textContent = "还没有档位，点下面「＋ 添加档位」。";
        list.appendChild(empty);
      }
    };

    const loadFile = async (fn) => {
      err.textContent = "";
      try {
        const d = await jget("/preset_switch/load?file=" + encodeURIComponent(fn));
        if (d.error) {
          err.textContent = d.error;
          return;
        }
        st.file = fn;
        st.title = d.title || "";
        st.presets = (d.presets || []).map((x) => ({ name: x.name, note: x.note || "", tag: x.tag || "" }));
        titleInput.value = st.title;
        renderItems();
      } catch (e) {
        err.textContent = "读取失败：" + e;
      }
    };

    // 切库时，若节点已绑定则同步切换绑定（所见即所得）
    sel.onchange = async () => {
      await loadFile(sel.value);
      if (onlyCb.checked) {
        node.properties.presetLibrary = st.file;
        await ensureMeta(true);
        applyFilter(node, { forceFirst: true });
      }
    };
    titleInput.oninput = () => (st.title = titleInput.value);

    onlyCb.onchange = async () => {
      if (onlyCb.checked) {
        node.properties.presetLibrary = st.file;
        await ensureMeta(true);
        applyFilter(node, { forceFirst: true });
      } else {
        delete node.properties.presetLibrary;
        await ensureMeta(true);
        applyFilter(node);
      }
    };

    btnAdd.onclick = () => {
      st.presets.push({ name: "新档位" + (st.presets.length + 1), note: "", tag: "" });
      renderItems();
      list.lastElementChild?.querySelector(".ps-name")?.focus();
    };
    btnCancel.onclick = close;
    btnClose.onclick = close;
    mask.onclick = (e) => {
      if (e.target === mask) close();
    };

    btnSave.onclick = async () => {
      err.textContent = "";
      const clean = st.presets.filter((p) => (p.name || "").trim());
      if (!clean.length) {
        err.textContent = "至少要有一个有名称的档位";
        return;
      }
      btnSave.disabled = true;
      try {
        const d = await jpost("/preset_switch/save", { file: st.file, title: st.title, presets: clean });
        if (d.error) {
          err.textContent = d.error;
          return;
        }
        if (onlyCb.checked) node.properties.presetLibrary = st.file;
        else delete node.properties.presetLibrary;
        await ensureMeta(true);
        applyFilter(node, { forceFirst: onlyCb.checked });
        close();
      } catch (e) {
        err.textContent = "保存失败：" + e;
      } finally {
        btnSave.disabled = false;
      }
    };

    btnNew.onclick = async () => {
      const fn = prompt("新预设库文件名（英文，自动补 .json）：", "my_presets");
      if (!fn) return;
      const name = fn.trim().replace(/\.json$/i, "") + ".json";
      if (!/^[\w\-]+\.json$/.test(name)) {
        err.textContent = "文件名只能用英文/数字/下划线/短横线";
        return;
      }
      const d = await jpost("/preset_switch/save", {
        file: name,
        title: name.replace(/\.json$/i, ""),
        presets: [{ name: "档位一", note: "", tag: "" }],
      });
      if (d.error) {
        err.textContent = d.error;
        return;
      }
      const o = document.createElement("option");
      o.value = name;
      o.textContent = name;
      sel.appendChild(o);
      sel.value = name;
      await loadFile(name);
      // 新建的库默认绑定给当前节点，免得下拉里看不见
      onlyCb.checked = true;
      node.properties.presetLibrary = name;
      await ensureMeta(true);
      applyFilter(node, { forceFirst: true });
    };

    btnDelFile.onclick = async () => {
      if (!confirm(`确定删除 ${st.file} ？此操作不可撤销`)) return;
      const d = await jpost("/preset_switch/delete", { file: st.file });
      if (d.error) {
        err.textContent = d.error;
        return;
      }
      if (node.properties.presetLibrary === st.file) delete node.properties.presetLibrary;
      await ensureMeta(true);
      applyFilter(node);
      close();
    };

    await loadFile(st.file);
  },
};

app.registerExtension({
  name: "preset-switch.editor",
  async beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData.name !== "PresetSwitch") return;
    await ensureMeta(false);

    const onNodeCreated = nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated = function () {
      const r = onNodeCreated?.apply(this, arguments);
      const node = this;
      const w = node.widgets?.find((x) => x.name === "preset");
      if (!w) return r;

      // 分类预设换了 → 档位下拉立刻只显示新分类下的 tag
      const wCat = node.widgets?.find((x) => x.name === "category");
      if (wCat) {
        const origCb = wCat.callback;
        wCat.callback = function (...args) {
          const out = origCb?.apply(this, args);
          applyFilter(node, { forceFirst: true });
          return out;
        };
      }

      const btn = node.addWidget("button", "⚙ 编辑预设（增删改档位）", null, () => {
        PSNode.open(node, w).catch((e) => console.error("[preset-switch]", e));
      });
      btn.serialize = false;
      btn.computeSize = () => [node.size[0] - 20, 24];

      ensureMeta(false).then(() => applyFilter(node));
      return r;
    };

    // 打开已有工作流时：widgets_values 落地后再按分类裁剪一次；兼容旧版单下拉存档（只有 1 个值）
    const onConfigure = nodeType.prototype.onConfigure;
    nodeType.prototype.onConfigure = function (info) {
      const r = onConfigure?.apply(this, arguments);
      const node = this;
      ensureMeta(false).then(() => {
        const wv = info?.widgets_values;
        if (Array.isArray(wv) && wv.length === 1 && PSMeta.data) {
          const old = wv[0];
          const rows = PSMeta.data.rows || [];
          const row = rows.find((x) => x.label === old) || rows.find((x) => x.name === old);
          const wCat = node.widgets?.find((x) => x.name === "category");
          const wPreset = node.widgets?.find((x) => x.name === "preset");
          if (row && wCat && wPreset) {
            wCat.value = row.title || row.label;
            wPreset.value = row.label;
          }
        }
        applyFilter(node);
      });
      return r;
    };
  },
});
