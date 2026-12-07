/**
 * Main application controller: hash routing, Projects rendering, and subject-tabbed Concepts view.
 */
(function () {
  const routes = ["about", "projects", "concepts"];
  const subjects = window.ConceptFramework.getSubjects();
  const subjectSlug = subject => subject.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const subjectsBySlug = new Map(subjects.map(subject => [subjectSlug(subject), subject]));
  const starterNotes = {
    "Differential Equations": ["First-order equations", "In y′ = k·y, the rate of change is proportional to the current value. With starting value y₀, the solution is y(t) = y₀eᵏᵗ. A negative k gives decay, and a positive k gives growth."],
    "Thermodynamics": ["Ideal gases and isothermal processes", "An ideal gas follows PV = nRT. If the temperature stays constant, pressure goes up as volume goes down. The area under the pressure–volume curve gives the work done by the gas during a reversible expansion."],
    "Linear Algebra": ["Matrices as transformations", "The columns of a matrix tell you where the basis vectors go. The absolute value of the determinant tells you how much areas scale. A negative determinant reverses orientation, and a zero determinant collapses area."]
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
  let activeSubject = null;
  let activeTopic = null;
  let outlineTargets = new Map();

  const elements = {
    navLinks: Array.from(document.querySelectorAll(".nav-link")),
    views: {
      about: document.getElementById("view-about"),
      projects: document.getElementById("view-projects"),
      concepts: document.getElementById("view-concepts")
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
    const topics = staticsUnits.map(unit => ({ id: unit.number, label: `${unit.number}. ${unit.title}` }));
    const topicChoices = [{ id: "all", label: "All units" }, ...topics];
    if (!topicChoices.some(topic => topic.id === activeTopic)) {
      activeTopic = topicChoices[0]?.id || "all";
    }

    elements.topicTabs.innerHTML = "";
    topicChoices.forEach(({ id, label }) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "filter-btn";
      const isActive = id === activeTopic;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(isActive));
      btn.textContent = label;
      btn.addEventListener("click", () => {
        activeTopic = id;
        renderTopicTabs();
        renderConceptsList();
      });
      elements.topicTabs.appendChild(btn);
    });
  }

  function conceptTitle(concept) {
    const location = staticsLocations.get(concept.id);
    return location ? `${location.number} ${concept.title}` : concept.title;
  }

  function conceptRow(concept) {
    const li = document.createElement("li");
    li.className = "concept-row";
    const openLink = document.createElement("a");
    openLink.className = "concept-link";
    openLink.href = `#concepts/${concept.id}`;
    openLink.textContent = conceptTitle(concept);
    openLink.title = openLink.textContent;
    li.appendChild(openLink);
    return li;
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
      const bending = window.ConceptFramework.getById("pure-bending-neutral-axis");
      const list = document.createElement("ul");
      list.className = "entry-list";
      const resources = [
        ["Pure bending practice worksheet (PDF)", bending.worksheet],
        ["Pure bending worked solution (PDF)", bending.solutionPdf],
        ["Pure bending solution video", `#concepts/${bending.id}?section=solution-video`]
      ];
      for (const [label, href] of resources) {
        const item = document.createElement("li");
        item.className = "concept-row";
        const link = document.createElement("a");
        link.className = "concept-link";
        link.href = href;
        link.textContent = label;
        item.append(link);
        list.append(item);
      }
      materialsList.append(list);
    } else if (starterNotes[activeSubject]) {
      const [title, explanation] = starterNotes[activeSubject];
      const notes = document.createElement("div");
      notes.className = "course-notes";
      const heading = document.createElement("h3");
      heading.textContent = title;
      const text = document.createElement("p");
      text.textContent = explanation;
      notes.append(heading, text);
      materialsList.append(notes);
    }
  }

  function renderConceptsList() {
    elements.conceptsList.replaceChildren();
    for (const unit of staticsUnits) {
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
      ["notes", stressStrain ? "Factor of safety" : "Notes", concept.notes?.length && !concept.worksheet && conceptEls.notes],
      ["stress-strain", "Stress–strain curves", stressStrain],
      ["worksheet", "Practice worksheet", document.getElementById("concept-worksheet-heading")],
      ["worked-solution", "Worked solution (PDF)", document.getElementById("concept-solution-pdf")],
      ["solution-video", "Solution video", document.getElementById("concept-solution-video")]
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

    if (route === "concepts") {
      if (concept) {
        if (concept.subject) {
          activeSubject = concept.subject;
        }
        const staticsLocation = staticsLocations.get(concept.id);
        activeTopic = staticsLocation?.unit.number ?? concept.topic;
        elements.conceptsIndex.hidden = true;
        elements.conceptDetail.hidden = false;
        elements.conceptBack.innerHTML = `&larr; Back to ${activeSubject || "TainTube"}`;
        window.ConceptFramework.mount(concept, elements.conceptEls);
        elements.conceptEls.title.textContent = conceptTitle(concept);
        if (staticsLocation) {
          const { unit } = staticsLocation;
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
        elements.curriculum.hidden = subject !== "Statics";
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
