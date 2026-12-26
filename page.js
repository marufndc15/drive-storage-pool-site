"use strict";

// The colour, the language, the planet of the app's icon and the number of the newest version.

const root = document.documentElement;
const remembered = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // Some browsers keep nothing for some sites.
  }
};
const remember = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch { /* It looks the same until the page is closed. */ }
};

const PALETTES = ["burgundy", "deep-purple", "sierra-blue", "pacific-blue", "alpine-green", "titanium"];
const scene = dotScenes(document.querySelector("#scene"), { isLamp: true, first: 2 });

function setPalette(name) {
  root.dataset.palette = PALETTES.includes(name) ? name : "sierra-blue";
  colorsChanged++;
  scene.redraw();
}

const languageButton = document.querySelector(".language");

function setLanguage(language) {
  root.lang = language;
  root.dataset.language = language;
  languageButton.setAttribute("aria-checked", String(language === "en"));
  languageButton.setAttribute("aria-label", language === "en" ? "Language: English" : "ভাষা: বাংলা");
  document.querySelector(".palette").setAttribute("aria-label", language === "en" ? "Change the colour" : "রং বদলান");
}

document.querySelector(".palette").addEventListener("click", () => {
  const next = PALETTES[(PALETTES.indexOf(root.dataset.palette) + 1) % PALETTES.length];
  remember("palette", next);
  setPalette(next);
});
languageButton.addEventListener("click", () => {
  const next = root.dataset.language === "bn" ? "en" : "bn";
  remember("language", next);
  setLanguage(next);
});
setPalette(remembered("palette"));
setLanguage(remembered("language") === "en" ? "en" : "bn");

/** The planet: water that sways in a ball, and three accounts on a ring around it. A tap stirs it. */
function planet(svg) {
  const [CENTER, WIDE, FLAT] = [54, 31.5, 9.6];
  const [behind, before] = [svg.querySelector("#behind"), svg.querySelector("#before")];
  const beads = [...svg.querySelectorAll(".bead")];
  const waves = [...svg.querySelectorAll(".wave")];
  const bubbles = [...svg.querySelectorAll(".bubble")];
  const tilted = [...svg.querySelectorAll(".tilt")];
  let tilt = -24;
  let wanted = -24;
  let stirred = -Infinity;

  const wave = (time, level, height, shift) => {
    let path = `M32 ${CENTER + 24}`;
    for (let x = 32; x <= 76; x += 2) path += `L${x} ${(level + sin(x * 0.17 + time * 1.5 + shift) * height).toFixed(2)}`;
    return `${path}L76 ${CENTER + 24}z`;
  };

  function draw(time) {
    const calm = Math.exp(-max(0, time - stirred) * 0.9);
    tilt += (wanted - tilt) * 0.06;
    for (const each of tilted) each.setAttribute("transform", `rotate(${(tilt + sin(time * 0.7) * 1.5).toFixed(2)} 54 54)`);
    waves[0].setAttribute("d", wave(-time * 0.8, 52.5, 1.6 + calm * 3, 2));
    waves[1].setAttribute("d", wave(time * (1 + calm), 55, 1.7 + calm * 4, 0));
    beads.forEach((bead, i) => {
      const angle = time * 0.5 + i * TURN / 3 + 0.5;
      const near = sin(angle);
      const side = near > 0 ? before : behind;
      if (bead.parentNode !== side) side.append(bead);
      bead.setAttribute("transform", `translate(${(CENTER + cos(angle) * WIDE).toFixed(2)} ${(CENTER + near * FLAT).toFixed(2)}) scale(${(1 + near * 0.22).toFixed(3)})`);
    });
    bubbles.forEach((bubble, i) => {
      const risen = loop(time, 4 + i, i * 1.3);
      bubble.setAttribute("cx", (44 + i * 5 + sin(time * 2 + i) * 0.8).toFixed(2));
      bubble.setAttribute("cy", (72 - risen * 15).toFixed(2));
      bubble.setAttribute("opacity", (0.75 * sin(risen * Math.PI)).toFixed(2));
    });
  }

  addEventListener("pointermove", (event) => { wanted = -24 + (event.clientX / innerWidth - 0.5) * 22; }, { passive: true });
  svg.addEventListener("click", () => { stirred = performance.now() / 1000; });
  if (isStill) draw(1.2); else moving.add(draw);
}
planet(document.querySelector("#planet"));

// The page is complete without this line, so a failure needs no message.
fetch("https://api.github.com/repos/marufndc15/drive-storage-pool-site/releases/latest")
  .then((answer) => (answer.ok ? answer.json() : Promise.reject(new Error(String(answer.status)))))
  .then(({ tag_name: tag, assets }) => {
    const version = tag.replace(/^v/, "");
    const megabytes = (assets.find(({ name }) => name === "drive-pool.apk").size / 1e6).toFixed(0);
    const line = document.querySelector("#release");
    line.querySelector("[lang=bn]").textContent = `ভার্সন ${version} · ${megabytes} MB · Android 8 বা নতুন`;
    line.querySelector("[lang=en]").textContent = `Version ${version} · ${megabytes} MB · Android 8 or newer`;
  })
  .catch(() => {});
