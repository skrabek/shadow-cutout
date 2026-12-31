{
  const COLOURS = [["Marigold", "#f5b83d"], ["Pink", "#f3a6b5"], ["Sky", "#86c5e6"], ["Pistachio", "#b9d58c"], ["White", "#ffffff"], ["See-through", "#ffffff"]];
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

  const groups = [...document.querySelectorAll(".colours")].map((group) => {
    const text = document.createElement("span");
    text.textContent = "Try a background";
    const all = COLOURS.map(([name, value], i) => {
      const b = button(name, () => colour(i));
      b.title = name;
      b.style.setProperty("--c", value);
      if (name === "See-through") b.className = "clear";
      return b;
    });
    group.append(text, ...all);
    return all;
  });
  function colour(i) {
    root.style.setProperty("--back", COLOURS[i][1]);
    root.classList.toggle("see-through", COLOURS[i][0] === "See-through");
    groups.forEach((all) => mark(all, i));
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

  colour(0);
  mark(picks, 0);
}
