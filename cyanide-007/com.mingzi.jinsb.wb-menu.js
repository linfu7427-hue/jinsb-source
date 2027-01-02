// 文本菜单精简 1.0 - mingzi88066
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 文本编辑菜单精简 —— 移植自 wb
// 用 cls("UIMenu") 调用 SpringBoard 的 UIMenu 构造方法重建子菜单。

var globalBlocked = [
  "自动填充", "格式", "添加链接", "AutoFill", "Format", "Add Link"
];
var textBlocked = [
  "共享", "查看所选内容", "查找所选内容", "查询", "新建快速备忘录", "快速备忘录",
  "搜索网页", "网页搜索", "学习", "Share", "Look Up", "Find Selection",
  "Find Selected Text", "New Quick Note", "Quick Note", "Search Web",
  "Search the Web", "Learn"
];
var anchors = ["拷贝", "复制", "粘贴", "剪切", "全选", "Copy", "Paste", "Cut", "Select All"];

function norm(t) {
  if (typeof t !== "string") return "";
  var s = t.trim();
  while (s.endsWith("…") || s.endsWith("...")) s = s.slice(0, s.endsWith("…") ? -1 : -3).trim();
  return s;
}
function inList(t, list) {
  var s = norm(t);
  if (!s) return false;
  var low = s.toLowerCase();
  return list.some(function (c) { return c.toLowerCase() === low; });
}
function filtered(elements, inText) {
  if (!Array.isArray(elements) || !elements.length) return elements;
  var out = [], changed = false;
  var UIMenu = cls("UIMenu");
  for (var i = 0; i < elements.length; i++) {
    var e = elements[i];
    var title = e ? e.call("title") : null;
    if (inList(title, globalBlocked) || (inText && inList(title, textBlocked))) {
      changed = true;
      continue;
    }
    var cls = e ? String(e.call("class")) : "";
    if (cls.indexOf("UIMenu") >= 0 && UIMenu) {
      var children = e.call("children");
      var sub = filtered(children, inText);
      if (sub !== children) {
        var rebuilt = UIMenu.call("menuWithTitle:image:identifier:options:children:",
          e.call("title"), e.call("image"), e.call("identifier"), e.call("options"), sub);
        if (rebuilt) { out.push(rebuilt); changed = true; continue; }
      }
    }
    out.push(e);
  }
  return changed ? out : elements;
}
function hasAnchor(elements) {
  if (!Array.isArray(elements)) return false;
  return elements.some(function (e) {
    if (inList(e && e.call("title"), anchors)) return true;
    var cls = e ? String(e.call("class")) : "";
    if (cls.indexOf("UIMenu") >= 0) return hasAnchor(e.call("children"));
    return false;
  });
}
function top(elements) { return filtered(elements, hasAnchor(elements)); }
function filterMenu(menu) {
  if (!menu) return menu;
  var ch = menu.call("children");
  var f = top(ch);
  if (f === ch) return menu;
  var UIMenu = cls("UIMenu");
  if (!UIMenu) return menu;
  return UIMenu.call("menuWithTitle:image:identifier:options:children:",
    menu.call("title"), menu.call("image"), menu.call("identifier"), menu.call("options"), f) || menu;
}

hook("+UIMenu", "menuWithTitle:image:identifier:options:children:", function (self, orig, title, image, identifier, options, children) {
  return orig(title, image, identifier, options, top(children));
});
hook("+UIMenu", "menuWithChildren:", function (self, orig, children) {
  return orig(top(children));
});
hook("UITextContextMenuInteraction", "editMenuInteraction:menuForConfiguration:suggestedActions:", function (self, orig, interaction, configuration, suggested) {
  return filterMenu(orig(interaction, configuration, top(suggested)));
});
hook("_UIEditMenuInteractionMenuController", "editMenuInteraction:menuForConfiguration:suggestedActions:", function (self, orig, interaction, configuration, suggested) {
  return filterMenu(orig(interaction, configuration, top(suggested)));
});

var allowed = ["paste:", "copy:", "selectAll:", "_translate:"];
hook("UITextField", "canPerformAction:withSender:", function (self, orig, action, sender) {
  return allowed.indexOf(action) >= 0 ? orig(action, sender) : false;
});
hook("UITextView", "canPerformAction:withSender:", function (self, orig, action, sender) {
  return allowed.indexOf(action) >= 0 ? orig(action, sender) : false;
});
log("WBMenuClean installed");
