(function () {
  const root = document.getElementById("view-exams");
  const archive = "#exams";
  const courseIndex = "assets/exams/courses.json";
  const vendor = new URL("../assets/vendor/pdfjs/", document.currentScript.src);
  const options = { white: "Site default", paper: "Engineering paper", dark: "Dark" };
  const storagePrefix = "taintube.exam.";
  const indexes = new Map();
  let pdfLibrary;
  let active;
  let routeVersion = 0;

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(storagePrefix + key)) ?? fallback; }
    catch { return fallback; }
  }

  function save(key, value) {
    try { localStorage.setItem(storagePrefix + key, JSON.stringify(value)); }
    catch { /* A private browsing session can still use the reader. */ }
  }

  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function link(label, href, className) {
    const element = make("a", className, label);
    element.href = href;
    return element;
  }

  function button(label, action, className) {
    const element = make("button", className, label);
    element.type = "button";
    element.addEventListener("click", action);
    return element;
  }

  function pressed(element, value) {
    element.setAttribute("aria-pressed", String(Boolean(value)));
  }

  function pdfScale(width, height, pixelWidth) {
    // Keep high-DPI pages within a practical canvas size.
    return Math.min(pixelWidth / width, Math.sqrt(8_000_000 / (width * height)), 4096 / Math.max(width, height));
  }

  function referenceSheet({ title, pdf, preview }) {
    const full = link("Open PDF ↗", pdf, "exam-original");
    full.target = "_blank";
    full.rel = "noopener";

    const panel = make("section", "exam-reference-sheet");
    if (typeof panel.showPopover !== "function") {
      full.textContent = title + " (PDF) ↗";
      full.className = "exam-button exam-reference-toggle";
      return full;
    }
    panel.setAttribute("popover", "auto");
    panel.setAttribute("aria-label", title);

    const toggle = make("button", "exam-button exam-reference-toggle", title);
    toggle.type = "button";
    toggle.popoverTargetElement = panel;

    const close = button("Close", () => panel.hidePopover(), "exam-button");
    const heading = make("div", "exam-reference-heading");
    heading.append(make("h2", "", title), full, close);
    const image = make("img", "exam-reference-preview");
    image.src = preview;
    image.alt = title + " with 19 formulas. The PDF contains selectable text.";
    image.loading = "lazy";
    image.width = 980;
    image.height = 1302;
    panel.append(heading, image);

    const group = make("div", "exam-reference");
    group.append(toggle, panel);
    return group;
  }

  function visibleTheme() {
    const saved = read("theme", "white");
    return Object.hasOwn(options, saved) ? saved : "white";
  }

  function themeField() {
    const field = make("label", "exam-theme", "Screen color");
    const select = make("select");
    for (const [id, name] of Object.entries(options)) select.add(new Option(name, id));
    select.value = visibleTheme();
    select.addEventListener("change", () => {
      document.documentElement.dataset.examTheme = select.value;
      save("theme", select.value);
    });
    field.append(select);
    return field;
  }

  function pdfjs() {
    pdfLibrary ??= import(new URL("build/pdf.min.mjs", vendor)).then(library => {
      library.GlobalWorkerOptions.workerSrc = new URL("build/pdf.worker.min.mjs", vendor).href;
      return library;
    }).catch(error => {
      pdfLibrary = undefined;
      throw error;
    });
    return pdfLibrary;
  }

  function paintMath(container) {
    window.renderMathInElement?.(container, {
      delimiters: [{ left: "\\(", right: "\\)", display: false }, { left: "\\[", right: "\\]", display: true }],
      throwOnError: false
    });
  }

  function index(path) {
    if (!indexes.has(path)) {
      indexes.set(path, fetch(path).then(response => {
        if (!response.ok) throw new Error("Exam index returned HTTP " + response.status);
        return response.json();
      }).catch(error => {
        indexes.delete(path);
        throw error;
      }));
    }
    return indexes.get(path);
  }

  function subjectUrl(subject) { return archive + "/" + subject.slug; }
  function studyUrl(subject) { return subjectUrl(subject) + "/study"; }
  function examUrl(subject, exam) { return subjectUrl(subject) + "/" + exam.id; }
  function examSourceUrl(exam) {
    return exam.sourceUrl || (exam.id ? "https://www.math.purdue.edu/academic/courses/past-exams/" + exam.id + ".pdf" : exam.pdf);
  }
  function subjectName(subject) { return subject.readerTitle ?? subject.title; }
  function courseNumber(subject) { return subject.course.replace(/^MA/, "MA "); }

  function archiveHeader(title, subtitle, back, showTheme = true) {
    const header = make("div", "exam-header");
    const heading = make("div");
    if (back) heading.append(link(back.label, back.href, "exam-back"));
    heading.append(make("h1", "page-title", title), make("p", "exam-subtitle", subtitle));
    header.append(heading);
    if (showTheme) header.append(themeField());
    return header;
  }

  function showSubjects(subjects) {
    const header = archiveHeader("Past Exams", "Purdue University");
    const list = make("ul", "exam-catalog exam-subjects");
    for (const subject of subjects) {
      const row = make("li");
      const label = link(subjectName(subject), subjectUrl(subject), "exam-catalog-title");
      label.append(make("small", "", courseNumber(subject) + " · " + subject.examCount + " exams"));
      row.append(label);
      if (subject.studyManifest) {
        row.append(link("Study by Topic", studyUrl(subject), "exam-button exam-study-link"));
      }
      list.append(row);
    }
    root.replaceChildren(header, list);
  }

  function catalog(subject, exams) {
    const header = archiveHeader(subjectName(subject), courseNumber(subject), { label: "← Past Exams", href: archive });
    const filter = make("label", "exam-theme", "Exam");
    const select = make("select");
    const filterKey = subject.slug + ".filter";
    const types = [...new Set(exams.map(exam => exam.type))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    for (const type of ["All exams", ...types]) select.add(new Option(type, type));
    select.value = read(filterKey, subject.course === "MA26600" ? read("filter", "All exams") : "All exams");
    if (!select.value) select.value = "All exams";
    filter.append(select);
    const results = make("div", "exam-catalog-results");
    function examList(type) {
      const list = make("ul", "exam-catalog exam-catalog-exams");
      list.append(...exams.filter(exam => exam.type === type).map(exam => {
        const item = make("li");
        const main = link(exam.label, examUrl(subject, exam), "exam-catalog-title");
        const progress = read(exam.id, {});
        const numbers = exam.answerSheet ?? exam.questions.map(question => question.n);
        const count = numbers.filter(n => String(progress[n]?.answer || "").trim()).length;
        main.append(make("small", "", numbers.length
          ? (count ? count + " of " + numbers.length + " answered" : numbers.length + " questions")
          : "Original PDF · " + exam.pages.length + " pages"));
        item.append(main);
        return item;
      }));
      return list;
    }
    function render() {
      save(filterKey, select.value);
      if (select.value !== "All exams") {
        results.replaceChildren(examList(select.value));
        return;
      }
      results.replaceChildren(...types.map(type => {
        const section = make("section", "exam-catalog-group");
        section.append(make("h2", "", type === "Final" ? "Finals" : type), examList(type));
        return section;
      }));
    }
    select.addEventListener("change", render);
    render();
    const controls = make("div", "exam-catalog-controls");
    if (subject.studyManifest) {
      controls.append(link("Study by Topic", studyUrl(subject), "exam-button exam-study-link"));
    }
    controls.append(filter);
    root.replaceChildren(header, controls, results);
  }

  function showStudyCatalog(subject, units, unit) {
    const url = studyUrl(subject);
    const rows = unit ? unit.topics.filter(topic => topic.questions.length) : units;
    const header = archiveHeader(unit ? "Unit " + unit.n + " · " + unit.title : "Study by Topic",
      subjectName(subject) + " · " + courseNumber(subject),
      unit ? { label: "← Study by Topic", href: url } : { label: "← " + subjectName(subject), href: subjectUrl(subject) });
    const list = make("ul", "exam-catalog");
    for (const row of rows) {
      const item = make("li");
      const title = unit ? row.title : "Unit " + row.n + " · " + row.title;
      const count = unit ? row.questions.length : row.topics.reduce((sum, topic) => sum + topic.questions.length, 0);
      const href = unit ? url + "/" + unit.n + "/" + row.id : url + "/" + row.n;
      const label = link(title, href, "exam-catalog-title");
      label.append(make("small", "", count + (count === 1 ? " question" : " questions")));
      item.append(label);
      list.append(item);
    }
    const all = unit && link("Practice all questions in this unit", url + "/" + unit.n + "/all", "exam-button");
    root.replaceChildren(header, ...(all ? [all] : []), list);
  }

  function practiceExam(subject, exams, unit, topic) {
    const references = topic ? topic.questions : unit.topics.flatMap(item => item.questions);
    const sources = new Map(exams.map(exam => [exam.id, exam]));
    const ordered = new Map(exams.map((exam, position) => [exam.id, position]));
    const questions = [];
    const answerKey = {};
    for (const [examId, number] of [...references].sort((a, b) => ordered.get(a[0]) - ordered.get(b[0]) || a[1] - b[1])) {
      const source = sources.get(examId);
      const question = source?.questions.find(item => item.n === number);
      if (!question) throw new Error("A study question is missing from its source exam.");
      const n = questions.length + 1;
      questions.push({ ...question, n, sourceKey: examId + "-" + number,
        sourceExam: source.label, sourceQuestion: number, sourcePdf: source.pdf, sourceUrl: examSourceUrl(source) });
      if (source.answerKey?.[number]) answerKey[n] = source.answerKey[number];
    }
    return {
      id: "study-" + subject.slug + "-" + unit.n + "-" + (topic?.id ?? "all"),
      label: topic?.title ?? unit.title,
      back: { label: "← Unit " + unit.n + " topics", href: studyUrl(subject) + "/" + unit.n },
      questions, answerKey
    };
  }

  class ExamSession {
    constructor(subject, exam, mode) {
      this.subject = subject;
      this.answerSheet = Boolean(exam.answerSheet?.length);
      this.exam = this.answerSheet ? {
        ...exam,
        questions: exam.answerSheet.map(n => ({
          n, choices: exam.answerKey[n] ? [..."ABCDE"].map(label => ({ label })) : []
        }))
      } : exam;
      this.mode = mode;
      this.isStudy = Boolean(exam.back);
      this.progress = read(exam.id, {});
      this.questionKeys = Object.fromEntries(this.exam.questions.map(q => [q.n, q.sourceKey ?? q.n]));
      this.answerKey = exam.answerKey ?? {};
      this.submitted = read(exam.id + ".submission", null) === this.answerSignature();
      const position = read(exam.id + ".position", 1);
      this.index = Math.max(0, this.exam.questions.findIndex(q => this.questionKeys[q.n] === position));
      this.tool = "answer";
      this.pages = new Map();
      this.pageTasks = new Map();
      this.life = new AbortController();
      this.questionVersion = 0;
      this.documentVersion = 0;
    }

    close() {
      this.life.abort();
      this.observer?.disconnect();
      this.controlsObserver?.disconnect();
      this.pdfResizeObserver?.disconnect();
      this.loading?.destroy().catch(() => {});
    }

    get question() { return this.exam.questions[this.index]; }

    progressFor(number) { return this.progress[this.questionKeys[number]] ?? {}; }

    record(question = this.question) { return this.progress[this.questionKeys[question.n]] ??= {}; }

    update(question, edit) {
      const record = this.record(question);
      edit(record);
      save(this.exam.id, this.progress);
      this.refresh();
    }

    grade(question) {
      const expected = this.answerKey[question];
      if (!this.submitted || !expected) return "";
      const answer = this.progressFor(question).answer;
      if (!answer) return "Unanswered";
      return answer === expected ? "Correct" : "Incorrect";
    }

    answerSignature() {
      return JSON.stringify(this.exam.questions.map(question => {
        const answer = this.progressFor(question.n).answer ?? "";
        return question.sourceKey ? [question.sourceKey, answer] : answer;
      }));
    }

    submit() {
      this.submitted = true;
      this.tool = "answer";
      save(this.exam.id + ".submission", this.answerSignature());
      this.renderResult();
      this.refresh();
    }

    reset() {
      if (!window.confirm("Reset this attempt? Your answers, bookmarks, marks, and score will be cleared.")) return;
      this.progress = {};
      this.submitted = false;
      this.tool = "answer";
      save(this.exam.id, this.progress);
      save(this.exam.id + ".submission", null);
      for (const pageNumber of this.pages.keys()) this.refreshInk(pageNumber);
      this.questionHeading = null;
      this.dockQuestion = null;
      this.hintQuestion = null;
      this.setIndex(0, { scroll: true, focus: true });
      this.renderResult("Attempt reset.");
    }

    renderResult(unsubmittedMessage = "") {
      this.submitButton.textContent = this.submitted ? "Submitted" : this.isStudy ? "Submit practice" : "Submit exam";
      this.submitButton.disabled = this.submitted;
      if (!this.submitted) {
        this.result.textContent = unsubmittedMessage;
        return;
      }
      const results = Object.keys(this.answerKey).map(n => this.grade(n));
      if (!results.length) {
        this.result.textContent = "Attempt submitted. There’s no answer key for automatic grading.";
        return;
      }
      const correct = results.filter(result => result === "Correct").length;
      const blank = results.filter(result => result === "Unanswered").length;
      const ungraded = this.exam.questions.length - results.length;
      this.result.replaceChildren(
        make("strong", "", correct + " / " + results.length + " correct"),
        make("span", "", Math.round(correct / results.length * 100) + "% · " + blank + " unanswered")
      );
      if (ungraded) this.result.append(make("span", "", ungraded + " question" + (ungraded === 1 ? " needs" : "s need") + " manual review."));
    }

    mark(question, type) {
      this.update(question, record => { record[type] = !record[type]; });
    }

    choose(question, value) {
      if (this.submitted) return;
      this.update(question, record => {
        if (typeof value === "string" && value === record.answer) delete record.answer;
        else {
          record.answer = value;
          record.strikes = (record.strikes ?? []).filter(label => label !== value);
        }
      });
    }

    strike(question, label) {
      if (this.submitted) return;
      this.update(question, record => {
        const strikes = new Set(record.strikes ?? []);
        if (strikes.has(label)) strikes.delete(label);
        else {
          strikes.add(label);
          if (record.answer === label) delete record.answer;
        }
        record.strikes = [...strikes];
      });
    }

    setIndex(index, { scroll = false, focus = false } = {}) {
      if (index < 0 || index >= this.exam.questions.length) return;
      const changed = this.index !== index;
      this.index = index;
      save(this.exam.id + ".position", this.questionKeys[this.question.n]);
      if (this.mode === "question" && (changed || !this.questionHeading)) this.renderQuestion();
      if (this.mode === "pdf" && scroll) {
        this.scrollLockUntil = performance.now() + 350;
        this.pages.get(this.question.page)?.anchors.get(this.question.n)?.scrollIntoView({ block: "start" });
      }
      if (focus && this.mode === "question") {
        this.questionHeading?.focus({ preventScroll: true });
        this.questionHeading?.scrollIntoView({ block: "nearest" });
      }
      this.refresh();
    }

    refresh() {
      const record = this.record();
      if (this.activeNumber) this.activeNumber.textContent = "Question " + this.question.n;
      for (const [n, element] of this.jumpButtons) {
        const state = this.progressFor(n);
        const current = n === this.question.n;
        const labels = ["Question " + n];
        if (state.answer) labels.push("answered");
        if (state.ink?.length) labels.push("highlighted");
        if (state.bookmark) labels.push("bookmarked");
        const grade = this.grade(n);
        if (grade) labels.push(grade.toLowerCase());
        element.dataset.grade = grade.toLowerCase();
        element.setAttribute("aria-label", labels.join(", "));
        element.title = labels.join(", ");
        element.classList.toggle("is-answered", Boolean(state.answer));
        element.classList.toggle("is-highlighted", Boolean(state.ink?.length));
        element.classList.toggle("is-bookmarked", Boolean(state.bookmark));
        if (current) element.setAttribute("aria-current", "step");
        else element.removeAttribute("aria-current");
      }
      for (const [type, element] of Object.entries(this.markButtons)) pressed(element, record[type]);
      if (this.strikeButton) {
        this.strikeButton.disabled = this.submitted;
        pressed(this.strikeButton, this.tool === "strike");
      }
      if (this.clearInkButton) this.clearInkButton.hidden = !record.ink?.length;
      this.renderHints();
      this.content.dataset.tool = this.tool;
      for (const el of this.previousButtons) el.disabled = this.index === 0;
      for (const el of this.nextButtons) el.disabled = this.index === this.exam.questions.length - 1;
      if (this.mode === "question") {
        for (const row of this.choiceControls ?? []) this.choiceState(row, this.question.n);
      } else {
        for (const page of this.pages.values()) {
          for (const [n, area] of page.anchors) {
            area.classList.toggle("is-current", n === this.question.n);
          }
          for (const row of page.hotspots) this.choiceState(row, row.question.n);
        }
        if (this.dockQuestion !== this.question) {
          this.dockQuestion = this.question;
          const needsDock = this.answerSheet || !this.question.choices.length ||
            this.question.choices.some(choice => !choice.marker);
          this.dock.hidden = !needsDock;
          if (needsDock) {
            this.dockChoices = this.renderChoices(this.dock, this.question, true);
          } else {
            this.dock.replaceChildren();
            this.dockChoices = [];
            this.writtenInput = null;
          }
        }
        for (const row of this.dockChoices) this.choiceState(row, this.question.n);
      }
      if (this.writtenInput) this.writtenInput.readOnly = this.submitted;
    }

    choiceState({ label, select, strike, wrapper }, number) {
      const record = this.progressFor(number);
      const selected = record.answer === label;
      const crossed = Boolean(record.strikes?.includes(label));
      const reviewedWrong = this.grade(number) === "Incorrect";
      const showCorrect = reviewedWrong && label === this.answerKey[number];
      const showIncorrect = reviewedWrong && selected;
      pressed(select, selected);
      select.disabled = this.submitted;
      if (strike) {
        strike.disabled = this.submitted;
        pressed(strike, crossed);
      }
      wrapper.classList.toggle("is-selected", selected);
      wrapper.classList.toggle("is-struck", crossed);
      wrapper.classList.toggle("is-correct-answer", showCorrect);
      wrapper.classList.toggle("is-incorrect-answer", showIncorrect);
      if (showCorrect) select.setAttribute("aria-description", "Correct answer");
      else if (showIncorrect) select.setAttribute("aria-description", "Your answer was incorrect");
      else if (select.hasAttribute("aria-description")) select.removeAttribute("aria-description");
    }

    makePaging() {
      const row = make("div", "exam-paging");
      const prev = button("← Previous", () => this.setIndex(this.index - 1, { scroll: true, focus: true }), "exam-button");
      const next = button("Next →", () => this.setIndex(this.index + 1, { scroll: true, focus: true }), "exam-button");
      row.append(prev, next);
      this.previousButtons.push(prev);
      this.nextButtons.push(next);
      return row;
    }

    async loadHints() {
      try {
        const [units, hints] = await Promise.all([
          index(this.subject.studyManifest), index(this.subject.hintsManifest)
        ]);
        if (this.life.signal.aborted) return;
        this.hints = new Map();
        for (const unit of units) {
          for (const topic of unit.topics) {
            for (const [id, number] of topic.questions) {
              const key = id + "-" + number;
              const start = hints.questions[key] ?? hints.topics[topic.id];
              if (start) this.hints.set(key, [topic.title, start]);
            }
          }
        }
        this.renderHints();
      } catch (error) {
        if (!this.life.signal.aborted) console.warn("Could not load exam hints.", error);
      }
    }

    renderHints() {
      if (!this.hints || this.hintQuestion === this.question) return;
      this.hintQuestion = this.question;
      const key = this.question.sourceKey ?? this.exam.id + "-" + this.question.n;
      const hints = this.hints.get(key);
      this.hintPanel.hidden = !hints;
      this.hintPanel.replaceChildren();
      if (!hints) return;
      for (const [index, label] of ["Hint 1 · Topic", "Hint 2 · How to start"].entries()) {
        const hint = make("details");
        hint.append(make("summary", "", label), make("p", "exam-typeset", hints[index]));
        this.hintPanel.append(hint);
      }
      paintMath(this.hintPanel);
    }

    mount() {
      const subject = this.subject;
      const header = archiveHeader(this.exam.label, subjectName(subject) + " · " + courseNumber(subject),
        this.exam.back ?? { label: "← " + subjectName(subject), href: subjectUrl(subject) }, this.isStudy);

      const toolbar = this.isStudy ? null : make("div", "exam-toolbar");
      this.toolbar = toolbar;
      const controls = toolbar ? [toolbar] : [];
      if (toolbar) {
        const modes = make("nav", "exam-modes");
        modes.setAttribute("aria-label", "Exam layout");
        const url = examUrl(subject, this.exam);
        const pdf = link("Scrollable PDF", url, "exam-button");
        const single = link("Question by question", url + "/question", "exam-button");
        (this.mode === "pdf" ? pdf : single).setAttribute("aria-current", "page");
        modes.append(pdf);
        if (this.exam.questions.length && !this.answerSheet) modes.append(single);
        const original = link("Open original PDF ↗", examSourceUrl(this.exam), "exam-original");
        original.target = "_blank";
        original.rel = "noopener";
        toolbar.append(modes, original, themeField());
      }
      const layout = make("div", this.mode === "question" ? "exam-layout exam-layout-question" : "exam-layout");
      if (this.isStudy) layout.classList.add("exam-layout-study");
      this.content = make("div", "exam-reading");
      if (!this.exam.questions.length) {
        layout.classList.add("exam-layout-pdf-only");
        this.buildPages();
        layout.append(this.content);
        root.replaceChildren(header, ...controls, layout);
        this.measureControls(layout);
        return;
      }
      const sidebar = make("aside", "exam-sidebar");
      this.sidebar = sidebar;
      const nav = make("nav", "exam-question-nav");
      nav.setAttribute("aria-label", this.answerSheet ? "Choose a question on the answer sheet" : "Jump to a question");
      this.jumpButtons = new Map(this.exam.questions.map((question, index) => [
        question.n, button(question.n, () => this.setIndex(index, { scroll: true, focus: true }), "exam-jump")
      ]));
      nav.append(...this.jumpButtons.values());

      const actions = make("div", "exam-actions");
      this.markButtons = {
        bookmark: button("Bookmark", () => this.mark(this.question, "bookmark"), "exam-button")
      };
      actions.append(...Object.values(this.markButtons));
      this.previousButtons = [];
      this.nextButtons = [];
      if (this.mode === "pdf") {
        this.dock = make("div", "exam-answer-dock");
        this.strikeButton = button("Cross out", () => this.toggleTool("strike"), "exam-button");
        actions.append(this.strikeButton);
        if (!this.answerSheet) {
          this.strikeButton.title = "Click choices on the PDF to cross them out or restore them";
          this.clearInkButton = button("Clear drawing", () => {
            const question = this.question;
            this.update(question, record => { delete record.ink; });
            this.refreshInk(question.page);
          }, "exam-button");
          actions.append(this.clearInkButton);
        }
        this.buildPages();
      } else {
        this.renderQuestion();
        this.content.insertBefore(this.makePaging(), this.content.querySelector(".exam-question-source"));
      }
      const submission = make("div", "exam-submission");
      const submissionActions = make("div", "exam-submission-actions");
      this.submitButton = button(this.isStudy ? "Submit practice" : "Submit exam", () => this.submit(), "exam-button exam-submit");
      const resetButton = button(this.isStudy ? "Reset practice" : "Reset exam", () => this.reset(), "exam-button");
      this.result = make("div", "exam-result");
      this.result.setAttribute("role", "status");
      submissionActions.append(this.submitButton, resetButton);
      submission.append(submissionActions);
      sidebar.append(this.result);
      if (this.answerSheet) sidebar.append(make("h2", "", "Answer sheet"));
      if (subject.referenceSheet) sidebar.append(referenceSheet(subject.referenceSheet));
      sidebar.append(nav, this.makePaging());
      if (this.answerSheet) {
        this.activeNumber = make("h2", "exam-current");
        sidebar.append(this.activeNumber);
      }
      if (this.dock) sidebar.append(this.dock);
      sidebar.append(actions);
      if (subject.studyManifest && subject.hintsManifest) {
        this.hintPanel = make("div", "exam-hints");
        this.hintPanel.hidden = true;
        sidebar.append(this.hintPanel);
      }
      sidebar.append(submission);
      layout.append(sidebar, this.content);
      root.replaceChildren(header, ...controls, layout);
      this.measureControls(layout);
      if (this.submitted) this.renderResult();
      else if (!Object.keys(this.answerKey).length) this.result.textContent = "No answer key available.";
      this.refresh();
      if (this.hintPanel) this.loadHints();
      if (this.mode === "pdf" && !this.answerSheet) {
        if (this.index !== 0) this.setIndex(this.index, { scroll: true });
        this.bindScroll();
      }
    }

    measureControls(layout) {
      const update = () => {
        layout.style.setProperty("--exam-toolbar-height", (this.toolbar?.offsetHeight ?? 0) + "px");
        layout.style.setProperty("--exam-sidebar-height", (this.sidebar?.offsetHeight ?? 0) + "px");
      };
      update();
      this.controlsObserver = new ResizeObserver(update);
      if (this.toolbar) this.controlsObserver.observe(this.toolbar);
      if (this.sidebar) this.controlsObserver.observe(this.sidebar);
    }

    bindScroll() {
      let pending = false;
      const sync = () => {
        pending = false;
        if (this.life.signal.aborted || performance.now() < (this.scrollLockUntil ?? 0)) return;
        const questions = this.exam.questions;
        if (!questions.length) return;
        const stackedMobile = window.innerWidth <= 780;
        const controls = stackedMobile ? this.sidebar : this.toolbar;
        const topBound = Math.max(0, controls?.getBoundingClientRect().bottom ?? 0);
        const focusY = Math.min(window.innerHeight - 40, topBound + Math.max(36, (window.innerHeight - topBound) * .25));
        let match = -1;
        let bestDist = Infinity;
        for (let i = 0; i < questions.length; i++) {
          const q = questions[i];
          const anchor = this.pages.get(q.page)?.anchors.get(q.n);
          if (!anchor) continue;
          const rect = anchor.getBoundingClientRect();
          if (rect.bottom <= topBound + 8 || rect.top >= window.innerHeight - 20) continue;
          if (rect.top <= focusY && rect.bottom >= focusY) {
            match = i;
            break;
          }
          const dist = focusY < rect.top ? rect.top - focusY : focusY - rect.bottom;
          if (dist < bestDist) {
            bestDist = dist;
            match = i;
          }
        }
        if (match !== -1 && match !== this.index) {
          this.setIndex(match);
        }
      };
      window.addEventListener("scroll", () => {
        if (pending || performance.now() < (this.scrollLockUntil ?? 0)) return;
        pending = true;
        requestAnimationFrame(sync);
      }, { passive: true, signal: this.life.signal });
    }

    toggleTool(tool) {
      this.tool = this.tool === tool ? "answer" : tool;
      this.refresh();
    }

    renderQuestion() {
      const question = this.question;
      const card = make("article", "exam-question");
      const heading = make("h2", "", "Question " + question.n);
      heading.tabIndex = -1;
      this.questionHeading = heading;
      this.questionCard = card;
      const prompt = make("div", "exam-prompt");
      const version = ++this.questionVersion;
      for (const part of question.prompt) this.addBlock(prompt, part, question, version);
      card.append(heading);
      if (question.sourceExam) {
        card.append(make("p", "exam-source-label", question.sourceExam + " · Question " + question.sourceQuestion));
      }
      card.append(prompt);
      const choices = make("section", "exam-choices");
      choices.setAttribute("aria-label", "Answer");
      this.choiceControls = this.renderChoices(choices, question, false, version);
      const oldPaging = this.content.querySelector(".exam-paging");
      const original = link("Check this question in the original PDF ↗", (question.sourceUrl ?? examSourceUrl(this.exam)) + "#page=" + question.page, "exam-original exam-question-source");
      original.target = "_blank";
      original.rel = "noopener";
      this.content.replaceChildren(card, choices);
      if (question.written?.length) {
        const written = make("section", "exam-question");
        written.setAttribute("aria-label", "Written answer question");
        const body = make("div", "exam-prompt");
        for (const part of question.written) this.addBlock(body, part, question, version);
        written.append(body);
        this.content.append(written);
      }
      if (oldPaging) this.content.append(oldPaging);
      this.content.append(original);
      paintMath(this.content);
    }

    renderChoices(parent, question, compact, version) {
      this.writtenInput = null;
      parent.replaceChildren(...(!compact && question.choices.length ? [make("h3", "", "Answer choices")] : []));
      if (!compact && question.source) {
        parent.append(make("p", "exam-source-note", "Use the choices shown in the original excerpt above."));
      }
      if (!question.choices.length) {
        const field = make("textarea", "exam-written");
        field.value = this.record(question).answer ?? "";
        field.rows = compact ? 2 : 4;
        field.setAttribute("aria-label", "Answer for question " + question.n);
        field.placeholder = "Type your answer";
        field.readOnly = this.submitted;
        field.addEventListener("input", () => {
          if (!this.submitted) this.update(question, record => { record.answer = field.value; });
        });
        this.writtenInput = field;
        parent.append(field);
        return [];
      }
      const list = make("div", compact ? "exam-bubbles" : "exam-answer-list");
      const controls = question.choices.map(({ label, blocks }) => {
        const row = make("div", "exam-choice");
        const select = button("", () => {
          if (compact && this.tool === "strike") this.strike(question, label);
          else this.choose(question, label);
        }, "exam-answer");
        select.setAttribute("aria-label", "Select " + label + " for question " + question.n);
        select.append(make("span", "exam-letter", label));
        const cross = event => {
          event.preventDefault();
          this.strike(question, label);
        };
        select.addEventListener("contextmenu", cross);
        row.append(select);
        let strike;
        if (!compact) {
          const body = make("span", "exam-answer-content");
          for (const part of blocks) this.addBlock(body, part, question, version);
          select.append(body);
          strike = button("×", cross, "exam-cross");
          strike.setAttribute("aria-label", "Cross out choice " + label);
          strike.title = "Cross out choice " + label;
          row.append(strike);
        }
        list.append(row);
        return { label, select, strike, wrapper: row };
      });
      parent.append(list);
      return controls;
    }

    addBlock(parent, part, question, version) {
      if (typeof part === "string") {
        parent.append(make("span", "exam-typeset", part));
        return;
      }
      const figure = make("span", "exam-pdf-crop");
      const [x0, y0, x1, y1] = part.crop;
      if (!(x1 > x0 && y1 > y0)) return;
      const isFigure = Boolean(part.alt);
      const displayWidth = Math.round((x1 - x0) * (isFigure ? 1.32 : 1.6));
      figure.style.setProperty("--crop-width", displayWidth + "px");
      figure.style.aspectRatio = (x1 - x0) + " / " + (y1 - y0);
      if (isFigure) parent.append(figure);
      else {
        const excerpt = make("span", "exam-pdf-excerpt");
        excerpt.append(figure);
        parent.append(excerpt);
      }
      const sourcePdf = question.sourcePdf ?? this.exam.pdf;
      this.page(question.page, sourcePdf).then(async page => {
        if (version !== this.questionVersion || this.life.signal.aborted || !figure.isConnected) return;
        const canvas = make("canvas", "exam-pdf-surface");
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", part.alt ?? "Excerpt from the original exam");
        const scale = pdfScale(x1 - x0, y1 - y0, Math.max((x1 - x0) * 2.3, displayWidth * devicePixelRatio));
        const viewport = page.getViewport({ scale });
        canvas.width = Math.ceil((x1 - x0) * scale);
        canvas.height = Math.ceil((y1 - y0) * scale);
        await page.render({ canvas, viewport, transform: [1, 0, 0, 1, -x0 * scale, -y0 * scale] }).promise;
        if (figure.isConnected && !this.life.signal.aborted) figure.replaceChildren(canvas);
      }).catch(error => {
        if (!this.life.signal.aborted && figure.isConnected) {
          console.error(error);
          figure.replaceChildren(link("Open PDF excerpt", sourcePdf + "#page=" + question.page));
        }
      });
    }

    async document(sourcePdf) {
      const version = this.documentVersion;
      this.documentPromise ??= pdfjs().then(library => {
        if (this.life.signal.aborted || version !== this.documentVersion) throw new DOMException("Reader closed", "AbortError");
        this.loading = library.getDocument({
          url: new URL(sourcePdf, document.baseURI).href,
          cMapUrl: new URL("cmaps/", vendor).href,
          standardFontDataUrl: new URL("standard_fonts/", vendor).href,
          wasmUrl: new URL("wasm/", vendor).href,
          isEvalSupported: false
        });
        return this.loading.promise;
      });
      return this.documentPromise;
    }

    page(number, sourcePdf = this.exam.pdf) {
      if (sourcePdf !== this.documentSource) {
        this.loading?.destroy().catch(() => {});
        this.loading = undefined;
        this.documentPromise = undefined;
        this.documentSource = sourcePdf;
        this.documentVersion++;
        this.pageTasks.clear();
      }
      if (!this.pageTasks.has(number)) this.pageTasks.set(number, this.document(sourcePdf).then(doc => doc.getPage(number)));
      return this.pageTasks.get(number);
    }

    buildPages() {
      const nearbyPages = new Set();
      this.observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const wrapper = entry.target;
          const number = Number(wrapper.dataset.page);
          if (entry.isIntersecting) {
            nearbyPages.add(wrapper);
            this.renderPage(number, wrapper);
          } else if (nearbyPages.delete(wrapper)) {
            const state = this.pages.get(number);
            state.renderRequest?.task?.cancel();
            state.renderRequest = undefined;
            wrapper.querySelector("canvas")?.remove();
          }
        }
      }, { rootMargin: "650px 0px" });
      const renderNearby = () => {
        for (const wrapper of nearbyPages) this.renderPage(Number(wrapper.dataset.page), wrapper);
      };
      this.pdfResizeObserver = new ResizeObserver(renderNearby);
      this.pdfResizeObserver.observe(this.content);
      window.addEventListener("resize", renderNearby, { signal: this.life.signal });
      this.exam.pages.forEach(([width, height], index) => {
        const pageNumber = index + 1;
        const wrapper = make("div", "exam-pdf-page");
        wrapper.dataset.page = pageNumber;
        wrapper.style.aspectRatio = width + " / " + height;
        wrapper.setAttribute("aria-label", "PDF page " + pageNumber);
        const ink = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        ink.setAttribute("class", "exam-ink");
        ink.setAttribute("viewBox", "0 0 " + width + " " + height);
        ink.setAttribute("aria-hidden", "true");
        const anchors = new Map();
        const hotspots = [];
        const questions = this.exam.questions.filter(question => question.page === pageNumber);
        for (const question of questions) {
          const rect = make("div", "exam-question-anchor");
          const [, y0, , y1] = question.region;
          rect.style.top = Math.max(0, y0 / height * 100) + "%";
          rect.style.height = (y1 - y0) / height * 100 + "%";
          const activate = button(question.n, () => {
            this.setIndex(this.exam.questions.indexOf(question));
          }, "exam-pdf-number");
          activate.setAttribute("aria-label", "Work on question " + question.n);
          rect.append(activate);
          wrapper.append(rect);
          anchors.set(question.n, rect);
          for (const { label, marker } of question.choices) {
            if (!marker) continue;
            const select = button("", () => {
              this.setIndex(this.exam.questions.indexOf(question));
              if (this.tool === "strike") this.strike(question, label);
              else this.choose(question, label);
            }, "exam-hotspot");
            select.title = "Question " + question.n + ", choice " + label;
            select.setAttribute("aria-label", "Select " + label + " on PDF for question " + question.n);
            const [x0, a0, x1, a1] = marker;
            select.style.left = x0 / width * 100 + "%";
            select.style.top = a0 / height * 100 + "%";
            select.style.width = (x1 - x0) / width * 100 + "%";
            select.style.height = (a1 - a0) / height * 100 + "%";
            select.addEventListener("contextmenu", event => {
              event.preventDefault();
              this.setIndex(this.exam.questions.indexOf(question));
              this.strike(question, label);
            });
            hotspots.push({ question, label, select, wrapper: select });
            wrapper.append(select);
          }
        }
        wrapper.append(ink);
        this.pages.set(pageNumber, { anchors, hotspots, ink, questions });
        this.refreshInk(pageNumber);
        this.content.append(wrapper);
        this.observer.observe(wrapper);
      });
    }

    async renderPage(number, wrapper) {
      if (this.life.signal.aborted || !wrapper.clientWidth) return;
      const state = this.pages.get(number);
      const pixelWidth = Math.ceil(wrapper.clientWidth * Math.max(devicePixelRatio, 1));
      if (state.renderRequest?.pixelWidth === pixelWidth) return;
      state.renderRequest?.task?.cancel();
      const request = { pixelWidth };
      state.renderRequest = request;
      const isCurrent = () => !this.life.signal.aborted && state.renderRequest === request;
      try {
        const page = await this.page(number);
        if (!isCurrent()) return;
        const canvas = make("canvas", "exam-pdf-surface");
        const { width, height } = page.getViewport({ scale: 1 });
        const scale = pdfScale(width, height, pixelWidth);
        const viewport = page.getViewport({ scale });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        request.task = page.render({ canvas, viewport });
        await request.task.promise;
        if (isCurrent()) {
          const previous = wrapper.querySelector("canvas, .exam-pdf-fallback");
          if (previous) previous.replaceWith(canvas);
          else wrapper.prepend(canvas);
        }
      } catch (error) {
        if (!isCurrent()) return;
        console.error(error);
        if (!wrapper.querySelector("canvas, .exam-pdf-fallback")) {
          wrapper.prepend(link("Open page " + number + " in the original PDF",
            this.exam.pdf + "#page=" + number, "exam-pdf-fallback"));
        }
      } finally {
        request.task = undefined;
      }
    }

    path(points) {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
      path.setAttribute("points", points.map(pair => pair.join(",")).join(" "));
      return path;
    }

    refreshInk(pageNumber) {
      const { ink, questions } = this.pages.get(pageNumber);
      ink.replaceChildren(...questions.flatMap(question =>
        (this.record(question).ink ?? []).map(points => this.path(points))));
    }

  }

  function close() {
    routeVersion++;
    active?.close();
    active = undefined;
    delete document.documentElement.dataset.examTheme;
    root.replaceChildren();
  }

  async function open(path) {
    close();
    const version = routeVersion;
    document.documentElement.dataset.examTheme = visibleTheme();
    if (location.protocol === "file:") {
      const preview = new URL("http://127.0.0.1:8765/");
      preview.hash = location.hash;
      const study = new URL(preview);
      study.hash = "#exams/differential-equations/study";
      const controls = make("div", "exam-catalog-controls");
      controls.append(
        link("Study by Topic", study.href, "exam-button exam-study-link"),
        link("Open the local preview", preview.href, "exam-button"),
        link("Back to About Me", "#about", "exam-back")
      );
      root.replaceChildren(
        make("h1", "page-title", "Past Exams"),
        make("p", "", "You opened the site as a file. Use the local preview to take exams or study by topic."),
        controls
      );
      return;
    }
    root.append(make("p", "", "Loading past exams…"));
    try {
      const subjects = await index(courseIndex);
      if (version !== routeVersion) return;
      let [slug, id, mode, topicId] = path?.split("/") ?? [];
      let subject = subjects.find(item => item.slug === slug);
      if (!subject && slug) {
        // Keep old bookmarks to exams from before the subject routes existed.
        subject = subjects.find(item => slug.startsWith(item.course.slice(2)));
        if (subject) [id, mode] = [slug, id];
      }
      if (!subject) {
        showSubjects(subjects);
        return;
      }
      const exams = [...await index(subject.readerManifest)].sort((a, b) => {
        const year = exam => exam.id.slice(-4);
        return year(b).localeCompare(year(a)) || a.id.at(-5).localeCompare(b.id.at(-5)) ||
          a.type.localeCompare(b.type, undefined, { numeric: true });
      });
      if (version !== routeVersion) return;
      if (id === "study" && subject.studyManifest) {
        const units = await index(subject.studyManifest);
        if (version !== routeVersion) return;
        const unit = units.find(item => String(item.n) === mode);
        const topic = unit?.topics.find(item => item.id === topicId && item.questions.length);
        if (unit && (topic || topicId === "all")) {
          active = new ExamSession(subject, practiceExam(subject, exams, unit, topic), "question");
          active.mount();
        } else showStudyCatalog(subject, units, unit);
        return;
      }
      const exam = exams.find(item => item.id === id);
      if (!exam) catalog(subject, exams);
      else {
        active = new ExamSession(subject, exam, mode === "question" && exam.questions.length ? "question" : "pdf");
        active.mount();
      }
    } catch (error) {
      if (version !== routeVersion) return;
      console.error(error);
      const message = error instanceof TypeError ? "Could not connect to the exam archive." : error.message;
      root.replaceChildren(make("p", "", message),
        button("Try again", () => open(path), "exam-button"), link("Back to About Me", "#about", "exam-back exam-question-source"));
    }
  }

  window.TainTubeExamReader = { open, close };
})();
