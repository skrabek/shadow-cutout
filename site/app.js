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
    ["pomegranate", "Soft shadow", "A soft shadow that lies on the surface and curves under the fruit. Without it, the fruit floats."],
    ["apple", "Hard shadow", "A long, flat shadow from a low light. A Drop Shadow can only repeat the apple's outline."],
    ["meringues", "White on white", "White on white. The meringues stay solid, and each keeps its own faint shadow."],
    ["fig", "Fine outline", "Look at the stem's shadow, bent by the light. Only the photo knows that shape."],
    ["tangerine", "Dappled light", "Shadows from leaves outside the picture. A layer effect cannot invent these. The script keeps the ones in the photo."]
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

  // The shapes go behind the main picture and behind every cutout, but not behind the original photo.
  const stages = [...document.querySelectorAll(".hero__art, .shot:not(.is-photo)")].map((place) => {
    const stage = document.createElement("div");
    stage.className = "scenes";
    stage.setAttribute("aria-hidden", "true");
    stage.innerHTML = SCENES.map(([, , shapes]) => `<div class="scene"><svg viewBox="0 0 1000 1000">${shapes}</svg></div>`).join("");
    place.prepend(stage);
    return [...stage.children];
  });

  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5h4v15H6zM14 4.5h4v15h-4z"/></svg>';
  const plays = [];
  const groups = [...document.querySelectorAll(".colours")].map((group) => {
    const text = document.createElement("span");
    text.textContent = "Try a background";
    const all = SCENES.map(([name, value], i) => {
      const b = button(name, () => { play(false); scene(i); });
      b.title = name;
      b.style.setProperty("--c", value);
      if (name === "See-through") b.className = "clear";
      return b;
    });
    const p = document.createElement("button");
    p.type = "button";
    p.className = "play";
    p.addEventListener("click", () => { play(!timer); if (timer) next(); });
    plays.push(p);
    group.append(text, ...all, p);
    return all;
  });

  let now = 0;
  let timer = 0;
  function scene(i) {
    now = i;
    root.style.setProperty("--back", SCENES[i][1]);
    root.classList.toggle("see-through", SCENES[i][0] === "See-through");
    stages.forEach((stage) => stage.forEach((s, k) => s.classList.toggle("is-on", k === i)));
    groups.forEach((all) => mark(all, i));
  }
  const next = () => scene((now + 1) % SCENES.length);
  // Colours change by themselves until someone picks one or presses pause.
  function play(on) {
    clearInterval(timer);
    timer = on ? setInterval(() => { if (!document.hidden) next(); }, 4500) : 0;
    root.classList.toggle("is-still", !on);
    for (const p of plays) {
      p.innerHTML = on ? PAUSE : PLAY;
      p.title = on ? "Pause" : "Play";
      p.setAttribute("aria-label", on ? "Pause the changing backgrounds" : "Play the changing backgrounds");
    }
  }

  const verdict = document.querySelector(".verdict");
  const picks = PHOTOS.map(([file, name], i) => {
    const b = button("", () => photo(i));
    const img = new Image(64, 48);
    img.src = `img/${file}-photo.webp`;
    img.alt = "";
    b.append(img, name);
    return b;
  });
  document.querySelector(".picker").append(...picks);
  function photo(i) {
    const [file, , words] = PHOTOS[i];
    for (const img of shots) img.src = i === 0 ? first.get(img) : `img/${file}-${img.dataset.way}.webp`;
    verdict.textContent = words;
    mark(picks, i);
  }

  scene(0);
  play(!matchMedia("(prefers-reduced-motion: reduce)").matches);
  mark(picks, 0);
}
