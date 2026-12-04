/* Run playback and evidence inspection for the trajectory explorer. */
(() => {
  const toolNames = {
    web_search: "Web search",
    text_image_search: "Text-to-image search",
    image_search: "Reverse image search",
    web_fetch_and_summary: "Read webpage",
    image_crop: "Image crop"
  };
  const players = new WeakMap();

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(cls, label, action) {
    const node = el("button", cls, label);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  function webUrl(value, base) {
    if (!value) return null;
    try {
      const url = new URL(value, base);
      return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }

  function link(label, url) {
    const node = el("a", "", label);
    node.href = url;
    node.target = "_blank";
    node.rel = "noopener noreferrer";
    return node;
  }

  // Archived responses use Markdown emphasis and source links.
  function appendResponseText(parent, text) {
    const tokens = /(\*\*([^*\n]+)\*\*|\[((?:\\?\[\d+\\?\]|[^\]\n])+)\]\((https?:\/\/[^\s)]+)\))/g;
    let offset = 0;
    for (const match of text.matchAll(tokens)) {
      parent.append(text.slice(offset, match.index));
      const url = webUrl(match[4]);
      if (match[2]) parent.append(el("strong", "", match[2]));
      else if (url) parent.append(link(match[3].replace(/\\([\[\]])/g, "$1"), url));
      else parent.append(match[0]);
      offset = match.index + match[0].length;
    }
    parent.append(text.slice(offset));
  }

  function renderResult(result, zoom, preview = false) {
    const entry = el(preview ? "div" : "li", preview ? "tr-result tr-preview" : "tr-result");
    const source = webUrl(result.url);
    const title = result.title || (source && new URL(source).hostname) || "Observation";
    const heading = el("div", "tr-result-title");
    heading.append(source ? link(title, source) : title);
    entry.append(heading);
    if (result.text) entry.append(el("p", "tr-result-text", result.text));

    const assetRoot = new URL("static/trajectories/", document.baseURI);
    const imageUrl = webUrl(result.image, assetRoot);
    if (imageUrl) {
      const imageLink = link("Open image", imageUrl);
      imageLink.className = "tr-image-link";
      const image = el("img");
      image.alt = title;
      image.loading = "lazy";
      image.referrerPolicy = "no-referrer";
      const thumbnail = button("tr-thumbnail", "", () => zoom(imageUrl, title));
      thumbnail.setAttribute("aria-label", "Enlarge image: " + title);
      image.addEventListener("error", () => {
        thumbnail.remove();
        entry.classList.remove("tr-has-image");
      }, {once: true});
      entry.classList.add("tr-has-image");
      image.src = imageUrl;
      thumbnail.append(image);
      entry.append(thumbnail, imageLink);
    }
    return entry;
  }

  function renderCall(call, zoom) {
    const block = el("div", "tr-call");
    block.append(el("h5", "tr-tool", toolNames[call.tool] || call.tool));
    if (call.input) block.append(el("div", "tr-input", call.input));
    const results = call.results;
    if (results.length) {
      const preview = renderResult(results[0], zoom, true);
      const label = results.length === 1 ? "Result" : "First result";
      preview.prepend(el("span", "tr-result-label", label));
      block.append(preview);
    } else {
      block.append(el("p", "tr-empty", "No results returned."));
    }
    if (results.length > 1 || (results[0]?.text || "").length > 120 ||
        (results[0]?.title || "").length > 70) {
      const details = el("details", "tr-evidence");
      const count = results.length + (results.length === 1 ? " result" : " results");
      details.append(el("summary", "", results.length > 1 ? "All " + count : "Full result"));
      details.addEventListener("toggle", () => {
        if (!details.open || details.childElementCount > 1) return;
        const list = el("ol", "tr-result-list");
        results.forEach(result => list.append(renderResult(result, zoom)));
        details.append(list);
      });
      block.append(details);
    }
    return block;
  }

  function runPlayer(run, zoom) {
    const count = run.turns.length;
    let step = 0;
    let lastTurn = 0;
    let timer = null;
    const card = el("article", "tr-card");
    card.dataset.effort = run.id;
    const name = /^(low|max)$/i.test(run.label) ? run.label + " effort" : run.label;
    card.setAttribute("aria-label", name + " trajectory");
    const header = el("header", "tr-head");
    const intro = el("div");
    const title = el("h4", "tr-title", name);
    const meta = el("div", "tr-meta", count + " tool turns · " + run.calls + " calls");
    intro.append(title, meta);
    const jump = button("tr-answer-toggle", "Final answer", () => {
      pause();
      show(step === count ? lastTurn : count);
    });
    header.append(intro, jump);

    const nav = el("div", "tr-navigation");
    const rail = el("input", "tr-seek");
    rail.type = "range";
    rail.min = "0";
    rail.max = String(count);
    rail.step = "1";
    rail.setAttribute("aria-label", name + " trajectory timeline");
    rail.style.setProperty("--tr-steps", Math.max(1, count));
    rail.addEventListener("input", () => {
      pause();
      show(Number(rail.value));
    });

    const controls = el("div", "tr-controls");
    const play = button("tr-play", "Play", () => {
      if (timer !== null) return pause();
      if (step === count) show(0);
      play.textContent = "Pause";
      play.setAttribute("aria-pressed", "true");
      timer = window.setInterval(() => {
        if (!card.isConnected) return pause();
        show(step + 1);
        if (step === count) pause();
      }, 4500);
    });
    play.setAttribute("aria-pressed", "false");
    const previous = button("tr-skip", "Prev", () => move(-1));
    previous.setAttribute("aria-label", "Previous step, " + name);
    const next = button("tr-skip", "Next", () => move(1));
    next.setAttribute("aria-label", "Next step, " + name);
    const picker = el("select", "tr-picker");
    picker.setAttribute("aria-label", "Jump to step, " + name);
    run.turns.forEach((_, index) => picker.add(new Option("Turn " + (index + 1) + " of " + count, String(index))));
    picker.add(new Option("Final answer", String(count)));
    picker.addEventListener("change", () => {
      pause();
      show(Number(picker.value));
    });
    const group = el("div", "tr-step-controls");
    group.append(previous, picker, next);
    controls.append(play, group);
    nav.append(rail, controls);

    const body = el("div", "tr-body");
    body.setAttribute("role", "region");
    body.tabIndex = 0;
    body.addEventListener("click", pause);
    const status = el("span", "tr-screen-reader");
    status.setAttribute("aria-live", "polite");
    status.setAttribute("aria-atomic", "true");
    card.append(header, nav, body, status);
    card.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key) ||
          event.target.matches("select,input") || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    });

    function move(delta) {
      pause();
      show(Math.min(count, Math.max(0, step + delta)));
    }

    function pause() {
      window.clearInterval(timer);
      timer = null;
      play.textContent = "Play";
      play.setAttribute("aria-pressed", "false");
    }

    function show(index) {
      step = index;
      const isAnswer = index === count;
      if (!isAnswer) lastTurn = index;
      const stage = isAnswer ? "Final answer" : "Turn " + (index + 1) + " of " + count;
      previous.disabled = index === 0;
      next.disabled = isAnswer;
      jump.textContent = isAnswer ? "Back to turn" : "Final answer";
      jump.setAttribute("aria-pressed", String(isAnswer));
      rail.value = picker.value = String(index);
      rail.setAttribute("aria-valuetext", stage);
      rail.style.setProperty("--tr-fill", (100 * index / Math.max(1, count)) + "%");
      body.setAttribute("aria-label", name + ", " + stage);
      body.replaceChildren();
      body.scrollTop = 0;
      if (isAnswer) {
        body.append(el("h5", "tr-tool", "Model answer"));
        const answer = el("div", "tr-response");
        appendResponseText(answer, run.answer);
        body.append(answer);
        if (run.response && run.response.trim() !== run.answer.trim()) {
          const full = el("details", "tr-note");
          const reply = el("div", "tr-response");
          appendResponseText(reply, run.response);
          full.append(el("summary", "", "Full response"), reply);
          body.append(full);
        }
      } else {
        const turn = run.turns[index];
        turn.calls.forEach(call => body.append(renderCall(call, zoom)));
        if (turn.note) {
          const note = el("details", "tr-note");
          note.append(el("summary", "", "Agent note"), el("div", "tr-response", turn.note));
          body.append(note);
        }
      }
      status.textContent = name + ", " + stage;
    }

    show(0);
    return {card, pause};
  }

  window.renderTracePlayer = (container, caseData, zoom) => {
    (players.get(container) || []).forEach(player => player.pause());
    const runs = caseData.runs.map(run => runPlayer(run, zoom));
    players.set(container, runs);
    const grid = el("div", "tr-grid");
    runs.forEach(player => grid.append(player.card));
    container.replaceChildren(grid);
  };
})();
