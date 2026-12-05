/**
 * Main application controller: hash routing, Projects rendering, and Concepts view management.
 */
(function () {
  const routes = ["about", "projects", "concepts"];
  let activeCategory = "all";

  const elements = {
    navLinks: Array.from(document.querySelectorAll(".nav-link")),
    views: {
      about: document.getElementById("view-about"),
      projects: document.getElementById("view-projects"),
      concepts: document.getElementById("view-concepts")
    },
    projectsList: document.getElementById("projects-list"),
    conceptsIndex: document.getElementById("concepts-index"),
    conceptsList: document.getElementById("concepts-list"),
    filterButtons: Array.from(document.querySelectorAll(".filter-btn")),
    conceptDetail: document.getElementById("concept-detail"),
    conceptBack: document.getElementById("concept-back"),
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

  function renderConceptsList() {
    const items = window.ConceptFramework.filter(activeCategory);
    elements.conceptsList.innerHTML = "";

    if (items.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-state";
      empty.textContent = "No concepts in this category yet.";
      elements.conceptsList.appendChild(empty);
      return;
    }

    items.forEach((concept) => {
      const li = document.createElement("li");
      li.className = "entry-item";

      const header = document.createElement("div");
      header.className = "entry-header";

      const title = document.createElement("h2");
      title.className = "entry-title";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "entry-title-btn";
      btn.textContent = concept.title;
      btn.addEventListener("click", () => {
        window.location.hash = `#concepts/${concept.id}`;
      });

      title.appendChild(btn);
      header.appendChild(title);

      const meta = document.createElement("span");
      meta.className = "entry-meta";
      meta.textContent = `${concept.category} · ${concept.status || "planned"}`;
      header.appendChild(meta);

      li.appendChild(header);

      if (concept.summary) {
        const desc = document.createElement("p");
        desc.className = "entry-desc";
        desc.textContent = concept.summary;
        li.appendChild(desc);
      }

      const linksWrap = document.createElement("div");
      linksWrap.className = "entry-links";
      const openLink = document.createElement("a");
      openLink.className = "entry-link";
      openLink.href = `#concepts/${concept.id}`;
      openLink.textContent = concept.status === "interactive" ? "Open visualization" : "Open notes";
      linksWrap.appendChild(openLink);
      li.appendChild(linksWrap);

      elements.conceptsList.appendChild(li);
    });
  }

  function parseHash() {
    const raw = window.location.hash.replace(/^#/, "").trim();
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

  function applyRoute() {
    const { route, subId } = parseHash();

    // Stop any running visualization animation when leaving a concept
    if (route !== "concepts" || !subId) {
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
      if (subId) {
        const concept = window.ConceptFramework.getById(subId);
        if (concept) {
          elements.conceptsIndex.hidden = true;
          elements.conceptDetail.hidden = false;
          window.ConceptFramework.mount(concept, elements.conceptEls);
          return;
        }
      }
      elements.conceptDetail.hidden = true;
      elements.conceptsIndex.hidden = false;
    }
  }

  function bindEvents() {
    window.addEventListener("hashchange", applyRoute);

    elements.filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCategory = btn.dataset.filter || "all";
        elements.filterButtons.forEach((item) => {
          const active = item === btn;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-selected", String(active));
        });
        renderConceptsList();
      });
    });

    elements.conceptBack.addEventListener("click", () => {
      window.location.hash = "#concepts";
    });
  }

  function init() {
    renderProjects();
    renderConceptsList();
    bindEvents();
    applyRoute();
  }

  init();
})();
