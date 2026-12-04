(() => {
  "use strict";

  // LW11: Validate, submit, and reset the contact form in the browser.
  const namePattern = /^(?:\p{L}\p{M}*)+$/u;
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phonePattern = /^\+370 6\d{2} \d{5}$/;

  function formatLithuanianPhone(input) {
    const raw = input.value;
    const digits = raw.replace(/\D/g, "");
    let formatted = digits;

    // Let someone type a country code or paste a local/international number.
    if (digits && !/^(?:3|37|0|00|003|0037)$/.test(digits)) {
      const mobile = digits.replace(/^(?:00370|370|0(?=6))/, "").slice(0, 8);
      const firstGroup = mobile.slice(0, 3);
      const lastGroup = mobile.slice(3);
      formatted = "+370";
      if (firstGroup) formatted += " " + firstGroup;
      if (lastGroup) formatted += " " + lastGroup;
    }

    if (formatted === raw) return;

    // Keep the caret near the same digit when formatting an edit in the middle.
    const digitsAfterCaret = raw.slice(input.selectionStart ?? raw.length).replace(/\D/g, "").length;
    let caret = formatted.length;
    let remaining = digitsAfterCaret;
    while (caret > 0 && remaining > 0) {
      caret -= 1;
      if (/\d/.test(formatted[caret])) remaining -= 1;
    }
    if (formatted[caret - 1] === " ") caret -= 1;

    input.value = formatted;
    input.setSelectionRange(caret, caret);
  }

  function contactFieldError(field) {
    const value = field.value.trim();
    const ratingError = "Enter a whole number from 1 to 10.";

    if (field.type === "number" && field.validity.badInput) return ratingError;
    if (!value) return "This field is required.";

    if ((field.name === "firstName" || field.name === "lastName") && !namePattern.test(field.value)) {
      return "Use letters only.";
    }
    if (field.type === "email" && (field.validity.typeMismatch || !emailPattern.test(value))) {
      return "Enter a valid email address.";
    }
    if (field.type === "tel" && !phonePattern.test(value)) {
      return "Use the format +370 6xx xxxxx.";
    }
    if (field.type === "number" && (
      !Number.isInteger(field.valueAsNumber) ||
      field.validity.rangeUnderflow ||
      field.validity.rangeOverflow
    )) {
      return ratingError;
    }

    return "";
  }

  function readContactSubmission(form) {
    const data = new FormData(form);

    return {
      firstName: data.get("firstName").trim(),
      lastName: data.get("lastName").trim(),
      email: data.get("email").trim(),
      phone: data.get("phone"),
      address: data.get("address").trim(),
      ratings: {
        clarity: Number(data.get("clarity")),
        navigation: Number(data.get("navigation")),
        projects: Number(data.get("projects")),
      },
    };
  }

  function showContactResults(submission, values, average) {
    const { firstName, lastName, email, phone, address, ratings } = submission;
    const rows = [
      ["First name", firstName],
      ["Last name", lastName],
      ["Email", email],
      ["Phone number", phone],
      ["Address", address],
      ["CV clarity", ratings.clarity],
      ["Ease of navigation", ratings.navigation],
      ["Usefulness of work samples", ratings.projects],
    ];

    values.replaceChildren(...rows.map(([label, value]) => {
      const row = document.createElement("div");
      const term = document.createElement("dt");
      const detail = document.createElement("dd");
      term.textContent = label + ":";
      detail.textContent = value;
      row.append(term, detail);
      return row;
    }));

    const mean = (ratings.clarity + ratings.navigation + ratings.projects) / 3;
    average.textContent = firstName + " " + lastName + ": " + mean.toFixed(2);
  }

  function initContactForm() {
    const form = document.getElementById("cv-contact-form");
    if (!form) return;

    const fields = [...form.querySelectorAll("[required]")];
    const submit = form.querySelector('button[type="submit"]');
    const results = document.getElementById("contact-results");
    const values = document.getElementById("contact-values");
    const average = document.getElementById("contact-average");
    const status = document.getElementById("contact-status");
    const touched = new Set();

    function showFieldError(field, error) {
      if (error) field.setAttribute("aria-invalid", "true");
      else field.removeAttribute("aria-invalid");

      const message = document.getElementById(field.id + "-error");
      if (message.textContent !== error) message.textContent = error;
    }

    function updateValidation() {
      let allValid = true;

      for (const field of fields) {
        const error = contactFieldError(field);
        if (error) allValid = false;
        if (touched.has(field)) showFieldError(field, error);
      }

      submit.disabled = !allValid;
      return allValid;
    }

    function handleFieldEdit(event) {
      const field = event.target;
      if (!fields.includes(field) || event.isComposing) return;
      if (field.type === "tel") formatLithuanianPhone(field);
      touched.add(field);
      updateValidation();
    }

    form.addEventListener("input", handleFieldEdit);
    form.addEventListener("focusout", handleFieldEdit);

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      fields.forEach((field) => touched.add(field));
      if (!updateValidation()) return;

      const submission = readContactSubmission(form);
      console.log("CV contact feedback", submission);
      showContactResults(submission, values, average);
      results.hidden = false;
      status.textContent = "Feedback and average rating are shown below the form.";
    });

    form.addEventListener("reset", () => {
      touched.clear();
      fields.forEach((field) => showFieldError(field, ""));
      values.replaceChildren();
      average.textContent = "";
      results.hidden = true;
      submit.disabled = true;
      status.textContent = "Form and results cleared.";
    });

    updateValidation();
  }

  // LW12: Build the skill board from the LW10 data and update it on each move.
  const skillStatuses = ["Planned", "In Progress", "Completed"];
  const skillStorageKey = "alex-cv-skill-status-v1";
  const levels = [
    { level: 1, minXp: 0, rank: "Beginner" },
    { level: 2, minXp: 50, rank: "Trainee" },
    { level: 3, minXp: 150, rank: "Specialist" },
    { level: 4, minXp: 300, rank: "Professional" },
  ];

  function restoreSkillStatuses(skills) {
    try {
      const saved = JSON.parse(localStorage.getItem(skillStorageKey));
      if (!saved || typeof saved !== "object" || Array.isArray(saved)) return;

      for (const skill of skills) {
        const status = saved[skill.id];
        if (skillStatuses.includes(status)) skill.status = status;
      }
    } catch {
      // The board can still use its default data if storage is unavailable or invalid.
    }
  }

  function saveSkillStatuses(skills) {
    try {
      const statuses = Object.fromEntries(skills.map((skill) => [skill.id, skill.status]));
      localStorage.setItem(skillStorageKey, JSON.stringify(statuses));
      return true;
    } catch {
      return false;
    }
  }

  function createSkillCard(template, skill) {
    const card = template.content.firstElementChild.cloneNode(true);
    card.querySelector("h5").textContent = skill.name;
    card.querySelector(".kanban-xp").textContent = skill.xp + " XP";
    card.querySelector(".kanban-skill-label").textContent = " for " + skill.name;

    const select = card.querySelector("select");
    select.dataset.skillId = skill.id;
    for (const status of skillStatuses) {
      const option = document.createElement("option");
      option.value = status;
      option.textContent = status;
      select.append(option);
    }
    select.value = skill.status;

    return card;
  }

  function renderSkillCards(board, template, skills) {
    for (const lane of board.querySelectorAll("ul[data-status]")) {
      const cards = skills
        .filter((skill) => skill.status === lane.dataset.status)
        .map((skill) => createSkillCard(template, skill));

      if (cards.length === 0) {
        const empty = document.createElement("li");
        empty.className = "kanban-empty";
        empty.textContent = "No skills in this column.";
        cards.push(empty);
      }

      lane.replaceChildren(...cards);
    }
  }

  function calculateSkillProgress(skills) {
    const completed = skills.filter((skill) => skill.status === "Completed");
    const earnedXp = completed.reduce((sum, skill) => sum + skill.xp, 0);
    const totalXp = skills.reduce((sum, skill) => sum + skill.xp, 0);
    const nextIndex = levels.findIndex((entry) => earnedXp < entry.minXp);
    const current = nextIndex === -1 ? levels.at(-1) : levels[nextIndex - 1];
    const next = levels[nextIndex];

    return {
      earnedXp,
      totalXp,
      current,
      next,
      completedCount: completed.length,
      completionRate: Math.round(completed.length / skills.length * 100),
      levelXp: next ? earnedXp - current.minXp : 100,
      levelSpan: next ? next.minXp - current.minXp : 100,
    };
  }

  function updateSkillProgress(section, skills) {
    const progress = calculateSkillProgress(skills);
    const { earnedXp, totalXp, current, next, completedCount, completionRate, levelXp, levelSpan } = progress;

    section.querySelector("#skill-earned-xp").textContent = earnedXp + " XP";
    section.querySelector("#skill-level").textContent = "Level " + current.level;
    section.querySelector("#skill-rank").textContent = current.rank;
    section.querySelector("#skill-count").textContent = skills.length;
    section.querySelector("#skill-completed-count").textContent = completedCount;
    section.querySelector("#skill-completion-rate").textContent = completionRate + "%";
    section.querySelector("#skill-total-available").textContent = totalXp + " XP available across all skills.";

    const bar = section.querySelector("#skill-xp");
    const percentage = Math.round(levelXp / levelSpan * 100) + "%";
    bar.max = levelSpan;
    bar.value = levelXp;
    bar.textContent = percentage;
    section.querySelector("#skill-xp-percent").textContent = percentage;

    const label = section.querySelector("#skill-xp-label");
    const note = section.querySelector("#skill-xp-note");
    if (next) {
      label.textContent = "Toward Level " + next.level + " · " + next.rank;
      note.textContent = levelXp + " / " + levelSpan + " XP earned in Level " + current.level +
        ". " + (next.minXp - earnedXp) + " XP to the next level.";
    } else {
      label.textContent = "Highest level reached";
      note.textContent = "Level " + current.level + " · " + current.rank + ".";
    }

    return progress;
  }

  function initSkillProgress() {
    const section = document.getElementById("skill-progress");
    if (!section) return;

    const skills = [
      { id: "procedural-level-design", name: "Procedural level design", status: "Planned", xp: 40 },
      { id: "automated-playtesting", name: "Automated playtesting", status: "Planned", xp: 45 },
      { id: "npc-behavior", name: "NPC behavior design", status: "In Progress", xp: 70 },
      { id: "ai-feature-integration", name: "AI feature integration", status: "In Progress", xp: 75 },
      { id: "responsive-app-interfaces", name: "Responsive app interfaces", status: "Completed", xp: 70 },
      { id: "unity-gameplay", name: "Unity gameplay scripting", status: "Completed", xp: 80 },
    ];
    const board = section.querySelector("#skill-kanban");
    const template = section.querySelector("#skill-card-template");
    const statusMessage = section.querySelector("#skill-update-status");
    const storageWarning = section.querySelector("#skill-storage-warning");

    restoreSkillStatuses(skills);
    renderSkillCards(board, template, skills);
    updateSkillProgress(section, skills);

    board.addEventListener("change", (event) => {
      const select = event.target;
      if (!select.matches(".kanban-status-select")) return;

      const skill = skills.find((item) => item.id === select.dataset.skillId);
      if (!skill || !skillStatuses.includes(select.value)) return;

      skill.status = select.value;
      storageWarning.hidden = saveSkillStatuses(skills);
      renderSkillCards(board, template, skills);
      const progress = updateSkillProgress(section, skills);
      board.querySelector('[data-skill-id="' + skill.id + '"]').focus();
      statusMessage.textContent = skill.name + " moved to " + skill.status +
        ". " + progress.earnedXp + " XP earned.";
    });
  }

  initContactForm();
  initSkillProgress();
})();
