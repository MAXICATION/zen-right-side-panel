(() => {
  const storage = window.ZenRightSidePanelStorage;
  const theme = window.ZenRightSidePanelTheme;
  if (!storage || !theme) {
    console.error("[Zen Right Side Panel] Required modules failed to load");
    return;
  }

  const PANEL_STATE_EVENT = "ZenRightSidePanelStateChange";
  const FLOAT_STATE_EVENT = "ZenRightSidePanelFloatChange";
  const MOBILE_USER_AGENT = (() => {
    const version = Services.appinfo.platformVersion || "120.0";
    return `Mozilla/5.0 (Android 10; Mobile; rv:${version}) Gecko/${version} Firefox/${version}`;
  })();
  const PANEL_TRANSPARENT_STYLESHEET_ID = "zen-right-side-panel-transparent-stylesheet";
  const PANEL_TRANSPARENT_STYLESHEET_URL =
    "chrome://sine/content/zen-right-side-panel/panel-transparent.css";
  const PANEL_TABS = [
    {
      id: "bookmarks",
      buttonId: "bookmarks-tab",
      url: "chrome://browser/content/places/bookmarksSidebar.xhtml",
    },
    {
      id: "history",
      buttonId: "history-tab",
      url: "chrome://browser/content/places/historySidebar.xhtml",
    },
    {
      id: "downloads",
      buttonId: "downloads-tab",
      url: "chrome://browser/content/downloads/contentAreaDownloadsView.xhtml",
    },
  ];

  const normalizeURL = value => {
    const rawValue = value.trim();
    if (!rawValue) throw new Error("Enter a website address");
    const withProtocol = /^[a-z][a-z\d+.-]*:/i.test(rawValue) ? rawValue : `https://${rawValue}`;
    let url;
    try { url = new URL(withProtocol); } catch { throw new Error("Check the website address"); }
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname) {
      throw new Error("Only http and https websites are supported");
    }
    return url;
  };

  const titleFromURL = url => url.hostname
    .replace(/^www\./, "")
    .split(".")[0]
    .replace(/[-_]+/g, " ")
    .replace(/^./, letter => letter.toUpperCase());

  const faviconFor = value => `${new URL(value).origin}/favicon.ico`;

  window.addEventListener("DOMContentLoaded", () => {
    const browserStack = document.getElementById("browser-stack");
    const emptyState = document.getElementById("empty-state");
    const siteRail = document.getElementById("site-rail");
    const newTabButton = document.getElementById("panel-new-tab-button");
    const itemList = document.getElementById("item-list");
    const dragIndicator = document.getElementById("panel-drag-indicator");
    const transparentDragImage = document.createElementNS(
      "http://www.w3.org/1999/xhtml",
      "canvas"
    );
    transparentDragImage.width = 1;
    transparentDragImage.height = 1;
    const panelTabButtons = new Map(PANEL_TABS.map(panel => [
      panel.id,
      document.getElementById(panel.buttonId),
    ]));
    const panelItemElements = new Map(PANEL_TABS.map(panel => [
      `panel:${panel.id}`,
      document.querySelector(`[data-item-key="panel:${panel.id}"]`),
    ]));
    const addSiteCommand = document.getElementById("cmd_addPanelSite");
    const siteContextMenu = document.getElementById("site-context-menu");
    const homeMenuItem = document.getElementById("site-context-home");
    const reloadMenuItem = document.getElementById("site-context-reload");
    const navigationSeparator = document.getElementById("site-context-navigation-separator");
    const floatThisMenuItem = document.getElementById("site-context-float-this");
    const floatAllMenuItem = document.getElementById("site-context-float-all");
    const floatResetMenuItem = document.getElementById("site-context-float-reset");
    const siteModeMenu = document.getElementById("site-context-mode");
    const desktopModeMenuItem = document.getElementById("site-context-mode-desktop");
    const mobileModeMenuItem = document.getElementById("site-context-mode-mobile");
    const separateWidthMenuItem = document.getElementById("site-context-separate-width");
    const panelSeparator = document.getElementById("site-context-panel-separator");
    const hidePanelMenuItem = document.getElementById("site-context-hide-panel");
    const removeSeparator = document.getElementById("site-context-remove-separator");
    const removeMenuItem = document.getElementById("site-context-remove");
    const panelManagementMenu = document.getElementById("panel-management-menu");
    const addPanelSiteMenuItem = document.getElementById("panel-management-add-site");
    const panelVisibilityMenuItems = new Map(PANEL_TABS.map(panel => [
      panel.id,
      document.getElementById(`panel-visibility-${panel.id}`),
    ]));
    let sites = storage.getSites();
    let itemOrder = storage.getItemOrder();
    let activeSiteId = storage.getActiveSiteId();
    let activePanelId = storage.getActivePanelId();
    let visiblePanels = storage.getVisiblePanels();
    const siteBrowsers = new Map();
    const panelBrowsers = new Map();
    let siteOpen = false;
    let contextItemKey = "";
    let contextSiteId = "";
    let draggedItem = null;
    let dropTarget = null;
    let dropBefore = false;
    let lastDropIndicatorKey = "";
    let firstHapticFeedbackPlayed = false;
    let floatingItems = storage.getFloatingItems();
    let mobileItems = storage.getMobileItems();
    let preferredColorScheme = "light";

    if (activePanelId && !visiblePanels.has(activePanelId)) {
      activePanelId = "";
      storage.clearActiveItem();
    }

    const applyColorScheme = browser => {
      browser.style.colorScheme = preferredColorScheme;
      if (browser.browsingContext) {
        browser.browsingContext.prefersColorSchemeOverride = preferredColorScheme;
      }
    };

    theme.connect(colorScheme => {
      preferredColorScheme = colorScheme;
      for (const siteBrowser of siteBrowsers.values()) applyColorScheme(siteBrowser);
      for (const panelBrowser of panelBrowsers.values()) applyColorScheme(panelBrowser);
    });

    const getChromeWindow = () => window.browsingContext?.topChromeWindow
      || window.docShell?.chromeEventHandler?.ownerGlobal;

    const openPanelSitePicker = () => {
      const chromeWindow = getChromeWindow();
      if (typeof chromeWindow?.ZenRightSidePanelOpenNativeNewTab === "function") {
        chromeWindow.ZenRightSidePanelOpenNativeNewTab();
        return;
      }
      console.debug("[Zen Right Side Panel] Native new-tab bridge is unavailable");
    };

    const getActiveItemKey = () => activeSiteId
      ? `site:${activeSiteId}`
      : activePanelId
        ? `panel:${activePanelId}`
        : "";

    const getAvailableItemKeys = () => [
      ...PANEL_TABS
        .filter(panel => visiblePanels.has(panel.id))
        .map(panel => `panel:${panel.id}`),
      ...sites.map(site => `site:${site.id}`),
    ];

    const getOrderedItemKeys = () => {
      const availableKeys = getAvailableItemKeys();
      const available = new Set(availableKeys);
      const seen = new Set();
      const nextOrder = itemOrder.filter(key => (
        available.has(key) && !seen.has(key) && seen.add(key)
      ));

      for (const key of availableKeys) {
        if (!seen.has(key)) {
          seen.add(key);
          nextOrder.push(key);
        }
      }

      if (JSON.stringify(nextOrder) !== JSON.stringify(itemOrder)) {
        itemOrder = nextOrder;
        storage.saveItemOrder(itemOrder);
      }
      return nextOrder;
    };

    const saveRenderedItemOrder = () => {
      const nextOrder = [...itemList.children]
        .map(item => item.dataset.itemKey)
        .filter(Boolean);
      if (!nextOrder.length) return;
      itemOrder = nextOrder;
      storage.saveItemOrder(itemOrder);
    };

    const clearDropIndicator = () => {
      dragIndicator.hidden = true;
      dragIndicator.removeAttribute("orientation");
      dropTarget = null;
      dropBefore = false;
      lastDropIndicatorKey = "";
    };

    const playHapticFeedback = () => {
      try {
        Services.zen?.playHapticFeedback?.();
      } catch (error) {
        console.debug("[Zen Right Side Panel] Haptic feedback unavailable", error);
      }
    };

    const updateDropIndicator = (target, insertBefore) => {
      const railRect = siteRail.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const separation = 4;
      const top = Math.round(
        (insertBefore ? targetRect.top : targetRect.bottom) - railRect.top
      );
      const indicatorKey = `${target.dataset.itemKey}:${insertBefore ? "before" : "after"}`;
      const positionChanged = dragIndicator.style.top !== `${top}px`;
      const targetChanged = lastDropIndicatorKey && lastDropIndicatorKey !== indicatorKey;
      const shouldPlayHaptic = targetChanged || positionChanged;

      dragIndicator.setAttribute("orientation", "horizontal");
      dragIndicator.style.setProperty(
        "--indicator-left",
        `${Math.round(targetRect.left - railRect.left + separation / 2)}px`
      );
      dragIndicator.style.setProperty(
        "--indicator-width",
        `${Math.round(targetRect.width - separation)}px`
      );
      dragIndicator.style.top = `${top}px`;
      dragIndicator.hidden = false;
      lastDropIndicatorKey = indicatorKey;

      if (!shouldPlayHaptic) return;
      if (!firstHapticFeedbackPlayed) {
        firstHapticFeedbackPlayed = true;
        return;
      }
      playHapticFeedback();
    };

    const addDragHandlers = item => {
      item.addEventListener("dragstart", event => {
        draggedItem = item;
        lastDropIndicatorKey = "";
        firstHapticFeedbackPlayed = false;
        clearDropIndicator();
        event.dataTransfer?.setData("text/plain", item.dataset.itemKey);
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setDragImage(transparentDragImage, 0, 0);
        }
      });
      item.addEventListener("dragend", () => {
        clearDropIndicator();
        if (draggedItem === item) draggedItem = null;
        firstHapticFeedbackPlayed = false;
        saveRenderedItemOrder();
      });
    };

    const isItemFloating = itemKey => storage.getAllFloating()
      || floatingItems.has(itemKey);

    const applySiteMode = (browser, mobile, reload = false) => {
      if (!browser?.browsingContext) return;
      browser.browsingContext.customUserAgent = mobile ? MOBILE_USER_AGENT : "";
      if (reload && browser.currentURI) browser.reload();
    };

    const navigateSiteBrowser = (browser, url) => {
      if (!browser?.browsingContext) return;
      const uri = Services.io.newURI(url);
      const triggeringPrincipal = Services.scriptSecurityManager.createContentPrincipal(uri, {});
      browser.setAttribute("remoteType", ChromeUtils.predictRemoteTypeForURI(url, { window }));
      browser.fixupAndLoadURIString(url, { triggeringPrincipal });
    };

    const getPanelWidthForSeparateMode = () => {
      const panelBox = getChromeWindow()?.document.getElementById("zen-right-side-panel-box");
      const currentWidth = Math.round(panelBox?.getBoundingClientRect().width || 0);
      return currentWidth >= 320
        ? currentWidth
        : storage.getExpandedWidth(360);
    };

    const syncPanelWidthState = () => {
      const chromeWindow = getChromeWindow();
      const itemKey = siteOpen ? getActiveItemKey() : "";
      const widths = storage.getSeparateWidths();
      const width = itemKey ? widths[itemKey] : undefined;
      chromeWindow?.dispatchEvent(new chromeWindow.CustomEvent(PANEL_STATE_EVENT, {
        detail: {
          open: siteOpen,
          itemKey,
          separate: Number.isFinite(width),
          width,
        },
      }));
    };

    const syncActiveFloatMode = () => {
      const chromeWindow = getChromeWindow();
      const itemKey = getActiveItemKey();
      chromeWindow?.dispatchEvent(new chromeWindow.CustomEvent(FLOAT_STATE_EVENT, {
        detail: siteOpen && Boolean(itemKey) && isItemFloating(itemKey),
      }));
    };

    const hideBrowsers = () => {
      for (const siteBrowser of siteBrowsers.values()) {
        siteBrowser.hidden = true;
      }
      for (const panelBrowser of panelBrowsers.values()) {
        panelBrowser.hidden = true;
      }
    };

    const getSiteBrowser = site => {
      const existingBrowser = siteBrowsers.get(site.id);
      if (existingBrowser) return { siteBrowser: existingBrowser, created: false };

      const siteBrowser = document.createXULElement("browser");
      siteBrowser.className = "site-browser";
      siteBrowser.setAttribute("type", "content");
      siteBrowser.setAttribute("flex", "1");
      siteBrowser.setAttribute("remote", "true");
      siteBrowser.setAttribute("maychangeremoteness", "true");
      siteBrowser.hidden = true;
      browserStack.insertBefore(siteBrowser, emptyState);
      applyColorScheme(siteBrowser);
      siteBrowsers.set(site.id, siteBrowser);
      return { siteBrowser, created: true };
    };

    const getPanelBrowser = panel => {
      const existingBrowser = panelBrowsers.get(panel.id);
      if (existingBrowser) return existingBrowser;

      const panelBrowser = document.createXULElement("browser");
      panelBrowser.className = "site-browser panel-browser";
      panelBrowser.setAttribute("type", "content");
      panelBrowser.setAttribute("flex", "1");
      panelBrowser.setAttribute("transparent", "true");
      const makePanelTransparent = () => {
        try {
          const contentDocument = panelBrowser.contentDocument;
          if (!contentDocument?.documentElement
            || contentDocument.getElementById(PANEL_TRANSPARENT_STYLESHEET_ID)) return;
          const stylesheet = contentDocument.createElementNS(
            "http://www.w3.org/1999/xhtml",
            "link"
          );
          stylesheet.id = PANEL_TRANSPARENT_STYLESHEET_ID;
          stylesheet.setAttribute("rel", "stylesheet");
          stylesheet.setAttribute("href", PANEL_TRANSPARENT_STYLESHEET_URL);
          const head = contentDocument.querySelector("head");
          if (head) {
            head.appendChild(stylesheet);
            return;
          }

          // The built-in Places/Downloads pages are XUL documents. Keep the
          // stylesheet in their native linkset so chrome CSP and XUL loading
          // rules treat it like the other built-in stylesheets.
          let linkSet = contentDocument.querySelector("linkset");
          if (!linkSet) {
            linkSet = contentDocument.createXULElement("linkset");
            contentDocument.documentElement.insertBefore(
              linkSet,
              contentDocument.documentElement.firstChild
            );
          }
          linkSet.appendChild(stylesheet);
        } catch (error) {
          console.debug("[Zen Right Side Panel] Panel transparency unavailable", error);
        }
      };
      panelBrowser.addEventListener("load", makePanelTransparent, true);
      panelBrowser.setAttribute("src", panel.url);
      panelBrowser.hidden = true;
      browserStack.insertBefore(panelBrowser, emptyState);
      applyColorScheme(panelBrowser);
      panelBrowsers.set(panel.id, panelBrowser);
      return panelBrowser;
    };

    const renderActiveState = () => {
      for (const [id, button] of panelTabButtons) {
        if (siteOpen && id === activePanelId) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
      }
      renderItems();
    };

    const setSiteOpen = open => {
      siteOpen = open;
      document.documentElement.toggleAttribute("site-open", open);
      if (!open) {
        hideBrowsers();
        emptyState.hidden = true;
      }

      syncPanelWidthState();
      syncActiveFloatMode();
      if (!open) {
        const railWidth = Math.round(siteRail.getBoundingClientRect().width);
        if (railWidth) {
          getChromeWindow()?.document.getElementById("zen-right-side-panel-box")?.style.setProperty(
            "--zen-right-side-panel-rail-width",
            `${railWidth}px`
          );
        }
      }
    };

    const syncPanelManagementMenuItems = () => {
      for (const panel of PANEL_TABS) {
        panelVisibilityMenuItems.get(panel.id)?.toggleAttribute(
          "checked",
          visiblePanels.has(panel.id)
        );
      }
    };

    const setPanelVisibility = (panelId, visible) => {
      const panel = PANEL_TABS.find(candidate => candidate.id === panelId);
      if (!panel) return;

      if (visible) visiblePanels.add(panel.id);
      else visiblePanels.delete(panel.id);
      storage.saveVisiblePanels(visiblePanels);

      if (!visible && activePanelId === panel.id) showEmptyState();
      renderItems();
      syncPanelManagementMenuItems();
    };

    const openPanelManagementMenu = event => {
      event.preventDefault();
      event.stopPropagation();
      syncPanelManagementMenuItems();
      panelManagementMenu.openPopupAtScreen(event.screenX, event.screenY, true);
    };

    const syncFloatMenuItems = () => {
      const allFloating = storage.getAllFloating();
      floatAllMenuItem.toggleAttribute("checked", allFloating);
      floatThisMenuItem.toggleAttribute(
        "checked",
        !allFloating && floatingItems.has(contextItemKey)
      );
      floatResetMenuItem.toggleAttribute(
        "disabled",
        !allFloating && floatingItems.size === 0
      );
      const isSite = Boolean(contextSiteId);
      const isPanel = contextItemKey.startsWith("panel:");
      siteModeMenu.hidden = !isSite;
      panelSeparator.hidden = !isPanel;
      hidePanelMenuItem.hidden = !isPanel;
      if (isSite) {
        const isMobile = mobileItems.has(contextItemKey);
        desktopModeMenuItem.toggleAttribute("checked", !isMobile);
        mobileModeMenuItem.toggleAttribute("checked", isMobile);
      }
      separateWidthMenuItem.toggleAttribute(
        "checked",
        Boolean(
          contextItemKey
          && Object.prototype.hasOwnProperty.call(storage.getSeparateWidths(), contextItemKey)
        )
      );
    };

    const openContextMenu = (event, itemKey, site = null) => {
      event.preventDefault();
      event.stopPropagation();
      contextItemKey = itemKey;
      contextSiteId = site?.id || "";
      homeMenuItem.hidden = !site;
      navigationSeparator.hidden = !site;
      panelSeparator.hidden = Boolean(site);
      hidePanelMenuItem.hidden = Boolean(site);
      removeSeparator.hidden = !site;
      removeMenuItem.hidden = !site;
      if (site) removeMenuItem.setAttribute("label", `Remove ${site.title}`);
      syncFloatMenuItems();
      siteContextMenu.openPopupAtScreen(event.screenX, event.screenY, true);
    };

    const goHomeContextItem = () => {
      if (!contextSiteId) return;
      const site = sites.find(candidate => candidate.id === contextSiteId);
      if (!site) return;
      const browser = siteBrowsers.get(site.id);
      if (!browser) {
        loadSite(site);
        return;
      }
      applySiteMode(browser, mobileItems.has(`site:${site.id}`));
      navigateSiteBrowser(browser, site.url);
    };

    const reloadContextItem = () => {
      if (!contextItemKey) return;
      const separatorIndex = contextItemKey.indexOf(":");
      const itemType = separatorIndex === -1 ? "" : contextItemKey.slice(0, separatorIndex);
      const itemId = separatorIndex === -1 ? "" : contextItemKey.slice(separatorIndex + 1);
      const browser = itemType === "site"
        ? siteBrowsers.get(itemId)
        : itemType === "panel"
          ? panelBrowsers.get(itemId)
          : null;

      if (browser?.currentURI) {
        browser.reload();
        return;
      }

      // A site or built-in panel that has not been opened yet has no browser
      // instance to reload; opening it first gives Reload the expected result.
      if (itemType === "site") {
        const site = sites.find(candidate => candidate.id === itemId);
        if (site) loadSite(site);
      } else if (itemType === "panel") {
        const panel = PANEL_TABS.find(candidate => candidate.id === itemId);
        if (panel) loadPanel(panel);
      }
    };

    const showEmptyState = () => {
      activeSiteId = "";
      activePanelId = "";
      storage.clearActiveItem();
      setSiteOpen(true);
      hideBrowsers();
      emptyState.hidden = false;
      renderActiveState();
    };

    const loadPanel = panel => {
      if (siteOpen && activePanelId === panel.id) {
        setSiteOpen(false);
        renderActiveState();
        return;
      }

      activePanelId = panel.id;
      activeSiteId = "";
      storage.setActivePanelId(panel.id);
      setSiteOpen(true);
      hideBrowsers();
      emptyState.hidden = true;
      getPanelBrowser(panel).hidden = false;
      renderActiveState();
    };

    const loadSite = site => {
      if (siteOpen && activeSiteId === site.id) {
        setSiteOpen(false);
        renderItems();
        return;
      }

      activeSiteId = site.id;
      activePanelId = "";
      storage.setActiveSiteId(site.id);
      setSiteOpen(true);
      hideBrowsers();
      emptyState.hidden = true;
      const { siteBrowser, created } = getSiteBrowser(site);
      siteBrowser.hidden = false;
      applySiteMode(siteBrowser, mobileItems.has(`site:${site.id}`));
      if (created) {
        navigateSiteBrowser(siteBrowser, site.url);
      }
      renderActiveState();
    };

    const removeSite = id => {
      const removedIndex = sites.findIndex(site => site.id === id);
      if (removedIndex === -1) return;
      const wasActive = activeSiteId === id;
      const floatingKey = `site:${id}`;
      const mobileKey = `site:${id}`;
      siteBrowsers.get(id)?.remove();
      siteBrowsers.delete(id);
      sites.splice(removedIndex, 1);
      storage.saveSites(sites);
      itemOrder = itemOrder.filter(itemKey => itemKey !== `site:${id}`);
      storage.saveItemOrder(itemOrder);
      if (floatingItems.delete(floatingKey)) storage.saveFloatingItems(floatingItems);
      const separateWidths = storage.getSeparateWidths();
      if (Object.prototype.hasOwnProperty.call(separateWidths, floatingKey)) {
        delete separateWidths[floatingKey];
        storage.saveSeparateWidths(separateWidths);
      }
      if (mobileItems.delete(mobileKey)) storage.saveMobileItems(mobileItems);
      if (wasActive) {
        const replacement = sites[removedIndex] || sites[removedIndex - 1];
        replacement ? loadSite(replacement) : showEmptyState();
      }
      renderItems();
    };

    function renderItems() {
      const itemElements = new Map(panelItemElements);

      for (const site of sites) {
        const item = document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        item.className = "rail-item site-item";
        item.dataset.itemKey = `site:${site.id}`;
        item.setAttribute("role", "listitem");
        item.setAttribute("draggable", "true");

        const button = document.createElementNS("http://www.w3.org/1999/xhtml", "button");
        button.className = "site-button";
        button.type = "button";
        button.title = site.title;
        button.setAttribute("aria-label", `Open ${site.title}`);
        if (siteOpen && site.id === activeSiteId) button.setAttribute("aria-current", "page");

        const icon = document.createElementNS("http://www.w3.org/1999/xhtml", "img");
        icon.className = "site-icon";
        icon.alt = "";
        icon.src = faviconFor(site.url);
        icon.addEventListener("error", () => { icon.hidden = true; }, { once: true });

        const fallback = document.createElementNS("http://www.w3.org/1999/xhtml", "span");
        fallback.className = "site-fallback";
        fallback.textContent = site.title.slice(0, 1).toLocaleUpperCase();

        button.append(icon, fallback);
        button.addEventListener("click", () => loadSite(site));
        button.addEventListener("contextmenu", event => openContextMenu(
          event,
          `site:${site.id}`,
          site
        ));
        item.append(button);
        itemElements.set(`site:${site.id}`, item);
        addDragHandlers(item);
      }

      itemList.replaceChildren();
      for (const itemKey of getOrderedItemKeys()) {
        const item = itemElements.get(itemKey);
        if (item) itemList.append(item);
      }
    }

    const addSiteFromURL = rawValue => {
      const url = normalizeURL(rawValue);
      const existing = sites.find(site => site.url === url.href);
      if (existing) {
        if (!(siteOpen && activeSiteId === existing.id)) loadSite(existing);
        return existing;
      }

      const site = { id: crypto.randomUUID(), url: url.href, title: titleFromURL(url) };
      sites.push(site);
      storage.saveSites(sites);
      loadSite(site);
      return site;
    };

    const addSiteFromNativeURL = rawValue => {
      try {
        const site = addSiteFromURL(rawValue);
        newTabButton?.focus();
        return site.url;
      } catch (error) {
        console.debug("[Zen Right Side Panel] Could not add native new-tab destination", error);
        return "";
      }
    };
    window.ZenRightSidePanelAddSiteFromURL = addSiteFromNativeURL;
    window.addEventListener("unload", () => {
      if (window.ZenRightSidePanelAddSiteFromURL === addSiteFromNativeURL) {
        delete window.ZenRightSidePanelAddSiteFromURL;
      }
    }, { once: true });

    addSiteCommand?.addEventListener("command", openPanelSitePicker);
    newTabButton.addEventListener("contextmenu", openPanelManagementMenu);
    siteRail.addEventListener("contextmenu", openPanelManagementMenu);
    addPanelSiteMenuItem.addEventListener("command", openPanelSitePicker);
    for (const panel of PANEL_TABS) {
      panelVisibilityMenuItems.get(panel.id)?.addEventListener("command", () => {
        setPanelVisibility(panel.id, !visiblePanels.has(panel.id));
      });
    }
    homeMenuItem.addEventListener("command", goHomeContextItem);
    reloadMenuItem.addEventListener("command", reloadContextItem);
    hidePanelMenuItem.addEventListener("command", () => {
      if (contextItemKey.startsWith("panel:")) {
        setPanelVisibility(contextItemKey.slice("panel:".length), false);
      }
    });
    for (const panel of PANEL_TABS) {
      const button = panelTabButtons.get(panel.id);
      button.addEventListener("click", () => loadPanel(panel));
      button.addEventListener("contextmenu", event => openContextMenu(
        event,
        `panel:${panel.id}`
      ));
    }
    for (const item of panelItemElements.values()) addDragHandlers(item);
    itemList.addEventListener("dragover", event => {
      if (!draggedItem || !itemList.contains(event.target)) return;

      let target = event.target?.closest?.("[data-item-key]");
      let insertBefore = false;
      if (!target || !itemList.contains(target)) {
        const candidates = [...itemList.children].filter(item => item !== draggedItem);
        if (!candidates.length) return;
        const first = candidates[0];
        const firstRect = first.getBoundingClientRect();
        if (event.clientY < firstRect.top + firstRect.height / 2) {
          target = first;
          insertBefore = true;
        } else {
          target = candidates.at(-1);
        }
      } else {
        if (target === draggedItem) {
          clearDropIndicator();
          return;
        }
        const rect = target.getBoundingClientRect();
        insertBefore = event.clientY < rect.top + rect.height / 2;
      }

      event.preventDefault();
      dropTarget = target;
      dropBefore = insertBefore;
      updateDropIndicator(target, insertBefore);
    });
    itemList.addEventListener("drop", event => {
      if (!draggedItem || !dropTarget || !itemList.contains(event.target)) return;
      event.preventDefault();
      const reference = dropBefore ? dropTarget : dropTarget.nextElementSibling;
      if (reference !== draggedItem) itemList.insertBefore(draggedItem, reference);
      clearDropIndicator();
      saveRenderedItemOrder();
    });
    separateWidthMenuItem.addEventListener("command", () => {
      if (!contextItemKey) return;
      const widths = storage.getSeparateWidths();
      if (Object.prototype.hasOwnProperty.call(widths, contextItemKey)) {
        delete widths[contextItemKey];
      } else {
        widths[contextItemKey] = getPanelWidthForSeparateMode();
      }
      storage.saveSeparateWidths(widths);
      syncFloatMenuItems();
      syncPanelWidthState();
    });
    desktopModeMenuItem.addEventListener("command", () => {
      if (!contextSiteId) return;
      mobileItems.delete(contextItemKey);
      storage.saveMobileItems(mobileItems);
      applySiteMode(siteBrowsers.get(contextSiteId), false, true);
      syncFloatMenuItems();
    });
    mobileModeMenuItem.addEventListener("command", () => {
      if (!contextSiteId) return;
      mobileItems.add(contextItemKey);
      storage.saveMobileItems(mobileItems);
      applySiteMode(siteBrowsers.get(contextSiteId), true, true);
      syncFloatMenuItems();
    });
    floatThisMenuItem.addEventListener("command", () => {
      if (!contextItemKey) return;
      const allFloating = storage.getAllFloating();
      if (allFloating) {
        storage.setAllFloating(false);
        floatingItems.add(contextItemKey);
      } else if (floatingItems.has(contextItemKey)) {
        floatingItems.delete(contextItemKey);
      } else {
        floatingItems.add(contextItemKey);
      }
      storage.saveFloatingItems(floatingItems);
      syncFloatMenuItems();
      syncActiveFloatMode();
    });
    floatAllMenuItem.addEventListener("command", () => {
      const enabled = !storage.getAllFloating();
      storage.setAllFloating(enabled);
      if (enabled && floatingItems.size) {
        floatingItems.clear();
        storage.saveFloatingItems(floatingItems);
      }
      syncFloatMenuItems();
      syncActiveFloatMode();
    });
    floatResetMenuItem.addEventListener("command", () => {
      storage.setAllFloating(false);
      floatingItems.clear();
      storage.saveFloatingItems(floatingItems);
      syncFloatMenuItems();
      syncActiveFloatMode();
    });
    removeMenuItem.addEventListener("command", () => {
      if (contextSiteId) removeSite(contextSiteId);
      contextSiteId = "";
    });
    renderActiveState();
    setSiteOpen(false);
  }, { once: true });
})();
