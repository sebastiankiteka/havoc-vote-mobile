(() => {
  const STORAGE_KEY = "havoc-mobile-v1";
  const MONTHLY_GOAL = 145;
  const DAY_GOAL = 29;
  const MONTHLY_TOKEN_REWARD = 1500;
  const LEVEL_UP_COINS = 200;
  const REMIND_LEAD_MS = 60 * 1000;

  const SITES = [
    { id: "1", name: "Minecraft MP", url: "https://havoc.games/vote1", waitHours: 1 },
    { id: "2", name: "Minecraft Buzz", url: "https://havoc.games/vote2", waitHours: 24 },
    { id: "3", name: "Minecraft Servers", url: "https://havoc.games/vote3", waitHours: 24 },
    { id: "4", name: "Pocket Servers", url: "https://havoc.games/vote4", waitHours: 24 },
    { id: "5", name: "Server List", url: "https://havoc.games/vote5", waitHours: 24 },
  ];

  const MILESTONES = [
    [5, "Rare Crate"],
    [25, "Godly Crate"],
    [40, "Legendary Crate"],
    [75, "Epic Supply Drop"],
    [115, "Legendary Supply Drop"],
    [125, "Base Boost"],
    [145, "1,500 Tokens"],
  ];

  const $ = (id) => document.getElementById(id);

  function monthKey(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function defaultData() {
    return {
      username: "",
      monthKey: monthKey(),
      monthVotes: 0,
      coins: 0,
      levelUpGrants: 0,
      monthTokensClaimed: false,
      coinLedger: [],
      history: [],
      readyAt: Object.fromEntries(SITES.map((s) => [s.id, null])),
      rewardsExpanded: false,
      notified: {},
      exportedAt: null,
      lastImportAt: null,
    };
  }

  function formatWhen(iso) {
    if (!iso) return null;
    const when = new Date(iso);
    if (Number.isNaN(+when)) return null;
    return when.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function daysInMonth(d = new Date()) {
    return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  }

  function historyDailyPace(now = new Date()) {
    const key = monthKey(now);
    const byDay = new Map();
    for (const item of state.history || []) {
      const at = item?.at ? new Date(item.at) : null;
      if (!at || Number.isNaN(+at) || monthKey(at) !== key) continue;
      const day = localISODate(at);
      const row = byDay.get(day) || { total: 0, site1: 0 };
      row.total += 1;
      if (String(item.site) === "1") row.site1 += 1;
      byDay.set(day, row);
    }
    if (!byDay.size) {
      return { activeDays: 0, avgTotal: SITES.length, maxTotal: SITES.length, avgSite1: 1, maxSite1: 1 };
    }
    const totals = [...byDay.values()].map((r) => r.total);
    const site1s = [...byDay.values()].map((r) => r.site1);
    return {
      activeDays: byDay.size,
      avgTotal: totals.reduce((a, b) => a + b, 0) / totals.length,
      maxTotal: Math.max(...totals),
      avgSite1: site1s.reduce((a, b) => a + b, 0) / site1s.length,
      maxSite1: Math.max(...site1s),
    };
  }

  function voteCapacity(now = new Date()) {
    const votes = Number(state.monthVotes) || 0;
    const dim = daysInMonth(now);
    const daysLeft = Math.max(0, dim - now.getDate() + 1);
    const pace = historyDailyPace(now);
    const avg = pace.activeDays ? pace.avgTotal : SITES.length;
    const best = pace.activeDays ? pace.maxTotal : SITES.length + 1;
    const stretchDaily = Math.min(Math.max(best, SITES.length), 10);
    const steadyDaily = SITES.length;
    const yourAdd = Math.round(avg * daysLeft);
    const steadyAdd = Math.round(steadyDaily * daysLeft);
    const stretchAdd = Math.round(stretchDaily * daysLeft);
    const yourProj = votes + yourAdd;
    const steadyProj = votes + steadyAdd;
    const stretchProj = votes + stretchAdd;
    return {
      votes,
      daysLeft,
      activeDays: pace.activeDays,
      avgDaily: Math.round(avg * 10) / 10,
      maxDaily: best,
      site1Avg: Math.round(pace.avgSite1 * 10) / 10,
      stretchDaily,
      yourAdd,
      yourProj,
      steadyProj,
      stretchProj,
      goalOkPace: yourProj >= MONTHLY_GOAL,
      goalOkSteady: steadyProj >= MONTHLY_GOAL,
      goalOkStretch: stretchProj >= MONTHLY_GOAL,
    };
  }

  function pick(obj, camel, snake, fallback) {
    if (obj && obj[camel] !== undefined && obj[camel] !== null) return obj[camel];
    if (obj && obj[snake] !== undefined && obj[snake] !== null) return obj[snake];
    return fallback;
  }

  function normalizeImport(raw) {
    const base = defaultData();
    if (!raw || typeof raw !== "object") return base;

    const readySrc = pick(raw, "readyAt", "ready_at", {}) || {};
    const readyAt = Object.fromEntries(
      SITES.map((s) => {
        const value = readySrc[s.id];
        if (value == null || value === "") return [s.id, null];
        const when = new Date(value);
        return [s.id, Number.isNaN(+when) ? null : when.toISOString()];
      })
    );

    const historySrc = pick(raw, "history", "history", []) || [];
    const history = (Array.isArray(historySrc) ? historySrc : [])
      .filter((item) => item && typeof item === "object")
      .map((item) => ({
        site: String(item.site ?? ""),
        at: item.at ? new Date(item.at).toISOString() : null,
        source: item.source || "import",
      }))
      .filter((item) => item.site && item.at && !Number.isNaN(+new Date(item.at)));

    const ledgerSrc = pick(raw, "coinLedger", "coin_ledger", []) || [];
    const coinLedger = (Array.isArray(ledgerSrc) ? ledgerSrc : [])
      .filter((item) => item && typeof item === "object")
      .map((item) => ({
        at: item.at || null,
        delta: item.delta,
        before: item.before,
        balance: item.balance,
        reason: item.reason,
        kind: item.kind,
      }));

    const data = {
      ...base,
      username: String(pick(raw, "username", "username", base.username) || ""),
      monthKey: String(pick(raw, "monthKey", "month_key", base.monthKey) || base.monthKey),
      monthVotes: Number(pick(raw, "monthVotes", "month_votes", base.monthVotes)) || 0,
      coins: Number(pick(raw, "coins", "coins", base.coins)) || 0,
      levelUpGrants: Number(pick(raw, "levelUpGrants", "level_up_grants", base.levelUpGrants)) || 0,
      monthTokensClaimed: Boolean(
        pick(raw, "monthTokensClaimed", "month_tokens_claimed", base.monthTokensClaimed)
      ),
      coinLedger,
      history,
      readyAt,
      rewardsExpanded: false,
      notified: {},
      source: raw.source || "import",
      exportedAt: raw.exportedAt || null,
      lastImportAt: raw.lastImportAt || null,
    };
    ensureMonth(data);
    return data;
  }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      return normalizeImport(raw || {});
    } catch {
      return defaultData();
    }
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function ensureMonth(data) {
    const key = monthKey();
    if (data.monthKey !== key) {
      data.monthKey = key;
      data.monthVotes = 0;
      data.history = [];
      data.monthTokensClaimed = false;
    } else {
      data.history = (data.history || []).filter((item) => {
        const at = item?.at ? new Date(item.at) : null;
        return at && !Number.isNaN(+at) && monthKey(at) === key;
      });
    }
  }

  let state = load();
  let remindTimer = null;

  function setStatus(text) {
    $("status").textContent = text || "";
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    }
  }

  function siteReady(id, at = new Date()) {
    const stamped = state.readyAt?.[id];
    if (!stamped) return true;
    const when = new Date(stamped);
    return Number.isNaN(+when) || when <= at;
  }

  function formatWait(ms) {
    if (ms <= 0) return "now";
    const totalMin = Math.ceil(ms / 60000);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h && m) return `${h}h ${m}m`;
    if (h) return `${h}h`;
    return `${m}m`;
  }

  function localISODate(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function votedDates() {
    const key = monthKey();
    const set = new Set();
    for (const item of state.history || []) {
      const at = item?.at ? new Date(item.at) : null;
      if (!at || Number.isNaN(+at) || monthKey(at) !== key) continue;
      set.add(localISODate(at));
    }
    return set;
  }

  function dayStats(now = new Date()) {
    const voted = votedDates();
    const elapsed = now.getDate();
    let missed = 0;
    for (let day = 1; day <= elapsed; day += 1) {
      const iso = localISODate(new Date(now.getFullYear(), now.getMonth(), day));
      if (!voted.has(iso)) missed += 1;
    }
    return { votedDays: voted.size, missed, elapsed };
  }

  function rewardsFromVotes() {
    const votes = Number(state.monthVotes) || 0;
    return MILESTONES.map(([threshold, name]) => {
      if (votes >= threshold) {
        return { votes: threshold, name, status: "claimed", remaining: null };
      }
      return { votes: threshold, name, status: "pending", remaining: threshold - votes };
    });
  }

  function nextTarget(rewards) {
    const votes = Number(state.monthVotes) || 0;
    let prev = 0;
    for (const item of rewards) {
      if (item.status === "claimed" || votes >= item.votes) {
        prev = item.votes;
        continue;
      }
      return { item, prev };
    }
    return { item: null, prev };
  }

  function adjustCoins(delta, reason, kind = "adjust") {
    const before = Math.max(0, Number(state.coins) || 0);
    const balance = Math.max(0, before + delta);
    state.coins = balance;
    state.coinLedger = [
      ...(state.coinLedger || []),
      { at: new Date().toISOString(), delta, before, balance, reason, kind },
    ].slice(-40);
  }

  function undoCoin() {
    const ledger = state.coinLedger || [];
    if (!ledger.length) {
      setStatus("Coin ledger empty.");
      return;
    }
    const last = ledger.pop();
    state.coinLedger = ledger;
    state.coins = Math.max(0, Number(last.before) || 0);
    if (last.kind === "level_up") {
      state.levelUpGrants = Math.max(0, (Number(state.levelUpGrants) || 0) - 1);
    }
    if (last.kind === "month_tokens") state.monthTokensClaimed = false;
    save();
    render();
    setStatus(`Undid ${last.reason} → ${state.coins} coins.`);
  }

  function markVoted(siteId) {
    const site = SITES.find((s) => s.id === siteId);
    if (!site) return;
    const waitMs = site.waitHours * 3600 * 1000;
    const ready = new Date(Date.now() + waitMs);
    state.readyAt[siteId] = ready.toISOString();
    state.history.push({ site: siteId, at: new Date().toISOString(), source: "mobile" });
    state.monthVotes = (Number(state.monthVotes) || 0) + 1;
    delete state.notified?.[siteId];
    save();
    render();
    scheduleReminders();
    setStatus(`Marked ${site.name} voted. Again in ${formatWait(waitMs)}.`);
  }

  function openSite(siteId) {
    const site = SITES.find((s) => s.id === siteId);
    if (!site) return;
    const name = (state.username || "").trim();
    if (name) copyText(name);
    window.open(site.url, "_blank", "noopener");
    setStatus(name ? `Opened ${site.name}. Name copied — paste, captcha, Vote.` : `Opened ${site.name}.`);
  }

  function renderSites() {
    const now = new Date();
    const root = $("sites");
    root.innerHTML = "";
    for (const site of SITES) {
      const ready = siteReady(site.id, now);
      const row = document.createElement("div");
      row.className = `site${ready ? " ready" : ""}`;
      const left = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = `${site.id}. ${site.name}`;
      const meta = document.createElement("div");
      meta.className = "meta";
      if (ready) {
        meta.textContent = "Available";
      } else {
        const when = new Date(state.readyAt[site.id]);
        meta.textContent = `Again in ${formatWait(when - now)}`;
      }
      left.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "site-actions";
      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "btn tiny";
      openBtn.textContent = "Open";
      openBtn.addEventListener("click", () => openSite(site.id));
      const votedBtn = document.createElement("button");
      votedBtn.type = "button";
      votedBtn.className = "btn tiny ghost";
      votedBtn.textContent = "I voted";
      votedBtn.addEventListener("click", () => markVoted(site.id));
      actions.append(openBtn, votedBtn);
      row.append(left, actions);
      root.append(row);
    }
  }

  function renderRewards() {
    const rewards = rewardsFromVotes();
    const votes = Number(state.monthVotes) || 0;
    const { item: target, prev } = nextTarget(rewards);
    const currentId = target?.votes;
    let visible = rewards;
    if (!state.rewardsExpanded) {
      const claimed = rewards.filter((r) => r.status === "claimed");
      const pending = rewards.filter((r) => r.status === "pending");
      visible = [];
      if (claimed.length) visible.push(claimed[claimed.length - 1]);
      visible.push(...pending.slice(0, 2));
    }

    const end = target ? target.votes : MONTHLY_GOAL;
    const start = prev || 0;
    const span = Math.max(1, end - start);
    const ratio = target ? Math.min(1, Math.max(0, (votes - start) / span)) : 1;
    $("rewardBar").style.width = `${Math.round(ratio * 100)}%`;
    $("toggleRewards").textContent = state.rewardsExpanded ? "Show less" : "Show all";

    const root = $("rewards");
    root.innerHTML = "";
    for (const item of visible) {
      const row = document.createElement("div");
      const isCurrent = item.votes === currentId;
      row.className = `reward${isCurrent ? " current" : ""}${item.status === "claimed" ? "" : item.remaining === 0 ? " ready" : ""}`;
      const n = document.createElement("span");
      n.className = "n";
      n.textContent = String(item.votes);
      const name = document.createElement("span");
      name.className = "name";
      name.textContent = item.name;
      const s = document.createElement("span");
      s.className = "s";
      if (item.status === "claimed") s.textContent = "Hit";
      else s.textContent = `${item.remaining} to go`;
      row.append(n, name, s);
      root.append(row);
    }
  }

  function nextUnlockText(now = new Date()) {
    const ready = SITES.filter((s) => siteReady(s.id, now));
    const parts = [];
    if (ready.length) {
      parts.push(`Vote now: ${ready[0].name}${ready.length > 1 ? ` +${ready.length - 1}` : ""}`);
    } else {
      let earliest = null;
      for (const site of SITES) {
        const stamped = state.readyAt[site.id] ? new Date(state.readyAt[site.id]) : null;
        if (!stamped || stamped <= now) continue;
        if (!earliest || stamped < earliest.at) earliest = { at: stamped, name: site.name };
      }
      parts.push(earliest ? `Next site: ${earliest.name} in ${formatWait(earliest.at - now)}` : "Next site: mark a vote");
    }
    const rewards = rewardsFromVotes();
    const { item: target } = nextTarget(rewards);
    if (target) parts.push(`Next crate: ${target.name} (${target.remaining} votes)`);
    else parts.push("Crates done this month");
    const votes = Number(state.monthVotes) || 0;
    if (state.monthTokensClaimed) parts.push(`Coins: +${LEVEL_UP_COINS} per level-up`);
    else if (votes >= MONTHLY_GOAL) parts.push(`Coins: +${MONTHLY_TOKEN_REWARD} ready`);
    else parts.push(`Coins: ${MONTHLY_GOAL - votes} votes to +${MONTHLY_TOKEN_REWARD}`);
    return parts.join(" · ");
  }

  function nextVoteText(now = new Date()) {
    const ready = SITES.filter((s) => siteReady(s.id, now));
    if (ready.length) return `Ready: ${ready.map((s) => s.name).join(", ")}`;
    let earliest = null;
    for (const site of SITES) {
      const stamped = state.readyAt[site.id] ? new Date(state.readyAt[site.id]) : null;
      if (!stamped || stamped <= now) continue;
      if (!earliest || stamped < earliest.at) earliest = { at: stamped, name: site.name };
    }
    return earliest ? `Next vote: ${earliest.name} in ${formatWait(earliest.at - now)}` : "Mark votes after you finish each site";
  }

  function render() {
    ensureMonth(state);
    $("username").value = state.username || "";
    $("monthVotes").value = String(Number(state.monthVotes) || 0);
    $("coins").value = String(Number(state.coins) || 0);
    const votes = Number(state.monthVotes) || 0;
    const { votedDays, missed, elapsed } = dayStats();
    const days = Math.min(DAY_GOAL, votedDays || Math.floor(votes / SITES.length));
    $("progress").textContent =
      `${votes}/${MONTHLY_GOAL} votes · ${days}/${DAY_GOAL} days · ${missed} missed (${elapsed} so far) · ${Number(state.coins) || 0} coins`;
    $("nextUnlock").textContent = nextUnlockText();
    $("nextVote").textContent = nextVoteText();

    const cap = voteCapacity();
    let goalBit = `145 short even at ~${cap.stretchDaily}/day`;
    if (cap.goalOkPace) goalBit = "145 on track at your pace";
    else if (cap.goalOkSteady) goalBit = "145 if you keep ~5/day";
    else if (cap.goalOkStretch) goalBit = "145 needs more busy days";
    $("capacity").textContent =
      `Vote math (real pace, not 24×MP): ~${cap.avgDaily}/day so far ` +
      `(MP ~${cap.site1Avg}, best day ${cap.maxDaily}) → ~${cap.yourProj} ` +
      `if you keep it ${cap.daysLeft}d. Steady 5/day → ~${cap.steadyProj}; ` +
      `busy ~${cap.stretchDaily}/day → ~${cap.stretchProj}. ${goalBit}.`;

    const exportLabel = formatWhen(state.exportedAt);
    const importLabel = formatWhen(state.lastImportAt);
    if (importLabel || exportLabel) {
      $("syncMeta").textContent = [
        exportLabel ? `Desktop export: ${exportLabel}` : null,
        importLabel ? `Last import on this phone: ${importLabel}` : null,
      ]
        .filter(Boolean)
        .join(" · ");
    } else {
      $("syncMeta").textContent = "No desktop sync imported yet.";
    }

    const grants = Number(state.levelUpGrants) || 0;
    let monthNote = `${MONTHLY_GOAL - votes} votes to 1,500`;
    if (state.monthTokensClaimed) monthNote = "month 1,500 claimed";
    else if (votes >= MONTHLY_GOAL) monthNote = "1,500 ready to add";
    $("coinNote").textContent = `${MONTHLY_TOKEN_REWARD}/mo · +${LEVEL_UP_COINS} level-up ×${grants} · ${monthNote}`;
    $("addMonth").disabled = state.monthTokensClaimed || votes < MONTHLY_GOAL;
    $("undoCoin").disabled = !(state.coinLedger || []).length;

    renderSites();
    renderRewards();
  }

  function scheduleReminders() {
    if (remindTimer) clearInterval(remindTimer);
    remindTimer = setInterval(() => {
      render();
      maybeNotify();
    }, 15000);
  }

  function maybeNotify() {
    if (Notification.permission !== "granted") return;
    const now = new Date();
    state.notified = state.notified || {};
    for (const site of SITES) {
      if (!siteReady(site.id, now)) continue;
      const readyAt = state.readyAt[site.id] ? new Date(state.readyAt[site.id]) : null;
      if (readyAt && now - readyAt > 6 * 3600 * 1000) continue;
      if (state.notified[site.id]) continue;
      state.notified[site.id] = new Date().toISOString();
      try {
        navigator.serviceWorker?.ready.then((reg) => {
          reg.showNotification("Havoc vote ready", {
            body: `${site.name} can be voted now.`,
            icon: "icon-192.png",
            tag: `havoc-${site.id}`,
          });
        }).catch(() => {
          new Notification("Havoc vote ready", { body: `${site.name} can be voted now.`, icon: "icon-192.png" });
        });
      } catch {
        /* ignore */
      }
    }
    save();
  }

  function wire() {
    $("username").addEventListener("change", () => {
      state.username = $("username").value.trim();
      save();
      setStatus(state.username ? `Name saved as ${state.username}.` : "Name cleared.");
    });
    $("monthVotes").addEventListener("change", () => {
      state.monthVotes = Math.max(0, parseInt($("monthVotes").value, 10) || 0);
      save();
      render();
    });
    $("coins").addEventListener("change", () => {
      const next = Math.max(0, parseInt($("coins").value, 10) || 0);
      const before = Number(state.coins) || 0;
      if (next !== before) {
        adjustCoins(next - before, `Manual set to ${next}`, "manual");
        save();
      }
      render();
    });
    $("copyName").addEventListener("click", async () => {
      const name = ($("username").value || state.username || "").trim();
      if (!name) {
        setStatus("Enter your Minecraft name first.");
        return;
      }
      state.username = name;
      save();
      setStatus((await copyText(name)) ? `Copied “${name}”.` : "Could not copy.");
    });
    $("copyVote").addEventListener("click", async () => {
      setStatus((await copyText("/vote")) ? "Copied “/vote”." : "Could not copy.");
    });
    $("openReady").addEventListener("click", () => {
      const ready = SITES.filter((s) => siteReady(s.id));
      if (!ready.length) {
        setStatus("No sites ready right now.");
        return;
      }
      const name = (state.username || "").trim();
      if (name) copyText(name);
      ready.forEach((site, index) => {
        setTimeout(() => window.open(site.url, "_blank", "noopener"), index * 350);
      });
      setStatus(`Opened ${ready.length} ready site(s).`);
    });
    $("addLevel").addEventListener("click", () => {
      state.levelUpGrants = (Number(state.levelUpGrants) || 0) + 1;
      adjustCoins(LEVEL_UP_COINS, `+${LEVEL_UP_COINS} level-up`, "level_up");
      save();
      render();
      setStatus(`Added ${LEVEL_UP_COINS} → ${state.coins} coins.`);
    });
    $("addMonth").addEventListener("click", () => {
      if (state.monthTokensClaimed || (Number(state.monthVotes) || 0) < MONTHLY_GOAL) return;
      state.monthTokensClaimed = true;
      adjustCoins(MONTHLY_TOKEN_REWARD, `+${MONTHLY_TOKEN_REWARD} month tokens`, "month_tokens");
      save();
      render();
      setStatus(`Added ${MONTHLY_TOKEN_REWARD} → ${state.coins} coins.`);
    });
    $("undoCoin").addEventListener("click", undoCoin);
    $("toggleRewards").addEventListener("click", () => {
      state.rewardsExpanded = !state.rewardsExpanded;
      save();
      render();
    });
    $("enableNotifs").addEventListener("click", async () => {
      if (!("Notification" in window)) {
        $("notifStatus").textContent = "This browser doesn’t support notifications.";
        return;
      }
      const perm = await Notification.requestPermission();
      $("notifStatus").textContent =
        perm === "granted"
          ? "Reminders on — you’ll get a ping when a site becomes available (page/PWA should stay installed)."
          : "Notifications blocked. You can still check the page manually.";
      if (perm === "granted") maybeNotify();
    });
    $("exportData").addEventListener("click", async () => {
      const payload = { ...state, exportedAt: new Date().toISOString(), source: state.source || "mobile" };
      const text = JSON.stringify(payload, null, 2);
      const filename = `havoc-mobile-${monthKey()}.json`;
      const file = new File([text], filename, { type: "application/json" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: "Havoc phone backup",
            text: "Havoc vote helper backup",
          });
          setStatus("Shared backup.");
          return;
        } catch (error) {
          if (error?.name === "AbortError") return;
        }
      }
      if (navigator.share) {
        try {
          await navigator.share({ title: "Havoc phone backup", text });
          setStatus("Shared backup text.");
          return;
        } catch (error) {
          if (error?.name === "AbortError") return;
        }
      }
      const blob = new Blob([text], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setStatus("Downloaded backup JSON.");
    });
    $("importData").addEventListener("change", async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        const exportedAt = parsed?.exportedAt || null;
        state = normalizeImport(parsed);
        state.lastImportAt = new Date().toISOString();
        if (exportedAt) state.exportedAt = exportedAt;
        save();
        render();
        scheduleReminders();
        const fromDesktop = parsed?.source === "desktop" || parsed?.ready_at || parsed?.month_key;
        setStatus(
          fromDesktop
            ? "Imported desktop sync. Timers + votes updated — keep reminders enabled."
            : "Imported backup."
        );
      } catch {
        setStatus("Import failed — not valid JSON.");
      }
      event.target.value = "";
    });
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  wire();
  render();
  scheduleReminders();
  // Keep REMIND_LEAD_MS referenced for future snooze tweaks / lint calm
  void REMIND_LEAD_MS;
})();
