/**
 * Minimal framework for Engineering & Mathematics concepts and visualizations.
 *
 * Each concept registered with ConceptFramework.register(def) can provide:
 *   - id: string (unique URL slug, used in #concepts/<id>)
 *   - title: string
 *   - category: "engineering" | "mathematics"
 *   - status: "planned" | "draft" | "notes" | "worksheet" | "interactive"
 *   - summary: string
 *   - formula?: string (optional equation/notation shown above the stage)
 *   - controls?: Array<{ id, label, type: "range"|"checkbox", min?, max?, step?, value, unit? }>
 *   - notes?: string[] (optional paragraphs shown below the visualization)
 *   - mount?(ctx): void | (() => void)
 *       Called when the user opens the concept.
 *       ctx provides:
 *         - stage: HTMLElement
 *         - state: Record<string, number | boolean> (live control values)
   *         - createCanvas(heightPxOrWidthCallback?): { canvas, ctx, width, height, onResize(fn) }
 *         - createSVG(heightPx?): SVGSVGElement
 *         - loop(tickFn): void  (managed requestAnimationFrame loop)
 *         - onUpdate(fn): void  (called when any control changes or resets)
 *         - onCleanup(fn): void (called when leaving the concept or switching tabs)
 */
(function () {
  const pageFont = getComputedStyle(document.documentElement).fontFamily;
  const canvasFont = (size, weight = 400) => `${weight} ${size}px ${pageFont}`;
  const concepts = [];
  let activeCleanups = [];
  let activeRafId = null;

  function register(definition) {
    if (!definition || !definition.id) {
      throw new Error("Concept definition must include an id.");
    }
    if (concepts.some((item) => item.id === definition.id)) {
      throw new Error(`Duplicate concept id: ${definition.id}`);
    }
    concepts.push(definition);
  }

  function getAll() {
    return concepts.slice();
  }

  function getById(id) {
    return concepts.find((item) => item.id === id) || null;
  }

  function getSubjects() {
    const subjects = new Set(["Statics", "Differential Equations", "Thermodynamics", "Linear Algebra"]);
    concepts.forEach((item) => subjects.add(item.subject || "General"));
    return [...subjects];
  }

  function getTopics(subject) {
    const seen = new Set();
    const list = [];
    concepts.forEach((item) => {
      if (subject && (item.subject || "General") !== subject) {
        return;
      }
      const topic = item.topic || item.category || "General";
      if (!seen.has(topic)) {
        seen.add(topic);
        list.push(topic);
      }
    });
    return list;
  }

  function filter(criteria) {
    if (!criteria) {
      return getAll();
    }
    if (typeof criteria === "string") {
      return criteria === "all" ? getAll() : concepts.filter((item) => item.category === criteria);
    }
    const { subject, topic } = criteria;
    return concepts.filter((item) => {
      const itemSubject = item.subject || "General";
      const itemTopic = item.topic || item.category || "General";
      if (subject && subject !== "all" && itemSubject !== subject) {
        return false;
      }
      if (topic && topic !== "all" && itemTopic !== topic) {
        return false;
      }
      return true;
    });
  }

  function cleanupActive() {
    if (activeRafId !== null) {
      cancelAnimationFrame(activeRafId);
      activeRafId = null;
    }
    while (activeCleanups.length > 0) {
      const fn = activeCleanups.pop();
      try {
        fn();
      } catch (err) {
        console.error("Concept cleanup error:", err);
      }
    }
  }

  function buildInitialState(controls) {
    const state = {};
    if (!Array.isArray(controls)) {
      return state;
    }
    controls.forEach((ctrl) => {
      state[ctrl.id] = ctrl.value;
    });
    return state;
  }

  function renderControls(container, controls, state, onChange) {
    container.innerHTML = "";
    const updaters = [];

    controls.forEach((ctrl) => {
      if (ctrl.type === "checkbox") {
        const row = document.createElement("label");
        row.className = "control-checkbox-row";

        const label = document.createElement("span");
        label.textContent = ctrl.label;

        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = Boolean(state[ctrl.id]);
        input.addEventListener("change", () => {
          state[ctrl.id] = input.checked;
          onChange();
        });

        row.appendChild(label);
        row.appendChild(input);
        container.appendChild(row);

        updaters.push(() => {
          input.checked = Boolean(state[ctrl.id]);
        });
        return;
      }

      if (ctrl.type === "select" && Array.isArray(ctrl.options)) {
        const row = document.createElement("div");
        row.className = "control-segmented-row";

        const label = document.createElement("span");
        label.className = "control-label";
        label.textContent = ctrl.label;

        const group = document.createElement("div");
        group.className = "control-segmented";
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", ctrl.label);

        const buttons = [];
        function syncButtons() {
          buttons.forEach((b) => {
            const active = b.dataset.value === String(state[ctrl.id]);
            b.classList.toggle("is-active", active);
            b.setAttribute("aria-pressed", String(active));
          });
        }

        ctrl.options.forEach((opt) => {
          const optValue = typeof opt === "object" ? opt.value : opt;
          const optLabel = typeof opt === "object" ? opt.label : opt;
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "segmented-btn";
          btn.dataset.value = String(optValue);
          btn.textContent = optLabel;
          btn.addEventListener("click", () => {
            state[ctrl.id] = optValue;
            syncButtons();
            onChange();
          });
          buttons.push(btn);
          group.appendChild(btn);
        });

        syncButtons();
        row.appendChild(label);
        row.appendChild(group);
        container.appendChild(row);

        updaters.push(syncButtons);
        return;
      }

      // Default control type: range slider
      const row = document.createElement("div");
      row.className = "control-row";

      const label = document.createElement("label");
      label.className = "control-label";
      label.htmlFor = `ctrl-${ctrl.id}`;
      label.textContent = ctrl.label;

      const valueEl = document.createElement("span");
      valueEl.className = "control-value";

      const formatValue = (val) => (ctrl.unit ? `${val} ${ctrl.unit}` : String(val));
      valueEl.textContent = formatValue(state[ctrl.id]);

      const input = document.createElement("input");
      input.id = `ctrl-${ctrl.id}`;
      input.className = "control-range";
      input.type = "range";
      input.min = ctrl.min ?? 0;
      input.max = ctrl.max ?? 100;
      input.step = ctrl.step ?? 1;
      input.value = state[ctrl.id];

      input.addEventListener("input", () => {
        const numeric = Number(input.value);
        state[ctrl.id] = numeric;
        valueEl.textContent = formatValue(numeric);
        onChange();
      });

      row.appendChild(label);
      row.appendChild(valueEl);
      row.appendChild(input);
      container.appendChild(row);

      updaters.push(() => {
        input.value = state[ctrl.id];
        valueEl.textContent = formatValue(state[ctrl.id]);
      });
    });

    return () => updaters.forEach((fn) => fn());
  }

  function createStageContext(stageEl, state) {
    const updateListeners = [];
    const resizeListeners = [];

    function createCanvas(heightPx = 300) {
      stageEl.innerHTML = "";
      const canvas = document.createElement("canvas");
      stageEl.appendChild(canvas);

      const ctx = canvas.getContext("2d");
      const info = {
        canvas,
        ctx,
        width: 0,
        height: 0,
        onResize(fn) {
          resizeListeners.push(fn);
        }
      };

      function syncSize() {
        const dpr = window.devicePixelRatio || 1;
        const width = Math.max(1, Math.floor(canvas.getBoundingClientRect().width));
        const height = typeof heightPx === "function" ? heightPx(width) : heightPx;
        canvas.style.height = `${height}px`;

        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        info.width = width;
        info.height = height;
        resizeListeners.forEach((fn) => fn(width, height));
      }

      syncSize();
      const font = canvasFont(13);
      if (!document.fonts.check(font)) {
        document.fonts.load(font).then(() => {
          if (canvas.getBoundingClientRect().width > 0) syncSize();
        }, () => {});
      }
      window.addEventListener("resize", syncSize);
      activeCleanups.push(() => window.removeEventListener("resize", syncSize));

      return info;
    }

    function createSVG(heightPx = 300) {
      stageEl.innerHTML = "";
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("height", String(heightPx));
      svg.style.height = `${heightPx}px`;
      stageEl.appendChild(svg);
      return svg;
    }

    function createReadout() {
      const bar = document.createElement("div");
      bar.className = "stage-readout";
      stageEl.appendChild(bar);

      return {
        setItems(items) {
          bar.innerHTML = "";
          items.forEach((item) => {
            const span = document.createElement("span");
            span.className = "stage-readout-item";
            const latex = typeof item === "string" ? item : item.latex;
            const text = typeof item === "string" ? item : item.text || item.latex;
            if (window.katex && typeof window.katex.render === "function") {
              window.katex.render(latex, span, {
                displayMode: false,
                throwOnError: false
              });
            } else {
              span.textContent = text;
            }
            bar.appendChild(span);
          });
        }
      };
    }

    function loop(tickFn) {
      let lastTime = performance.now();
      function frame(now) {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        tickFn(dt, now / 1000);
        activeRafId = requestAnimationFrame(frame);
      }
      activeRafId = requestAnimationFrame(frame);
    }

    function onUpdate(fn) {
      updateListeners.push(fn);
    }

    function onCleanup(fn) {
      activeCleanups.push(fn);
    }

    function notifyUpdate() {
      updateListeners.forEach((fn) => fn(state));
    }

    return {
      stage: stageEl,
      state,
      createCanvas,
      createSVG,
      createReadout,
      loop,
      onUpdate,
      onCleanup,
      _notifyUpdate: notifyUpdate
    };
  }

  function isUnderConstruction(concept) {
    return concept.id !== "pure-bending-neutral-axis" && concept.status !== "worksheet";
  }

  function mount(concept, els) {
    cleanupActive();

    els.category.textContent = concept.topic || concept.category || "concept";
    const underConstruction = isUnderConstruction(concept);
    els.status.textContent = underConstruction ? "Under construction" : concept.status;
    els.status.classList.toggle("construction-status", underConstruction);
    els.title.textContent = concept.title;
    els.summary.textContent = concept.summary || "";
    els.stage.hidden = typeof concept.mount !== "function";

    if (concept.formula) {
      if (window.katex && typeof window.katex.render === "function") {
        window.katex.render(concept.formula, els.formula, {
          displayMode: true,
          throwOnError: false
        });
      } else {
        els.formula.textContent = concept.formulaText || concept.formula;
      }
      els.formula.hidden = false;
    } else {
      els.formula.textContent = "";
      els.formula.hidden = true;
    }

    const state = buildInitialState(concept.controls);
    const stageCtx = createStageContext(els.stage, state);

    const hasControls = Array.isArray(concept.controls) && concept.controls.length > 0;
    if (hasControls) {
      const syncControlInputs = renderControls(
        els.controls,
        concept.controls,
        state,
        () => stageCtx._notifyUpdate()
      );
      els.controlsWrap.hidden = false;

      els.resetBtn.onclick = () => {
        Object.assign(state, buildInitialState(concept.controls));
        syncControlInputs();
        stageCtx._notifyUpdate();
      };
    } else {
      els.controls.innerHTML = "";
      els.controlsWrap.hidden = true;
      els.resetBtn.onclick = null;
    }

    if (concept.worksheet || concept.notes?.length || concept.mountNotes) {
      els.notes.innerHTML = "";
      if (concept.worksheet) {
        const worksheet = document.createElement("section");
        worksheet.className = "concept-worksheet";
        const heading = document.createElement("h2");
        heading.id = "concept-worksheet-heading";
        heading.textContent = "Practice worksheet";
        const link = document.createElement("a");
        link.className = "entry-link";
        link.href = concept.worksheet;
        link.textContent = "Open worksheet (PDF)";
        const preview = document.createElement("object");
        preview.type = "application/pdf";
        preview.data = concept.worksheet;
        preview.setAttribute("aria-label", `${concept.title} practice worksheet`);
        worksheet.append(heading, link, preview);
        if (concept.worksheetTopics?.length) {
          const topicsHeading = document.createElement("h3");
          topicsHeading.textContent = "Concepts covered";
          const topics = document.createElement("ul");
          for (const topic of concept.worksheetTopics) {
            const item = document.createElement("li");
            item.textContent = topic;
            topics.appendChild(item);
          }
          worksheet.append(topicsHeading, topics);
        }
        if (concept.solutionPdf) {
          const solution = document.createElement("a");
          solution.id = "concept-solution-pdf";
          solution.className = "entry-link";
          solution.href = concept.solutionPdf;
          solution.textContent = "Open my worked solution (PDF)";
          worksheet.appendChild(solution);
        }
        if (concept.solutionVideo) {
          const walkthrough = document.createElement("details");
          walkthrough.className = "solution-walkthrough";
          const toggle = document.createElement("summary");
          toggle.id = "concept-solution-video";
          toggle.textContent = "Watch my solution";
          const note = document.createElement("p");
          note.textContent = "This video reflects my interpretation of the problem and how I would solve it. It’s an unofficial walkthrough for study and reference.";
          const video = document.createElement("video");
          video.src = concept.solutionVideo;
          if (concept.solutionVideoPoster) video.poster = concept.solutionVideoPoster;
          video.controls = true;
          video.playsInline = true;
          video.preload = "none";
          video.setAttribute("aria-label", `${concept.title} solution walkthrough`);
          walkthrough.append(toggle, note, video);
          worksheet.appendChild(walkthrough);
        }
        els.notes.appendChild(worksheet);
      }
      if (concept.notes?.length) {
        const explanation = document.createElement("div");
        explanation.id = "concept-explanation";
        for (const paragraph of concept.notes) {
          const p = document.createElement("p");
          p.textContent = paragraph;
          explanation.appendChild(p);
        }
        els.notes.appendChild(explanation);
      }
      concept.mountNotes?.(els.notes);
      els.notes.hidden = false;
      if (typeof window.renderMathInElement === "function") {
        window.renderMathInElement(els.notes, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "$", right: "$", display: false },
            { left: "\\(", right: "\\)", display: false }
          ],
          throwOnError: false
        });
      }
    } else {
      els.notes.innerHTML = "";
      els.notes.hidden = true;
    }

    if (typeof concept.mount === "function") {
      const maybeCleanup = concept.mount(stageCtx);
      if (typeof maybeCleanup === "function") {
        activeCleanups.push(maybeCleanup);
      }
    } else {
      els.stage.replaceChildren();
    }
  }

  window.ConceptFramework = {
    canvasFont,
    register,
    getAll,
    getById,
    getSubjects,
    getTopics,
    isUnderConstruction,
    filter,
    mount,
    cleanupActive
  };
})();
