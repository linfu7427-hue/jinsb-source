// 侧边栏音乐播放器 · EdgeMusic 1.4.0 - 樂樂觀
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// EdgeMusic v1.4.0 for jinsb (iOS 27)
// - Parallel 3-platform candidate search: QQ Music + NetEase Cloud Music + Kugou (kg)
// - Kugou uses live HTTPS lyrics.kugou.com/search + download?fmt=lrc (native NSData Base64 UTF-8 decode)
//   plus duration filtering to avoid DJ/remix mismatches
// - Manual selection applies BOTH synced lyrics & high-res cover, persisted per songKey
// - 3-tier album cover loader (MRNowPlaying -> SBMediaController -> QQ/NetEase/Kugou cover URL)
// - Multi-line centered synced lyrics window (3 / 5 / 7 lines, default 5)

const TAG = "[EdgeMusic]";
const VERSION = "1.4.0";
const TARGET = "SBFloatingDockController";
const ACTION = "handlePresentFloatingDockHoverGesture:";
const PREFIX = "emusic.";
const HANDLE_W = 54, HANDLE_H = 38, OFF_X = 22, NUB_X = 16;
const MAX_LYRIC_ROWS = 7;
const MAX_CANDS = 8;

const make = name => cls(name).alloc();
const color = name => cls("UIColor").call(name);
const sb = () => cls("UIApplication").sharedApplication();
const has = (obj, sel) => { try { return !!obj && !!obj.call("respondsToSelector:", sel); } catch (e) { return false; } };
const send = (obj, sel, ...args) => { try { return has(obj, sel) ? obj.call(sel, ...args) : null; } catch (e) { return null; } };
const shared = (name, acc) => {
  const c = cls(name);
  return has(c, acc || "sharedInstance") ? send(c, acc || "sharedInstance") : null;
};
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const isRight = () => pref("side") === "Right";
const clock = () => Date.now() / 1000 - 978307200;

function visibleLineCount() {
  const raw = String(pref("lyricLines") || "5行");
  if (raw.startsWith("3")) return 3;
  if (raw.startsWith("7")) return 7;
  return 5;
}

function animate(seconds, change) {
  const v = cls("UIView");
  v.call("beginAnimations:context:", null, null);
  try {
    v.setAnimationDuration_(seconds);
    v.setAnimationCurve_(2);
    v.setAnimationBeginsFromCurrentState_(true);
    change();
  } finally {
    v.call("commitAnimations");
  }
}

function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ":" + (r < 10 ? "0" : "") + r;
}

function decodeBase64UTF8(b64) {
  try {
    if (!b64 || typeof b64 !== "string") return "";
    const data = cls("NSData").alloc().initWithBase64EncodedString_options_(b64, 0);
    if (!data) return "";
    const str = cls("NSString").alloc().initWithData_encoding_(data, 4);
    return typeof str === "string" ? str : String(str || "");
  } catch (e) {
    return "";
  }
}

function decodeHtml(str) {
  return String(str || "")
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    });
}

function parseLyrics(source) {
  const byTime = new Map();
  let shift = 0;
  const cleaned = decodeHtml(source);
  for (const raw of cleaned.split(/\r\n|\r|\n/)) {
    const off = /^\s*\[offset:\s*([+-]?\d+)\s*\]/i.exec(raw);
    if (off) { shift = Number(off[1]) / 1000; continue; }
    const times = [];
    let rest = raw.trim(), tag;
    while ((tag = /^\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]\s*/.exec(rest))) {
      times.push(Number(tag[1]) * 60 + Number(tag[2]) + (tag[3] ? Number(tag[3]) / 10 ** tag[3].length : 0));
      rest = rest.slice(tag[0].length);
    }
    const text = rest.replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g, "").replace(/\s+/g, " ").trim().slice(0, 200);
    for (const at of times) if (!byTime.get(at)) byTime.set(at, text);
  }
  const lines = [...byTime].map(([at, text]) => ({ at: Math.max(0, at - shift), text })).sort((a, b) => a.at - b.at);
  return lines.some(l => l.text) ? lines.slice(0, 2000) : [];
}

function lineAt(lines, sec) {
  let lo = 0, hi = lines.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].at <= sec) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

const cleanArtist = a => String(a || "")
  .replace(/(\S)\s+•\s.*$/s, "$1")
  .replace(/\s+-\s+topic$/i, "")
  .replace(/\s*vevo$/i, "")
  .replace(/\s*[/、,&]\s*.*$/, "")
  .trim();
const cleanTitle = t => String(t || "")
  .replace(/\([^()]*\)|\[[^\[\]]*\]|【[^【】]*】|（[^（）]*）/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function looksLikeLyricLine(s) {
  const t = String(s || "").trim();
  if (!t) return true;
  if (/[，。！？；：、…~～「」『』]/.test(t)) return true;
  if (t.length > 22) return true;
  if (/[\u4e00-\u9fff]/.test(t) && t.length > 10 && /\s/.test(t)) return true;
  return false;
}

function effectiveArtist(song) {
  const raw = cleanArtist(song && song.artist);
  if (!raw || looksLikeLyricLine(raw)) return "";
  return raw;
}

function makeSongKey(song) {
  const t = cleanTitle(song && song.title) || (song && song.title) || "";
  const dur = Math.round((song && song.length) || 0);
  return t + "\n" + dur;
}

function norm(s) {
  return String(s || "").toLowerCase().replace(/[\s\-_.,'"`()（）\[\]【】!！?？·•/]/g, "");
}

function scoreCandidate(cand, title, artist, durSec) {
  let s = 0;
  const nt = norm(title), cn = norm(cand.title);
  if (nt && cn === nt) s += 100;
  else if (nt && (cn.includes(nt) || nt.includes(cn))) s += 45;

  const na = norm(artist), ca = norm(cand.artist);
  if (na && ca) {
    if (ca === na) s += 55;
    else if (ca.includes(na) || na.includes(ca)) s += 35;
  }

  if (durSec > 0 && cand.durSec > 0) {
    const diff = Math.abs(durSec - cand.durSec);
    if (diff <= 3) s += 65;
    else if (diff <= 8) s += 30;
    else if (diff > 30) s -= 20;
  }

  const pref = String(prefSource());
  if (pref === "网易云优先" && cand.platform === "ne") s += 10;
  else if (pref === "酷狗优先" && cand.platform === "kg") s += 10;
  else if (pref === "QQ优先" && cand.platform === "qq") s += 10;
  return s;
}

function prefSource() {
  return String(pref("lyricSource") || "QQ优先");
}

// ---- Non-blocking HTTP helper (ephemeral NSURLSession + NSURLCache polling) ----
const activeStops = new Set();
function fetchRaw(urlStr, headers, maxBytes, done) {
  try {
    const cfg = cls("NSURLSessionConfiguration").ephemeralSessionConfiguration();
    const cache = cls("NSURLCache").alloc().initWithMemoryCapacity_diskCapacity_directoryURL_(8 << 20, 0, null);
    const hdr = Object.assign({
      "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15",
    }, headers || {});
    cfg.setHTTPAdditionalHeaders_(hdr);
    cfg.setTimeoutIntervalForResource_(10);
    cfg.setURLCache_(cache);
    const session = cls("NSURLSession").sessionWithConfiguration_(cfg);
    const req = cls("NSURLRequest").requestWithURL_(cls("NSURL").URLWithString_(urlStr));
    const task = session.dataTaskWithRequest_(req);
    let looks = 0, finished = false, stopTimer = null;
    const stop = () => {
      if (finished) return;
      finished = true;
      activeStops.delete(stop);
      if (stopTimer) { stopTimer(); stopTimer = null; }
      try { session.invalidateAndCancel(); } catch (e) {}
    };
    activeStops.add(stop);
    task.resume();
    stopTimer = every(0.2, () => {
      try {
        if (task.state() !== 3) return;
        const err = task.valueForKeyPath_("error.code");
        const status = err ? 0 : (Number(task.valueForKeyPath_("response.statusCode")) || 0);
        const kept = status === 200 ? cache.cachedResponseForRequest_(req) : null;
        if (status === 200 && !kept && ++looks < 6) return;
        let data = null;
        if (kept) {
          const d = kept.data();
          if (d && d.length() <= maxBytes) data = d;
        }
        stop();
        done(status, data);
      } catch (e) {
        stop();
        done(0, null);
      }
    });
    return stop;
  } catch (e) {
    done(0, null);
    return () => {};
  }
}

function fetchJSON(urlStr, headers, done) {
  return fetchRaw(urlStr, headers, 512 * 1024, (status, data) => {
    let body = null;
    if (data) {
      try { body = cls("NSJSONSerialization").JSONObjectWithData_options_error_(data, 0, 0); } catch (e) {}
    }
    done(status, body);
  });
}

function fetchImage(urlStr, headers, done) {
  return fetchRaw(urlStr, headers, 2 * 1024 * 1024, (status, data) => {
    let img = null;
    if (status === 200 && data) {
      try { img = cls("UIImage").call("imageWithData:", data); } catch (e) {}
    }
    done(img);
  });
}

function cancelAllFetches() {
  for (const fn of [...activeStops]) {
    try { fn(); } catch (e) {}
  }
}

function setCoverImage(img) {
  if (!ui) return;
  if (img) {
    ui.coverImg.setImage_(img);
    ui.coverImg.setContentMode_(2);
  } else {
    ui.coverImg.setImage_(cls("UIImage").call("systemImageNamed:", "music.note"));
    ui.coverImg.setContentMode_(1);
  }
}

// ---- Candidate persistence (NSUserDefaults) ----
function savedMatchKey(songKey) { return "manualMatch_" + songKey; }

function loadSavedMatch(songKey) {
  if (!state) return null;
  try {
    const raw = state.objectForKey_(savedMatchKey(songKey));
    if (typeof raw === "string" && raw) return JSON.parse(raw);
  } catch (e) {}
  return null;
}

function saveManualMatch(songKey, cand) {
  if (!state || !cand) return;
  try {
    const obj = {
      platform: cand.platform,
      badge: cand.badge || "",
      id: String(cand.id),
      accesskey: String(cand.accesskey || ""),
      title: cand.title || "",
      artist: cand.artist || "",
      coverUrl: cand.coverUrl || "",
      durSec: cand.durSec || 0,
    };
    state.call("setObject:forKey:", JSON.stringify(obj), savedMatchKey(songKey));
  } catch (e) {}
}

// ---- Parallel search: QQ Music + NetEase Cloud Music + Kugou ----
function searchCandidates(song, key, cb) {
  const title = cleanTitle(song.title) || song.title;
  const artist = effectiveArtist(song);
  const kwText = (title + (artist ? " " + artist : "")).trim();
  const kw = encodeURIComponent(kwText);
  const durSec = Math.round(song.length || 0);
  const durMs = durSec > 0 ? durSec * 1000 : "";

  let pending = 3;
  const pool = [];
  function finish() {
    if (key !== currentSongKey) return;
    if (--pending > 0) return;
    pool.forEach(c => { c.score = scoreCandidate(c, title, artist, durSec); });
    pool.sort((a, b) => b.score - a.score);
    cb(pool.slice(0, MAX_CANDS));
  }

  // 1. QQ smartbox_new
  fetchJSON(
    `https://c.y.qq.com/splcloud/fcgi-bin/smartbox_new.fcg?key=${kw}&inCharset=utf-8&outCharset=utf-8`,
    { "Referer": "https://y.qq.com/" },
    (st, body) => {
      if (st === 200 && body && body.data && body.data.song && Array.isArray(body.data.song.itemlist)) {
        const albumList = (body.data.album && Array.isArray(body.data.album.itemlist)) ? body.data.album.itemlist : [];
        for (const it of body.data.song.itemlist.slice(0, 4)) {
          if (!it || !it.mid) continue;
          const albMatch = albumList.find(a => a && a.mid && (!norm(it.singer) || norm(a.singer).includes(norm(it.singer)))) || albumList[0];
          const coverUrl = albMatch && albMatch.mid
            ? `https://y.gtimg.cn/music/photo_new/T002R300x300M000${albMatch.mid}.jpg`
            : (albMatch && albMatch.pic ? String(albMatch.pic).replace(/^http:/, "https:") : "");
          pool.push({
            platform: "qq",
            badge: "QQ",
            id: String(it.mid),
            title: String(it.name || ""),
            artist: String(it.singer || ""),
            coverUrl,
            durSec: 0,
          });
        }
      }
      finish();
    }
  );

  // 2. NetEase search/get
  fetchJSON(
    `https://music.163.com/api/search/get?s=${kw}&type=1&offset=0&limit=6`,
    { "Referer": "https://music.163.com/" },
    (st, body) => {
      const songs = body && body.result && Array.isArray(body.result.songs) ? body.result.songs : [];
      if (st === 200 && songs.length) {
        for (const s of songs.slice(0, 5)) {
          if (!s || !s.id) continue;
          const art = Array.isArray(s.artists) ? s.artists.map(a => a.name).join("/") : "";
          const picRaw = (s.album && (s.album.picUrl || (s.album.artist && s.album.artist.img1v1Url))) || "";
          const coverUrl = picRaw ? String(picRaw).replace(/^http:/, "https:") + "?param=300y300" : "";
          pool.push({
            platform: "ne",
            badge: "网易",
            id: String(s.id),
            title: String(s.name || ""),
            artist: art,
            coverUrl,
            durSec: s.duration ? Math.round(Number(s.duration) / 1000) : 0,
          });
        }
      }
      finish();
    }
  );

  // 3. Kugou lyrics.kugou.com/search (HTTPS, duration-aware)
  fetchJSON(
    `https://lyrics.kugou.com/search?ver=1&man=yes&client=pc&keyword=${kw}&duration=${durMs}&hash=`,
    {},
    (st, body) => {
      const cands = body && Array.isArray(body.candidates) ? body.candidates : [];
      if (st === 200 && cands.length) {
        for (const c of cands.slice(0, 4)) {
          if (!c || !c.id || !c.accesskey) continue;
          pool.push({
            platform: "kg",
            badge: "酷狗",
            id: String(c.id),
            accesskey: String(c.accesskey),
            title: String(c.song || title),
            artist: String(c.singer || ""),
            coverUrl: "",
            durSec: c.duration ? Math.round(Number(c.duration) / 1000) : 0,
          });
        }
      }
      finish();
    }
  );
}

// Fetch lyrics (+ optional cover) for ONE chosen candidate
function fetchLyricsForCandidate(cand, key, cb) {
  if (!cand || !cand.id) { cb([], "", ""); return; }
  if (cand.platform === "qq") {
    const url = `https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid=${encodeURIComponent(cand.id)}&g_tk=5381&loginUin=0&hostUin=0&format=json&nobase64=1&inCharset=utf8&outCharset=utf-8&platform=yqq`;
    fetchJSON(url, { "Referer": "https://y.qq.com/" }, (st, body) => {
      if (key !== currentSongKey) return;
      const lines = (st === 200 && body && body.lyric) ? parseLyrics(body.lyric) : [];
      cb(lines, lines.length ? "QQ" : "", cand.coverUrl || "");
    });
    return;
  }
  if (cand.platform === "ne") {
    const url = `https://music.163.com/api/song/lyric?os=pc&id=${encodeURIComponent(cand.id)}&lv=-1&kv=-1&tv=-1`;
    fetchJSON(url, { "Referer": "https://music.163.com/" }, (st, body) => {
      if (key !== currentSongKey) return;
      const raw = body && body.lrc && body.lrc.lyric;
      const lines = (st === 200 && raw && !body.nolyric && !body.uncollected) ? parseLyrics(raw) : [];
      cb(lines, lines.length ? "网易" : "", cand.coverUrl || "");
    });
    return;
  }
  if (cand.platform === "kg") {
    const url = `https://lyrics.kugou.com/download?ver=1&client=pc&id=${encodeURIComponent(cand.id)}&accesskey=${encodeURIComponent(cand.accesskey || "")}&fmt=lrc&charset=utf8`;
    fetchJSON(url, {}, (st, body) => {
      if (key !== currentSongKey) return;
      const raw = (st === 200 && body && body.content) ? decodeBase64UTF8(body.content) : "";
      const lines = raw ? parseLyrics(raw) : [];
      cb(lines, lines.length ? "酷狗" : "", cand.coverUrl || "");
    });
    return;
  }
  cb([], "", "");
}

function fetchLRCLib(song, key, cb) {
  const title = encodeURIComponent(cleanTitle(song.title) || song.title);
  const artist = encodeURIComponent(effectiveArtist(song));
  const dur = Math.round(song.length || 0);
  const url = artist && dur > 0
    ? `https://lrclib.net/api/get?track_name=${title}&artist_name=${artist}&duration=${dur}`
    : `https://lrclib.net/api/search?q=${encodeURIComponent(((cleanTitle(song.title) || song.title) + " " + effectiveArtist(song)).trim())}`;

  fetchJSON(url, { "User-Agent": "EdgeMusic/1.4.0 (jinsb tweak)" }, (st, body) => {
    if (key !== currentSongKey) return;
    if (st === 200 && body) {
      const rec = Array.isArray(body) ? (body.find(r => r && r.syncedLyrics) || body[0]) : body;
      if (rec && rec.syncedLyrics) {
        const lines = parseLyrics(rec.syncedLyrics);
        if (lines.length) { cb(lines, "LRC"); return; }
      }
    }
    cb([], "");
  });
}

const lyricsCache = new Map(); // songKey -> { lines, source, coverUrl }
let currentCoverLoaded = false;
let currentCandidates = [];
let pickerOpen = false;
let pickerLoading = false;

function tryLoadRemoteCover(coverUrl, key, force) {
  if (!coverUrl || (!force && currentCoverLoaded) || key !== currentSongKey) return;
  const referer = coverUrl.includes("gtimg.cn") ? "https://y.qq.com/" : "https://music.163.com/";
  fetchImage(coverUrl, { "Referer": referer }, img => {
    if (img && key === currentSongKey && (force || !currentCoverLoaded)) {
      currentCoverLoaded = true;
      setCoverImage(img);
      log(TAG, force ? "已切换手动选中封面" : "已加载在线高清封面");
    }
  });
}

function applyCandidate(cand, songKey) {
  if (!cand || !songKey) return;
  tick();
  saveManualMatch(songKey, cand);
  pickerOpen = false;
  layoutCard();
  setStatusLyric(`正在加载 ${cand.badge}：${cand.title}…`);
  if (cand.artist) ui.artistLbl.setText_(cand.artist);
  if (cand.coverUrl) tryLoadRemoteCover(cand.coverUrl, songKey, true);

  fetchLyricsForCandidate(cand, songKey, (lines, srcName, coverUrl) => {
    if (songKey !== currentSongKey) return;
    currentLyrics = lines;
    currentLyricSource = srcName || cand.badge;
    lyricsCache.set(songKey, { lines, source: currentLyricSource, coverUrl: coverUrl || cand.coverUrl || "" });
    if (ui) {
      ui.srcBadge.setText_(currentLyricSource);
      if (!lines.length) setStatusLyric("该候选暂无同步歌词，点我换一条");
    }
    log(TAG, `手动匹配生效 [${cand.badge}] ${cand.title} (${lines.length} 行)`);
  });
}

function openPicker() {
  const song = readNowPlaying();
  if (!song || !ui) return;
  tick();
  pickerOpen = true;
  pickerLoading = true;
  layoutCard();
  renderPicker();
  const key = makeSongKey(song);
  searchCandidates(song, key, list => {
    if (key !== currentSongKey) return;
    pickerLoading = false;
    currentCandidates = list;
    renderPicker();
  });
}

function closePicker() {
  pickerOpen = false;
  layoutCard();
}

function renderPicker() {
  if (!ui) return;
  if (pickerLoading) {
    ui.pickerTitle.setText_("正在并发搜索 QQ / 网易云 / 酷狗…");
    for (let i = 0; i < MAX_CANDS; i++) ui.candRows[i].setHidden_(true);
    return;
  }
  if (!currentCandidates.length) {
    ui.pickerTitle.setText_("暂未搜到候选（点右边 ↻ 重试）");
    for (let i = 0; i < MAX_CANDS; i++) ui.candRows[i].setHidden_(true);
    return;
  }
  ui.pickerTitle.setText_(`最佳候选（${currentCandidates.length} 条，点选即应用）`);
  for (let i = 0; i < MAX_CANDS; i++) {
    const row = ui.candRows[i];
    if (i >= currentCandidates.length) { row.setHidden_(true); continue; }
    const c = currentCandidates[i];
    row.setHidden_(false);
    ui.candTitles[i].setText_(c.title || "未知歌名");
    const durStr = c.durSec > 0 ? " · " + fmtTime(c.durSec) : "";
    ui.candSubs[i].setText_(`${c.badge}  ${c.artist || "未知歌手"}${durStr}`);
  }
}

function requestLyricsFor(song, onReady) {
  cancelAllFetches();
  if (!pref("enableLyrics") || !song || !song.title) { onReady([], ""); return; }
  const key = makeSongKey(song);

  // 1. Saved manual override wins immediately!
  const saved = loadSavedMatch(key);
  if (saved && saved.id) {
    if (!currentCoverLoaded && saved.coverUrl) tryLoadRemoteCover(saved.coverUrl, key, false);
    if (saved.artist && ui) ui.artistLbl.setText_(saved.artist);
    fetchLyricsForCandidate(saved, key, (lines, srcName) => {
      if (key !== currentSongKey) return;
      if (lines && lines.length) {
        lyricsCache.set(key, { lines, source: srcName, coverUrl: saved.coverUrl || "" });
        onReady(lines, srcName);
        return;
      }
      autoMatch();
    });
    return;
  }

  // 2. Memory cache
  if (lyricsCache.has(key)) {
    const hit = lyricsCache.get(key);
    if (!currentCoverLoaded && hit.coverUrl) tryLoadRemoteCover(hit.coverUrl, key, false);
    onReady(hit.lines, hit.source);
    return;
  }

  autoMatch();

  function autoMatch() {
    searchCandidates(song, key, list => {
      if (key !== currentSongKey) return;
      currentCandidates = list;
      let coverSaved = "";
      const firstCover = list.find(c => c.coverUrl);
      if (firstCover) {
        coverSaved = firstCover.coverUrl;
        if (!currentCoverLoaded) tryLoadRemoteCover(coverSaved, key, false);
      }
      function tryIdx(idx) {
        if (key !== currentSongKey) return;
        if (idx >= Math.min(4, list.length)) {
          fetchLRCLib(song, key, (lines, srcName) => {
            if (key !== currentSongKey) return;
            lyricsCache.set(key, { lines, source: srcName, coverUrl: coverSaved });
            onReady(lines, srcName);
          });
          return;
        }
        const cand = list[idx];
        fetchLyricsForCandidate(cand, key, (lines, srcName, cUrl) => {
          if (key !== currentSongKey) return;
          if (lines && lines.length) {
            lyricsCache.set(key, { lines, source: srcName, coverUrl: cUrl || coverSaved });
            if (lyricsCache.size > 40) lyricsCache.delete(lyricsCache.keys().next().value);
            onReady(lines, srcName);
          } else {
            tryIdx(idx + 1);
          }
        });
      }
      tryIdx(0);
    });
  }
}

// ---- Now playing reader + 3-tier artwork + smooth monotonic clock ----
let mrSource = null;
function ensureMRSource() {
  if (mrSource) return mrSource;
  try {
    const k = cls("MRNowPlayingController");
    if (k && has(k, "localRouteController")) {
      mrSource = send(k, "localRouteController");
      send(mrSource, "beginLoadingUpdates");
    }
  } catch (e) {}
  return mrSource;
}

function readNum(obj, keys) {
  for (const k of keys) {
    const v = Number(send(obj, "valueForKey:", k));
    if (Number.isFinite(v) && v > 0) return v;
  }
  return 0;
}

function readDictNum(dict, keys) {
  for (const k of keys) {
    const raw = send(dict, "objectForKey:", k);
    if (raw !== null && raw !== undefined) {
      const v = Number(raw);
      if (Number.isFinite(v) && v >= 0) return v;
    }
  }
  return -1;
}

function extractLocalArtwork(item, mc) {
  try {
    const art = item && send(item, "artwork");
    if (art) {
      const d = send(art, "imageData");
      if (d) return cls("UIImage").call("imageWithData:", d);
      const im = send(art, "image");
      if (im) return im;
    }
  } catch (e) {}
  try {
    const info = mc && (send(mc, "_nowPlayingInfo") || send(mc, "currentNowPlayingInfo"));
    if (info) {
      const d = send(info, "objectForKey:", "kMRMediaRemoteNowPlayingInfoArtworkData");
      if (d) return cls("UIImage").call("imageWithData:", d);
    }
  } catch (e) {}
  return null;
}

function readNowPlaying() {
  const mc = shared("SBMediaController");
  const mcPlaying = !!(mc && send(mc, "isPlaying"));

  try {
    const src = ensureMRSource();
    const resp = src && send(src, "response");
    const q = resp && send(resp, "playbackQueue");
    const item = q && send(q, "contentItemWithOffset:", 0);
    const data = item && send(item, "metadata");
    if (data) {
      const str = k => { const v = send(data, "valueForKey:", k); return typeof v === "string" ? v : ""; };
      const title = str("title");
      if (title) {
        const length = readNum(data, ["duration"]);
        const elapsed = Number(send(data, "valueForKey:", "elapsedTime"));
        const rawRate = send(data, "valueForKey:", "playbackRate");
        const rate = rawRate !== null && rawRate !== undefined ? Math.max(0, Number(rawRate)) : (mcPlaying ? 1 : 0);
        const sinceRaw = send(data, "valueForKey:", "elapsedTimeTimestamp");
        let since = Number(sinceRaw);
        if (!Number.isFinite(since) || since <= 0) since = 0;
        return {
          title,
          artist: str("trackArtistName") || str("artistName"),
          album: str("albumName"),
          length,
          elapsed: Number.isFinite(elapsed) && elapsed >= 0 ? elapsed : -1,
          rate,
          since,
          playing: rate > 0 || mcPlaying,
          artworkImg: extractLocalArtwork(item, mc),
          srcTag: "MR",
        };
      }
    }
  } catch (e) {}

  try {
    const info = mc && (send(mc, "_nowPlayingInfo") || send(mc, "currentNowPlayingInfo"));
    if (info) {
      const getStr = ks => {
        for (const k of ks) {
          const v = send(info, "objectForKey:", k);
          if (typeof v === "string" && v) return v;
        }
        return "";
      };
      const title = getStr(["kMRMediaRemoteNowPlayingInfoTitle", "title"]);
      if (title) {
        const dur = readDictNum(info, ["kMRMediaRemoteNowPlayingInfoDuration", "duration"]);
        const elap = readDictNum(info, ["kMRMediaRemoteNowPlayingInfoElapsedTime", "elapsedTime"]);
        const r = readDictNum(info, ["kMRMediaRemoteNowPlayingInfoPlaybackRate", "playbackRate"]);
        const rate = r >= 0 ? r : (mcPlaying ? 1 : 0);
        return {
          title,
          artist: getStr(["kMRMediaRemoteNowPlayingInfoArtist", "artist", "trackArtistName"]),
          album: getStr(["kMRMediaRemoteNowPlayingInfoAlbum", "album"]),
          length: dur > 0 ? dur : 0,
          elapsed: elap >= 0 ? elap : -1,
          rate,
          since: 0,
          playing: rate > 0 || mcPlaying,
          artworkImg: extractLocalArtwork(null, mc),
          srcTag: "SB",
        };
      }
    }
  } catch (e) {}

  return null;
}

let localElapsed = 0, lastSyncElapsed = -1, lastTickMs = Date.now();
function computeProgress(song) {
  const nowMs = Date.now();
  const dt = Math.min(2, Math.max(0, (nowMs - lastTickMs) / 1000));
  lastTickMs = nowMs;

  if (song.elapsed >= 0 && song.since > 0) {
    localElapsed = song.elapsed + Math.max(0, clock() - song.since) * (song.rate || (song.playing ? 1 : 0));
    lastSyncElapsed = song.elapsed;
  } else if (song.elapsed >= 0 && Math.abs(song.elapsed - lastSyncElapsed) > 0.8) {
    localElapsed = song.elapsed;
    lastSyncElapsed = song.elapsed;
  } else if (song.playing) {
    localElapsed += dt * (song.rate > 0 ? song.rate : 1);
  }
  return song.length > 0 ? clamp(localElapsed, 0, song.length) : Math.max(0, localElapsed);
}

// ---- UI state ----
let on = true, locked = false, landscape = false, isOpen = false, nubbed = false;
let W = 0, H = 0, handleY = 0, idleId = 0, dragStartY = 0;
let panelW = 296, panelH = 340;
let ui = null, state = null, pollStop = null;
let currentSongKey = "", currentLyrics = [], currentLyricSource = "";

function tick() {
  if (pref("haptics") && ui && ui.haptic) {
    try { ui.haptic.impactOccurred(); } catch (e) {}
  }
}

function makeLabel(text, size, weight, tint, frame, align) {
  const l = make("UILabel").initWithFrame_(frame);
  l.setText_(text);
  l.setFont_(cls("UIFont").call("systemFontOfSize:weight:", size, weight));
  l.setTextColor_(tint);
  l.setTextAlignment_(align === undefined ? 0 : align);
  return l;
}

function addGesture(kind, name, view) {
  const g = make(kind).call("initWithTarget:action:", ui.target, ACTION);
  g.setName_(PREFIX + name);
  view.addGestureRecognizer_(g);
  return g;
}

function setStatusLyric(msg) {
  const count = visibleLineCount();
  const mid = Math.floor(count / 2);
  for (let i = 0; i < MAX_LYRIC_ROWS; i++) {
    const lbl = ui.lyricRows[i];
    if (i === mid) {
      lbl.setText_(msg);
      lbl.setTextColor_(color("secondaryLabelColor"));
      lbl.setFont_(cls("UIFont").call("systemFontOfSize:weight:", 13, 0.4));
    } else {
      lbl.setText_("");
    }
  }
}

function renderLyricsAt(elapsed) {
  const count = visibleLineCount();
  const mid = Math.floor(count / 2);
  const idx = lineAt(currentLyrics, elapsed + 0.18);
  for (let i = 0; i < MAX_LYRIC_ROWS; i++) {
    const lbl = ui.lyricRows[i];
    if (i >= count) { lbl.setHidden_(true); continue; }
    lbl.setHidden_(false);
    const offset = i - mid;
    const li = idx + offset;
    const txt = (li >= 0 && li < currentLyrics.length) ? (currentLyrics[li].text || (offset === 0 ? "· · ·" : "")) : "";
    lbl.setText_(txt);
    const dist = Math.abs(offset);
    if (dist === 0) {
      lbl.setTextColor_(color("labelColor"));
      lbl.setFont_(cls("UIFont").call("systemFontOfSize:weight:", 14.5, 0.65));
    } else if (dist === 1) {
      lbl.setTextColor_(color("secondaryLabelColor"));
      lbl.setFont_(cls("UIFont").call("systemFontOfSize:weight:", 12.5, 0.25));
    } else {
      lbl.setTextColor_(color("tertiaryLabelColor"));
      lbl.setFont_(cls("UIFont").call("systemFontOfSize:weight:", 11.5, 0.15));
    }
  }
  ui.srcBadge.setText_(currentLyricSource);
}

function updateUI() {
  if (!ui || !isOpen) return;
  const song = readNowPlaying();
  if (!song) {
    ui.titleLbl.setText_("当前无播放内容");
    ui.artistLbl.setText_("打开 QQ音乐 / 网易云 / Apple Music 即可同步");
    setCoverImage(null);
    setStatusLyric("♪  等待播放中");
    ui.srcBadge.setText_("");
    ui.timeLeft.setText_("0:00");
    ui.timeRight.setText_("0:00");
    ui.progFill.setFrame_([0, 0, 0, 3.5]);
    ui.playImg.setImage_(cls("UIImage").call("systemImageNamed:", "play.fill"));
    return;
  }

  const key = makeSongKey(song);
  if (key !== currentSongKey) {
    currentSongKey = key;
    currentLyrics = [];
    currentLyricSource = "";
    currentCandidates = [];
    currentCoverLoaded = false;
    pickerOpen = false;
    localElapsed = song.elapsed >= 0 ? song.elapsed : 0;
    lastSyncElapsed = song.elapsed >= 0 ? song.elapsed : -1;
    lastTickMs = Date.now();

    ui.titleLbl.setText_(song.title);
    ui.artistLbl.setText_(effectiveArtist(song) || song.album || "未知歌手");
    ui.srcBadge.setText_("");

    if (song.artworkImg) {
      currentCoverLoaded = true;
      setCoverImage(song.artworkImg);
    } else {
      setCoverImage(null);
    }

    if (pref("enableLyrics")) {
      setStatusLyric("正在匹配歌词…（点我可手选候选）");
      requestLyricsFor(song, (lines, srcName) => {
        if (key !== currentSongKey) return;
        currentLyrics = lines;
        currentLyricSource = srcName;
        if (ui) ui.srcBadge.setText_(srcName);
        if (!lines.length && isOpen && ui) setStatusLyric("未自动匹配，点我手选候选");
      });
    } else {
      setStatusLyric("歌词联网已关闭");
    }
    layoutCard();
  } else if (!currentCoverLoaded && song.artworkImg) {
    currentCoverLoaded = true;
    setCoverImage(song.artworkImg);
  }

  const elapsed = computeProgress(song);
  const ratio = song.length > 0 ? clamp(elapsed / song.length, 0, 1) : 0;
  ui.timeLeft.setText_(fmtTime(elapsed));
  ui.timeRight.setText_(song.length > 0 ? fmtTime(song.length) : "--:--");
  ui.progFill.setFrame_([0, 0, Math.round(ui.progTrackW * ratio), 3.5]);
  ui.playImg.setImage_(cls("UIImage").call("systemImageNamed:", song.playing ? "pause.fill" : "play.fill"));

  if (!pickerOpen && currentLyrics.length) renderLyricsAt(elapsed);
}

function layoutCard() {
  panelW = clamp(Number(pref("panelWidth")) || 296, 240, Math.min(340, W - 28));
  const radius = clamp(Number(pref("cornerRadius")) || 24, 16, 32);
  const count = visibleLineCount();
  const rowH = 24;
  const lyricBoxH = pickerOpen ? (36 + MAX_CANDS * 38) : (count * rowH + 22);
  const pad = 16;
  panelH = pad + 62 + 14 + lyricBoxH + 14 + 3.5 + 24 + 58 + pad;

  ui.card.layer().setCornerRadius_(radius);
  const px = isRight() ? (W - panelW - 14) : 14;
  const py = clamp(handleY - panelH / 2 + HANDLE_H / 2, 60, H - panelH - 50);
  ui.card.setFrame_([px, py, panelW, panelH]);

  ui.coverWrap.setFrame_([pad, pad, 62, 62]);
  ui.coverImg.setFrame_([0, 0, 62, 62]);
  const textX = pad + 62 + 12;
  const matchBtnW = 54;
  const textW = panelW - textX - pad - matchBtnW - 6;
  ui.titleLbl.setFrame_([textX, pad + 10, textW, 22]);
  ui.artistLbl.setFrame_([textX, pad + 34, textW, 18]);

  ui.matchBtn.setFrame_([panelW - pad - matchBtnW, pad + 17, matchBtnW, 28]);
  ui.matchLbl.setFrame_([0, 0, matchBtnW, 28]);
  ui.matchLbl.setText_(pickerOpen ? "返回" : "换词");

  const boxW = panelW - pad * 2;
  const boxY = pad + 76;
  ui.lyricBox.setFrame_([pad, boxY, boxW, lyricBoxH]);
  ui.pickerBox.setFrame_([pad, boxY, boxW, lyricBoxH]);
  ui.lyricBox.setHidden_(pickerOpen);
  ui.pickerBox.setHidden_(!pickerOpen);

  for (let i = 0; i < MAX_LYRIC_ROWS; i++) {
    const lbl = ui.lyricRows[i];
    lbl.setHidden_(pickerOpen || i >= count);
    lbl.setFrame_([10, 11 + i * rowH, boxW - 20, rowH]);
  }
  ui.srcBadge.setFrame_([boxW - 44, lyricBoxH - 17, 36, 14]);

  // Picker layout
  ui.pickerTitle.setFrame_([10, 8, boxW - 50, 18]);
  ui.retryBtn.setFrame_([boxW - 36, 4, 28, 26]);
  for (let i = 0; i < MAX_CANDS; i++) {
    const ry = 32 + i * 38;
    ui.candRows[i].setFrame_([8, ry, boxW - 16, 34]);
    ui.candTitles[i].setFrame_([8, 2, boxW - 32, 17]);
    ui.candSubs[i].setFrame_([8, 19, boxW - 32, 13]);
  }

  const progY = boxY + lyricBoxH + 14;
  ui.progTrackW = boxW;
  ui.progBg.setFrame_([pad, progY, ui.progTrackW, 3.5]);
  ui.timeLeft.setFrame_([pad, progY + 8, 60, 14]);
  ui.timeRight.setFrame_([panelW - pad - 60, progY + 8, 60, 14]);

  const cy = progY + 32;
  const midX = panelW / 2;
  ui.prevBtn.setFrame_([midX - 88, cy + 4, 48, 48]);
  ui.prevImg.setFrame_([12, 12, 24, 24]);
  ui.playBtn.setFrame_([midX - 28, cy, 56, 56]);
  ui.playImg.setFrame_([15, 15, 26, 26]);
  ui.nextBtn.setFrame_([midX + 40, cy + 4, 48, 48]);
  ui.nextImg.setFrame_([12, 12, 24, 24]);
}

function placeHandle(y) {
  handleY = clamp(y, 70, H - 70 - HANDLE_H);
  const out = OFF_X + (nubbed ? NUB_X : 0);
  ui.handle.setFrame_([isRight() ? W - HANDLE_W + out : -out, handleY, HANDLE_W, HANDLE_H]);
  ui.icon.setFrame_([isRight() ? 8 : HANDLE_W - 28, 9, 20, 20]);
  ui.blur.layer().setCornerRadius_(nubbed ? 7 : HANDLE_H / 2);
}

function applyAlpha() {
  if (!ui) return;
  const base = Number(pref("opacity"));
  ui.handle.setAlpha_(pref("showHandle") ? clamp(isNaN(base) ? 0.88 : base, 0.25, 1) : 0.02);
}

function setNubbed(nub) {
  if (nubbed === nub || !ui) return;
  nubbed = nub;
  animate(0.28, () => placeHandle(handleY));
}

function startIdle() {
  const id = ++idleId;
  if (pref("shrink")) after(5, () => { if (id === idleId && on && !isOpen) setNubbed(true); });
}

function showPanel() {
  if (!ui || isOpen) return;
  isOpen = true;
  idleId++;
  nubbed = false;
  lastTickMs = Date.now();
  tick();
  layoutCard();
  placeHandle(handleY);
  ui.card.setHidden_(false);
  ui.shade.setUserInteractionEnabled_(true);
  ui.card.setAlpha_(0);
  ui.card.setTransform_([0.92, 0, 0, 0.92, 0, 0]);
  animate(0.22, () => {
    ui.shade.setAlpha_(1);
    ui.card.setAlpha_(1);
    ui.card.setTransform_([1, 0, 0, 1, 0, 0]);
    ui.handle.setAlpha_(0);
  });
  updateUI();
  if (!pollStop) pollStop = every(0.4, () => { if (isOpen) updateUI(); });
}

function hidePanel() {
  if (!ui || !isOpen) return;
  isOpen = false;
  pickerOpen = false;
  if (pollStop) { pollStop(); pollStop = null; }
  ui.shade.setUserInteractionEnabled_(false);
  animate(0.2, () => {
    ui.shade.setAlpha_(0);
    ui.card.setAlpha_(0);
    ui.card.setTransform_([0.94, 0, 0, 0.94, 0, 0]);
    applyAlpha();
  });
  after(0.22, () => { if (!isOpen && ui) ui.card.setHidden_(true); });
  startIdle();
}

function updateVisibility() {
  if (!ui) return;
  ui.window.setHidden_(!on || locked || landscape);
}

function build() {
  const scene = send(sb(), "windowSceneManager") && send(sb().windowSceneManager(), "embeddedDisplayWindowScene");
  if (!scene) { after(1.5, () => { if (!ui) build(); }); return; }
  const sz = scene.screen().bounds();
  W = Math.min(sz[2], sz[3]);
  H = Math.max(sz[2], sz[3]);
  state = make("NSUserDefaults").initWithSuiteName_("com.leguan.edgemusic.jinsb");
  handleY = Number(state.objectForKey_("handleY")) || H * 0.50;

  const window = make("SBFTouchPassThroughWindow").call("initWithWindowScene:role:debugName:", scene, null, "EdgeMusic");
  window.setFrame_([0, 0, W, H]);
  window.setWindowLevel_(1500);
  window.setBackgroundColor_(color("clearColor"));
  whenGone(window, "setHidden:", 1);

  ui = { window, target: make(TARGET), progTrackW: 264, lyricRows: [], candRows: [], candTitles: [], candSubs: [] };

  ui.shade = make("UIView").initWithFrame_([0, 0, W, H]);
  ui.shade.setBackgroundColor_(color("blackColor").call("colorWithAlphaComponent:", 0.25));
  ui.shade.setAlpha_(0);
  ui.shade.setUserInteractionEnabled_(false);
  window.addSubview_(ui.shade);

  ui.card = make("UIVisualEffectView").initWithEffect_(cls("UIBlurEffect").call("effectWithStyle:", 8));
  ui.card.setClipsToBounds_(true);
  ui.card.setHidden_(true);
  ui.content = ui.card.contentView();
  window.addSubview_(ui.card);

  ui.coverWrap = make("UIView").initWithFrame_([16, 16, 62, 62]);
  ui.coverWrap.setBackgroundColor_(color("tertiarySystemFillColor"));
  ui.coverWrap.layer().setCornerRadius_(12);
  ui.coverWrap.setClipsToBounds_(true);
  ui.coverImg = make("UIImageView").initWithImage_(cls("UIImage").call("systemImageNamed:", "music.note"));
  ui.coverImg.setTintColor_(color("secondaryLabelColor"));
  ui.coverImg.setContentMode_(1);
  ui.coverWrap.addSubview_(ui.coverImg);
  ui.content.addSubview_(ui.coverWrap);
  addGesture("UITapGestureRecognizer", "cover", ui.coverWrap);

  ui.titleLbl = makeLabel("当前无播放内容", 16, 0.6, color("labelColor"), [90, 26, 130, 22], 0);
  ui.artistLbl = makeLabel("等待播放…", 12.5, 0.2, color("secondaryLabelColor"), [90, 50, 130, 18], 0);
  ui.content.addSubview_(ui.titleLbl);
  ui.content.addSubview_(ui.artistLbl);

  ui.matchBtn = make("UIView").initWithFrame_([226, 33, 54, 28]);
  ui.matchBtn.setBackgroundColor_(color("tertiarySystemFillColor"));
  ui.matchBtn.layer().setCornerRadius_(14);
  ui.matchLbl = makeLabel("换词", 12, 0.5, color("labelColor"), [0, 0, 54, 28], 1);
  ui.matchBtn.addSubview_(ui.matchLbl);
  ui.content.addSubview_(ui.matchBtn);
  addGesture("UITapGestureRecognizer", "match", ui.matchBtn);

  // Lyrics box (tap anywhere on it opens manual picker)
  ui.lyricBox = make("UIView").initWithFrame_([16, 92, 264, 142]);
  ui.lyricBox.setBackgroundColor_(color("tertiarySystemFillColor"));
  ui.lyricBox.layer().setCornerRadius_(14);
  for (let i = 0; i < MAX_LYRIC_ROWS; i++) {
    const lbl = makeLabel("", 12.5, 0.25, color("secondaryLabelColor"), [10, 11 + i * 24, 244, 24], 1);
    ui.lyricBox.addSubview_(lbl);
    ui.lyricRows.push(lbl);
  }
  ui.srcBadge = makeLabel("", 9, 0.4, color("tertiaryLabelColor"), [220, 125, 36, 14], 2);
  ui.lyricBox.addSubview_(ui.srcBadge);
  ui.content.addSubview_(ui.lyricBox);
  addGesture("UITapGestureRecognizer", "match", ui.lyricBox);

  // Candidate picker box
  ui.pickerBox = make("UIView").initWithFrame_([16, 92, 264, 268]);
  ui.pickerBox.setBackgroundColor_(color("tertiarySystemFillColor"));
  ui.pickerBox.layer().setCornerRadius_(14);
  ui.pickerBox.setHidden_(true);
  ui.pickerTitle = makeLabel("最佳候选", 11.5, 0.5, color("secondaryLabelColor"), [10, 8, 214, 18], 0);
  ui.pickerBox.addSubview_(ui.pickerTitle);

  ui.retryBtn = makeLabel("↻", 16, 0.5, color("labelColor"), [228, 4, 28, 26], 1);
  ui.retryBtn.setUserInteractionEnabled_(true);
  ui.pickerBox.addSubview_(ui.retryBtn);
  addGesture("UITapGestureRecognizer", "retry", ui.retryBtn);

  for (let i = 0; i < MAX_CANDS; i++) {
    const row = make("UIView").initWithFrame_([8, 32 + i * 38, 248, 34]);
    row.setBackgroundColor_(color("secondarySystemFillColor"));
    row.layer().setCornerRadius_(9);
    const tLbl = makeLabel("", 12.5, 0.55, color("labelColor"), [8, 2, 232, 17], 0);
    const sLbl = makeLabel("", 10.5, 0.25, color("secondaryLabelColor"), [8, 19, 232, 13], 0);
    row.addSubview_(tLbl);
    row.addSubview_(sLbl);
    ui.pickerBox.addSubview_(row);
    addGesture("UITapGestureRecognizer", "cand_" + i, row);
    ui.candRows.push(row);
    ui.candTitles.push(tLbl);
    ui.candSubs.push(sLbl);
  }
  ui.content.addSubview_(ui.pickerBox);

  ui.progBg = make("UIView").initWithFrame_([16, 248, 264, 3.5]);
  ui.progBg.setBackgroundColor_(color("tertiarySystemFillColor"));
  ui.progBg.layer().setCornerRadius_(1.75);
  ui.progFill = make("UIView").initWithFrame_([0, 0, 0, 3.5]);
  ui.progFill.setBackgroundColor_(color("labelColor"));
  ui.progFill.layer().setCornerRadius_(1.75);
  ui.progBg.addSubview_(ui.progFill);
  ui.content.addSubview_(ui.progBg);

  ui.timeLeft = makeLabel("0:00", 10.5, 0.3, color("secondaryLabelColor"), [16, 256, 60, 14], 0);
  ui.timeRight = makeLabel("0:00", 10.5, 0.3, color("secondaryLabelColor"), [220, 256, 60, 14], 2);
  ui.content.addSubview_(ui.timeLeft);
  ui.content.addSubview_(ui.timeRight);

  function makeCircleBtn(name, iconName, bgName, fgName) {
    const btn = make("UIView").initWithFrame_([0, 0, 48, 48]);
    btn.setBackgroundColor_(color(bgName));
    btn.layer().setCornerRadius_(24);
    const img = make("UIImageView").initWithImage_(cls("UIImage").call("systemImageNamed:", iconName));
    img.setTintColor_(color(fgName));
    img.setContentMode_(1);
    btn.addSubview_(img);
    ui.content.addSubview_(btn);
    addGesture("UITapGestureRecognizer", name, btn);
    return { btn, img };
  }
  const prev = makeCircleBtn("prev", "backward.fill", "tertiarySystemFillColor", "labelColor");
  ui.prevBtn = prev.btn; ui.prevImg = prev.img;
  const play = makeCircleBtn("play", "play.fill", "systemBlueColor", "whiteColor");
  ui.playBtn = play.btn; ui.playImg = play.img; ui.playBtn.layer().setCornerRadius_(28);
  const next = makeCircleBtn("next", "forward.fill", "tertiarySystemFillColor", "labelColor");
  ui.nextBtn = next.btn; ui.nextImg = next.img;

  ui.handle = make("UIView").initWithFrame_([0, 0, HANDLE_W, HANDLE_H]);
  const layer = ui.handle.layer();
  layer.setShadowOpacity_(0.35);
  layer.setShadowRadius_(5);
  layer.setShadowOffset_([0, 0]);
  ui.blur = make("UIVisualEffectView").initWithEffect_(cls("UIBlurEffect").call("effectWithStyle:", 4));
  ui.blur.setFrame_([0, 0, HANDLE_W, HANDLE_H]);
  ui.blur.setUserInteractionEnabled_(false);
  ui.blur.setClipsToBounds_(true);
  ui.handle.addSubview_(ui.blur);

  ui.icon = make("UIImageView").initWithImage_(cls("UIImage").call("systemImageNamed:", "music.note"));
  ui.icon.setTintColor_(color("labelColor"));
  ui.icon.setContentMode_(1);
  ui.handle.addSubview_(ui.icon);
  window.addSubview_(ui.handle);

  ui.haptic = make("UIImpactFeedbackGenerator").initWithStyle_(1);

  addGesture("UITapGestureRecognizer", "tap", ui.handle);
  addGesture("UIPanGestureRecognizer", "pan", ui.handle);
  addGesture("UITapGestureRecognizer", "shade", ui.shade);

  landscape = Number(send(sb(), "activeInterfaceOrientation")) >= 3;
  try {
    const lsm = shared("SBLockScreenManager");
    locked = !!(lsm && has(lsm, "isUILocked") && lsm.isUILocked());
  } catch (e) {}

  placeHandle(handleY);
  applyAlpha();
  updateVisibility();
  startIdle();
  after(0.8, () => { try { ensureMRSource(); } catch (e) {} });
  log(TAG, `v${VERSION} 已就绪 · 三平台（QQ / 网易云 / 酷狗）`);
}

hook(TARGET, ACTION, (self, orig, g) => {
  const name = g && has(g, "name") ? String(g.name() || "") : "";
  if (!name.startsWith(PREFIX)) return orig();
  const kind = name.slice(PREFIX.length);

  if (kind === "tap") { if (isOpen) hidePanel(); else showPanel(); return; }
  if (kind === "shade") { hidePanel(); return; }
  if (kind === "pan") {
    const st = Number(g.state());
    if (st === 1) { idleId++; if (nubbed) setNubbed(false); dragStartY = handleY; }
    else if (st === 2) { const tr = g.translationInView_(ui.window); placeHandle(dragStartY + tr[1]); }
    else if (st === 3 || st === 4) { if (state) state.call("setDouble:forKey:", handleY, "handleY"); startIdle(); }
    return;
  }
  if (kind === "match") {
    if (pickerOpen) closePicker();
    else openPicker();
    return;
  }
  if (kind === "retry") { openPicker(); return; }
  if (kind.startsWith("cand_")) {
    const idx = Number(kind.slice(5));
    const cand = currentCandidates[idx];
    if (cand && currentSongKey) applyCandidate(cand, currentSongKey);
    return;
  }
  if (kind === "prev") {
    tick();
    send(shared("SBMediaController"), "changeTrack:eventSource:", -1, 0);
    after(0.35, updateUI);
    return;
  }
  if (kind === "play") {
    tick();
    send(shared("SBMediaController"), "togglePlayPauseForEventSource:", 0);
    after(0.2, updateUI);
    return;
  }
  if (kind === "next") {
    tick();
    send(shared("SBMediaController"), "changeTrack:eventSource:", 1, 0);
    after(0.35, updateUI);
    return;
  }
  if (kind === "cover") {
    tick();
    const mc = shared("SBMediaController");
    const playingApp = mc && send(mc, "nowPlayingApplication");
    const bid = playingApp && send(playingApp, "bundleIdentifier");
    hidePanel();
    if (bid) after(0.08, () => send(sb(), "launchApplicationWithIdentifier:suspended:", bid, false));
    return;
  }
});

if (cls("SBLockScreenManager")) {
  hook("SBLockScreenManager", "lockUIFromSource:withOptions:", (self, orig, src, opts) => {
    locked = true;
    if (isOpen) hidePanel();
    updateVisibility();
    return orig();
  });
  hook("SBLockScreenManager", "_finishUIUnlockFromSource:withOptions:", (self, orig, src, opts) => {
    const r = orig();
    locked = false;
    updateVisibility();
    return r;
  });
}

onSwitch(enabled => {
  on = !!enabled;
  if (!on && isOpen) hidePanel();
  updateVisibility();
  log(TAG, on ? "已启用" : "已隐藏");
});

onPrefs(() => {
  if (!ui) return;
  placeHandle(handleY);
  applyAlpha();
  if (isOpen) { layoutCard(); updateUI(); }
  if (!pref("shrink") && nubbed) setNubbed(false);
  else startIdle();
  log(TAG, "设置已更新 · 行数:", visibleLineCount());
});

after(0.3, build);
