(() => {
  const SITES_PREF = "mod.avo-web-panel-test.sites";
  const ACTIVE_SITE_PREF = "mod.avo-web-panel-test.active-site";
  const ACTIVE_PANEL_PREF = "mod.avo-web-panel-test.active-panel";
  const FLOAT_PREF = "mod.avo-web-panel-test.float";
  const FLOATING_ITEMS_PREF = "mod.avo-web-panel-test.floating-items";
  const MOBILE_ITEMS_PREF = "mod.avo-web-panel-test.mobile-items";
  const SEPARATE_WIDTHS_PREF = "mod.avo-web-panel-test.separate-widths";
  const EXPANDED_WIDTH_PREF = "mod.avo-web-panel-test.expanded-width";
  const PANEL_STATE_EVENT = "AvoWebPanelStateChange";
  const FLOAT_STATE_EVENT = "AvoWebPanelFloatChange";
  const CONTENT_COLOR_SCHEME_PREF = "layout.css.prefers-color-scheme.content-override";
  const CONTENT_THEME_PREF = "browser.theme.content-theme";
  const MOBILE_USER_AGENT = (() => {
    const version = Services.appinfo.platformVersion || "120.0";
    return `Mozilla/5.0 (Android 10; Mobile; rv:${version}) Gecko/${version} Firefox/${version}`;
  })();
  const PANEL_TRANSPARENT_STYLESHEET_ID = "avo-web-panel-transparent-stylesheet";
  const PANEL_TRANSPARENT_STYLESHEET_URL =
    "chrome://sine/content/avo-web-panel-test/panel-transparent.css";
  const DEFAULT_SITES = [
    { id: "example", url: "https://example.com/", title: "Example" },
  ];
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
  const THEME_TOKENS = [
    "--toolbar-bgcolor",
    "--arrowpanel-background",
    "--arrowpanel-color",
    "--panel-background-color",
    "--panel-text-color",
    "--panel-border-color",
    "--panel-separator-color",
    "--panel-item-hover-bgcolor",
    "--zen-main-browser-background",
    "--zen-main-browser-background-toolbar",
    "--zen-themed-toolbar-bg-transparent",
    "--zen-branding-bg",
    "--zen-background-opacity",
    "--lwt-accent-color",
    "--lwt-accent-color-inactive",
    "--toolbox-background-color",
    "--toolbox-text-color",
    "--sidebar-background-color",
    "--sidebar-text-color",
    "--sidebar-border-color",
    "--toolbar-field-background-color",
    "--toolbar-field-color",
    "--toolbox-textcolor",
    "--toolbox-textcolor-inactive",
    "--toolbarbutton-icon-fill",
    "--tab-hover-background-color",
    "--tab-background-color-hover",
    "--tab-background-color-selected",
    "--tab-border-radius",
    "--tab-outline",
    "--tab-outline-offset",
    "--tab-hover-outline-color",
    "--tab-selected-outline-color",
    "--tab-box-shadow-selected",
    "--tab-selected-bgcolor",
    "--tab-selected-textcolor",
    "--tab-selected-shadow",
    "--border-radius-medium",
    "--toolbarbutton-border-radius",
    "--focus-outline",
    "--focus-outline-inset",
    "--button-primary-bgcolor",
    "--button-primary-color",
    "--mod-ccs-sidebar_total_width",
    "--mod-ccs-tab_width",
    "--mod-ccs-tab_height",
    "--mod-ccs-tab_icon_size",
    "--actual-zen-sidebar-width",
    "--zen-toolbox-max-width",
    "--zen-toolbox-padding",
    "--tab-min-width",
    "--tab-min-height",
    "--custom-sidebar-total-width",
    "--custom-sidebar-tab-width",
    "--custom-sidebar-tab-height",
    "--custom-sidebar-icon-size",
  ];

  const connectZenTheme = onColorSchemeChange => {
    const chromeWindow = window.browsingContext?.topChromeWindow
      || window.docShell?.chromeEventHandler?.ownerGlobal;
    if (!chromeWindow?.document) return;

    const newTabButton = chromeWindow.document.getElementById("vertical-tabs-newtab-button")
      || chromeWindow.document.getElementById("tabs-newtab-button")
      || chromeWindow.document.getElementById("new-tab-button");
    const nativeSystemButton = chromeWindow.document.getElementById("zen-create-new-button")
      || chromeWindow.document.querySelector(
        "#zen-sidebar-foot-buttons > toolbarbutton.toolbarbutton-1:not(#zen-expand-sidebar-button)"
      )
      || chromeWindow.document.querySelector("#zen-sidebar-foot-buttons .toolbarbutton-1");
    const referenceTabBackground = chromeWindow.gBrowser?.selectedTab
      ?.querySelector(".tab-background")
      || chromeWindow.document.querySelector(".tabbrowser-tab .tab-background");
    const sourceElements = [
      referenceTabBackground,
      newTabButton,
      nativeSystemButton,
      chromeWindow.document.getElementById("zen-browser-background"),
      chromeWindow.document.getElementById("zen-toolbar-background"),
      chromeWindow.document.documentElement,
      chromeWindow.document.getElementById("navigator-toolbox"),
      chromeWindow.document.getElementById("browser"),
    ].filter(Boolean);

    const getNativeIconColor = button => {
      if (!button) return "";
      const icon = button.querySelector(".toolbarbutton-icon, image");
      const iconStyle = icon ? chromeWindow.getComputedStyle(icon) : null;
      return iconStyle?.fill && iconStyle.fill !== "none"
        ? iconStyle.fill
        : chromeWindow.getComputedStyle(button).getPropertyValue("--toolbarbutton-icon-fill").trim()
          || chromeWindow.getComputedStyle(button).color;
    };

    const syncTheme = () => {
      const target = document.documentElement.style;
      for (const token of THEME_TOKENS) {
        const value = sourceElements
          .map(element => chromeWindow.getComputedStyle(element).getPropertyValue(token).trim())
          .find(Boolean);
        value ? target.setProperty(token, value) : target.removeProperty(token);
      }

      const toolbox = chromeWindow.document.getElementById("navigator-toolbox");
      const nativeRailWidth = Math.round(toolbox?.getBoundingClientRect().width || 0);
      if (nativeRailWidth >= 40 && nativeRailWidth <= 160) {
        target.setProperty("--rail-native-total-width", `${nativeRailWidth}px`);
      } else {
        target.removeProperty("--rail-native-total-width");
      }

      const contentOverride = Services.prefs.getIntPref(CONTENT_COLOR_SCHEME_PREF, 2);
      const contentTheme = Services.prefs.getIntPref(CONTENT_THEME_PREF, 2);
      const chromeOverride = chromeWindow.browsingContext?.prefersColorSchemeOverride;
      const preferredColorScheme = contentOverride === 0 || (contentOverride === 2 && contentTheme === 0)
        ? "dark"
        : contentOverride === 1 || (contentOverride === 2 && contentTheme === 1)
          ? "light"
          : ["light", "dark"].includes(chromeOverride)
            ? chromeOverride
            : chromeWindow.matchMedia("(prefers-color-scheme: dark)").matches
              ? "dark"
              : "light";
      target.colorScheme = preferredColorScheme;
      onColorSchemeChange(preferredColorScheme);

      if (referenceTabBackground) {
        const tabStyle = chromeWindow.getComputedStyle(referenceTabBackground);
        const nativeTabValues = {
          "--rail-native-hover-outline": tabStyle.getPropertyValue("--tab-hover-outline-color").trim(),
          "--rail-native-outline": tabStyle.getPropertyValue("--tab-outline").trim(),
          "--rail-native-outline-offset": tabStyle.getPropertyValue("--tab-outline-offset").trim(),
        };
        target.removeProperty("--rail-native-hover");
        target.removeProperty("--rail-native-radius");
        for (const [token, value] of Object.entries(nativeTabValues)) {
          value ? target.setProperty(token, value) : target.removeProperty(token);
        }
      }

      if (newTabButton) {
        const newTabStyle = chromeWindow.getComputedStyle(newTabButton);
        const nativeValues = {
          "--rail-native-icon-color": getNativeIconColor(newTabButton)
            || newTabStyle.fill
            || newTabStyle.color,
        };
        for (const [token, value] of Object.entries(nativeValues)) {
          value ? target.setProperty(token, value) : target.removeProperty(token);
        }
      }

      if (nativeSystemButton) {
        const systemIconColor = getNativeIconColor(nativeSystemButton);
        systemIconColor
          ? target.setProperty("--rail-native-system-icon-color", systemIconColor)
          : target.removeProperty("--rail-native-system-icon-color");
      }
    };

    syncTheme();
    const observer = new MutationObserver(syncTheme);
    for (const element of sourceElements) {
      observer.observe(element, {
        attributes: true,
        attributeFilter: ["style", "class", "lwtheme", "lwthemetextcolor"],
      });
    }
    const onWorkspaceThemeChange = () => syncTheme();
    Services.obs.addObserver(onWorkspaceThemeChange, "zen-space-gradient-update");
    Services.prefs.addObserver(CONTENT_COLOR_SCHEME_PREF, syncTheme);
    Services.prefs.addObserver(CONTENT_THEME_PREF, syncTheme);
    chromeWindow.addEventListener("lightweight-theme-styling-update", syncTheme);
    chromeWindow.addEventListener("activate", syncTheme);

    window.addEventListener("unload", () => {
      observer.disconnect();
      Services.obs.removeObserver(onWorkspaceThemeChange, "zen-space-gradient-update");
      Services.prefs.removeObserver(CONTENT_COLOR_SCHEME_PREF, syncTheme);
      Services.prefs.removeObserver(CONTENT_THEME_PREF, syncTheme);
      chromeWindow.removeEventListener("lightweight-theme-styling-update", syncTheme);
      chromeWindow.removeEventListener("activate", syncTheme);
    }, { once: true });
  };

  const parseSites = () => {
    try {
      const value = Services.prefs.getStringPref(SITES_PREF, "");
      if (!value) return DEFAULT_SITES;
      const sites = JSON.parse(value);
      return Array.isArray(sites)
        ? sites.filter(site => site?.id && site?.url && site?.title)
        : DEFAULT_SITES;
    } catch (error) {
      console.error("[Avo Web Panel] Failed to read sites", error);
      return DEFAULT_SITES;
    }
  };

  const saveSites = sites => Services.prefs.setStringPref(SITES_PREF, JSON.stringify(sites));

  const parseFloatingItems = () => {
    try {
      const items = JSON.parse(Services.prefs.getStringPref(FLOATING_ITEMS_PREF, "[]"));
      return new Set(Array.isArray(items) ? items.filter(item => typeof item === "string") : []);
    } catch (error) {
      console.error("[Avo Web Panel] Failed to read floating panels", error);
      return new Set();
    }
  };

  const saveFloatingItems = items => Services.prefs.setStringPref(
    FLOATING_ITEMS_PREF,
    JSON.stringify([...items])
  );

  const parseMobileItems = () => {
    try {
      const items = JSON.parse(Services.prefs.getStringPref(MOBILE_ITEMS_PREF, "[]"));
      return new Set(Array.isArray(items) ? items.filter(item => typeof item === "string") : []);
    } catch (error) {
      console.error("[Avo Web Panel] Failed to read site modes", error);
      return new Set();
    }
  };

  const saveMobileItems = items => Services.prefs.setStringPref(
    MOBILE_ITEMS_PREF,
    JSON.stringify([...items])
  );

  const parseSeparateWidths = () => {
    try {
      const widths = JSON.parse(Services.prefs.getStringPref(SEPARATE_WIDTHS_PREF, "{}"));
      if (!widths || typeof widths !== "object" || Array.isArray(widths)) return {};
      return Object.fromEntries(Object.entries(widths).filter(([, width]) => (
        Number.isFinite(width) && width >= 320
      )));
    } catch (error) {
      console.error("[Avo Web Panel] Failed to read separate widths", error);
      return {};
    }
  };

  const saveSeparateWidths = widths => Services.prefs.setStringPref(
    SEPARATE_WIDTHS_PREF,
    JSON.stringify(widths)
  );

  const normalizeURL = value => {
    const rawValue = value.trim();
    if (!rawValue) throw new Error("Введите адрес сайта");
    const withProtocol = /^[a-z][a-z\d+.-]*:/i.test(rawValue) ? rawValue : `https://${rawValue}`;
    let url;
    try { url = new URL(withProtocol); } catch { throw new Error("Проверьте адрес сайта"); }
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname) {
      throw new Error("Поддерживаются только http- и https-сайты");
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
    const siteList = document.getElementById("site-list");
    const panelTabButtons = new Map(PANEL_TABS.map(panel => [
      panel.id,
      document.getElementById(panel.buttonId),
    ]));
    const addButton = document.getElementById("add-site-button");
    const addForm = document.getElementById("add-site-form");
    const urlInput = document.getElementById("site-url-input");
    const errorMessage = document.getElementById("add-site-error");
    const cancelButton = document.getElementById("add-site-cancel");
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
    const removeSeparator = document.getElementById("site-context-remove-separator");
    const removeMenuItem = document.getElementById("site-context-remove");
    let sites = parseSites();
    let activeSiteId = Services.prefs.getStringPref(ACTIVE_SITE_PREF, "");
    let activePanelId = Services.prefs.getStringPref(ACTIVE_PANEL_PREF, "");
    const siteBrowsers = new Map();
    const panelBrowsers = new Map();
    let siteOpen = false;
    let formOpenedFromRail = false;
    let contextItemKey = "";
    let contextSiteId = "";
    let floatingItems = parseFloatingItems();
    let mobileItems = parseMobileItems();
    let preferredColorScheme = "light";

    const applyColorScheme = browser => {
      browser.style.colorScheme = preferredColorScheme;
      if (browser.browsingContext) {
        browser.browsingContext.prefersColorSchemeOverride = preferredColorScheme;
      }
    };

    connectZenTheme(colorScheme => {
      preferredColorScheme = colorScheme;
      for (const siteBrowser of siteBrowsers.values()) applyColorScheme(siteBrowser);
      for (const panelBrowser of panelBrowsers.values()) applyColorScheme(panelBrowser);
    });

    const getChromeWindow = () => window.browsingContext?.topChromeWindow
      || window.docShell?.chromeEventHandler?.ownerGlobal;

    const getActiveItemKey = () => activeSiteId
      ? `site:${activeSiteId}`
      : activePanelId
        ? `panel:${activePanelId}`
        : "";

    const isItemFloating = itemKey => Services.prefs.getBoolPref(FLOAT_PREF, false)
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
      const panelBox = getChromeWindow()?.document.getElementById("avo-web-panel-box");
      const currentWidth = Math.round(panelBox?.getBoundingClientRect().width || 0);
      return currentWidth >= 320
        ? currentWidth
        : Services.prefs.getIntPref(EXPANDED_WIDTH_PREF, 360);
    };

    const syncPanelWidthState = () => {
      const chromeWindow = getChromeWindow();
      const itemKey = siteOpen ? getActiveItemKey() : "";
      const widths = parseSeparateWidths();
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
          console.debug("[Avo Web Panel] Panel transparency unavailable", error);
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
      renderSites();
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
          getChromeWindow()?.document.getElementById("avo-web-panel-box")?.style.setProperty(
            "--avo-web-panel-rail-width",
            `${railWidth}px`
          );
        }
      }
    };

    const syncFloatMenuItems = () => {
      const allFloating = Services.prefs.getBoolPref(FLOAT_PREF, false);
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
      siteModeMenu.hidden = !isSite;
      if (isSite) {
        const isMobile = mobileItems.has(contextItemKey);
        desktopModeMenuItem.toggleAttribute("checked", !isMobile);
        mobileModeMenuItem.toggleAttribute("checked", isMobile);
      }
      separateWidthMenuItem.toggleAttribute(
        "checked",
        Boolean(
          contextItemKey
          && Object.prototype.hasOwnProperty.call(parseSeparateWidths(), contextItemKey)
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

    const setFormOpen = open => {
      if (open) {
        formOpenedFromRail = !siteOpen;
        setSiteOpen(true);
      }
      addForm.hidden = !open;
      addButton.setAttribute("aria-expanded", String(open));
      errorMessage.textContent = "";
      if (open) requestAnimationFrame(() => urlInput.focus());
      else {
        urlInput.value = "";
        addButton.focus();
        if (formOpenedFromRail) {
          formOpenedFromRail = false;
          setSiteOpen(false);
        }
      }
    };

    const showEmptyState = () => {
      activeSiteId = "";
      activePanelId = "";
      if (Services.prefs.prefHasUserValue(ACTIVE_SITE_PREF)) Services.prefs.clearUserPref(ACTIVE_SITE_PREF);
      if (Services.prefs.prefHasUserValue(ACTIVE_PANEL_PREF)) Services.prefs.clearUserPref(ACTIVE_PANEL_PREF);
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
      Services.prefs.setStringPref(ACTIVE_PANEL_PREF, panel.id);
      if (Services.prefs.prefHasUserValue(ACTIVE_SITE_PREF)) Services.prefs.clearUserPref(ACTIVE_SITE_PREF);
      setSiteOpen(true);
      hideBrowsers();
      emptyState.hidden = true;
      getPanelBrowser(panel).hidden = false;
      renderActiveState();
    };

    const loadSite = site => {
      if (siteOpen && activeSiteId === site.id) {
        setSiteOpen(false);
        renderSites();
        return;
      }

      activeSiteId = site.id;
      activePanelId = "";
      Services.prefs.setStringPref(ACTIVE_SITE_PREF, site.id);
      if (Services.prefs.prefHasUserValue(ACTIVE_PANEL_PREF)) Services.prefs.clearUserPref(ACTIVE_PANEL_PREF);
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
      saveSites(sites);
      if (floatingItems.delete(floatingKey)) saveFloatingItems(floatingItems);
      const separateWidths = parseSeparateWidths();
      if (Object.prototype.hasOwnProperty.call(separateWidths, floatingKey)) {
        delete separateWidths[floatingKey];
        saveSeparateWidths(separateWidths);
      }
      if (mobileItems.delete(mobileKey)) saveMobileItems(mobileItems);
      if (wasActive) {
        const replacement = sites[removedIndex] || sites[removedIndex - 1];
        replacement ? loadSite(replacement) : showEmptyState();
      }
      renderSites();
    };

    function renderSites() {
      siteList.replaceChildren();
      for (const site of sites) {
        const item = document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        item.className = "site-item";
        item.setAttribute("role", "listitem");

        const button = document.createElementNS("http://www.w3.org/1999/xhtml", "button");
        button.className = "site-button";
        button.type = "button";
        button.title = site.title;
        button.setAttribute("aria-label", `Открыть ${site.title}`);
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
        siteList.append(item);
      }
    }

    addButton.setAttribute("aria-expanded", "false");
    addButton.setAttribute("aria-controls", "add-site-form");
    addButton.addEventListener("click", () => setFormOpen(addForm.hidden));
    homeMenuItem.addEventListener("command", goHomeContextItem);
    reloadMenuItem.addEventListener("command", reloadContextItem);
    for (const panel of PANEL_TABS) {
      const button = panelTabButtons.get(panel.id);
      button.addEventListener("click", () => loadPanel(panel));
      button.addEventListener("contextmenu", event => openContextMenu(
        event,
        `panel:${panel.id}`
      ));
    }
    cancelButton.addEventListener("click", () => setFormOpen(false));
    separateWidthMenuItem.addEventListener("command", () => {
      if (!contextItemKey) return;
      const widths = parseSeparateWidths();
      if (Object.prototype.hasOwnProperty.call(widths, contextItemKey)) {
        delete widths[contextItemKey];
      } else {
        widths[contextItemKey] = getPanelWidthForSeparateMode();
      }
      saveSeparateWidths(widths);
      syncFloatMenuItems();
      syncPanelWidthState();
    });
    desktopModeMenuItem.addEventListener("command", () => {
      if (!contextSiteId) return;
      mobileItems.delete(contextItemKey);
      saveMobileItems(mobileItems);
      applySiteMode(siteBrowsers.get(contextSiteId), false, true);
      syncFloatMenuItems();
    });
    mobileModeMenuItem.addEventListener("command", () => {
      if (!contextSiteId) return;
      mobileItems.add(contextItemKey);
      saveMobileItems(mobileItems);
      applySiteMode(siteBrowsers.get(contextSiteId), true, true);
      syncFloatMenuItems();
    });
    floatThisMenuItem.addEventListener("command", () => {
      if (!contextItemKey) return;
      const allFloating = Services.prefs.getBoolPref(FLOAT_PREF, false);
      if (allFloating) {
        Services.prefs.setBoolPref(FLOAT_PREF, false);
        floatingItems.add(contextItemKey);
      } else if (floatingItems.has(contextItemKey)) {
        floatingItems.delete(contextItemKey);
      } else {
        floatingItems.add(contextItemKey);
      }
      saveFloatingItems(floatingItems);
      syncFloatMenuItems();
      syncActiveFloatMode();
    });
    floatAllMenuItem.addEventListener("command", () => {
      const enabled = !Services.prefs.getBoolPref(FLOAT_PREF, false);
      Services.prefs.setBoolPref(FLOAT_PREF, enabled);
      if (enabled && floatingItems.size) {
        floatingItems.clear();
        saveFloatingItems(floatingItems);
      }
      syncFloatMenuItems();
      syncActiveFloatMode();
    });
    floatResetMenuItem.addEventListener("command", () => {
      Services.prefs.setBoolPref(FLOAT_PREF, false);
      floatingItems.clear();
      saveFloatingItems(floatingItems);
      syncFloatMenuItems();
      syncActiveFloatMode();
    });
    removeMenuItem.addEventListener("command", () => {
      if (contextSiteId) removeSite(contextSiteId);
      contextSiteId = "";
    });
    addForm.addEventListener("submit", event => {
      event.preventDefault();
      try {
        const url = normalizeURL(urlInput.value);
        const existing = sites.find(site => site.url === url.href);
        if (existing) { setFormOpen(false); loadSite(existing); return; }
        const site = { id: crypto.randomUUID(), url: url.href, title: titleFromURL(url) };
        sites.push(site);
        saveSites(sites);
        setFormOpen(false);
        loadSite(site);
      } catch (error) {
        errorMessage.textContent = error.message;
        urlInput.setAttribute("aria-invalid", "true");
        urlInput.focus();
      }
    });

    urlInput.addEventListener("input", () => {
      errorMessage.textContent = "";
      urlInput.removeAttribute("aria-invalid");
    });
    window.addEventListener("keydown", event => {
      if (event.key === "Escape" && !addForm.hidden) { event.preventDefault(); setFormOpen(false); }
    });

    renderActiveState();
    setSiteOpen(false);
  }, { once: true });
})();
