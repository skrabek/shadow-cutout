{
  // Each scene is a backdrop colour and the shapes that turn on it, drawn around the middle of a 1000 x 1000 square.
  const wedges = (n, r, fill) => Array.from({ length: n }, (_, i) => {
    const at = (turn) => `${(500 + r * Math.cos(turn * 2 * Math.PI / n)).toFixed(1)} ${(500 + r * Math.sin(turn * 2 * Math.PI / n)).toFixed(1)}`;
    return `<path fill="${fill}" d="M500 500 ${at(i)}A${r} ${r} 0 0 1 ${at(i + 0.5)}z"/>`;
  }).join("");
  const bars = (fill) => [-400, -240, -80, 80, 240, 400].map((y) => {
    const half = Math.round(Math.sqrt(480 ** 2 - y ** 2)); // each bar ends on a circle
    return `<rect x="${500 - half}" y="${460 + y}" width="${2 * half}" height="80" rx="40" fill="${fill}"/>`;
  }).join("");
  const SCENES = [
    ["Sky", "#a8d4ee", `<circle cx="500" cy="500" r="480" fill="#c6e4f5"/>${wedges(8, 480, "#6fb3dc")}`],
    ["Blush", "#f6c4bd", `<circle cx="360" cy="420" r="340" fill="#ee9488"/><circle cx="700" cy="640" r="260" fill="#fbe3df"/><circle cx="760" cy="200" r="110" fill="#e2705f"/>`],
    ["Mint", "#aedfc8", bars("#72c09c")],
    ["Lilac", "#cdbdf4", `<rect x="110" y="110" width="780" height="780" rx="60" fill="#a88ee8"/><rect x="230" y="230" width="540" height="540" rx="40" fill="#e3d9fb" transform="rotate(30 500 500)"/><rect x="360" y="360" width="280" height="280" rx="24" fill="#a88ee8"/>`],
    ["Stone", "#dedad2", `<path d="M60 500a440 440 0 0 1 440-440v440z" fill="#b9b2a5"/><path d="M940 500a440 440 0 0 1-440 440V500z" fill="#8fa3ad"/><path d="M500 60h440v440z" fill="#f4f2ee"/><path d="M500 940H60V500z" fill="#d98f79"/>`],
    ["See-through", "#ffffff", ""]
  ];
  const PHOTOS = [
    ["lychee", "In the hand", "A bunch of lychees, held up in hard sunlight. Every leaf and fruit has its own shadow on the wall."],
    ["cat", "Window light", "A cat seen from above. Its long shadow crosses a patch of window light, and the script keeps both."],
    ["lily", "White on white", "A white lily on white paper. The petals stay solid, and the faint second flower is its shadow."],
    ["gecko", "On the move", "A gecko mid-step. Without the shadow under its belly, it floats."],
    ["apple", "Hard shadow", "A long, flat shadow from a low light. A Drop Shadow can only repeat the apple's outline."],
    ["hand", "Grey wall", "A hand in front of a grey wall. The script evens out the wall and keeps the shadow of every finger."],
    ["cacti", "Pink wall", "Cacti against a hot pink wall. The pink goes, and the hard midday shadows stay."]
  ];
  const root = document.documentElement;
  const shots = [...document.querySelectorAll("img[data-way]")];
  // The build adds ?v=<hash> to pictures named in the page. Those chosen here are plain addresses.
  const first = new Map(shots.map((img) => [img, img.getAttribute("src")]));

  const button = (label, press) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", press);
    if (label) b.setAttribute("aria-label", label);
    return b;
  };
  const mark = (all, chosen) => all.forEach((b, i) => b.setAttribute("aria-pressed", String(i === chosen)));

  // The shapes go behind the main picture.
  const hero = document.querySelector(".hero");
  const stage = document.createElement("div");
  stage.className = "scenes";
  stage.setAttribute("aria-hidden", "true");
  stage.innerHTML = SCENES.map(([, , shapes]) => `<div class="scene"><svg viewBox="0 0 1000 1000">${shapes}</svg></div>`).join("");
  document.querySelector(".hero__art").prepend(stage);

  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5h4v15H6zM14 4.5h4v15h-4z"/></svg>';
  const colours = SCENES.map(([name, value], i) => {
    const b = button(name, () => { play(false); scene(i); });
    b.title = name;
    b.style.setProperty("--c", value);
    if (name === "See-through") b.className = "clear";
    return b;
  });
  const pause = document.createElement("button");
  pause.type = "button";
  pause.className = "play";
  pause.addEventListener("click", () => { play(!timer); if (timer) next(); });
  const label = document.createElement("span");
  label.textContent = "Try a background";
  document.querySelector(".colours").append(label, ...colours, pause);

  let now = 0;
  let timer = 0;
  function scene(i) {
    now = i;
    hero.style.setProperty("--back", SCENES[i][1]);
    root.classList.toggle("see-through", SCENES[i][0] === "See-through");
    [...stage.children].forEach((s, k) => s.classList.toggle("is-on", k === i));
    mark(colours, i);
  }
  const next = () => scene((now + 1) % SCENES.length);
  // Colours change by themselves until someone picks one or presses pause.
  function play(on) {
    clearInterval(timer);
    timer = on ? setInterval(() => { if (!document.hidden) next(); }, 4500) : 0;
    root.classList.toggle("is-still", !on);
    pause.innerHTML = on ? PAUSE : PLAY;
    pause.title = on ? "Pause" : "Play";
    pause.setAttribute("aria-label", on ? "Pause the changing backgrounds" : "Play the changing backgrounds");
  }

  // On phones the table shows two tools side by side: this script, and the one picked here.
  const table = document.querySelector(".tools");
  const others = [...table.querySelectorAll("tbody tr:not(.ours)")];
  const versus = document.createElement("div");
  versus.className = "versus";
  versus.setAttribute("role", "group");
  versus.setAttribute("aria-label", "Compare with");
  const rivals = ["Remove Background", "Drop Shadow", "Multiply"].map((name, i) => {
    const b = button("", () => against(i));
    b.textContent = name;
    return b;
  });
  versus.append(...rivals);
  table.before(versus);
  table.classList.add("is-paired");
  function against(i) {
    others.forEach((row, k) => row.classList.toggle("is-on", k === i));
    mark(rivals, i);
  }

  const verdict = document.querySelector(".verdict");
  const picks = PHOTOS.map(([file, name], i) => {
    const b = button("", () => photo(i));
    const img = new Image(64, 48);
    img.src = `img/${file}-photo.webp`;
    img.alt = "";
    const words = document.createElement("span");
    words.textContent = name;
    b.append(img, words);
    return b;
  });
  document.querySelector(".picker").append(...picks);
  function photo(i) {
    const [file, , words] = PHOTOS[i];
    for (const img of shots) img.src = i === 0 ? first.get(img) : `img/${file}-${img.dataset.way}.webp`;
    verdict.textContent = words;
    mark(picks, i);
  }

  // Enlarging: rest the mouse on a photo and it fills the screen. The small photo is still under the mouse, so moving
  // across it looks around the large one, and moving off it closes it. A tap, click or key press opens it to stay.
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const glass = document.createElement("dialog");
  glass.className = "glass";
  glass.innerHTML = '<div class="glass__pan" tabindex="0" role="group"><div class="glass__pic"><img alt=""></div></div><p class="glass__name" aria-hidden="true"></p><button type="button" class="glass__close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button>';
  document.body.append(glass);
  const pan = glass.querySelector(".glass__pan");
  const pic = glass.querySelector(".glass__pic");
  const large = pic.querySelector("img");
  const names = { photo: "Original photo", "shadow-cutout": "Shadow Cutout", "remove-background": "Remove Background", "drop-shadow": "Remove Background + Drop Shadow" };
  let shown = null; // the small photo that is enlarged
  let kept = false; // opened to stay
  let quiet = null; // just closed by hand, so resting on it again does nothing until the mouse has left
  let wait = 0;
  let frame = 0;
  const spot = { x: 0.5, y: 0.5 };
  const eye = { x: 0.5, y: 0.5 };

  function look() {
    pan.scrollLeft = eye.x * (pan.scrollWidth - pan.clientWidth);
    pan.scrollTop = eye.y * (pan.scrollHeight - pan.clientHeight);
  }
  function glide() {
    const dx = spot.x - eye.x, dy = spot.y - eye.y;
    const near = still.matches || Math.abs(dx) + Math.abs(dy) < 0.001;
    eye.x += near ? dx : dx * 0.18;
    eye.y += near ? dy : dy * 0.18;
    look();
    frame = near ? 0 : requestAnimationFrame(glide);
  }
  // The outer tenth of the photo counts as its edge, so the corners are easy to reach.
  function aim(e, box) {
    const r = box.getBoundingClientRect();
    const part = (at, from, size) => Math.min(1, Math.max(0, ((at - from) / size - 0.1) / 0.8));
    spot.x = part(e.clientX, r.left, r.width);
    spot.y = part(e.clientY, r.top, r.height);
    if (!frame) frame = requestAnimationFrame(glide);
  }
  function fit() {
    if (!shown) return;
    const shape = shown.naturalWidth / shown.naturalHeight || 4 / 3;
    const more = innerWidth < innerHeight ? 1 : 1.35; // on an upright phone, filling the height is already a big step in
    pic.style.width = `${Math.ceil(more * Math.max(innerWidth, innerHeight * shape))}px`;
    pic.style.aspectRatio = shape;
    look();
  }
  function enlarge(img) {
    if (shown === img) return;
    shown = img;
    const source = img.getAttribute("src");
    const back = img.closest(".shot, .gallery figure");
    const multiply = !!img.closest(".is-multiply");
    const name = multiply ? "Multiply blend mode" : names[img.dataset.way] || img.alt;
    pic.className = `glass__pic${back ? " is-cut" : ""}${multiply ? " is-multiply" : ""}`;
    for (const c of ["--a", "--b"]) pic.style.setProperty(c, back ? back.style.getPropertyValue(c) : "");
    glass.querySelector(".glass__name").textContent = name;
    pan.setAttribute("aria-label", `${name}, enlarged`);
    large.src = source; // the small one shows until the large one is here
    const full = new Image();
    full.src = source.replace("img/", "img/zoom/").replace(/\?.*/, "");
    full.decode().then(() => { if (shown === img) large.src = full.src; }, () => {});
    glass.setAttribute("open", "");
    fit();
  }
  function shut() {
    clearTimeout(wait);
    if (glass.matches(":modal")) glass.close();
    glass.removeAttribute("open");
    glass.classList.remove("is-kept");
    shown = null;
    kept = false;
  }
  function keep(img, e) {
    const byMouse = e.pointerType === "mouse";
    shut();
    glass.removeAttribute("open");
    glass.classList.add("is-kept");
    kept = true;
    glass.showModal();
    if (e.detail) aim(e, img); else spot.x = spot.y = 0.5; // from the keyboard, start in the middle
    if (!byMouse) { cancelAnimationFrame(frame); frame = 0; Object.assign(eye, spot); }
    enlarge(img);
  }

  for (const img of document.querySelectorAll(".from img, .shot img, .gallery img")) {
    const box = document.createElement("div");
    box.className = "zoomable";
    img.replaceWith(box);
    const open = document.createElement("button");
    open.type = "button";
    open.className = "enlarge";
    open.setAttribute("aria-label", `Enlarge: ${img.alt}`);
    open.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6M10 7v6M7 10h6"/></svg>';
    box.append(img, open);
    let from = null; // where the mouse first was, because a page that scrolls under a resting mouse must not open anything
    open.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || kept || quiet === open) return;
      if (shown) { clearTimeout(wait); aim(e, open); enlarge(img); return; }
      from ??= [e.clientX, e.clientY];
      if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 3) return;
      aim(e, open);
      if (!open.dataset.soon) {
        open.dataset.soon = "1";
        wait = setTimeout(() => { delete open.dataset.soon; Object.assign(eye, spot); enlarge(img); }, 280);
      }
    });
    open.addEventListener("pointerleave", () => {
      from = null;
      if (quiet === open) quiet = null;
      if (kept) return;
      clearTimeout(wait);
      delete open.dataset.soon;
      if (shown) wait = setTimeout(shut, 220); // long enough to slide on to the photo beside it
    });
    open.addEventListener("click", (e) => { clearTimeout(wait); delete open.dataset.soon; quiet = open; keep(img, e); });
  }
  glass.addEventListener("pointermove", (e) => { if (kept && e.pointerType === "mouse") aim(e, glass); });
  glass.addEventListener("click", (e) => { if (e.pointerType === "mouse" || e.target.closest(".glass__close")) shut(); });
  glass.addEventListener("close", shut);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && shown && !kept) { quiet = document.querySelector(".enlarge:hover"); shut(); } });
  addEventListener("scroll", () => { if (!kept) { clearTimeout(wait); document.querySelectorAll("[data-soon]").forEach((b) => delete b.dataset.soon); if (shown) { quiet = document.querySelector(".enlarge:hover"); shut(); } } }, { passive: true });
  addEventListener("resize", fit);

  scene(0);
  play(!still.matches);
  mark(picks, 0);
  against(0);
}
