// 动画速度 · 动画速率调整 1.1 - alexis
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 动画速率调整 for jinsb 1.1 —— 按 DarkSword-Tweaks/override_drag_coefficient.m 的思路移植。
//
// 原理：UIKit 的 UIView/CA 动画时长都会乘上全局“动画拖拽系数” UIAnimationDragCoefficient
// （1.0 = 系统原速，小于 1 变快，大于 1 变慢）。原版重写工具在别的进程里用漏洞读写 SpringBoard 内存，
// 定位 _SetUIAnimationDragCoefficient 写的那个全局变量并直接改它；本插件在 jinsb 的远程调用里做同样的事：
//
// 定位（都在 SpringBoard 进程里完成）：
//   1. 取 UIView -layoutSubviews 的方法实现（IMP）当锚点，从这一页向下每 16KB 扫 Mach-O 头
//      （magic 0xfeedfacf、cputype arm64、filetype MH_DYLIB），找到 UIKitCore 的镜像头；
//   2. 读 load commands，取出导出表（LC_DYLD_INFO_ONLY 或 LC_DYLD_EXPORTS_TRIE）在内存里的位置；
//   3. 在导出 trie 里查 _SetUIAnimationDragCoefficient，得到它的运行时地址；
//   4. 读这个函数的前 80 条 ARM64 指令，用和 DarkSword 一样的规则找出它写的全局变量 g、
//      gating 用的 revVar/revOnce，以及 valOff/revOff 和 float/double；
//   5. 写入（iOS 18+/26 的 gating）：revVar 至少 1 → 写哨兵 0x7fffffff 到 g+revOff → 写系数到 g+valOff；
//      iOS 17：直接写 32 位 float。写完回读校验。
//
// 远程读写手段（jinsb 只能发 ObjC 消息，参数里的地址数字会原样送进 SpringBoard）：
//   读：cls("NSData").dataWithBytesNoCopy:length:freeWhenDone:NO —— 参数是 void*（^v），
//       SpringBoard 里的 NSData 引用那段内存，jinsb 再把内容复制回来（单次 <= 0x40000 字节走复制，否则返回代理）。
//   写：cls("NSScanner") 在 SpringBoard 里把字符串解析成 double/float/int 并写到给定地址
//       （scanDouble: 参数是 ^d，scanInt: 是 ^i，scanFloat: 是 ^f）。
//
// 任何一步失败就退回写 com.apple.UIKit 偏好里的 UIAnimationDragCoefficient（重启 SpringBoard 后生效），
// 并把失败原因打进日志，日志关键字：“动画速率：”。

const state = {
  pct: 100,        // 动画速度百分比，100 = 系统原速
  enabled: true,
  applied: false,  // 是否已经往内存里写过非 1.0 的系数
  info: null,      // 定位结果缓存：{ g, valOff, revOff, revVar, gated, isFloat } 或 { error: "..." }
  busy: false
};

// ---------------- 基础工具 ----------------
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64REV = {};
for (let i = 0; i < B64.length; i++) B64REV[B64.charAt(i)] = i;

function b64decode(s) {
  const out = [];
  let buf = 0, bits = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charAt(i);
    if (ch === "=") break;
    const v = B64REV[ch];
    if (v === undefined) continue;
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
    }
  }
  return out;
}

function hex(v) { return "0x" + Math.floor(v).toString(16); }

function u32(b, o) {
  return ((b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0);
}

function u64(b, o) {
  const lo = (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
  const hi = (b[o + 4] | (b[o + 5] << 8) | (b[o + 6] << 16) | (b[o + 7] << 24)) >>> 0;
  return lo + hi * 4294967296;
}

// IMP / 指针可能带 PAC 签名（高位数 > 2^53 时 jinsb 会给一个 JSPtr 对象，toString 是 "0x..."）。
// 有效用户态地址都在低 48 位里。
function stripPtr(v) {
  if (typeof v === "number") {
    if (!isFinite(v) || v <= 0) return 0;
    return v % 281474976710656;
  }
  if (v === null || v === undefined) return 0;
  const s = String(v);
  const m = /0x([0-9a-fA-F]+)/.exec(s);
  if (!m) return 0;
  return parseInt(m[1].slice(-12), 16);
}

// ---------------- SpringBoard 内存读写 ----------------
function readMem(addr, len) {
  if (!(len > 0)) return [];
  const data = cls("NSData").dataWithBytesNoCopy_length_freeWhenDone_(addr, len, false);
  if (!data) throw new Error("NSData 返回 nil");
  const b64 = String(data.base64EncodedStringWithOptions_(0));
  const out = b64decode(b64);
  if (out.length > len) out.length = len;
  return out;
}

function readMemChunks(addr, size) {
  const CH = 0x30000;                 // 192KB，低于 jinsb 复制 NSData 的 0x40000 上限
  const out = [];
  for (let p = 0; p < size; p += CH) {
    const n = Math.min(CH, size - p);
    const part = readMem(addr + p, n);
    for (let i = 0; i < part.length; i++) out.push(part[i]);
  }
  return out;
}

function readU32At(addr) {
  return u32(readMem(addr, 4), 0);
}

function readDoubleAt(addr) {
  const b = readMem(addr, 8);
  if (typeof DataView !== "undefined") {
    const dv = new DataView(new ArrayBuffer(8));
    for (let i = 0; i < 8; i++) dv.setUint8(i, b[i] || 0);
    return dv.getFloat64(0, true);
  }
  return NaN;
}

function writeDoubleAt(addr, v) {
  const sc = cls("NSScanner").scannerWithString_(String(v));
  if (!sc) throw new Error("NSScanner 为 nil");
  sc.scanDouble_(addr);
}

function writeFloatAt(addr, v) {
  const sc = cls("NSScanner").scannerWithString_(String(v));
  if (!sc) throw new Error("NSScanner 为 nil");
  sc.scanFloat_(addr);
}

function writeIntAt(addr, v) {
  const sc = cls("NSScanner").scannerWithString_(String(v));
  if (!sc) throw new Error("NSScanner 为 nil");
  sc.scanInt_(addr);
}

// ---------------- 导出 trie 查找 ----------------
// 节点：uleb terminalSize | u8 childCount | 每个子节点: 边字符串(NUL 结尾) + uleb 子节点偏移 | terminal 数据
// terminal 数据：uleb flags；非 reexport 时紧跟 uleb address（相对镜像头的偏移）。
function lookupExport(trie, target, layout) {
  let found = -1;
  function uleb(p) {
    let v = 0, shift = 0, b = 0;
    while (p < trie.length) {
      b = trie[p++];
      v |= (b & 0x7f) << shift;
      if (b < 0x80) break;
      shift += 7;
      if (shift > 35) break;
    }
    return [v >>> 0, p];
  }
  function walk(pos, prefix, depth) {
    if (found >= 0 || pos >= trie.length || depth > 200) return;
    let r = uleb(pos);
    const tsize = r[0];
    pos = r[1];
    if (pos >= trie.length) return;
    // layout 0：children 在前、terminal 数据在 children 之后；layout 1：terminal 数据紧跟 childCount，children 在其后
    let childPos = (layout === 1) ? pos + tsize : pos;
    if (childPos >= trie.length) return;
    const nchild = trie[childPos++];
    const kids = [];
    for (let i = 0; i < nchild; i++) {
      let s = "";
      while (childPos < trie.length && trie[childPos] !== 0) { s += String.fromCharCode(trie[childPos]); childPos++; }
      if (childPos >= trie.length) return;
      childPos++;                              // NUL
      r = uleb(childPos);
      childPos = r[1];
      kids.push([s, r[0]]);
    }
    const termPos = (layout === 1) ? pos : childPos;
    if (tsize > 0 && prefix === target) {
      let p = termPos;
      r = uleb(p);                              // flags
      const flags = r[0];
      p = r[1];
      if ((flags & 0x08) === 0) {               // 不是 reexport
        r = uleb(p);
        found = r[0];
      }
      return;
    }
    for (let i = 0; i < kids.length; i++) {
      if (found >= 0) return;
      const np = prefix + kids[i][0];
      if (np.length <= target.length && target.slice(0, np.length) === np) {
        walk(kids[i][1], np, depth + 1);
      }
    }
  }
  walk(0, "", 0);
  return found;
}

// ---------------- 反汇编 _SetUIAnimationDragCoefficient ----------------
// 与 DarkSword 的 find_drag 相同的指令识别规则（运行时地址直接算，不需要 slide 修正）。
function analyzeDrag(fnAddr) {
  let pc = fnAddr;
  let code = readMem(pc, 400);
  let ins = [];
  for (let i = 0; i < 80 && (i + 1) * 4 <= code.length; i++) ins.push(u32(code, i * 4));

  // 开头若是跳转（B/BL），跟过去
  for (let i = 0; i < 4 && i < ins.length; i++) {
    if (((ins[i] & 0xfc000000) >>> 0) === 0x14000000) {
      const delta = (ins[i] << 6) >> 4;
      pc = pc + i * 4 + delta;
      code = readMem(pc, 400);
      ins = [];
      for (let k = 0; k < 80 && (k + 1) * 4 <= code.length; k++) ins.push(u32(code, k * 4));
      break;
    }
  }

  const pg = [], pv = [];
  for (let i = 0; i < 32; i++) { pg.push(0); pv.push(0); }
  let g = 0, rV = 0, rO = 0, vOff = 0, rOff = 0;
  let isFloat = false;

  for (let i = 0; i < ins.length; i++) {
    const u = ins[i] >>> 0;
    const rd = u & 31, rn = (u >>> 5) & 31;
    const ipc = pc + i * 4;
    if (u === 0xd65f03c0 || u === 0xd65f0bff || u === 0xd65f0fff) break;

    if (((u & 0x9f000000) >>> 0) === 0x90000000) {                 // ADRP
      const lo = (u >>> 29) & 3;
      const hi = (u >>> 5) & 0x7ffff;
      let pgOff = ((hi << 2) | lo) & 0x1fffff;
      if (pgOff >= 0x100000) pgOff -= 0x200000;                     // 21 位有符号
      pg[rd] = Math.floor(ipc / 4096) * 4096 + pgOff * 4096;
      pv[rd] = 0;
    } else if (((u & 0xff800000) >>> 0) === 0x91000000 && pg[rn]) { // ADD imm
      pv[rd] = pg[rn] + ((u >>> 10) & 0xfff);
    } else if (((u & 0xffc00000) >>> 0) === 0xf9400000 && pg[rn] && !rO) { // LDR Xt
      rO = pg[rn] + ((u >>> 10) & 0xfff) * 8;
    } else if (((u & 0xffc00000) >>> 0) === 0xb9400000 && pg[rn] && !rV) { // LDR Wt
      rV = pg[rn] + ((u >>> 10) & 0xfff) * 4;
    } else if (((u & 0xff800000) >>> 0) === 0xfd000000 && !g) {     // STR Dt -> double
      const base = pv[rn] ? pv[rn] : pg[rn];
      if (base) { g = base; vOff = ((u >>> 10) & 0xfff) * 8; isFloat = false; }
    } else if (((u & 0xffc00000) >>> 0) === 0xbd000000 && !g) {     // STR St -> float
      const base = pv[rn] ? pv[rn] : pg[rn];
      if (base) { g = base; vOff = ((u >>> 10) & 0xfff) * 4; isFloat = true; }
    } else if (((u & 0xff800000) >>> 0) === 0xb9000000 && g && pv[rn] === g) { // STR Wt -> sentinel
      rOff = ((u >>> 10) & 0xfff) * 4;
      break;
    }
  }

  if (!g) return { error: "反汇编没找到全局变量的 STR Dt/St 指令" };
  const gated = !!(rV && rO && (rO === rV + 8 || rV === rO + 8));
  return {
    g: g, revVar: rV, revOnce: rO,
    valOff: (gated && !vOff) ? 8 : vOff,
    revOff: rOff, gated: gated, isFloat: isFloat
  };
}

// ---------------- 定位 ----------------
function locate() {
  if (state.info) return state.info;

  // 0) 先看看 NSData 的读内存方法参数类型是否能用数字地址（应为 ^v / r^v；若是 * 就不能传数字）
  try {
    const sig = cls("NSData").methodSignatureForSelector_("dataWithBytesNoCopy:length:freeWhenDone:");
    if (sig) {
      const t = String(sig.getArgumentTypeAtIndex_(2));
      log("动画速率：NSData 读内存参数类型=" + t);
      if (t.charAt(0) !== "^" && t.indexOf("^") < 0) {
        return (state.info = { error: "NSData 读内存参数类型是 " + t + "，不支持传数字地址" });
      }
    }
  } catch (e) { /* 探测失败就继续试 */ }

  // 1) 锚点 IMP
  let imp = 0;
  try {
    const ui = cls("UIView");
    if (!ui) return (state.info = { error: "找不到 UIView 类" });
    imp = stripPtr(ui.instanceMethodForSelector_("layoutSubviews"));
  } catch (e) {
    return (state.info = { error: "取 UIView 方法实现失败: " + e });
  }
  if (!imp) return (state.info = { error: "UIView layoutSubviews 的 IMP 为空" });
  log("动画速率：UIView layoutSubviews IMP=" + hex(imp));

  // 2) 向下扫描 Mach-O 头（一次读 128KB 块 = 8 页，逐页看 magic；整个 dyld 缓存连续映射，不会越界）
  const PAGE = 0x4000, BLOCK = 0x40000;
  let hi = Math.floor(imp / PAGE) * PAGE;
  let header = 0, scanned = 0;
  try {
    while (!header && scanned < 6000 && hi > PAGE) {
      const lo = hi - (BLOCK - PAGE);
      if (lo < PAGE) break;
      const b = readMem(lo, BLOCK);
      for (let k = 0; k < 16 && k * PAGE + 4 <= b.length; k++) {
        const o = k * PAGE;
        if (b[o] === 0xcf && b[o + 1] === 0xfa && b[o + 2] === 0xed && b[o + 3] === 0xfe) {
          const at = lo + o;
          const h = readMem(at, 32);
          if (h.length >= 16 && u32(h, 4) === 0x0100000c && u32(h, 12) === 6) { header = at; break; }
        }
        scanned++;
      }
      hi = lo - PAGE;
    }
  } catch (e) {
    return (state.info = { error: "扫描 Mach-O 头时出错: " + e + "（第 " + scanned + " 页）" });
  }
  if (!header) return (state.info = { error: "没找到 UIKitCore 的 Mach-O 头（向下扫了 " + scanned + " 页）" });
  log("动画速率：Mach-O 头=" + hex(header) + "（向下扫了 " + scanned + " 页）");

  // 3) load commands
  let expOff = 0, expSize = 0, segs = [];
  try {
    const h = readMem(header, 32);
    const ncmds = u32(h, 16), sizeofcmds = u32(h, 20);
    if (!ncmds || !(sizeofcmds > 0) || sizeofcmds > 0x40000) {
      return (state.info = { error: "load commands 大小异常: " + sizeofcmds + " ncmds=" + ncmds });
    }
    const lc = readMem(header, 32 + sizeofcmds);
    let off = 32;
    for (let n = 0; n < ncmds && off + 8 <= lc.length; n++) {
      const cmd = u32(lc, off), sz = u32(lc, off + 4);
      if (sz < 8) break;
      if ((cmd === 0x80000022 || cmd === 0x22) && off + 48 <= lc.length) {        // LC_DYLD_INFO(_ONLY)
        if (!expOff) { expOff = u32(lc, off + 40); expSize = u32(lc, off + 44); }
      } else if (cmd === 0x80000033 && off + 16 <= lc.length) {                   // LC_DYLD_EXPORTS_TRIE
        if (!expOff) { expOff = u32(lc, off + 8); expSize = u32(lc, off + 12); }
      } else if (cmd === 0x19 && off + 56 <= lc.length) {                         // LC_SEGMENT_64
        let name = "";
        for (let i = 0; i < 16 && lc[off + 8 + i]; i++) name += String.fromCharCode(lc[off + 8 + i]);
        segs.push({
          name: name,
          vmaddr: u64(lc, off + 24), vmsize: u64(lc, off + 32),
          fileoff: u64(lc, off + 40), filesize: u64(lc, off + 48)
        });
      }
      off += sz;
    }
  } catch (e) {
    return (state.info = { error: "解析 load commands 失败: " + e });
  }
  if (!expOff || !expSize) return (state.info = { error: "UIKitCore 没有导出表（LC_DYLD_INFO/EXPORTS_TRIE 缺失）" });

  // 4) 导出表在内存中的地址：按 segment 的 fileoff -> vmaddr 映射
  let textSeg = null;
  for (let i = 0; i < segs.length; i++) if (segs[i].name === "__TEXT") textSeg = segs[i];
  if (!textSeg) return (state.info = { error: "没有 __TEXT 段" });
  const slide = header - textSeg.vmaddr;
  let trieAddr = 0;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (s.filesize > 0 && expOff >= s.fileoff && expOff < s.fileoff + s.filesize) {
      trieAddr = slide + s.vmaddr + (expOff - s.fileoff);
      break;
    }
  }
  if (!trieAddr) trieAddr = header + expOff;      // 兜底：按镜像内偏移处理
  log("动画速率：导出表 off=" + hex(expOff) + " size=" + expSize + " addr=" + hex(trieAddr));

  // 5) 读导出 trie 查找符号
  let addrOff = -1;
  try {
    if (expSize > 0x400000) return (state.info = { error: "导出表过大: " + expSize });
    const trie = readMemChunks(trieAddr, expSize);
    addrOff = lookupExport(trie, "_SetUIAnimationDragCoefficient", 0);
    if (addrOff < 0) addrOff = lookupExport(trie, "_SetUIAnimationDragCoefficient", 1);
  } catch (e) {
    return (state.info = { error: "读导出表失败: " + e });
  }
  if (addrOff < 0) return (state.info = { error: "导出表里没有 _SetUIAnimationDragCoefficient" });
  const fn = header + addrOff;
  let fnHead = "";
  try {
    const hb = readMem(fn, 16);
    for (let i = 0; i + 4 <= hb.length; i += 4) fnHead += hex(u32(hb, i)) + " ";
  } catch (e) { fnHead = "(读不到)"; }
  log("动画速率：_SetUIAnimationDragCoefficient=" + hex(fn) + "（导出偏移 " + hex(addrOff) + "）指令=" + fnHead);

  // 6) 反汇编
  let info;
  try {
    info = analyzeDrag(fn);
  } catch (e) {
    return (state.info = { error: "反汇编失败: " + e });
  }
  if (info.error) return (state.info = info);
  log("动画速率：定位到 g=" + hex(info.g) + " valOff=" + hex(info.valOff) +
      " revVar=" + hex(info.revVar) + " revOff=" + hex(info.revOff) +
      " gated=" + info.gated + " isFloat=" + info.isFloat);
  return (state.info = info);
}

// ---------------- 写入 ----------------
function writeCoefficient(v) {
  const info = locate();
  if (info.error) {
    log("动画速率：内存定位失败（" + info.error + "）");
    return false;
  }
  try {
    if (info.gated) {
      const rv = readU32At(info.revVar);
      if ((rv | 0) < 1) writeIntAt(info.revVar, 1);
      writeIntAt(info.g + info.revOff, 0x7fffffff);
      writeDoubleAt(info.g + info.valOff, v);
      const back = readDoubleAt(info.g + info.valOff);
      if (!(back > 0) || Math.abs(back - v) > Math.abs(v) * 1e-6) {
        log("动画速率：写入后回读不一致（写入 " + v + "，回读 " + back + "）");
        return false;
      }
      log("动画速率：已写入 drag=" + v + "（回读 " + back + "）");
      return true;
    }
    if (info.isFloat) {
      writeFloatAt(info.g + info.valOff, v);
      const back = readDoubleAt(info.g + info.valOff);   // 仅用于日志
      log("动画速率：已写入 float drag=" + v + "（g=" + hex(info.g) + "+" + hex(info.valOff) + "）");
      return true;
    }
    writeDoubleAt(info.g + info.valOff, v);
    const back = readDoubleAt(info.g + info.valOff);
    if (!(back > 0) || Math.abs(back - v) > Math.abs(v) * 1e-6) {
      log("动画速率：写入后回读不一致（写入 " + v + "，回读 " + back + "）");
      return false;
    }
    log("动画速率：已写入 drag=" + v + "（回读 " + back + "）");
    return true;
  } catch (e) {
    log("动画速率：写入内存失败: " + e);
    return false;
  }
}

// 回退：写进 com.apple.UIKit 偏好，重启 SpringBoard 后由 UIKit 自己加载
function writePrefFallback(v) {
  try {
    const ud = cls("NSUserDefaults").standardUserDefaults();
    if (!ud) return false;
    let dom = null;
    try { dom = ud.persistentDomainForName_("com.apple.UIKit"); } catch (e) { dom = null; }
    const d = {};
    if (dom) {
      for (const k in dom) {
        if (!Object.prototype.hasOwnProperty.call(dom, k)) continue;
        const val = dom[k];
        const t = typeof val;
        if (t === "string" || t === "number" || t === "boolean") d[k] = val;
      }
    }
    d.UIAnimationDragCoefficient = v;
    ud.setPersistentDomain_forName_(d, "com.apple.UIKit");
    try { ud.synchronize(); } catch (e) { }
    log("动画速率：已写 com.apple.UIKit 偏好 UIAnimationDragCoefficient=" + v + "（重启 SpringBoard 后生效）");
    return true;
  } catch (e) {
    log("动画速率：写偏好失败: " + e);
    return false;
  }
}

// ---------------- 设置 / 开关 ----------------
function readCfg() {
  let p = Number(pref("speedPct"));
  if (!isFinite(p) || isNaN(p)) p = 100;
  p = Math.round(p);
  if (p < 50) p = 50;
  if (p > 300) p = 300;
  state.pct = p;
}

function apply() {
  if (!state.enabled || state.busy) return;
  state.busy = true;
  try {
    if (state.pct === 100) {
      if (state.applied) {
        if (writeCoefficient(1.0) || writePrefFallback(1.0)) state.applied = false;
        log("动画速率：已恢复系统原速 100%（drag=1.0）");
      }
      return;
    }
    const drag = 100 / state.pct;
    const ok = writeCoefficient(drag);
    if (!ok) {
      writePrefFallback(drag);
      state.applied = true;   // 已通过偏好尝试生效，重启后有效
      return;
    }
    state.applied = true;
    log("动画速率：速度 " + state.pct + "%（drag=" + drag + "）立即生效");
  } finally {
    state.busy = false;
  }
}

readCfg();
if (state.pct !== 100) apply();
else log("动画速率：速度 100%（系统原速），不修改");

onPrefs(() => {
  readCfg();
  if (!state.enabled) return;
  if (state.pct === 100) {
    if (state.applied) { apply(); }
    else log("动画速率：速度为 100%（系统原速）");
    return;
  }
  apply();
});

onSwitch(on => {
  state.enabled = !!on;
  readCfg();
  if (!state.enabled) {
    if (state.applied) {
      if (writeCoefficient(1.0) || writePrefFallback(1.0)) state.applied = false;
    }
    log("动画速率：已关闭，动画恢复原速");
    return;
  }
  if (state.pct !== 100) apply();
  else log("动画速率：已开启，当前为系统原速 100%");
});
