/**
 * Minimal framework for Engineering & Mathematics concepts and visualizations.
 *
 * Each concept registered with ConceptFramework.register(def) can provide:
 *   - id: string (unique URL slug, used in #concepts/<id>)
 *   - title: string
 *   - category: "engineering" | "mathematics"
 *   - status: "planned" | "draft" | "interactive"
 *   - summary: string
 *   - formula?: string (optional equation/notation shown above the stage)
 *   - controls?: Array<{ id, label, type: "range"|"checkbox", min?, max?, step?, value, unit? }>
 *   - notes?: string[] (optional paragraphs shown below the visualization)
 *   - mount?(ctx): void | (() => void)
 *       Called when the user opens the concept.
 *       ctx provides:
 *         - stage: HTMLElement
 *         - state: Record<string, number | boolean> (live control values)
 *         - createCanvas(heightPx?): { canvas, ctx, width, height, onResize(fn) }
 *         - createSVG(heightPx?): SVGSVGElement
 *         - loop(tickFn): void  (managed requestAnimationFrame loop)
 *         - onUpdate(fn): void  (called when any control changes or resets)
 *         - onCleanup(fn): void (called when leaving the concept or switching tabs)
 */
(function () {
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

  function filter(category) {
    if (!category || category === "all") {
      return getAll();
    }
    return concepts.filter((item) => item.category === category);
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
      canvas.style.height = `${heightPx}px`;
      stageEl.appendChild(canvas);

      const ctx = canvas.getContext("2d");
      const info = {
        canvas,
        ctx,
        width: 0,
        height: heightPx,
        onResize(fn) {
          resizeListeners.push(fn);
        }
      };

      function syncSize() {
        const dpr = window.devicePixelRatio || 1;
        const rect = stageEl.getBoundingClientRect();
        const width = Math.max(1, Math.floor(rect.width));
        const height = heightPx;

        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        info.width = width;
        info.height = height;
        resizeListeners.forEach((fn) => fn(width, height));
      }

      syncSize();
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
      loop,
      onUpdate,
      onCleanup,
      _notifyUpdate: notifyUpdate
    };
  }

  function renderPlaceholderStage(stageEl, concept) {
    stageEl.innerHTML = "";
    const box = document.createElement("div");
    box.className = "stage-placeholder";
    box.innerHTML = `
      <p>Visualization framework ready for <strong>${escapeHtml(concept.title)}</strong>.</p>
      <p>Implement <code>mount(ctx)</code> in <code>js/concepts/registry.js</code> (or a dedicated file under <code>js/concepts/</code>) to render a Canvas or SVG visualization here.</p>
    `;
    stageEl.appendChild(box);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function mount(concept, els) {
    cleanupActive();

    els.category.textContent = concept.category || "concept";
    els.status.textContent = concept.status || "planned";
    els.title.textContent = concept.title;
    els.summary.textContent = concept.summary || "";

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

    if (Array.isArray(concept.notes) && concept.notes.length > 0) {
      els.notes.innerHTML = "";
      concept.notes.forEach((paragraph) => {
        const p = document.createElement("p");
        p.textContent = paragraph;
        els.notes.appendChild(p);
      });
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
      renderPlaceholderStage(els.stage, concept);
    }
  }

  window.ConceptFramework = {
    register,
    getAll,
    getById,
    filter,
    mount,
    cleanupActive
  };
})();
