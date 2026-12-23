// App recordings inside phone frames: the browser's own video controls covered the app's tab bar.
// With this script the recording gets one round play button in the middle instead; tapping the video pauses it again.
// Without JavaScript the browser's controls stay, so the recording can still be played.
(function () {
  var zh = (document.documentElement.lang || "").indexOf("zh") === 0;
  var PLAY = zh ? "播放录屏" : "Play recording", PAUSE = zh ? "暂停录屏" : "Pause recording";
  document.querySelectorAll(".phone video[controls], video.fp-video[controls]").forEach(function (v) {
    var box = v.parentElement;
    v.removeAttribute("controls");
    box.classList.add("pv-box");
    if (getComputedStyle(box).position === "static") box.style.position = "relative";
    var b = document.createElement("button");
    b.type = "button"; b.className = "pv-play"; b.setAttribute("aria-label", PLAY);
    b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
    box.appendChild(b);
    function sync() { var on = !v.paused && !v.ended; box.classList.toggle("pv-on", on); b.setAttribute("aria-label", on ? PAUSE : PLAY); }
    function toggle() { if (v.paused || v.ended) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); }
    b.addEventListener("click", toggle);
    v.addEventListener("click", toggle);
    ["play", "playing", "pause", "ended"].forEach(function (e) { v.addEventListener(e, sync); });
    sync();
  });
})();
