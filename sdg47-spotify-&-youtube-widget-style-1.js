/**
 * SDG47 – Spotify & YT Music Widget | Style 1 (Landscape)
 * FIXES:
 * • isTrackRepeated: progressBack ignoriert Loop-Wiederholungen (Guard davor)
 * • performSongTransition: early return wenn direction === "none"
 * • handleSongData: trackRepeated nicht mehr in der Transition-Bedingung
 */
document.addEventListener("DOMContentLoaded", () => {
  try {
    const params = new URLSearchParams(location.search);
    const client = new StreamerbotClient({
      host: params.get("host") || "127.0.0.1",
      port: parseInt(params.get("port") || 8080, 10),
      endpoint: params.get("endpoint") || "/",
      password: params.get("password") || "",
      autoReconnect: true,
      immediate: true,
      onConnect: () => console.log("✅ Streamer.bot verbunden!"),
      onDisconnect: () =>
        console.warn("⚠️ Streamer.bot getrennt – versuche Reconnect…"),
      onError: () => console.error("❌ Streamer.bot Verbindungsfehler!"),
    });

    let songCoverUrl = "";
    let requestUserProfileImgUrl = "";
    let requestUserProfileName = "";
    let loadingRequest = 300;
    let onOffRequest = 1250;
    let songDuration = 0;
    let timeClearRequest = 300;
    let isRequestAnimation = false;

    let _pendingTransition = null;
    let _transitionActive = false;
    let lastProgress = 0,
      duration = 0,
      lastUpdate = 0;
    let animReq = null,
      vizInterval = null;
    let prevIsPlaying = null,
      prevProgressMs = null,
      prevTrackId = null;

    const PROGRESS_BACK_TOLERANCE = 1500;
    const TRANSITION_RESTART_DELAY = 40;

    const copy = "copy",
      dragstart = "dragstart",
      keydown = "keydown",
      select = "select";
    const none = "none",
      def = "default";

    const html = document.documentElement;
    const head = document.head;
    const body = document.body;
    const get = (id) => document.getElementById(id);

    const mainDiv = get("mainContainerId");
    const subDiv = get("subContainerId");
    const mainBackgroundDiv = get("mainBackgroundContainerId");
    const subBackgroundDiv = get("subBackgroundContainerId");
    const mainBackgroundCoverDiv = get("mainBackgroundCoverContainerId");
    const subBackgroundCoverDiv = get("subBackgroundCoverContainerId");
    const mainBorderDiv = get("mainBorderContainerId");
    const subBorderDiv = get("subBorderContainerId");
    const mainControlDiv = get("mainControlContainerId");
    const mainSongNameDiv = get("mainSongNameContainerId");
    const subSongNameHOne = get("subSongNameHOneId");
    const mainArtistNameDiv = get("mainArtistNameContainerId");
    const subArtistNameHTwo = get("subArtistNameHTwoId");
    const mainTimeControlDiv = get("mainTimeControlContainerId");
    const songTimeTxtDiv = get("songTimeTxtContainerId");
    const songTimeTxt = get("songTimeTxtId");
    const mainProgressBarDiv = get("mainProgressBarContainerId");
    const subProgressBarDiv = get("subProgressBarContainerId");
    const trackLineDiv = get("trackLineContainerId");
    const visualizerDiv = get("visualizerContainerId");
    const trackFillDiv = get("trackFillContainerId");
    const knobDiv = get("knobContainerId");
    const songTimeLengthTxtDiv = get("songTimeLengthTxtContainerId");
    const songTimeLengthTxt = get("songTimeLengthTxtId");
    const mainMusicControlDiv = get("mainMusicControlContainerId");
    const shuffleIconDiv = get("shuffleIconContaierId");
    const shuffleIcon = get("shuffleIconId");
    const skipPreviousIconDiv = get("skipPreviousIconContainerId");
    const skipPreviousIcon = get("skipPreviousIconId");
    const playArrowIconDiv = get("playArrowIconContainerId");
    const playArrowIcon = get("playArrowIconId");
    const skipNextIconDiv = get("skipNextIconContainerId");
    const skipNextIcon = get("skipNextIconId");
    const repeatIconDiv = get("repeatIconContainerId");
    const repeatIcon = get("repeatIconId");
    const footerDiv = get("footerContainerId");
    const requestMainDiv = get("requestMainContainerId");
    const requestImgDiv = get("requestImgContainerId");
    const requestImg = get("requestImgId");
    const requestNameDiv = get("requestNameContainerId");
    const requestNameHThree = get("requestNameHThreeId");
    const mainVolumeDiv = get("mainVolumeContainerId");
    const subVolumeIconDiv = get("subVolumeIconContainerId");
    const volumeIcon = get("volumeIconId");
    const mainVolumeBarDiv = get("mainVolumeBarContainerId");
    const subVolumeBarDiv = get("subVolumeBarContainerId");
    const volumeFillDiv = get("volumeFillContainerId");

    if (subSongNameHOne) subSongNameHOne.innerText = "";
    if (subArtistNameHTwo) subArtistNameHTwo.innerText = "";
    if (songTimeTxt) songTimeTxt.innerText = "0:00";
    if (songTimeLengthTxt) songTimeLengthTxt.innerText = "0:00";
    if (requestImg) {
      requestImg.src = "";
      requestImg.alt = "";
    }
    if (requestNameHThree) requestNameHThree.innerText = "";
    if (volumeIcon) volumeIcon.innerText = "volume_up";
    if (shuffleIcon) shuffleIcon.innerText = "shuffle";
    if (skipPreviousIcon) skipPreviousIcon.innerText = "skip_previous";
    if (playArrowIcon) playArrowIcon.innerText = "play_arrow";
    if (skipNextIcon) skipNextIcon.innerText = "skip_next";
    if (repeatIcon) repeatIcon.innerText = "repeat";

    [
      shuffleIcon,
      skipPreviousIcon,
      playArrowIcon,
      skipNextIcon,
      repeatIcon,
      volumeIcon,
    ].forEach((el) => el && el.classList.add("material-icons"));

    [requestImg, requestNameHThree].forEach((el) => {
      if (!el) return;
      el.style.visibility = "hidden";
      el.style.opacity = "0";
    });

    function flashBrightness(el) {
      if (!el) return;
      el.style.transition = "filter 80ms ease";
      el.style.filter = "brightness(0.55)";
      setTimeout(() => {
        el.style.filter = "brightness(1)";
        setTimeout(() => {
          el.style.filter = "";
          el.style.transition = "";
        }, 160);
      }, 100);
    }

    if (visualizerDiv) {
      for (let i = 0; i < 32; i++) {
        const bar = document.createElement("div");
        bar.classList.add("bar");
        visualizerDiv.appendChild(bar);
      }
    }

    [
      skipPreviousIcon,
      skipNextIcon,
      playArrowIcon,
      shuffleIcon,
      repeatIcon,
    ].forEach((el) => {
      if (!el) return;
      el.style.pointerEvents = "auto";
      el.style.cursor = "pointer";
    });
    if (skipPreviousIcon)
      skipPreviousIcon.addEventListener("click", () =>
        flashBrightness(skipPreviousIcon),
      );
    if (skipNextIcon)
      skipNextIcon.addEventListener("click", () =>
        flashBrightness(skipNextIcon),
      );
    if (playArrowIcon)
      playArrowIcon.addEventListener("click", () =>
        flashBrightness(playArrowIcon),
      );
    if (shuffleIcon)
      shuffleIcon.addEventListener("click", () => flashBrightness(shuffleIcon));
    if (repeatIcon)
      repeatIcon.addEventListener("click", () => flashBrightness(repeatIcon));

    function formatTime(ms) {
      const t = Math.floor(ms / 1000);
      return Math.floor(t / 60) + ":" + (t % 60 < 10 ? "0" : "") + (t % 60);
    }
    function sanitizeText(str) {
      let t = (str || "")
        .replace(/\s*\([^)]*\)/g, "")
        .replace(/\s*-.*$/, "")
        .trim();
      return t.length <= 28
        ? t
        : t.slice(0, 28).replace(/\s+\S*$/, "") + " (…)";
    }
    function sanitizeArtists(str) {
      const list = (str || "").split(",").map((s) => s.trim());
      return list.length <= 3
        ? list.join(", ")
        : list.slice(0, 3).join(", ") + " (…)";
    }
    function sleep(ms) {
      return new Promise((r) => setTimeout(r, ms));
    }

    function randomGlow() {
      const r1 = Math.floor(Math.random() * 256),
        g1 = Math.floor(Math.random() * 256),
        b1 = Math.floor(Math.random() * 256);
      const r2 = Math.floor(Math.random() * 256),
        g2 = Math.floor(Math.random() * 256),
        b2 = Math.floor(Math.random() * 256);
      return `drop-shadow(0 0 5px rgba(255,255,255,0.25)) drop-shadow(0 0 12px rgba(${r1},${g1},${b1},0.55)) drop-shadow(0 0 12px rgba(${r2},${g2},${b2},0.45)) drop-shadow(0 0 2px rgba(0,0,0,0.2))`;
    }
    function applyGlows() {
      const gA = randomGlow(),
        gB = randomGlow();
      const trans = "filter 1.5s cubic-bezier(0.445,0.05,0.55,0.95)";
      const r = () => Math.floor(Math.random() * 256);
      [mainBackgroundDiv, mainBackgroundCoverDiv, mainBorderDiv].forEach(
        (el) => {
          if (!el) return;
          el.style.filter = gA;
          el.style.transition = trans;
        },
      );
      if (subBorderDiv) {
        subBorderDiv.style.borderColor = `rgba(${r()},${r()},${r()},0.4)`;
        subBorderDiv.style.transition = "border-color 1.5s ease";
      }
      [
        subSongNameHOne,
        subArtistNameHTwo,
        songTimeTxt,
        mainProgressBarDiv,
        songTimeLengthTxt,
        shuffleIcon,
        skipPreviousIcon,
        playArrowIcon,
        skipNextIcon,
        repeatIcon,
        requestImgDiv,
        requestNameHThree,
        volumeIcon,
        mainVolumeBarDiv,
      ].forEach((el) => {
        if (!el) return;
        el.style.filter = gB;
        el.style.transition = trans;
      });
    }
    applyGlows();
    setInterval(applyGlows, 1500);

    const fontFamilyVar = "--font-family-var";
    const robotoBold = getComputedStyle(html)
      .getPropertyValue(fontFamilyVar)
      .trim();
    let styleElToken;

    (function htmlToken() {
      function styleDataToken() {
        const cssWidthVar = getComputedStyle(html)
          .getPropertyValue("--width-var")
          .trim();
        const cssHeightVar = getComputedStyle(html)
          .getPropertyValue("--height-var")
          .trim();
        const cssBorderRadiusVar = getComputedStyle(html)
          .getPropertyValue("--border-radius-var")
          .trim();
        const cssBrPaddingVar = getComputedStyle(html)
          .getPropertyValue("--border-radius-padding-var")
          .trim();
        const cssBrMarginVar = getComputedStyle(html)
          .getPropertyValue("--border-radius-margin-var")
          .trim();
        return `
@import url("sdg47-spotify-&-youtube-widget-style-1.css");

.sub-background-cover-container {
  -webkit-background-composite: padding !important;
  background: rgba(0,0,0,0) url("${songCoverUrl}") center / cover no-repeat padding-box content-box !important;
  background-blend-mode: darken !important;
  filter: brightness(50%) blur(2px) saturate(130%) !important;
  width: ${cssWidthVar} !important; height: ${cssHeightVar} !important;
  display: flex !important;
  align-items: center !important; align-content: center !important;
  justify-items: center !important; justify-content: center !important;
  border-radius: ${cssBorderRadiusVar} !important;
  padding: ${cssBrPaddingVar} !important; margin: ${cssBrMarginVar} !important;
  opacity: 0.9 !important;
  -webkit-user-select: ${none} !important; user-select: ${none} !important;
  cursor: ${def} !important; pointer-events: ${none} !important;
}
.request-img[alt="${requestUserProfileName}"] {
  background: rgba(0,0,0,0) !important;
  display: flex !important;
  align-items: center !important; align-content: center !important;
  justify-items: center !important; justify-content: center !important;
  text-align: center !important; font-size: 20px !important;
  color: rgba(0,0,0,0) !important; text-decoration: ${none} !important;
  -webkit-user-select: ${none} !important; user-select: ${none} !important;
  cursor: ${def} !important; pointer-events: ${none} !important;
}
        `;
      }
      function styleElTokenFn() {
        const style = document.querySelector("style");
        if (!style) {
          console.warn("Style-Tag fehlt im HTML-Dokument!");
          return;
        }
        style.innerHTML = styleDataToken();
      }
      styleElToken = styleElTokenFn;
      styleElToken();

      (function bodyToken() {
        [copy, dragstart, keydown, select].forEach((event) => {
          if (html && body)
            body.addEventListener(event, (e) => e.preventDefault());
        });
        if (body && robotoBold) {
          Object.assign(body.style, {
            fontFamily: robotoBold,
            webkitUserSelect: none,
            userSelect: none,
            cursor: def,
            pointerEvents: none,
          });
        }
      })();
    })();

    function updateCoverStyle() {
      if (styleElToken) styleElToken();
      if (subBackgroundCoverDiv) {
        subBackgroundCoverDiv.style.backgroundImage = songCoverUrl
          ? `url("${songCoverUrl}")`
          : "";
        subBackgroundCoverDiv.style.backgroundSize = "cover";
        subBackgroundCoverDiv.style.backgroundPosition = "center";
      }
    }

    function updateBars() {
      if (!visualizerDiv || !knobDiv) return;
      const bars = visualizerDiv.querySelectorAll(".bar");
      const knobLeft = parseFloat(knobDiv.style.left) || 0;
      const total = bars.length;
      const rnd = () => Math.floor(Math.random() * 256);
      const [r1, g1, b1] = [rnd(), rnd(), rnd()];
      const [r2, g2, b2] = [rnd(), rnd(), rnd()];
      bars.forEach((bar, i) => {
        const v = Math.max(
          0,
          (Math.random() * 1.2 + 0.2) *
            (0.6 + 0.4 * Math.sin(Date.now() / 200 + i)),
        );
        bar.style.transform = `scaleY(${v})`;
        const pct = (i / (total - 1)) * 100;
        bar.style.background =
          pct <= knobLeft
            ? `rgba(${r1},${g1},${b1},0.9)`
            : `rgba(${r2},${g2},${b2},0.28)`;
      });
    }
    function startVisualizer() {
      if (vizInterval) return;
      updateBars();
      vizInterval = setInterval(updateBars, 180);
    }
    function stopVisualizer() {
      clearInterval(vizInterval);
      vizInterval = null;
      if (visualizerDiv)
        visualizerDiv
          .querySelectorAll(".bar")
          .forEach((b) => (b.style.transform = "scaleY(0)"));
    }

    function animate(isPlaying) {
      cancelAnimationFrame(animReq);
      if (!isPlaying) {
        if (songTimeTxt)
          songTimeTxt.textContent = formatTime(Math.round(lastProgress));
        return;
      }
      function step() {
        const now = performance.now();
        lastProgress = Math.min(lastProgress + (now - lastUpdate), duration);
        lastUpdate = now;
        if (songTimeTxt)
          songTimeTxt.textContent = formatTime(Math.round(lastProgress));
        const pct = duration > 0 ? (lastProgress / duration) * 100 : 0;
        if (knobDiv) knobDiv.style.left = pct + "%";
        animReq = requestAnimationFrame(step);
      }
      lastUpdate = performance.now();
      animReq = requestAnimationFrame(step);
    }

    function updateVolumeUI(volPercent = 0, isMuted = false) {
      volPercent = Math.max(
        0,
        Math.min(100, Math.round(Number(volPercent) || 0)),
      );
      if (volumeFillDiv) {
        volumeFillDiv.style.transition = "width 400ms ease";
        volumeFillDiv.style.background =
          "linear-gradient(90deg, #00f7ff, #7700ff)";
        volumeFillDiv.style.width = `${volPercent}%`;
      }
      if (!volumeIcon) return;
      let iconName = "volume_up";
      if (isMuted || volPercent === 0) iconName = "volume_off";
      else if (volPercent <= 6) iconName = "volume_mute";
      else if (volPercent <= 50) iconName = "volume_down";
      if (volumeIcon.textContent !== iconName)
        volumeIcon.textContent = iconName;
    }

    // FIX: isTrackRepeated — muss VOR progressBack ausgewertet werden
    function isTrackRepeated(pTrackId, pProgressMs, s) {
      return (
        !!pTrackId &&
        pTrackId === s.trackId &&
        s.progressMs <= 2000 &&
        pProgressMs != null &&
        pProgressMs > Math.max(0, s.durationMs - 3000)
      );
    }

    async function performSongTransition(s, direction) {
      // FIX: sofortiger Abbruch bei Wiederholung — kein visueller Transition
      if (direction === "none") return;

      if (_transitionActive) {
        _pendingTransition = { s, direction };
        return;
      }
      _transitionActive = true;
      try {
        if (direction === "back") direction = "prev";
        if (direction === "auto") {
          if (prevTrackId !== null && s.trackId !== prevTrackId)
            direction =
              prevProgressMs !== null
                ? s.progressMs < prevProgressMs
                  ? "next"
                  : "prev"
                : "next";
          else if (
            prevProgressMs !== null &&
            s.progressMs + PROGRESS_BACK_TOLERANCE < prevProgressMs
          )
            direction = "prev";
          else if (isTrackRepeated(prevTrackId, prevProgressMs, s))
            return; // Im auto-Pfad als Wiederholung erkannt → kein Transition
          else direction = "auto";
        }

        [subSongNameHOne, subArtistNameHTwo].forEach((el) => {
          if (!el) return;
          el.style.transition = "opacity 300ms, transform 300ms";
          el.style.opacity = "0";
          el.style.transform =
            direction === "next" ? "translateX(-20px)" : "translateX(20px)";
        });
        await sleep(200);

        songCoverUrl = s.coverImageUrl || "";
        updateCoverStyle();
        if (subSongNameHOne)
          subSongNameHOne.textContent = sanitizeText(s.trackName);
        if (subArtistNameHTwo)
          subArtistNameHTwo.textContent = sanitizeArtists(s.artists);
        await sleep(50);

        [subSongNameHOne, subArtistNameHTwo].forEach((el) => {
          if (!el) return;
          el.style.transform =
            direction === "next" ? "translateX(20px)" : "translateX(-20px)";
          void el.offsetHeight;
          el.style.transition = "opacity 400ms, transform 400ms";
          el.style.transform = "translateX(0)";
          el.style.opacity = "1";
        });
        await sleep(200);
      } catch (e) {
        console.error(e);
      } finally {
        await sleep(TRANSITION_RESTART_DELAY);
        _transitionActive = false;
        if (_pendingTransition) {
          const next = _pendingTransition;
          _pendingTransition = null;
          performSongTransition(next.s, next.direction).catch(console.error);
        }
      }
    }

    function handleSongData(data) {
      const s = data.songInfo;
      if (!s) return;

      const rawVolume = s.volume_percent ?? s.volumePercent ?? s.volume ?? 0;
      const isMuted = s.isMuted ?? s.muted ?? s.volume_muted ?? rawVolume === 0;
      updateVolumeUI(rawVolume, isMuted);

      if (playArrowIcon)
        playArrowIcon.textContent = s.isPlaying ? "pause" : "play_arrow";
      if (shuffleIcon)
        shuffleIcon.classList.toggle("active", !!s.shuffle_state);
      if (repeatIcon) {
        repeatIcon.textContent =
          s.repeat_state === "track" ? "repeat_one" : "repeat";
        repeatIcon.classList.toggle("active", s.repeat_state !== "off");
      }

      cancelAnimationFrame(animReq);
      lastProgress = s.progressMs || 0;
      duration = s.durationMs || 0;
      lastUpdate = performance.now();
      if (knobDiv) knobDiv.style.transition = "left .12s linear";
      if (songTimeLengthTxt)
        songTimeLengthTxt.textContent = formatTime(s.durationMs || 0);

      if (s.isPlaying) {
        startVisualizer();
        if (trackLineDiv) trackLineDiv.style.display = "none";
      } else {
        stopVisualizer();
        const pct = duration > 0 ? (lastProgress / duration) * 100 : 0;
        if (trackLineDiv) {
          trackLineDiv.style.display = "block";
          trackLineDiv.style.background = `linear-gradient(to right,
            rgba(255,255,255,0.8) 0%, rgba(255,255,255,0.8) ${pct}%,
            rgba(255,255,255,0.18) ${pct}%, rgba(255,255,255,0.18) 100%)`;
        }
      }
      animate(s.isPlaying);

      const trackChanged = prevTrackId !== null && s.trackId !== prevTrackId;
      // FIX: Wiederholung ZUERST prüfen — Loop springt zu ~0ms zurück,
      // was progressBack sonst fälschlicherweise als "prev" triggert.
      const trackRepeated = isTrackRepeated(prevTrackId, prevProgressMs, s);
      const progressBack =
        !trackRepeated &&
        prevProgressMs !== null &&
        s.progressMs + PROGRESS_BACK_TOLERANCE < prevProgressMs;

      let direction = "auto";
      if (trackChanged)
        direction =
          prevProgressMs !== null
            ? s.progressMs < prevProgressMs
              ? "next"
              : "prev"
            : "next";
      else if (progressBack) direction = "prev";
      // trackRepeated → direction "auto", KEIN Transition

      // FIX: trackRepeated komplett aus der Bedingung entfernt
      if (trackChanged || progressBack)
        performSongTransition(s, direction).catch(console.error);
      else {
        // Cover & Text still-update — auch bei Wiederholung sauber halten
        songCoverUrl = s.coverImageUrl || "";
        updateCoverStyle();
        if (subSongNameHOne)
          subSongNameHOne.textContent = sanitizeText(s.trackName);
        if (subArtistNameHTwo)
          subArtistNameHTwo.textContent = sanitizeArtists(s.artists);
      }

      if ((trackChanged || progressBack) && s.isRequested && s.user) {
        requestUserProfileImgUrl = s.userProfileImageUrl || "";
        requestUserProfileName = s.user;
        if (!isRequestAnimation) requestSongToken();
      }

      prevIsPlaying = s.isPlaying;
      prevProgressMs = s.progressMs;
      prevTrackId = s.trackId;
    }

    client.on("Misc.GlobalVariableUpdated", ({ data }) => {
      if (!data || !data.name || data.name !== "SHIML_SB_INFO") return;
      try {
        const parsed =
          typeof data.newValue === "string"
            ? JSON.parse(data.newValue)
            : data.newValue;
        if (parsed?.songInfo) handleSongData(parsed);
      } catch (e) {
        console.error("Parse-Fehler SHIML_SB_INFO:", e);
      }
    });

    function requestHiddenEl() {
      [requestImg, requestNameHThree].forEach((el) => {
        if (!el) return;
        el.style.visibility = "hidden";
        el.style.opacity = "0";
      });
    }
    requestHiddenEl();

    const wait = (ms) => new Promise((r) => setTimeout(r, ms));

    async function requestSongToken() {
      if (isRequestAnimation) return;
      isRequestAnimation = true;
      if (requestImg) {
        requestImg.src = requestUserProfileImgUrl;
        requestImg.alt = requestUserProfileName;
      }
      if (requestNameHThree)
        requestNameHThree.textContent = requestUserProfileName;
      requestHiddenEl();
      await wait(loadingRequest);

      if (requestImg) {
        requestImg.style.visibility = "visible";
        requestImg.style.opacity = "1";
        requestImg.classList.remove("slide-rotate-img-out");
        requestImg.classList.add("slide-rotate-img-in");
      }
      await wait(onOffRequest);
      if (requestNameHThree) {
        requestNameHThree.style.visibility = "visible";
        requestNameHThree.style.opacity = "1";
        requestNameHThree.classList.remove("fade-out");
        requestNameHThree.classList.add("fade-in");
      }
      await wait(onOffRequest + songDuration);

      if (requestNameHThree) {
        requestNameHThree.classList.remove("fade-in");
        requestNameHThree.classList.add("fade-out");
        requestNameHThree.style.opacity = "0";
        requestNameHThree.style.visibility = "hidden";
      }
      await wait(onOffRequest);
      if (requestImg) {
        requestImg.classList.remove("slide-rotate-img-in");
        requestImg.classList.add("slide-rotate-img-out");
        requestImg.style.opacity = "0";
        requestImg.style.visibility = "hidden";
      }
      await wait(onOffRequest);

      setTimeout(() => {
        requestUserProfileImgUrl = "";
        requestUserProfileName = "";
        if (requestImg) {
          requestImg.src = "";
          requestImg.alt = "";
        }
        if (requestNameHThree) requestNameHThree.innerText = "";
        isRequestAnimation = false;
      }, timeClearRequest);
    }

    (function elementToken() {
      (function elSecurityToken() {
        const elementArray = [
          mainDiv,
          subDiv,
          mainBackgroundDiv,
          subBackgroundDiv,
          mainBackgroundCoverDiv,
          subBackgroundCoverDiv,
          mainBorderDiv,
          subBorderDiv,
          mainControlDiv,
          mainSongNameDiv,
          subSongNameHOne,
          mainArtistNameDiv,
          subArtistNameHTwo,
          mainTimeControlDiv,
          songTimeTxtDiv,
          songTimeTxt,
          mainProgressBarDiv,
          subProgressBarDiv,
          trackLineDiv,
          visualizerDiv,
          trackFillDiv,
          knobDiv,
          songTimeLengthTxtDiv,
          songTimeLengthTxt,
          mainMusicControlDiv,
          shuffleIconDiv,
          skipPreviousIconDiv,
          playArrowIconDiv,
          skipNextIconDiv,
          repeatIconDiv,
          footerDiv,
          requestMainDiv,
          requestImgDiv,
          requestImg,
          requestNameDiv,
          requestNameHThree,
          mainVolumeDiv,
          subVolumeIconDiv,
          mainVolumeBarDiv,
          subVolumeBarDiv,
          volumeFillDiv,
        ];
        const eventArray = [copy, dragstart, keydown, select];
        elementArray.forEach((element) => {
          if (!element) return;
          eventArray.forEach((event) => {
            if (element && event)
              element.addEventListener(event, (e) => e.preventDefault());
          });
        });
        elementArray.filter(Boolean).forEach((element) => {
          if (element && robotoBold) {
            Object.assign(element.style, {
              webkitUserSelect: none,
              userSelect: none,
              cursor: def,
              pointerEvents: none,
            });
          }
        });
      })();

      (function iconToken() {
        const elementArray = [
          shuffleIcon,
          skipPreviousIcon,
          playArrowIcon,
          skipNextIcon,
          repeatIcon,
          volumeIcon,
        ];
        elementArray.forEach((element) => {
          if (!element) return;
          element.classList.add("material-icons");
        });
        elementArray.filter(Boolean).forEach((element) => {
          if (element) {
            Object.assign(element.style, {
              fontFamily: "Material Icons",
              webkitUserSelect: none,
              userSelect: none,
              cursor: def,
              pointerEvents: none,
            });
          }
        });
      })();
    })();
  } catch (error) {
    console.error("Haupt-Fehler:", error);
  }
});
