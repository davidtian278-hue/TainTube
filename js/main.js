/**
 * Main application controller: hash routing, Projects rendering, and subject-tabbed Concepts view.
 */
(function () {
  const routes = ["about", "projects", "concepts", "exams"];
  const examReader = window.TainTubeExamReader;
  const subjects = window.ConceptFramework.getSubjects();
  const subjectSlug = subject => subject.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const subjectsBySlug = new Map(subjects.map(subject => [subjectSlug(subject), subject]));
  const curriculumMaterials = {
    "Differential Equations": {
      description: "My MA 266 notes, organized in assignment order. Each topic has a short explanation and an example or key result.",
      worksheetUnits: 5,
      resources: [
        ["Laplace transform table (PDF)", "assets/exams/ma26600/laplace-transform-table.pdf"],
        ["First-Order ODE Practice Problems (PDF)", "assets/worksheets/differential-equations-first-order-practice-problems.pdf"],
        ["Systems & Damping Practice Problems (PDF)", "assets/worksheets/differential-equations-systems-and-damping-practice-problems.pdf"],
        ["Laplace Transform Practice Problems (PDF)", "assets/worksheets/differential-equations-laplace-practice-problems.pdf"]
      ],
      featuredTopics: ["ode-integrating-factor", "ode-characteristic-roots", "ode-eigenvalues", "ode-laplace-ivp"]
    },
    "Thermodynamics": {
      description: "My ME 200 notes, organized in lecture order. The topics go from setting up a system and writing energy balances to working through power and refrigeration cycles.",
      worksheetUnits: 8,
      featuredTopics: ["thermo-closed-first-law", "thermo-flow-first-law", "thermo-flow-entropy"]
    },
    "Linear Algebra": {
      description: "Math 265 notes organized by the homework schedule. Repeated lessons on the same section are grouped together.",
      worksheetUnits: 7,
      featuredTopics: ["linalg-row-reduction", "linalg-null-column-spaces", "linalg-diagonalization", "linalg-least-squares"]
    }
  };
  const staticsUnits = [
    ["Forces & Particle Equilibrium", ["force-vectors-3d", "vector-projections-dot-product", "particle-equilibrium"]],
    ["Moments & Rigid-Body Equilibrium", ["moment-of-force-3d", "equivalent-force-couple-systems", "rigid-body-equilibrium-supports"]],
    ["Distributed Loads, Centroids & Fluids", ["distributed-load-resultants", "centroids-composite-integration", "buoyancy-archimedes", "hydrostatic-pressure-gates"]],
    ["Friction", ["static-friction-impending-motion", "slipping-vs-tipping", "belt-pulley-friction", "wedge-friction"]],
    ["Trusses & Frames", ["trusses-method-of-joints", "trusses-method-of-sections", "frames-multi-force-members"]],
    ["Internal Forces & Beam Diagrams", ["internal-force-resultants", "shear-bending-moment-diagrams"]],
    ["Stress, Yielding & Torsion", ["axial-stress-yielding", "pin-shear-stress", "torsion-circular-shafts"]],
    ["Bending Stress & Area Moments of Inertia", ["pure-bending-neutral-axis", "composite-second-moment-of-area"]]
  ].map(([title, ids], index) => ({ title, ids, number: index + 1 }));
  const assignedStaticsIds = new Set(staticsUnits.flatMap(unit => unit.ids));
  const unassignedStaticsIds = window.ConceptFramework.filter({ subject: "Statics" })
    .map(concept => concept.id).filter(id => !assignedStaticsIds.has(id));
  if (unassignedStaticsIds.length) {
    staticsUnits.push({ title: "Additional Topics", ids: unassignedStaticsIds, number: staticsUnits.length + 1 });
  }
  const staticsLocations = new Map(staticsUnits.flatMap(unit =>
    unit.ids.map((id, index) => [id, { unit, number: `${unit.number}.${index + 1}` }])
  ));
  function unitsForLessons(subject) {
    const units = new Map();
    for (const concept of window.ConceptFramework.filter({ subject })) {
      if (!concept.section) continue;
      let unit = units.get(concept.topic);
      if (!unit) {
        unit = { title: concept.topic, number: units.size + 1, ids: [] };
        units.set(concept.topic, unit);
      }
      unit.ids.push(concept.id);
    }
    return [...units.values()];
  }
  const courseUnits = new Map([
    ["Statics", staticsUnits],
    ["Differential Equations", unitsForLessons("Differential Equations")],
    ["Thermodynamics", unitsForLessons("Thermodynamics")],
    ["Linear Algebra", unitsForLessons("Linear Algebra")]
  ]);
  let activeSubject = null;
  let activeTopic = null;
  let outlineTargets = new Map();

  const elements = {
    navLinks: Array.from(document.querySelectorAll(".nav-link")),
    views: {
      about: document.getElementById("view-about"),
      projects: document.getElementById("view-projects"),
      concepts: document.getElementById("view-concepts"),
      exams: document.getElementById("view-exams")
    },
    projectsList: document.getElementById("projects-list"),
    conceptsIndex: document.getElementById("concepts-index"),
    taintubeLanding: document.getElementById("taintube-landing"),
    taintubeThumbnail: document.getElementById("taintube-thumbnail"),
    subjectMaterials: document.getElementById("subject-materials"),
    materialsList: document.getElementById("course-materials-list"),
    interactivesList: document.getElementById("course-interactives"),
    curriculum: document.getElementById("course-curriculum"),
    subjectTabs: document.getElementById("subject-tabs"),
    subjectHeading: document.getElementById("subject-heading"),
    staticsBridge: document.getElementById("statics-bridge"),
    topicTabs: document.getElementById("topic-tabs"),
    topicPanel: document.getElementById("topic-panel"),
    conceptsList: document.getElementById("concepts-list"),
    conceptDetail: document.getElementById("concept-detail"),
    conceptBack: document.getElementById("concept-back"),
    outlineLinks: document.getElementById("concept-outline-links"),
    conceptEls: {
      category: document.getElementById("concept-category"),
      status: document.getElementById("concept-status"),
      title: document.getElementById("concept-title"),
      summary: document.getElementById("concept-summary"),
      formula: document.getElementById("concept-formula"),
      stage: document.getElementById("concept-stage"),
      controlsWrap: document.getElementById("concept-controls-wrap"),
      controls: document.getElementById("concept-controls"),
      resetBtn: document.getElementById("concept-reset"),
      notes: document.getElementById("concept-notes")
    }
  };

  function loadProjectScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = url;
      script.onload = () => {
        script.remove();
        resolve(script);
      };
      script.onerror = () => {
        script.remove();
        reject(new Error(`Couldn’t load ${url}`));
      };
      document.head.appendChild(script);
    });
  }

  let modelViewerReady;

  function addModelPlayback(preview, viewer, status, modelScript, { initialAngle = 0, fullSpeedRpm }) {
    viewer.play();
    viewer.pause();

    const { springLengths, pistonTravel } = modelScript;
    const controls = document.createElement("div");
    controls.className = "project-model-controls";

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Play motion";

    const playbackButtons = document.createElement("div");
    playbackButtons.className = "project-playback-buttons";
    playbackButtons.appendChild(button);

    if (fullSpeedRpm) {
      const speedButton = document.createElement("button");
      speedButton.type = "button";
      speedButton.textContent = `Full speed (${fullSpeedRpm.toLocaleString()} rpm)`;
      speedButton.setAttribute("aria-pressed", "false");
      speedButton.addEventListener("click", () => {
        const fullSpeed = speedButton.getAttribute("aria-pressed") === "false";
        speedButton.setAttribute("aria-pressed", String(fullSpeed));
        // The clip contains one crank revolution.
        viewer.timeScale = fullSpeed ? fullSpeedRpm * viewer.duration / 60 : 1;
        if (fullSpeed && viewer.paused) playMotion();
      });
      playbackButtons.appendChild(speedButton);
    }

    const label = document.createElement("label");
    label.textContent = "Engine cycle";

    const scrubber = document.createElement("input");
    scrubber.type = "range";
    scrubber.min = "0";
    scrubber.max = "360";
    scrubber.value = "0";
    label.appendChild(scrubber);

    const springLength = document.createElement("span");
    springLength.className = "project-spring-length";
    if (springLengths?.length) {
      springLength.textContent = `Spring length ${springLengths[0].toFixed(1)} mm`;
    }

    function updateSpringLength() {
      const length = springLengths?.[Number(scrubber.value)];
      if (length === undefined) return;
      const text = `Spring length ${length.toFixed(1)} mm`;
      if (springLength.textContent !== text) springLength.textContent = text;
    }

    let frame;
    let autoPlayPending = false;
    function updateScrubber() {
      scrubber.value = Math.round(viewer.currentTime / viewer.duration * 360);
      updateSpringLength();
      analysis?.update(Number(scrubber.value));
      frame = requestAnimationFrame(updateScrubber);
    }

    function pauseMotion() {
      viewer.pause();
      cancelAnimationFrame(frame);
      button.textContent = "Play motion";
    }

    function playMotion() {
      autoPlayPending = false;
      viewer.play();
      button.textContent = "Pause motion";
      updateScrubber();
    }

    function playWhenVisible() {
      if (autoPlayPending && preview.open && viewer.modelIsVisible) playMotion();
    }

    function requestAutoplay() {
      autoPlayPending = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      playWhenVisible();
    }

    button.addEventListener("click", () => {
      if (viewer.paused) playMotion();
      else pauseMotion();
    });

    function seek(angle) {
      autoPlayPending = false;
      pauseMotion();
      scrubber.value = angle;
      viewer.currentTime = angle / 360 * viewer.duration;
      updateSpringLength();
      analysis?.update(angle);
    }

    const analysis = pistonTravel?.length
      ? window.createEngineAnalysis({ pistonTravel, springLengths, seek })
      : null;
    scrubber.addEventListener("input", () => seek(Number(scrubber.value)));
    preview.addEventListener("toggle", () => {
      if (!preview.open) {
        autoPlayPending = false;
        pauseMotion();
      } else {
        if (analysis) analysis.element.open = true;
        requestAutoplay();
      }
    });
    viewer.addEventListener("model-visibility", (event) => {
      if (event.detail.visible) playWhenVisible();
      else pauseMotion();
    });
    viewer.addEventListener("error", () => {
      pauseMotion();
      controls.remove();
      analysis?.element.remove();
    });

    controls.append(playbackButtons, label);
    if (springLengths?.length) controls.appendChild(springLength);
    status.before(controls);
    if (analysis) {
      analysis.element.open = preview.open;
      status.parentElement.after(analysis.element);
    }
    seek(initialAngle);
    if (preview.open) requestAutoplay();
  }

  function renderProjects() {
    const projects = Array.isArray(window.SITE_PROJECTS) ? window.SITE_PROJECTS : [];
    elements.projectsList.innerHTML = "";

    if (projects.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-state";
      empty.textContent = "No projects added yet.";
      elements.projectsList.appendChild(empty);
      return;
    }

    projects.forEach((project) => {
      const li = document.createElement("li");
      li.className = "entry-item";

      const header = document.createElement("div");
      header.className = "entry-header";

      const title = document.createElement("h2");
      title.className = "entry-title";
      title.textContent = project.title;

      header.appendChild(title);

      if (project.meta) {
        const meta = document.createElement("span");
        meta.className = "entry-meta";
        meta.textContent = project.meta;
        header.appendChild(meta);
      }

      li.appendChild(header);

      if (project.description) {
        const desc = document.createElement("p");
        desc.className = "entry-desc";
        desc.textContent = project.description;
        li.appendChild(desc);
      }

      if (project.model) {
        const preview = document.createElement("details");
        preview.className = "project-model";

        const summary = document.createElement("summary");
        summary.textContent = "View 3D model";
        preview.appendChild(summary);

        const status = document.createElement("p");
        status.setAttribute("role", "status");

        const body = document.createElement("div");
        body.className = "project-model-body";
        const modelView = document.createElement("div");
        modelView.className = "project-model-view";
        modelView.appendChild(status);
        body.appendChild(modelView);
        preview.appendChild(body);

        function showModelError() {
          status.textContent = "The 3D preview couldn’t load.";
        }

        function scrollToModel(viewer) {
          requestAnimationFrame(() => {
            if (!preview.open || !viewer.getClientRects().length) return;
            const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            const target = modelView.querySelector(".project-model-controls") ? modelView : viewer;
            target.scrollIntoView({ block: "nearest", behavior: reducedMotion ? "instant" : "smooth" });
          });
        }

        let loading = false;
        preview.addEventListener("toggle", async () => {
          if (!preview.open || loading) return;
          const existingViewer = modelView.querySelector("model-viewer");
          if (existingViewer) {
            scrollToModel(existingViewer);
            return;
          }

          loading = true;
          status.textContent = "Loading 3D model…";
          try {
            modelViewerReady ??= loadProjectScript("js/vendor/model-viewer-umd.min.js").catch((error) => {
              modelViewerReady = undefined;
              throw error;
            });
            const [, modelScript] = await Promise.all([modelViewerReady, loadProjectScript(project.model)]);
            // Blob URLs also work when the browser opens index.html directly.
            const bytes = Uint8Array.from(atob(modelScript.modelData), (byte) => byte.charCodeAt(0));
            const modelFile = new Blob([bytes], { type: "model/gltf-binary" });
            const modelUrl = URL.createObjectURL(modelFile);
            const viewer = document.createElement("model-viewer");
            viewer.setAttribute("src", modelUrl);
            viewer.setAttribute("alt", `Interactive 3D model of the ${project.title}`);
            viewer.setAttribute("camera-controls", "");
            viewer.setAttribute("touch-action", "pan-y");
            viewer.setAttribute("interaction-prompt", "none");
            viewer.setAttribute("shadow-intensity", "0.6");
            viewer.addEventListener("contextmenu", (event) => event.preventDefault());
            if (project.cameraOrbit) viewer.setAttribute("camera-orbit", project.cameraOrbit);
            viewer.addEventListener("load", () => {
              status.textContent = "Drag to rotate. Right-drag to pan. Scroll or pinch to zoom.";
              if (viewer.availableAnimations.length) {
                addModelPlayback(preview, viewer, status, modelScript, project);
                scrollToModel(viewer);
              }
            }, { once: true });
            viewer.addEventListener("error", () => {
              URL.revokeObjectURL(modelUrl);
              viewer.remove();
              showModelError();
            });
            status.before(viewer);
            scrollToModel(viewer);
          } catch {
            showModelError();
          } finally {
            loading = false;
          }
        });
        li.appendChild(preview);
      }

      if (Array.isArray(project.links) && project.links.length > 0) {
        const linksWrap = document.createElement("div");
        linksWrap.className = "entry-links";

        project.links.forEach((link) => {
          const a = document.createElement("a");
          a.className = "entry-link";
          a.href = link.url;
          a.textContent = link.label;
          if (/^https?:\/\//i.test(link.url)) {
            a.target = "_blank";
            a.rel = "noopener noreferrer";
          }
          linksWrap.appendChild(a);
        });

        li.appendChild(linksWrap);
      }

      elements.projectsList.appendChild(li);
    });
  }

  function renderSubjectTabs(subject) {
    elements.subjectTabs.innerHTML = "";
    subjects.forEach((subj) => {
      const link = document.createElement("a");
      link.href = `#concepts/${subjectSlug(subj)}`;
      link.className = "subject-btn";
      const isActive = subj === subject;
      link.classList.toggle("is-active", isActive);
      if (isActive) link.setAttribute("aria-current", "page");
      link.textContent = subj;
      elements.subjectTabs.appendChild(link);
    });
  }

  function renderTopicTabs() {
    const topics = courseUnits.get(activeSubject).map(unit => ({ id: unit.number, label: `${unit.number}. ${unit.title}` }));
    const topicChoices = [{ id: "all", label: "All units" }, ...topics];
    if (!topicChoices.some(topic => topic.id === activeTopic)) {
      activeTopic = topicChoices[0]?.id || "all";
    }

    const select = (index, focus = false) => {
      activeTopic = topicChoices[index].id;
      tabs.forEach((tab, i) => {
        const selected = i === index;
        tab.classList.toggle("is-active", selected);
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });
      elements.topicPanel.setAttribute("aria-labelledby", tabs[index].id);
      if (focus) tabs[index].focus({ preventScroll: true });
      renderConceptsList();
    };
    const tabs = topicChoices.map(({ id, label }, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "filter-btn";
      btn.id = "topic-tab-" + id;
      const isActive = id === activeTopic;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(isActive));
      btn.setAttribute("aria-controls", elements.topicPanel.id);
      btn.tabIndex = isActive ? 0 : -1;
      btn.textContent = label;
      btn.addEventListener("click", () => select(index));
      btn.addEventListener("keydown", event => {
        const last = tabs.length - 1;
        const positions = {
          ArrowLeft: index ? index - 1 : last,
          ArrowRight: index === last ? 0 : index + 1,
          Home: 0,
          End: last
        };
        if (!Object.hasOwn(positions, event.key)) return;
        event.preventDefault();
        select(positions[event.key], true);
      });
      return btn;
    });
    elements.topicTabs.replaceChildren(...tabs);
    elements.topicPanel.setAttribute("aria-labelledby", "topic-tab-" + activeTopic);
  }

  function conceptTitle(concept) {
    const location = staticsLocations.get(concept.id);
    const number = location?.number ?? concept.section;
    return number ? `${number} ${concept.title}` : concept.title;
  }

  function resourceRow(label, href) {
    const li = document.createElement("li");
    li.className = "concept-row";
    const openLink = document.createElement("a");
    openLink.className = "concept-link";
    openLink.href = href;
    openLink.textContent = label;
    openLink.title = label;
    li.appendChild(openLink);
    return li;
  }

  function conceptRow(concept) {
    const li = resourceRow(conceptTitle(concept), `#concepts/${concept.id}`);
    if (window.ConceptFramework.isUnderConstruction(concept)) {
      const badge = document.createElement("span");
      badge.className = "construction-status";
      badge.textContent = "Under construction";
      li.appendChild(badge);
    }
    return li;
  }

  function worksheetList(title, resources) {
    const section = document.createElement("details");
    section.className = "course-worksheet-list";
    const summary = document.createElement("summary");
    summary.textContent = title;
    const list = document.createElement("ul");
    list.className = "entry-list";
    for (const [label, href] of resources) list.append(resourceRow(label, href));
    section.append(summary, list);
    return section;
  }

  function renderCourseResources() {
    const { materialsList, interactivesList } = elements;
    materialsList.replaceChildren();
    const concepts = activeSubject === "Statics"
      ? staticsUnits.flatMap(unit => unit.ids.map(id => window.ConceptFramework.getById(id)))
      : window.ConceptFramework.filter({ subject: activeSubject });
    const interactives = concepts.filter(concept => concept?.mount);
    interactivesList.replaceChildren(...interactives.map(conceptRow));
    if (activeSubject === "Statics") {
      const list = document.createElement("ul");
      list.className = "entry-list";
      const resources = [
        ["force-vectors-3d", "3D force vectors"],
        ["pure-bending-neutral-axis", "Pure bending"]
      ].flatMap(([id, label]) => {
        const concept = window.ConceptFramework.getById(id);
        return [
          [`${label} practice worksheet (PDF)`, concept.worksheet],
          [`${label} worked solution (PDF)`, concept.solutionPdf],
          [`${label} solution video`, `#concepts/${id}?section=solution-video`]
        ];
      });
      for (const [label, href] of resources) {
        list.append(resourceRow(label, href));
      }
      const worksheets = concepts.filter(concept => concept?.worksheet && !concept.solutionVideo)
        .map(concept => [conceptTitle(concept) + " (PDF)", concept.worksheet]);
      materialsList.append(list, worksheetList("More worksheets by topic", worksheets));
    } else if (curriculumMaterials[activeSubject]) {
      const { description, featuredTopics, resources = [], worksheetUnits } = curriculumMaterials[activeSubject];
      const notes = document.createElement("p");
      notes.className = "course-notes";
      notes.textContent = description;
      const list = document.createElement("ul");
      list.className = "entry-list";
      for (const [label, href] of resources) list.append(resourceRow(label, href));
      for (const id of featuredTopics) {
        list.append(conceptRow(window.ConceptFramework.getById(id)));
      }
      const worksheets = courseUnits.get(activeSubject).slice(0, worksheetUnits).map(unit => [
        "Unit " + unit.number + " · " + unit.title + " (PDF)",
        "assets/worksheets/" + subjectSlug(activeSubject) + "-unit-" + unit.number + "-practice-worksheet.pdf"
      ]);
      materialsList.append(notes, worksheetList("Worksheets by unit", worksheets), list);
    }
  }

  function renderConceptsList() {
    elements.conceptsList.replaceChildren();
    for (const unit of courseUnits.get(activeSubject)) {
      if (activeTopic !== "all" && activeTopic !== unit.number) continue;
      const group = document.createElement("li");
      group.className = "concept-unit";
      const heading = document.createElement("h4");
      heading.textContent = `Unit ${unit.number} · ${unit.title}`;
      const rows = document.createElement("ul");
      rows.className = "concept-unit-list";
      for (const id of unit.ids) {
        const concept = window.ConceptFramework.getById(id);
        if (concept) rows.appendChild(conceptRow(concept));
      }
      group.append(heading, rows);
      elements.conceptsList.appendChild(group);
    }
  }

  function parseHash() {
    const raw = window.location.hash.slice(1).split("?")[0].trim();
    if (!raw) {
      return { route: "about", subId: null };
    }
    const [routePart, ...rest] = raw.split("/");
    if (!routes.includes(routePart)) {
      return { route: "about", subId: null };
    }
    return {
      route: routePart,
      subId: rest.length > 0 ? rest.join("/") : null
    };
  }

  function renderOutline(concept) {
    const { conceptEls, outlineLinks } = elements;
    const stressStrain = document.getElementById("concept-stress-strain");
    const sections = [
      ["overview", "Overview", conceptEls.title],
      ["formulas", "Formulas", concept.formula && conceptEls.formula],
      ["visual", "Interactive visual", concept.mount && conceptEls.stage],
      ["controls", "Controls", !conceptEls.controlsWrap.hidden && conceptEls.controlsWrap],
      ["worksheet", "Practice worksheet", document.getElementById("concept-worksheet-heading")],
      ["worked-solution", "Worked solution (PDF)", document.getElementById("concept-solution-pdf")],
      ["solution-video", "Solution video", document.getElementById("concept-solution-video")],
      ["notes", stressStrain ? "Factor of safety" : "Notes", document.getElementById("concept-explanation")],
      ["stress-strain", "Stress–strain curves", stressStrain]
    ];
    outlineTargets = new Map();
    outlineLinks.replaceChildren();
    for (const [section, label, target] of sections) {
      if (!target) continue;
      outlineTargets.set(section, target);
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = `#concepts/${concept.id}?section=${section}`;
      link.dataset.section = section;
      link.textContent = label;
      item.append(link);
      outlineLinks.append(item);
    }
  }

  function navigateToSection() {
    const query = window.location.hash.split("?")[1];
    const section = !elements.views.concepts.hidden && !elements.conceptDetail.hidden
      ? new URLSearchParams(query).get("section") : null;
    const target = section && outlineTargets.get(section);
    for (const link of elements.outlineLinks.querySelectorAll("a")) {
      if (link.dataset.section === section) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    if (!target) return false;
    if (target.tabIndex < 0) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: "instant" });
    return true;
  }

  function applyRoute() {
    const { route, subId } = parseHash();
    const subject = subjectsBySlug.get(subId);
    elements.taintubeThumbnail.hidden = route !== "concepts" || !subject;
    const concept = route === "concepts" && subId && !subject
      ? window.ConceptFramework.getById(subId) : null;

    if (!concept) {
      window.ConceptFramework.cleanupActive();
    }

    if (route !== "projects") {
      for (const preview of elements.projectsList.querySelectorAll(".project-model[open]")) {
        preview.open = false;
      }
    }

    elements.navLinks.forEach((link) => {
      const isMatch = link.dataset.route === route;
      link.classList.toggle("is-active", isMatch);
      if (isMatch) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    Object.entries(elements.views).forEach(([key, section]) => {
      const active = key === route;
      section.hidden = !active;
      section.classList.toggle("is-active", active);
    });

    if (route === "exams") {
      if (examReader) examReader.open(subId);
      else elements.views.exams.textContent = "The exam reader script did not load. Reload the website to try again.";
    } else {
      examReader?.close();
    }

    if (route === "concepts") {
      if (concept) {
        if (concept.subject) {
          activeSubject = concept.subject;
        }
        const staticsLocation = staticsLocations.get(concept.id);
        const unit = staticsLocation?.unit ?? courseUnits.get(concept.subject)?.find(item => item.title === concept.topic);
        activeTopic = unit?.number ?? concept.topic;
        elements.conceptsIndex.hidden = true;
        elements.conceptDetail.hidden = false;
        elements.conceptBack.innerHTML = `&larr; Back to ${activeSubject || "TainTube"}`;
        window.ConceptFramework.mount(concept, elements.conceptEls);
        elements.conceptEls.title.textContent = conceptTitle(concept);
        if (unit) {
          elements.conceptEls.category.textContent = `Unit ${unit.number} · ${unit.title}`;
        }
        renderOutline(concept);
        return;
      }
      elements.conceptDetail.hidden = true;
      elements.conceptsIndex.hidden = false;
      elements.taintubeLanding.hidden = Boolean(subject);
      elements.subjectMaterials.hidden = !subject;
      elements.staticsBridge.hidden = subject !== "Statics";
      renderSubjectTabs(subject);
      if (subject) {
        if (activeSubject !== subject) {
          activeTopic = null;
          for (const section of document.querySelectorAll("#course-resources details")) section.open = false;
        }
        activeSubject = subject;
        elements.subjectHeading.textContent = subject;
        renderCourseResources();
        elements.curriculum.hidden = !courseUnits.has(subject);
        if (!elements.curriculum.hidden) {
          renderTopicTabs();
          renderConceptsList();
        }
      }
    }
  }

  function bindEvents() {
    window.addEventListener("hashchange", (event) => {
      const path = url => new URL(url).hash.split("?")[0];
      if (path(event.oldURL) !== path(event.newURL)) applyRoute();
      if (!navigateToSection()) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    });

    document.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest('a[href^="#"]');
      if (link && !link.target && link.hash === window.location.hash) {
        if (!navigateToSection()) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }
    });

    elements.conceptBack.addEventListener("click", () => {
      window.location.hash = `#concepts/${subjectSlug(activeSubject || "Statics")}`;
    });
  }

  function init() {
    renderProjects();
    bindEvents();
    applyRoute();
    navigateToSection();
  }

  init();
})();
