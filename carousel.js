// Gameplay screenshot carousel and full-screen viewer. No dependencies.
(function () {
  "use strict";
  var root = document.querySelector(".shots");
  if (!root) return;
  var stage = root.querySelector(".shots-stage");
  var slides = Array.prototype.slice.call(root.querySelectorAll(".slide"));
  var dotsBox = root.querySelector(".shots-dots");
  var playBtn = root.querySelector(".shots-play");
  var count = root.querySelector(".shots-count");
  var box = document.querySelector(".lightbox");
  var boxImg = box.querySelector("img");
  var boxCaption = box.querySelector(".lightbox-caption");
  var DELAY = 5000;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var index = 0;
  var timer = null;
  var userPaused = reduceMotion.matches;   // no automatic rotation when reduced motion is asked for
  var hoverOrFocus = false;

  var dots = slides.map(function (slide, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", "Screenshot " + (i + 1) + ": " + slide.querySelector("strong").textContent);
    b.addEventListener("click", function () { show(i); restart(); });
    dotsBox.appendChild(b);
    return b;
  });

  function show(i) {
    index = (i + slides.length) % slides.length;
    slides.forEach(function (s, j) {
      var on = j === index;
      s.classList.toggle("is-active", on);
      s.setAttribute("aria-hidden", on ? "false" : "true");
      if (on) s.querySelector("img").loading = "eager";
    });
    dots.forEach(function (d, j) { d.setAttribute("aria-current", j === index ? "true" : "false"); });
    count.textContent = (index + 1) + " / " + slides.length;
    // Warm the next image so the following transition never shows a blank frame.
    slides[(index + 1) % slides.length].querySelector("img").loading = "eager";
    if (box.open) fillBox();
  }

  function running() { return !userPaused && !hoverOrFocus && !box.open && !document.hidden; }
  function restart() {
    clearInterval(timer);
    timer = running() ? setInterval(function () { show(index + 1); }, DELAY) : null;
  }
  function setPaused(p) {
    userPaused = p;
    playBtn.textContent = p ? "Play" : "Pause";
    playBtn.setAttribute("aria-pressed", p ? "true" : "false");
    playBtn.setAttribute("aria-label", p ? "Start automatic slideshow" : "Pause automatic slideshow");
    stage.setAttribute("aria-live", p ? "polite" : "off");   // announce slides only when the user drives them
    restart();
  }

  // Buttons
  root.querySelector(".shots-stage .prev").addEventListener("click", function () { show(index - 1); restart(); });
  root.querySelector(".shots-stage .next").addEventListener("click", function () { show(index + 1); restart(); });
  root.querySelector(".shots-zoom").addEventListener("click", openBox);
  playBtn.addEventListener("click", function () { setPaused(!userPaused); });
  slides.forEach(function (s) { s.querySelector("img").addEventListener("click", openBox); });

  // Keyboard: arrows on the focused carousel, Enter opens the viewer.
  stage.addEventListener("keydown", function (e) {
    if (e.target !== stage) return;
    if (e.key === "ArrowLeft") { show(index - 1); restart(); e.preventDefault(); }
    else if (e.key === "ArrowRight") { show(index + 1); restart(); e.preventDefault(); }
    else if (e.key === "Enter" || e.key === " ") { openBox(); e.preventDefault(); }
  });

  // Pause while the pointer is over the screenshot or keyboard focus is inside it.
  stage.addEventListener("mouseenter", function () { hoverOrFocus = true; restart(); });
  stage.addEventListener("mouseleave", function () { hoverOrFocus = stage.contains(document.activeElement); restart(); });
  root.addEventListener("focusin", function () { hoverOrFocus = true; restart(); });
  root.addEventListener("focusout", function (e) {
    if (!root.contains(e.relatedTarget)) { hoverOrFocus = stage.matches(":hover"); restart(); }
  });
  document.addEventListener("visibilitychange", restart);
  if (reduceMotion.addEventListener) {
    reduceMotion.addEventListener("change", function () { setPaused(reduceMotion.matches); });
  }

  // Swipe (touch and pen; mouse drags are left alone so images can still be clicked).
  function swipe(el, onLeft, onRight) {
    var x0 = null, y0 = 0;
    el.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse") return;
      x0 = e.clientX; y0 = e.clientY;
    });
    el.addEventListener("pointerup", function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0, dy = e.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        (dx < 0 ? onLeft : onRight)();
        el.dataset.swiped = "1";   // swallow the click that follows a swipe
        setTimeout(function () { delete el.dataset.swiped; }, 350);
      }
    });
    el.addEventListener("pointercancel", function () { x0 = null; });
    el.addEventListener("click", function (e) {
      if (el.dataset.swiped) { e.stopPropagation(); e.preventDefault(); }
    }, true);
  }
  stage.style.touchAction = "pan-y";
  swipe(stage, function () { show(index + 1); restart(); }, function () { show(index - 1); restart(); });

  // Full-screen viewer
  function fitBox() {
    var w = 1200, h = 700;
    var scale = Math.min(window.innerWidth / w, (window.innerHeight - 72) / h);
    if (scale >= 1) {
      var whole = Math.floor(scale);        // whole-number zoom keeps every game pixel square and sharp
      boxImg.classList.add("pixelated");
      boxImg.style.width = w * whole + "px";
      boxImg.style.height = h * whole + "px";
    } else {
      boxImg.classList.remove("pixelated");
      boxImg.style.width = boxImg.style.height = "";
    }
  }
  function fillBox() {
    var img = slides[index].querySelector("img");
    boxImg.src = img.currentSrc || img.src;
    boxImg.alt = img.alt;
    var cap = slides[index].querySelector("figcaption");
    var label = cap.querySelector("strong").textContent;
    boxCaption.textContent = (index + 1) + " / " + slides.length + " · " + label + " — " + cap.textContent.replace(label, "").trim();
    fitBox();
  }
  function openBox() {
    fillBox();
    if (box.showModal) box.showModal(); else box.setAttribute("open", "");
    box.querySelector(".lightbox-close").focus();
    restart();
  }
  function closeBox() {
    if (box.close) box.close(); else box.removeAttribute("open");
  }
  box.addEventListener("close", function () { stage.focus({ preventScroll: true }); restart(); });
  box.querySelector(".lightbox-close").addEventListener("click", closeBox);
  box.querySelector(".prev").addEventListener("click", function () { show(index - 1); });
  box.querySelector(".next").addEventListener("click", function () { show(index + 1); });
  box.addEventListener("click", function (e) { if (e.target === box) closeBox(); });   // click outside the image
  box.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { show(index - 1); e.preventDefault(); }
    else if (e.key === "ArrowRight") { show(index + 1); e.preventDefault(); }
    else if (e.key === "Escape" && !box.close) closeBox();
  });
  swipe(box, function () { show(index + 1); }, function () { show(index - 1); });
  window.addEventListener("resize", function () { if (box.open) fitBox(); });

  root.classList.add("ready");
  show(0);
  setPaused(userPaused);
})();
