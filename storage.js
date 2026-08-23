(() => {
  const PREF_ROOT = "mod.zen-right-side-panel.";
  const PREFS = Object.freeze({
    sites: `${PREF_ROOT}sites`,
    itemOrder: `${PREF_ROOT}item-order`,
    activeSite: `${PREF_ROOT}active-site`,
    activePanel: `${PREF_ROOT}active-panel`,
    float: `${PREF_ROOT}float`,
    floatingItems: `${PREF_ROOT}floating-items`,
    mobileItems: `${PREF_ROOT}mobile-items`,
    separateWidths: `${PREF_ROOT}separate-widths`,
    expandedWidth: `${PREF_ROOT}expanded-width`,
    visiblePanels: `${PREF_ROOT}visible-panels`,
  });

  const DEFAULT_SITES = Object.freeze([
    Object.freeze({ id: "example", url: "https://example.com/", title: "Example" }),
  ]);
  const DEFAULT_VISIBLE_PANELS = Object.freeze(["bookmarks", "history", "downloads"]);

  const cloneDefaultSites = () => DEFAULT_SITES.map(site => ({ ...site }));

  const readJSON = (pref, fallback, description) => {
    try {
      const value = Services.prefs.getStringPref(pref, "");
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      console.error(`[Zen Right Side Panel] Failed to read ${description}`, error);
      return fallback;
    }
  };

  const writeJSON = (pref, value) => {
    Services.prefs.setStringPref(pref, JSON.stringify(value));
  };

  const clearPref = pref => {
    if (Services.prefs.prefHasUserValue(pref)) Services.prefs.clearUserPref(pref);
  };

  const getStringList = (pref, description) => {
    const items = readJSON(pref, [], description);
    return Array.isArray(items) ? items.filter(item => typeof item === "string") : [];
  };

  const getSites = () => {
    const sites = readJSON(PREFS.sites, null, "sites");
    if (!Array.isArray(sites)) return cloneDefaultSites();

    const validSites = sites.filter(site => {
      if (!site || typeof site.id !== "string" || !site.id.trim()) return false;
      if (typeof site.title !== "string" || !site.title.trim()) return false;
      try {
        const url = new URL(site.url);
        return ["http:", "https:"].includes(url.protocol) && Boolean(url.hostname);
      } catch {
        return false;
      }
    });
    return validSites.length || sites.length === 0 ? validSites : cloneDefaultSites();
  };

  const getSeparateWidths = () => {
    const widths = readJSON(PREFS.separateWidths, {}, "separate widths");
    if (!widths || typeof widths !== "object" || Array.isArray(widths)) return {};
    return Object.fromEntries(Object.entries(widths).filter(([, width]) => (
      Number.isFinite(width) && width >= 320
    )));
  };

  const getVisiblePanels = () => {
    const panels = readJSON(PREFS.visiblePanels, null, "visible panels");
    return new Set(Array.isArray(panels)
      ? panels.filter(panel => typeof panel === "string")
      : DEFAULT_VISIBLE_PANELS);
  };

  window.ZenRightSidePanelStorage = Object.freeze({
    getSites,
    saveSites: sites => writeJSON(PREFS.sites, sites),
    getItemOrder: () => getStringList(PREFS.itemOrder, "item order"),
    saveItemOrder: order => writeJSON(PREFS.itemOrder, order),
    getFloatingItems: () => new Set(getStringList(PREFS.floatingItems, "floating panels")),
    saveFloatingItems: items => writeJSON(PREFS.floatingItems, [...items]),
    getMobileItems: () => new Set(getStringList(PREFS.mobileItems, "site modes")),
    saveMobileItems: items => writeJSON(PREFS.mobileItems, [...items]),
    getSeparateWidths,
    saveSeparateWidths: widths => writeJSON(PREFS.separateWidths, widths),
    getVisiblePanels,
    saveVisiblePanels: panels => writeJSON(PREFS.visiblePanels, [...panels]),
    getActiveSiteId: () => Services.prefs.getStringPref(PREFS.activeSite, ""),
    getActivePanelId: () => Services.prefs.getStringPref(PREFS.activePanel, ""),
    setActiveSiteId: id => {
      Services.prefs.setStringPref(PREFS.activeSite, id);
      clearPref(PREFS.activePanel);
    },
    setActivePanelId: id => {
      Services.prefs.setStringPref(PREFS.activePanel, id);
      clearPref(PREFS.activeSite);
    },
    clearActiveItem: () => {
      clearPref(PREFS.activeSite);
      clearPref(PREFS.activePanel);
    },
    getAllFloating: () => Services.prefs.getBoolPref(PREFS.float, false),
    setAllFloating: enabled => Services.prefs.setBoolPref(PREFS.float, enabled),
    getExpandedWidth: (fallback = 360) => Services.prefs.getIntPref(PREFS.expandedWidth, fallback),
  });
})();
