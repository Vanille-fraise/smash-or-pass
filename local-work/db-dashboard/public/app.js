const RANGE_ALL = "all";
const DEFAULT_TARGET = "prod";
const DEFAULT_RANGE = "28";
const DEFAULT_USER_SORT_FIELD = "lastActivityAt";
const DEFAULT_LIST_SORT_FIELD = "playsInRange";
const DEFAULT_SORT_DIRECTION = "desc";
const MAX_RENDERED_TABLE_ROWS = 240;
const CHART_WIDTH = 1120;
const CHART_HEIGHT = 310;
const CHART_PADDING = { top: 18, right: 20, bottom: 40, left: 52 };
const LOCAL_STORAGE_KEYS = {
  presets: "smashmaker-dashboard-presets",
  pins: "smashmaker-dashboard-pins",
};
const COLORS = {
  active: "#38bdf8",
  plays: "#22c55e",
  lists: "#a78bfa",
  cards: "#f472b6",
  reviews: "#f59e0b",
  good: "#22c55e",
  watch: "#f59e0b",
  risk: "#ef4444",
  neutral: "#a1a1aa",
  grid: "#3f3f46",
};
const RANGE_CONFIGS = {
  "3": {
    label: "in the last 3 days",
    userEventsKey: "events3d",
    userPlaysKey: "listsPlayed3d",
    userListsCreatedKey: "listsCreated3d",
    listPlayersKey: "players3d",
    listVotesKey: "votes3d",
    backlogKey: "heldCards3d",
    overviewPlaysKey: "deckPlays3d",
  },
  "7": {
    label: "in the last 7 days",
    userEventsKey: "events7d",
    userPlaysKey: "listsPlayed7d",
    userListsCreatedKey: "listsCreated7d",
    listPlayersKey: "players7d",
    listVotesKey: "votes7d",
    backlogKey: "heldCards7d",
    overviewPlaysKey: "deckPlays7d",
  },
  "28": {
    label: "in the last 28 days",
    userEventsKey: "events28d",
    userPlaysKey: "listsPlayed28d",
    userListsCreatedKey: "listsCreated28d",
    listPlayersKey: "players28d",
    listVotesKey: "votes28d",
    backlogKey: "heldCards28d",
    overviewPlaysKey: "deckPlays28d",
  },
  "90": {
    label: "in the last 90 days",
    userEventsKey: "events90d",
    userPlaysKey: "listsPlayed90d",
    userListsCreatedKey: "listsCreated90d",
    listPlayersKey: "players90d",
    listVotesKey: "votes90d",
    backlogKey: "heldCards90d",
    overviewPlaysKey: "deckPlays90d",
  },
  [RANGE_ALL]: {
    label: "all time",
    userEventsKey: "eventsCount",
    userPlaysKey: "listsPlayed",
    userListsCreatedKey: "listsCreated",
    listPlayersKey: "playersCount",
    listVotesKey: "votesCount",
    backlogKey: "heldCardsCount",
    overviewPlaysKey: "deckPlaysCount",
  },
};

const state = {
  payload: null,
  target: DEFAULT_TARGET,
  range: DEFAULT_RANGE,
  compare: true,
  tableSorts: {
    users: { field: DEFAULT_USER_SORT_FIELD, direction: DEFAULT_SORT_DIRECTION },
    lists: { field: DEFAULT_LIST_SORT_FIELD, direction: DEFAULT_SORT_DIRECTION },
  },
  selected: null,
  filters: {
    search: "",
    account: "all",
    role: "all",
    activity: "all",
    minVotes: 0,
    minLists: 0,
  },
  presets: readJson(LOCAL_STORAGE_KEYS.presets, []),
  pins: readJson(LOCAL_STORAGE_KEYS.pins, []),
};

const elements = {
  targetSelect: document.querySelector("#target-select"),
  rangeSelect: document.querySelector("#range-select"),
  compareToggle: document.querySelector("#compare-toggle"),
  userSearch: document.querySelector("#user-search"),
  accountFilter: document.querySelector("#account-filter"),
  roleFilter: document.querySelector("#role-filter"),
  activityFilter: document.querySelector("#activity-filter"),
  minVotes: document.querySelector("#min-votes"),
  minLists: document.querySelector("#min-lists"),
  presetSelect: document.querySelector("#preset-select"),
  savePresetButton: document.querySelector("#save-preset-button"),
  refreshButton: document.querySelector("#refresh-button"),
  resetButton: document.querySelector("#reset-button"),
  exportMenuButton: document.querySelector("#export-menu-button"),
  exportUsersButton: document.querySelector("#export-users-button"),
  exportListsButton: document.querySelector("#export-lists-button"),
  exportWatchlistButton: document.querySelector("#export-watchlist-button"),
  clearPinsButton: document.querySelector("#clear-pins-button"),
  targetLabel: document.querySelector("#target-label"),
  generatedAt: document.querySelector("#generated-at"),
  visibleUsersCount: document.querySelector("#visible-users-count"),
  notes: document.querySelector("#notes"),
  executiveGrid: document.querySelector("#executive-grid"),
  activityLegend: document.querySelector("#activity-legend"),
  activityChart: document.querySelector("#activity-chart"),
  funnelPanel: document.querySelector("#funnel-panel"),
  cohortPanel: document.querySelector("#cohort-panel"),
  supplyPanel: document.querySelector("#supply-panel"),
  watchlistPanel: document.querySelector("#watchlist-panel"),
  userTableTitle: document.querySelector("#user-table-title"),
  userTableBody: document.querySelector("#user-table-body"),
  selectedTitle: document.querySelector("#selected-title"),
  detailPanel: document.querySelector("#detail-panel"),
  listTableBody: document.querySelector("#list-table-body"),
  pinsPanel: document.querySelector("#pins-panel"),
  statusLine: document.querySelector("#status-line"),
  tooltip: document.querySelector("#tooltip"),
  emptyTemplate: document.querySelector("#empty-template"),
};

initialize().catch((error) => {
  elements.statusLine.textContent = error instanceof Error ? error.message : "Dashboard failed to initialize.";
});

function initialize() {
  bindEvents();
  renderPresetOptions();
  return loadDashboard();
}

function bindEvents() {
  elements.targetSelect.addEventListener("change", async (event) => {
    state.target = event.target.value;
    await loadDashboard();
  });
  elements.rangeSelect.addEventListener("change", (event) => {
    state.range = event.target.value;
    renderDashboard();
  });
  elements.compareToggle.addEventListener("change", (event) => {
    state.compare = event.target.checked;
    renderDashboard();
  });
  elements.userSearch.addEventListener("input", (event) => {
    state.filters.search = event.target.value.trim().toLowerCase();
    renderDashboard();
  });
  elements.accountFilter.addEventListener("change", (event) => {
    state.filters.account = event.target.value;
    renderDashboard();
  });
  elements.roleFilter.addEventListener("change", (event) => {
    state.filters.role = event.target.value;
    renderDashboard();
  });
  elements.activityFilter.addEventListener("change", (event) => {
    state.filters.activity = event.target.value;
    renderDashboard();
  });
  elements.minVotes.addEventListener("input", (event) => {
    state.filters.minVotes = parseNonNegativeInteger(event.target.value);
    renderDashboard();
  });
  elements.minLists.addEventListener("input", (event) => {
    state.filters.minLists = parseNonNegativeInteger(event.target.value);
    renderDashboard();
  });
  elements.savePresetButton.addEventListener("click", saveCurrentPreset);
  elements.presetSelect.addEventListener("change", applySelectedPreset);
  elements.refreshButton.addEventListener("click", () => loadDashboard());
  elements.resetButton.addEventListener("click", resetFilters);
  elements.exportMenuButton.addEventListener("click", exportVisibleBundle);
  elements.exportUsersButton.addEventListener("click", exportUsersCsv);
  elements.exportListsButton.addEventListener("click", exportListsCsv);
  elements.exportWatchlistButton.addEventListener("click", exportWatchlistCsv);
  elements.clearPinsButton.addEventListener("click", () => {
    state.pins = [];
    persistPins();
    renderDashboard();
  });

  document.querySelectorAll(".sort-button").forEach((button) => {
    button.addEventListener("click", () => {
      const table = button.dataset.table;
      const field = button.dataset.sort;
      if (!table || !state.tableSorts[table]) return;

      const currentSort = state.tableSorts[table];
      state.tableSorts[table] = {
        field,
        direction: currentSort.field === field && currentSort.direction === "desc" ? "asc" : "desc",
      };
      renderDashboard();
    });
  });
}

async function loadDashboard() {
  elements.statusLine.textContent = "Loading dashboard data...";
  const response = await fetch(`/api/dashboard?target=${encodeURIComponent(state.target)}`);
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error ?? "Failed to load dashboard data.");
  }

  state.payload = payload;
  state.target = payload.metadata.target;
  const visibleLists = getVisibleLists();
  if (!state.selected && visibleLists.length > 0) {
    state.selected = { type: "list", id: visibleLists[0].id };
  }
  syncTargetControls(payload.metadata);
  renderDashboard();
}

function syncTargetControls(metadata) {
  elements.targetSelect.innerHTML = metadata.availableTargets
    .map((target) => `<option value="${escapeHtml(target.id)}">${escapeHtml(target.label)}</option>`)
    .join("");
  elements.targetSelect.value = metadata.target;
}

function renderDashboard() {
  if (!state.payload) return;

  const visibleUsers = getVisibleUsers();
  const visibleLists = getVisibleLists();
  const watchlist = getWatchlist(visibleUsers, visibleLists);
  const selectedEntity = getSelectedEntity(visibleUsers, visibleLists);

  elements.targetLabel.textContent = state.payload.metadata.targetLabel;
  elements.generatedAt.textContent = formatDateTime(state.payload.metadata.generatedAt);
  elements.visibleUsersCount.textContent = formatInteger(visibleUsers.length);

  renderNotes();
  renderExecutiveGrid(visibleUsers, visibleLists);
  renderActivityChart();
  renderFunnel();
  renderCohorts();
  renderSupplyPanel(visibleUsers, visibleLists);
  renderWatchlist(watchlist);
  renderUsersTable(visibleUsers);
  renderListsTable(visibleLists);
  renderDetail(selectedEntity);
  renderPins();

  elements.statusLine.textContent = `${formatInteger(visibleUsers.length)} users visible. ${formatInteger(visibleLists.length)} lists in diagnostics. ${formatInteger(watchlist.length)} watch items.`;
}

function renderNotes() {
  elements.notes.innerHTML = state.payload.metadata.notes
    .map((note) => `<div class="note">${escapeHtml(note)}</div>`)
    .join("");
}

function renderExecutiveGrid(users, lists) {
  const activeUsers = users.filter(isActiveInRange).length;
  const deckPlays = getOverviewDeckPlaysInRange();
  const creatorPlayers = users.filter(isCreatorPlayerInRange).length;
  const heldCards = getModerationBacklogInRange(lists);
  const completionBase = lists.reduce((sum, list) => sum + list.cardsCount * getListPlayersInRange(list), 0);
  const completionVotes = lists.reduce((sum, list) => sum + getListVotesInRange(list), 0);
  const avgCompletion = ratioAsPercent(completionVotes, completionBase);
  const listsCreated = getDailyRowsInRange().reduce((sum, row) => sum + row.listsCreated, 0);
  const cardsCreated = getDailyRowsInRange().reduce((sum, row) => sum + row.cardsCreated, 0);
  const topList = lists[0];
  const rangeLabel = getRangeLabel();

  const cards = [
    buildMetricCard("Active users", activeUsers, `Users with at least one stored database event in ${rangeLabel}.`, "activeUsers"),
    buildMetricCard("Deck plays", deckPlays, `Unique deck-player pairs recorded ${rangeLabel}.`, "deckPlays"),
    buildMetricCard("Top list", topList ? topList.name : "None", topList ? `${formatInteger(getListPlayersInRange(topList))} unique players ${rangeLabel}.` : "No list activity in this dataset.", "topList", "text"),
    buildMetricCard("Lists created", listsCreated, `Lists created in ${rangeLabel}.`, "listsCreated"),
    buildMetricCard("Cards created", cardsCreated, `Cards created in ${rangeLabel}.`, "cardsCreated"),
    buildMetricCard("Completion health", avgCompletion, `Completed cards divided by possible card decisions ${rangeLabel}.`, "completionRate", "percent"),
    buildMetricCard("Moderation backlog", heldCards, `Cards added ${rangeLabel} that are not currently verified.`, "heldCards"),
    buildMetricCard("Creator + player", creatorPlayers, `Users who both created supply and played a deck ${rangeLabel}.`, "creatorPlayers"),
  ];

  elements.executiveGrid.innerHTML = cards.join("");
  bindTooltipTargets(elements.executiveGrid);
}

function buildMetricCard(label, value, detail, compareKey, format = "integer") {
  const current = format === "text" ? 0 : Number(value || 0);
  const previous = getPreviousComparableValue(compareKey);
  const delta = state.compare && previous !== null ? current - previous : null;
  const formattedValue = format === "text" ? String(value ?? "-") : format === "percent" ? formatPercent(current) : format === "decimal" ? formatNumber(current) : formatInteger(current);
  const deltaClass = delta === null || delta === 0 ? "flat" : delta > 0 ? "up" : "down";
  const deltaLabel = delta === null ? "No comparison" : `${delta > 0 ? "+" : ""}${format === "percent" ? formatPercent(delta) : formatNumber(delta)} vs previous`;

  return `
    <article class="metric-card tooltip-target" data-tooltip="${escapeHtml(`${label}: ${detail}${previous !== null ? ` Previous comparable value: ${formatNumber(previous)}.` : ""}`)}">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(formattedValue)}</strong>
      <p>${escapeHtml(detail)}</p>
      ${format === "text" ? "" : `<small class="delta delta-${deltaClass}">${escapeHtml(deltaLabel)}</small>`}
    </article>
  `;
}

function getPreviousComparableValue(key) {
  if (!state.compare || state.range === RANGE_ALL || !state.payload.comparison?.[state.range]) {
    return null;
  }

  const previous = state.payload.comparison[state.range].previous;
  if (key === "deckPlays") return previous.deckPlays;
  return null;
}

function renderActivityChart() {
  const rows = getDailyRowsInRange();
  if (rows.length === 0) {
    elements.activityChart.innerHTML = elements.emptyTemplate.innerHTML;
    return;
  }

  const series = [
    { key: "activeUsers", label: "Active users", color: COLORS.active },
    { key: "deckPlays", label: "Deck plays", color: COLORS.plays },
    { key: "listsCreated", label: "Lists", color: COLORS.lists },
    { key: "cardsCreated", label: "Cards", color: COLORS.cards },
    { key: "reviewsCreated", label: "Reviews", color: COLORS.reviews },
  ];
  const innerWidth = CHART_WIDTH - CHART_PADDING.left - CHART_PADDING.right;
  const innerHeight = CHART_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom;
  const maxValue = Math.max(...rows.map((row) => series.reduce((sum, item) => sum + Number(row[item.key] || 0), 0)), 1);
  const step = innerWidth / rows.length;
  const barWidth = Math.max(3, step * 0.58);
  const labelInterval = Math.max(1, Math.ceil(rows.length / 8));
  const parts = [`<svg class="chart-svg" viewBox="0 0 ${CHART_WIDTH} ${CHART_HEIGHT}" role="img">`, renderGrid(maxValue, innerWidth, innerHeight)];

  rows.forEach((row, index) => {
    let stackedHeight = 0;
    const x = CHART_PADDING.left + index * step + (step - barWidth) / 2;
    series.forEach((item) => {
      const value = Number(row[item.key] || 0);
      if (value <= 0) return;
      const height = (value / maxValue) * innerHeight;
      const y = CHART_PADDING.top + innerHeight - stackedHeight - height;
      const tooltip = `${formatShortDate(row.activityDay)} | ${item.label}: ${formatInteger(value)} | Total events: ${formatInteger(series.reduce((sum, candidate) => sum + Number(row[candidate.key] || 0), 0))}`;
      parts.push(`<rect class="chart-hit tooltip-target" data-tooltip="${escapeHtml(tooltip)}" x="${round(x)}" y="${round(y)}" width="${round(barWidth)}" height="${round(height)}" fill="${item.color}"></rect>`);
      stackedHeight += height;
    });
    if (index % labelInterval === 0 || index === rows.length - 1) {
      parts.push(`<text x="${round(x + barWidth / 2)}" y="${CHART_HEIGHT - 11}" fill="${COLORS.neutral}" font-size="11" text-anchor="middle">${escapeHtml(formatShortDate(row.activityDay))}</text>`);
    }
  });

  parts.push("</svg>");
  elements.activityChart.innerHTML = parts.join("");
  elements.activityLegend.innerHTML = series.map((item) => `<span><i style="background:${item.color}"></i>${escapeHtml(item.label)}</span>`).join("");
  bindTooltipTargets(elements.activityChart);
}

function renderFunnel() {
  const steps = state.payload.funnels.activation;
  const firstValue = steps[0]?.value || 0;
  elements.funnelPanel.innerHTML = steps.map((step, index) => {
    const previous = index === 0 ? step.value : steps[index - 1].value;
    const totalRate = ratioAsPercent(step.value, firstValue);
    const stepRate = ratioAsPercent(step.value, previous);
    return `
      <div class="funnel-step tooltip-target" data-tooltip="${escapeHtml(`${step.label}: ${formatInteger(step.value)} users. ${formatPercent(totalRate)} of signup base, ${formatPercent(stepRate)} from previous step.`)}">
        <div><strong>${escapeHtml(step.label)}</strong><span>${escapeHtml(formatInteger(step.value))} users</span></div>
        <div class="bar-track"><div class="bar-fill tone-active" style="width:${totalRate}%"></div></div>
      </div>
    `;
  }).join("");
  bindTooltipTargets(elements.funnelPanel);
}

function renderCohorts() {
  if (state.payload.cohorts.length === 0) {
    elements.cohortPanel.innerHTML = elements.emptyTemplate.innerHTML;
    return;
  }

  elements.cohortPanel.innerHTML = `
    <div class="cohort-row cohort-head"><span>Cohort</span><span>Users</span><span>D+1</span><span>D+7</span><span>D+28</span></div>
    ${state.payload.cohorts.map((cohort) => `
      <div class="cohort-row">
        <span>${escapeHtml(formatWeek(cohort.cohortWeek))}</span>
        <span>${escapeHtml(formatInteger(cohort.usersCount))}</span>
        ${cohortCell(cohort.retainedDay1, cohort.usersCount, cohort.retainedDay1Rate, "D+1")}
        ${cohortCell(cohort.retainedDay7, cohort.usersCount, cohort.retainedDay7Rate, "D+7")}
        ${cohortCell(cohort.retainedDay28, cohort.usersCount, cohort.retainedDay28Rate, "D+28")}
      </div>
    `).join("")}
  `;
  bindTooltipTargets(elements.cohortPanel);
}

function cohortCell(value, total, rate, label) {
  const tone = rate >= 40 ? "good" : rate >= 15 ? "watch" : "risk";
  return `<span class="cohort-cell tone-${tone} tooltip-target" data-tooltip="${escapeHtml(`${label}: ${formatInteger(value)} retained of ${formatInteger(total)} users (${formatPercent(rate)}).`)}">${escapeHtml(formatPercent(rate))}</span>`;
}

function renderSupplyPanel(users, lists) {
  const creators = users.filter((user) => user.listsCreated > 0);
  const totalLists = users.reduce((sum, user) => sum + user.listsCreated, 0);
  const topCreator = [...creators].sort((left, right) => right.listsCreated - left.listsCreated)[0];
  const publicLists = lists.filter((list) => list.privacy === "public").length;
  const privateLists = lists.filter((list) => list.privacy === "private").length;
  const unlistedLists = lists.filter((list) => list.privacy === "unlisted").length;
  const heldCards = lists.reduce((sum, list) => sum + list.heldCardsCount, 0);

  elements.supplyPanel.innerHTML = [
    statBlock("Creator concentration", topCreator ? `${topCreator.username} owns ${formatPercent(ratioAsPercent(topCreator.listsCreated, totalLists))} of visible supply` : "No creators", "Top creator dependency from visible users."),
    distributionBlock("Privacy mix", [["Public", publicLists], ["Unlisted", unlistedLists], ["Private", privateLists]], lists.length),
    statBlock("Moderation pressure", `${formatInteger(heldCards)} held cards`, `Watch threshold: ${formatInteger(state.payload.metadata.backlogWarningThreshold)}.`),
    distributionBlock("User role mix", [["Creator + player", users.filter((u) => u.role === "creator_player").length], ["Creator", users.filter((u) => u.role === "creator").length], ["Player", users.filter((u) => u.role === "player").length], ["No activity", users.filter((u) => u.role === "observer").length]], users.length),
  ].join("");
}

function renderWatchlist(items) {
  if (items.length === 0) {
    elements.watchlistPanel.innerHTML = elements.emptyTemplate.innerHTML;
    return;
  }

  elements.watchlistPanel.innerHTML = items.slice(0, 18).map((item) => `
    <button class="watch-item severity-${escapeHtml(item.severity)}" type="button" data-entity-id="${escapeHtml(item.entityId)}" data-entity-type="${escapeHtml(resolveWatchEntityType(item))}">
      <span>${escapeHtml(item.title)}</span>
      <strong>${escapeHtml(item.subject)}</strong>
      <small>${escapeHtml(item.detail)}</small>
    </button>
  `).join("");

  elements.watchlistPanel.querySelectorAll(".watch-item").forEach((button) => {
    button.addEventListener("click", () => {
      state.selected = { type: button.dataset.entityType, id: button.dataset.entityId };
      renderDashboard();
    });
  });
}

function getWatchlist(users, lists) {
  const visibleUserIds = new Set(users.map((user) => user.id));
  const visibleListIds = new Set(lists.map((list) => list.id));
  return state.payload.watchlist.filter((item) => {
    if (item.type.includes("user")) return visibleUserIds.has(item.entityId);
    if (item.type.includes("list")) return visibleListIds.has(item.entityId);
    return true;
  });
}

function resolveWatchEntityType(item) {
  if (item.type.includes("user")) return "user";
  if (item.type.includes("list")) return "list";
  return "system";
}

function renderUsersTable(users) {
  elements.userTableTitle.textContent = `${formatInteger(users.length)} users`;
  const rows = users.slice(0, MAX_RENDERED_TABLE_ROWS);
  if (rows.length === 0) {
    elements.userTableBody.innerHTML = `<tr><td colspan="8">${elements.emptyTemplate.innerHTML}</td></tr>`;
    return;
  }

  elements.userTableBody.innerHTML = rows.map((user) => `
    <tr class="${state.selected?.type === "user" && state.selected.id === user.id ? "selected-row" : ""}" data-user-id="${escapeHtml(user.id)}">
      <td><strong>${escapeHtml(user.username)}</strong><div class="tiny">${escapeHtml(user.accountType)} | ${escapeHtml(formatRole(user.role))}</div><div class="mono">${escapeHtml(user.id)}</div></td>
      <td>${escapeHtml(formatDateTime(user.lastActivityAt))}</td>
      <td>${escapeHtml(formatInteger(user.activeDays))}</td>
      <td>${escapeHtml(formatInteger(getUserPlaysInRange(user)))}<div class="tiny">${escapeHtml(formatInteger(user.listsPlayed))} lifetime</div></td>
      <td>${escapeHtml(formatInteger(user.listsCreated))}</td>
      <td>${escapeHtml(formatInteger(user.cardsCreated))}</td>
      <td>${escapeHtml(formatPercent(user.smashRate))}</td>
      <td><button class="pin-button" data-pin-type="user" data-pin-id="${escapeHtml(user.id)}" type="button">${isPinned("user", user.id) ? "Pinned" : "Pin"}</button></td>
    </tr>
  `).join("");

  elements.userTableBody.querySelectorAll("tr[data-user-id]").forEach((row) => {
    row.addEventListener("click", (event) => {
      if (event.target.closest(".pin-button")) return;
      state.selected = { type: "user", id: row.dataset.userId };
      renderDashboard();
    });
  });
  bindPinButtons(elements.userTableBody);
}

function renderListsTable(lists) {
  const rows = lists.slice(0, MAX_RENDERED_TABLE_ROWS);
  if (lists.length === 0) {
    elements.listTableBody.innerHTML = `<tr><td colspan="10">${elements.emptyTemplate.innerHTML}</td></tr>`;
    return;
  }

  elements.listTableBody.innerHTML = rows.map((list) => `
    <tr class="${state.selected?.type === "list" && state.selected.id === list.id ? "selected-row" : ""}" data-list-id="${escapeHtml(list.id)}">
      <td>
        <div class="list-cell">
          ${listThumbnail(list)}
          <div><strong>${escapeHtml(list.name)}</strong><div class="mono">${escapeHtml(list.id)}</div></div>
        </div>
      </td>
      <td>${escapeHtml(list.creatorName)}<div class="tiny">${escapeHtml(list.creatorType)}</div></td>
      <td><div class="chip-row">${chip(list.privacy)}${chip(formatVerification(list.verification), list.verification === "verified" ? "good" : "watch")}</div></td>
      <td>${escapeHtml(formatInteger(list.cardsCount))}</td>
      <td>${escapeHtml(formatInteger(getListPlayersInRange(list)))}</td>
      <td>${escapeHtml(formatInteger(list.playersCount))}</td>
      <td>${escapeHtml(formatPercent(list.smashRate))}</td>
      <td>${escapeHtml(formatPercent(list.completionRate))}</td>
      <td>${escapeHtml(formatDateTime(list.lastActivityAt))}</td>
      <td><button class="pin-button" data-pin-type="list" data-pin-id="${escapeHtml(list.id)}" type="button">${isPinned("list", list.id) ? "Pinned" : "Pin"}</button></td>
    </tr>
  `).join("");

  elements.listTableBody.querySelectorAll("tr[data-list-id]").forEach((row) => {
    row.addEventListener("click", (event) => {
      if (event.target.closest(".pin-button")) return;
      state.selected = { type: "list", id: row.dataset.listId };
      renderDashboard();
    });
  });
  bindPinButtons(elements.listTableBody);
}

function renderDetail(entity) {
  if (!entity) {
    elements.selectedTitle.textContent = "Select a user or list";
    elements.detailPanel.innerHTML = elements.emptyTemplate.innerHTML;
    return;
  }

  if (entity.type === "list") {
    renderListDetail(entity.item);
    return;
  }

  renderUserDetail(entity.item);
}

function renderUserDetail(user) {
  const details = state.payload.userDetails;
  const createdLists = (details.createdLists[user.id] ?? []).slice(0, 8);
  const playedLists = (details.playedLists[user.id] ?? []).slice(0, 8);
  const timeline = (details.timeline[user.id] ?? []).slice(0, 12);
  elements.selectedTitle.textContent = user.username;
  elements.detailPanel.innerHTML = `
    <div class="detail-grid">
      ${detailMetric("Role", formatRole(user.role))}
      ${detailMetric("Decks played", formatInteger(user.listsPlayed))}
      ${detailMetric("Active days", formatInteger(user.activeDays))}
      ${detailMetric("Smash rate", formatPercent(user.smashRate))}
    </div>
    ${statBlock("Account", `${user.accountType} | ${user.language ?? "unknown"}`, `Created ${formatDateTime(user.createdAt)}. Latest event ${formatDateTime(user.lastActivityAt)}.`)}
    ${detailList("Created lists", createdLists, (list) => `${list.name} | ${list.privacy} | ${formatInteger(list.cardsCount)} cards`)}
    ${detailList("Played lists", playedLists, (list) => `${list.name} | last played ${formatDateTime(list.lastVoteAt ?? list.createdAt)}`)}
    ${detailList("Timeline", timeline, (item) => `${item.label} | ${formatDateTime(item.occurredAt)}`)}
  `;
}

function renderListDetail(list) {
  const listCards = state.payload.listCards?.[list.id] ?? [];
  elements.selectedTitle.textContent = list.name;
  elements.detailPanel.innerHTML = `
    <div class="list-hero">
      ${listThumbnail(list)}
      <div>
        <strong>${escapeHtml(list.name)}</strong>
        <span>${escapeHtml(list.creatorName)} | ${escapeHtml(formatInteger(getListPlayersInRange(list)))} unique players ${escapeHtml(getRangeLabel())}</span>
      </div>
    </div>
    <div class="detail-grid">
      ${detailMetric("Players", formatInteger(list.playersCount))}
      ${detailMetric("Range players", formatInteger(getListPlayersInRange(list)))}
      ${detailMetric("Cards", formatInteger(list.cardsCount))}
      ${detailMetric("Smash rate", formatPercent(list.smashRate))}
      ${detailMetric("Completion", formatPercent(list.completionRate))}
      ${detailMetric("Held cards", formatInteger(list.heldCardsCount))}
    </div>
    ${statBlock("Creator", list.creatorName, `${list.creatorType} creator. Last activity ${formatDateTime(list.lastActivityAt)}.`)}
    ${statBlock("Content", `${formatInteger(list.cardsCount)} cards`, `${formatInteger(list.verifiedCardsCount)} verified, ${formatInteger(list.heldCardsCount)} held.`)}
    ${statBlock("Audience signal", `${formatInteger(list.playersCount)} unique players`, `${formatPercent(list.smashRate)} smash rate across completed card decisions.`)}
    ${renderCardPreviewGrid(listCards)}
  `;
}

function renderPins() {
  if (state.pins.length === 0) {
    elements.pinsPanel.innerHTML = elements.emptyTemplate.innerHTML;
    return;
  }

  elements.pinsPanel.innerHTML = state.pins.map((pin) => {
    const entity = pin.type === "user"
      ? state.payload.users.find((user) => user.id === pin.id)
      : state.payload.lists.find((list) => list.id === pin.id);
    const label = entity?.username ?? entity?.name ?? pin.id;
    return `
      <article class="pin-card">
        <div><strong>${escapeHtml(label)}</strong><span>${escapeHtml(pin.type)}</span></div>
        <textarea data-note-type="${escapeHtml(pin.type)}" data-note-id="${escapeHtml(pin.id)}" placeholder="Local note">${escapeHtml(pin.note ?? "")}</textarea>
        <button class="small-button" data-select-type="${escapeHtml(pin.type)}" data-select-id="${escapeHtml(pin.id)}" type="button">Open</button>
      </article>
    `;
  }).join("");

  elements.pinsPanel.querySelectorAll("textarea").forEach((textarea) => {
    textarea.addEventListener("input", () => {
      const pin = state.pins.find((candidate) => candidate.type === textarea.dataset.noteType && candidate.id === textarea.dataset.noteId);
      if (pin) {
        pin.note = textarea.value;
        persistPins();
      }
    });
  });
  elements.pinsPanel.querySelectorAll("[data-select-type]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selected = { type: button.dataset.selectType, id: button.dataset.selectId };
      renderDashboard();
    });
  });
}

function getSelectedEntity(users, lists) {
  if (!state.selected) return null;
  if (state.selected.type === "user") {
    const item = state.payload.users.find((user) => user.id === state.selected.id) ?? users[0];
    return item ? { type: "user", item } : null;
  }
  if (state.selected.type === "list") {
    const item = state.payload.lists.find((list) => list.id === state.selected.id) ?? lists[0];
    return item ? { type: "list", item } : null;
  }
  return null;
}

function getVisibleUsers() {
  const now = Date.now();
  return state.payload.users
    .map((user) => ({ ...user, playsInRange: getUserPlaysInRange(user), pinned: isPinned("user", user.id) ? 1 : 0 }))
    .filter((user) => {
      if (state.filters.account !== "all" && user.accountType !== state.filters.account) return false;
      if (state.filters.role !== "all" && user.role !== state.filters.role) return false;
      if (state.filters.minVotes > 0 && getUserPlaysInRange(user) < state.filters.minVotes) return false;
      if (state.filters.minLists > 0 && user.listsCreated < state.filters.minLists) return false;
      if (state.filters.activity === "active" && !isActiveInRange(user)) return false;
      if (state.filters.activity === "returning" && user.activeDays < 2) return false;
      if (state.filters.activity === "dormant" && !isDormantUser(user, now)) return false;
      if (state.filters.activity === "new_idle" && !isNewIdleUser(user, now)) return false;
      if (!state.filters.search) return true;
      return [user.username, user.email, user.id, user.accountType, user.role].filter(Boolean).join(" ").toLowerCase().includes(state.filters.search);
    })
    .sort((left, right) => compareRows(left, right, state.tableSorts.users));
}

function getVisibleLists() {
  return state.payload.lists
    .map((list) => ({ ...list, playsInRange: getListPlayersInRange(list), pinned: isPinned("list", list.id) ? 1 : 0 }))
    .sort((left, right) => compareRows(left, right, state.tableSorts.lists));
}

function compareRows(left, right, sort) {
  const direction = sort.direction === "desc" ? -1 : 1;
  const leftValue = left[sort.field];
  const rightValue = right[sort.field];

  if (isDateLike(leftValue) || isDateLike(rightValue)) {
    return (new Date(leftValue ?? 0).getTime() - new Date(rightValue ?? 0).getTime()) * direction;
  }

  if (typeof leftValue === "string" || typeof rightValue === "string") {
    return String(leftValue ?? "").localeCompare(String(rightValue ?? "")) * direction;
  }

  return (Number(leftValue ?? 0) - Number(rightValue ?? 0)) * direction;
}

function isDateLike(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function getDailyRowsInRange() {
  if (state.range === RANGE_ALL) return state.payload.trends?.dailyActivity ?? state.payload.dailyActivity;
  return (state.payload.trends?.dailyActivity ?? state.payload.dailyActivity).slice(-Number(state.range));
}

function getRangeConfig() {
  return RANGE_CONFIGS[state.range] ?? RANGE_CONFIGS[DEFAULT_RANGE];
}

function getUserPlaysInRange(user) {
  return Number(user[getRangeConfig().userPlaysKey] ?? 0);
}

function getUserEventsInRange(user) {
  return Number(user[getRangeConfig().userEventsKey] ?? 0);
}

function getListVotesInRange(list) {
  return Number(list[getRangeConfig().listVotesKey] ?? 0);
}

function getListPlayersInRange(list) {
  return Number(list[getRangeConfig().listPlayersKey] ?? 0);
}

function getUserListsCreatedInRange(user) {
  return Number(user[getRangeConfig().userListsCreatedKey] ?? 0);
}

function getOverviewDeckPlaysInRange() {
  return Number(state.payload.overview[getRangeConfig().overviewPlaysKey] ?? 0);
}

function getModerationBacklogInRange(lists) {
  if (state.range !== RANGE_ALL) {
    return Number(state.payload.overview[getRangeConfig().backlogKey] ?? 0);
  }

  return lists.reduce((sum, list) => sum + list.heldCardsCount, 0);
}

function isCreatorPlayerInRange(user) {
  return getUserListsCreatedInRange(user) > 0 && getUserPlaysInRange(user) > 0;
}

function getRangeLabel() {
  return getRangeConfig().label;
}

function isActiveInRange(user) {
  return getUserEventsInRange(user) > 0;
}

function isDormantUser(user, now = Date.now()) {
  return now - new Date(user.lastActivityAt).getTime() > state.payload.metadata.dormantDays * 24 * 60 * 60 * 1000;
}

function isNewIdleUser(user, now = Date.now()) {
  const recent = now - new Date(user.createdAt).getTime() <= state.payload.metadata.newUserDays * 24 * 60 * 60 * 1000;
  return recent && user.listsCreated === 0 && user.reviewsCreated === 0 && user.votesCast === 0;
}

function resetFilters() {
  state.range = DEFAULT_RANGE;
  state.compare = true;
  state.tableSorts = {
    users: { field: DEFAULT_USER_SORT_FIELD, direction: DEFAULT_SORT_DIRECTION },
    lists: { field: DEFAULT_LIST_SORT_FIELD, direction: DEFAULT_SORT_DIRECTION },
  };
  state.filters = { search: "", account: "all", role: "all", activity: "all", minVotes: 0, minLists: 0 };
  elements.rangeSelect.value = DEFAULT_RANGE;
  elements.compareToggle.checked = true;
  elements.userSearch.value = "";
  elements.accountFilter.value = "all";
  elements.roleFilter.value = "all";
  elements.activityFilter.value = "all";
  elements.minVotes.value = "0";
  elements.minLists.value = "0";
  renderDashboard();
}

function saveCurrentPreset() {
  const name = window.prompt("Preset name");
  if (!name) return;
  const preset = { id: crypto.randomUUID(), name, range: state.range, compare: state.compare, filters: { ...state.filters } };
  state.presets = [...state.presets.filter((item) => item.name !== name), preset];
  localStorage.setItem(LOCAL_STORAGE_KEYS.presets, JSON.stringify(state.presets));
  renderPresetOptions();
  elements.presetSelect.value = preset.id;
}

function renderPresetOptions() {
  elements.presetSelect.innerHTML = `<option value="">Choose preset</option>${state.presets.map((preset) => `<option value="${escapeHtml(preset.id)}">${escapeHtml(preset.name)}</option>`).join("")}`;
}

function applySelectedPreset() {
  const preset = state.presets.find((candidate) => candidate.id === elements.presetSelect.value);
  if (!preset) return;
  state.range = preset.range;
  state.compare = preset.compare;
  state.filters = { ...state.filters, ...preset.filters };
  elements.rangeSelect.value = state.range;
  elements.compareToggle.checked = state.compare;
  elements.userSearch.value = state.filters.search;
  elements.accountFilter.value = state.filters.account;
  elements.roleFilter.value = state.filters.role;
  elements.activityFilter.value = state.filters.activity;
  elements.minVotes.value = String(state.filters.minVotes);
  elements.minLists.value = String(state.filters.minLists);
  renderDashboard();
}

function bindPinButtons(root) {
  root.querySelectorAll(".pin-button").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      togglePin(button.dataset.pinType, button.dataset.pinId);
      renderDashboard();
    });
  });
}

function togglePin(type, id) {
  const existingIndex = state.pins.findIndex((pin) => pin.type === type && pin.id === id);
  if (existingIndex >= 0) {
    state.pins.splice(existingIndex, 1);
  } else {
    state.pins.push({ type, id, note: "" });
  }
  persistPins();
}

function isPinned(type, id) {
  return state.pins.some((pin) => pin.type === type && pin.id === id);
}

function persistPins() {
  localStorage.setItem(LOCAL_STORAGE_KEYS.pins, JSON.stringify(state.pins));
}

function exportVisibleBundle() {
  exportUsersCsv();
  exportListsCsv();
}

function exportUsersCsv() {
  const header = ["id", "username", "account_type", "role", "active_days", "last_activity_at", "decks_played_in_range", "decks_played_all_time", "lists_created", "cards_created", "smash_rate"];
  const rows = getVisibleUsers().map((user) => [user.id, user.username, user.accountType, user.role, user.activeDays, user.lastActivityAt, getUserPlaysInRange(user), user.listsPlayed, user.listsCreated, user.cardsCreated, user.smashRate]);
  downloadCsv(`smashmaker-users-${state.range}.csv`, header, rows);
}

function exportListsCsv() {
  const header = ["id", "name", "creator_name", "privacy", "verification", "unique_players_in_range", "unique_players_all_time", "reviews_count", "cards_count", "held_cards_count", "completion_rate", "last_activity_at"];
  const rows = getVisibleLists().map((list) => [list.id, list.name, list.creatorName, list.privacy, list.verification, getListPlayersInRange(list), list.playersCount, list.reviewsCount, list.cardsCount, list.heldCardsCount, list.completionRate, list.lastActivityAt]);
  downloadCsv(`smashmaker-lists-${state.range}.csv`, header, rows);
}

function exportWatchlistCsv() {
  const header = ["type", "severity", "title", "subject", "detail", "entity_id"];
  const rows = getWatchlist(getVisibleUsers(), getVisibleLists()).map((item) => [item.type, item.severity, item.title, item.subject, item.detail, item.entityId]);
  downloadCsv(`smashmaker-watchlist-${state.range}.csv`, header, rows);
}

function downloadCsv(filename, header, rows) {
  const csv = [header.join(","), ...rows.map((row) => row.map(csvCell).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function csvCell(value) {
  const stringValue = String(value ?? "");
  return /[",\n]/.test(stringValue) ? `"${stringValue.replaceAll('"', '""')}"` : stringValue;
}

function statBlock(title, value, detail) {
  return `<div class="stack-item"><h3>${escapeHtml(title)}</h3><strong>${escapeHtml(value)}</strong><p>${escapeHtml(detail)}</p></div>`;
}

function distributionBlock(title, rows, total) {
  return `<div class="stack-item"><h3>${escapeHtml(title)}</h3>${rows.map(([label, value]) => bar(label, ratioAsPercent(value, total), `${formatInteger(value)} items`)).join("")}</div>`;
}

function bar(label, percent, detail) {
  return `<div class="bar-row"><div class="bar-label"><span>${escapeHtml(label)}</span><span>${escapeHtml(detail)} | ${escapeHtml(formatPercent(percent))}</span></div><div class="bar-track"><div class="bar-fill" style="width:${Math.min(Math.max(percent, 0), 100)}%"></div></div></div>`;
}

function detailMetric(label, value) {
  return `<div class="detail-metric"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`;
}

function detailList(title, rows, formatter) {
  const body = rows.length === 0 ? `<div class="empty-state compact">No rows.</div>` : rows.map((row) => `<div class="compact-row"><span>${escapeHtml(formatter(row))}</span></div>`).join("");
  return `<div class="stack-item"><h3>${escapeHtml(title)}</h3><div class="scroll-list">${body}</div></div>`;
}

function listThumbnail(list) {
  if (list.thumbnail) {
    return `<img class="list-thumb" src="${escapeHtml(list.thumbnail)}" alt="" loading="lazy" />`;
  }

  return `<div class="list-thumb list-thumb-fallback">${escapeHtml(getInitials(list.name))}</div>`;
}

function renderCardPreviewGrid(cards) {
  const body = cards.length === 0
    ? `<div class="empty-state compact">No cards available for this list.</div>`
    : `<div class="card-preview-grid">${cards.map((card) => `
        <article class="card-preview">
          <img src="${escapeHtml(card.imageUrl)}" alt="" loading="lazy" />
          <strong>${escapeHtml(card.name)}</strong>
          <span>${escapeHtml(formatVerification(card.verification))}</span>
        </article>
      `).join("")}</div>`;

  return `<div class="stack-item"><h3>Cards</h3>${body}</div>`;
}

function getInitials(value) {
  return String(value ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "?";
}

function renderGrid(maxValue, innerWidth, innerHeight) {
  const parts = [];
  for (let index = 0; index <= 4; index += 1) {
    const value = (maxValue / 4) * index;
    const y = CHART_PADDING.top + innerHeight - (value / maxValue) * innerHeight;
    parts.push(`<line x1="${CHART_PADDING.left}" x2="${CHART_PADDING.left + innerWidth}" y1="${round(y)}" y2="${round(y)}" stroke="${COLORS.grid}" stroke-width="1"></line>`);
    parts.push(`<text x="${CHART_PADDING.left - 10}" y="${round(y + 4)}" fill="${COLORS.neutral}" font-size="11" text-anchor="end">${escapeHtml(formatIntegerOrDecimal(value))}</text>`);
  }
  return parts.join("");
}

function bindTooltipTargets(root) {
  root.querySelectorAll(".tooltip-target").forEach((target) => {
    target.addEventListener("mouseenter", showTooltip);
    target.addEventListener("mousemove", moveTooltip);
    target.addEventListener("mouseleave", hideTooltip);
  });
}

function showTooltip(event) {
  elements.tooltip.textContent = event.currentTarget.dataset.tooltip ?? "";
  elements.tooltip.hidden = false;
  moveTooltip(event);
}

function moveTooltip(event) {
  elements.tooltip.style.left = `${event.clientX + 14}px`;
  elements.tooltip.style.top = `${event.clientY + 14}px`;
}

function hideTooltip() {
  elements.tooltip.hidden = true;
}

function chip(label, tone = "neutral") {
  return `<span class="chip chip-${escapeHtml(tone)}">${escapeHtml(label)}</span>`;
}

function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}

function parseNonNegativeInteger(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function ratioAsPercent(value, total) {
  return total === 0 ? 0 : Math.round((value / total) * 1000) / 10;
}

function round(value) {
  return Math.round(value * 10) / 10;
}

function formatInteger(value) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(value || 0));
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(Number(value || 0));
}

function formatIntegerOrDecimal(value) {
  return Number(value) >= 10 ? formatInteger(value) : formatNumber(value);
}

function formatPercent(value) {
  return `${formatNumber(value)}%`;
}

function formatDateTime(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

function formatShortDate(value) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(value));
}

function formatWeek(value) {
  return `Week of ${formatShortDate(value)}`;
}

function formatRole(role) {
  return ({ creator_player: "Creator + player", creator: "Creator", player: "Player", observer: "No activity yet" })[role] ?? role;
}

function formatVerification(value) {
  if (value === "under_verification") return "Under verification";
  if (value === "not_checked") return "Not checked";
  return "Verified";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
