(() => {
  const base = "static/trajectories/";
  const titles = {
    CIJS_idx94: ["Stadium entrance", "What number marks the stadium’s west entrance?", "Footballers in light blue celebrating on the pitch", "Footballers in blue and black raising their hands"],
    MVVS_idx25: ["Album portrait", "What color is the performer’s hair in the album photo?", "A music group performing on a blue-lit stage"],
    CIJS_idx97: ["Drama poster", "Which actor appears in the upper right of the drama poster?", "Cover of a Chinese television drama with a montage of cast members", "Two scenes from a period drama"],
    MBVS_idx30: ["Game artwork", "What word is on the store sign in the game artwork?", "Black Voices in Gaming artwork with illustrated characters"],
    MVVS_idx28: ["Gallery painting", "How many fruits are in the partially hidden painting?", "Gallery interior with a dark foreground sculpture blocking part of the display"],
    MBVS_idx43: ["Music awards", "What does the sign behind the musicians say in its upper left?", "A group receiving a music award onstage"],
    VFCS_idx58: ["Bookstore edit", "What was changed in the bookstore photograph?", "A white bookstore interior with arched shelves and a checkout counter"]
  };
  const familyColors = {
    Correction: ["#eee8fa", "#60459d"],
    Reduction: ["#fcf0d6", "#775116"],
    "Clue Unification": ["#e6effa", "#24578c"],
    "X-View Closure": ["#e1f3e9", "#216b49"]
  };

  const task = document.getElementById("trace-task");
  const runs = document.getElementById("trace-runs");
  const picker = document.getElementById("trace-select");
  const previous = document.getElementById("trace-prev");
  const next = document.getElementById("trace-next");

  // Keep completed loads for visitors comparing several runs on the same page.
  const files = new Map();
  function load(path) {
    if (!files.has(path)) {
      files.set(path, fetch(base + path).then(response => {
        if (!response.ok) throw new Error("Could not load " + path);
        return response.json();
      }).catch(error => {
        files.delete(path);
        throw error;
      }));
    }
    return files.get(path);
  }

  function message(text, retry) {
    const status = document.createElement("p");
    status.className = "trace-status";
    status.setAttribute("role", "status");
    status.textContent = text;
    if (retry) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Retry";
      button.addEventListener("click", retry);
      status.append(button);
    }
    runs.replaceChildren(status);
  }

  function zoom(src, alt) {
    const dialog = document.getElementById("lightbox");
    if (typeof dialog.showModal !== "function") {
      window.open(src, "_blank", "noopener");
      return;
    }
    const image = dialog.querySelector("img");
    image.src = src;
    image.alt = alt;
    dialog.showModal();
  }

  function inputFigure(path, alt, index) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", "Enlarge input image " + index + ": " + alt);
    const image = document.createElement("img");
    image.src = base + path;
    image.alt = alt;
    const caption = document.createElement("span");
    caption.className = "trace-caption";
    caption.textContent = "Image " + index;
    caption.insertAdjacentHTML("beforeend", '<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="8" cy="8" r="5.5"/><path d="m12.2 12.2 4.6 4.6M5.4 8h5.2M8 5.4v5.2"/></svg>');
    button.append(image, caption);
    button.addEventListener("click", () => zoom(image.src, alt));
    return button;
  }

  let active = null;
  async function selectCase(item) {
    active = item;
    const [, heading, ...alt] = titles[item.id];
    picker.value = item.id;
    const index = picker.selectedIndex;
    previous.disabled = index === 0;
    next.disabled = index === picker.length - 1;
    document.getElementById("trace-counter").textContent = "Case " + (index + 1) + " of " + picker.length;
    document.getElementById("trace-details").open = false;
    document.getElementById("trace-images").replaceChildren(...item.images.map((path, index) => inputFigure(path, alt[index], index)));
    document.getElementById("trace-family").textContent = item.family;
    document.getElementById("trace-id").textContent = item.id;
    const [wash, ink] = familyColors[item.family];
    task.style.setProperty("--family-wash", wash);
    task.style.setProperty("--family-ink", ink);
    document.getElementById("trace-case-title").textContent = heading;
    document.getElementById("trace-question").textContent = item.question;
    document.getElementById("trace-answer").textContent = item.answer;
    document.getElementById("trace-reference").open = false;
    task.hidden = false;
    const model = document.getElementById("trace-model");
    const icon = { "Claude-Opus-5.5": "claude", "GPT-6.1-sol": "openai", "Qwen3.8-Max": "qwen" }[item.model];
    model.querySelector("img").src = "static/icons/" + icon + ".svg";
    model.querySelector("span").textContent = item.model + " trajectories";
    model.hidden = false;
    message("Loading the two runs…");
    try {
      const pair = await Promise.all(item.runs.map(async run => ({ ...run, ...await load(run.path) })));
      if (active === item) window.renderTracePlayer(runs, { ...item, runs: pair }, zoom);
    } catch (error) {
      if (active === item) message("The recorded runs could not be loaded.", () => selectCase(item));
    }
  }

  async function start() {
    let cases;
    try {
      cases = await load("cases.json");
    } catch (error) {
      message("The example tasks could not be loaded.", start);
      return;
    }
    cases.forEach(item => {
      const [label] = titles[item.id];
      picker.add(new Option(label, item.id));
    });
    picker.addEventListener("change", () => selectCase(cases[picker.selectedIndex]));
    previous.addEventListener("click", () => selectCase(cases[picker.selectedIndex - 1]));
    next.addEventListener("click", () => selectCase(cases[picker.selectedIndex + 1]));
    document.getElementById("trace-switcher").hidden = false;
    selectCase(cases.find(item => item.id === "CIJS_idx94"));
  }
  start();
})();
