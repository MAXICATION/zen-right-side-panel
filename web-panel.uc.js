(() => {
  // Compatibility cleanup for the pre-public-release sidebar implementation.
  const OLD_SIDEBAR_COMMAND_ID = "avoWebPanelTestSidebar";
  const PANEL_BOX_ID = "zen-right-side-panel-box";
  const PANEL_BROWSER_ID = "zen-right-side-panel-browser";
  const PANEL_URL = "chrome://sine/content/zen-right-side-panel/web-panel.xhtml";
  const FLOAT_PREF = "mod.zen-right-side-panel.float";
  const SEPARATE_WIDTHS_PREF = "mod.zen-right-side-panel.separate-widths";
  const PANEL_STATE_EVENT = "ZenRightSidePanelStateChange";
  const FLOAT_STATE_EVENT = "ZenRightSidePanelFloatChange";
  const OPEN_NATIVE_NEW_TAB_PROP = "ZenRightSidePanelOpenNativeNewTab";
  const ADD_SITE_FROM_NATIVE_URL_PROP = "ZenRightSidePanelAddSiteFromURL";
  const EXPANDED_WIDTH_PREF = "mod.zen-right-side-panel.expanded-width";
  // Keep the old prefix only long enough to migrate existing local installs.
  const LEGACY_PREF_PREFIX = "mod.avo-web-panel-test";
  const PREF_MIGRATIONS = [
    ["active-site", "string"],
    ["active-panel", "string"],
    ["expanded-width", "int"],
    ["float", "bool"],
    ["floating-items", "string"],
    ["item-order", "string"],
    ["mobile-items", "string"],
    ["separate-widths", "string"],
    ["sites", "string"],
  ];
  const MIN_EXPANDED_WIDTH = 320;
  const MAX_EXPANDED_VIEWPORT_RATIO = 2 / 3;
  const DEFAULT_EXPANDED_WIDTH = 360;
  const DEFAULT_RAIL_WIDTH = 60;

  let activeWidthKey = "";
  let activeWidthIsSeparate = false;

  if (location.href !== "chrome://browser/content/browser.xhtml") return;

  for (const [suffix, type] of PREF_MIGRATIONS) {
    const oldPref = `${LEGACY_PREF_PREFIX}.${suffix}`;
    const newPref = `mod.zen-right-side-panel.${suffix}`;
    if (
      !Services.prefs.prefHasUserValue(oldPref)
      || Services.prefs.prefHasUserValue(newPref)
    ) {
      continue;
    }

    try {
      if (type === "bool") {
        Services.prefs.setBoolPref(newPref, Services.prefs.getBoolPref(oldPref));
      } else if (type === "int") {
        Services.prefs.setIntPref(newPref, Services.prefs.getIntPref(oldPref));
      } else {
        Services.prefs.setStringPref(newPref, Services.prefs.getStringPref(oldPref));
      }
      Services.prefs.clearUserPref(oldPref);
    } catch (error) {
      console.warn("[Zen Right Side Panel] Failed to migrate preferences", error);
    }
  }

  if (document.getElementById(PANEL_BOX_ID)) return;

  const tabbox = document.getElementById("tabbrowser-tabbox");
  const tabpanels = document.getElementById("tabbrowser-tabpanels");
  if (!tabbox || !tabpanels) return;

  // Clean up a restored instance of the old SidebarController-based panel.
  const controller = window.SidebarController;
  if (controller?.currentID === OLD_SIDEBAR_COMMAND_ID) controller.hide();
  controller?.sidebars.delete(OLD_SIDEBAR_COMMAND_ID);
  controller?.toolsAndExtensions.delete(OLD_SIDEBAR_COMMAND_ID);
  document.getElementById("menu_avoWebPanelTestSidebar")?.remove();
  document.getElementById("menu_avoWebPanelTestSidebar-switcher")?.remove();

  const panelBox = document.createXULElement("vbox");
  panelBox.id = PANEL_BOX_ID;
  panelBox.setAttribute("class", "chromeclass-extrachrome chrome-block");

  const panelBrowser = document.createXULElement("browser");
  panelBrowser.id = PANEL_BROWSER_ID;
  panelBrowser.setAttribute("flex", "1");
  panelBrowser.setAttribute("autoscroll", "false");
  panelBrowser.setAttribute("disablehistory", "true");
  panelBrowser.setAttribute("disablefullscreen", "true");
  panelBrowser.setAttribute("transparent", "true");
  panelBrowser.setAttribute("tooltip", "aHTMLTooltip");
  panelBrowser.setAttribute("src", PANEL_URL);
  panelBox.appendChild(panelBrowser);

  let activeNativeNewTabBridge = null;

  const stopNativeNewTabBridge = () => {
    const bridge = activeNativeNewTabBridge;
    if (!bridge) return;
    activeNativeNewTabBridge = null;
    if (bridge.urlbar._loadURL === bridge.interceptLoadURL) {
      bridge.urlbar._loadURL = bridge.originalLoadURL;
    }
    window.removeEventListener("ZenURLBarClosed", bridge.onURLBarClosed);
  };

  const addNativeURLToPanel = rawURL => {
    const addSite = panelBrowser.contentWindow?.[ADD_SITE_FROM_NATIVE_URL_PROP];
    if (typeof addSite !== "function") return false;
    try {
      return Boolean(addSite(String(rawURL)));
    } catch (error) {
      console.error("[Zen Right Side Panel] Failed to route native new-tab URL", error);
      return false;
    }
  };

  const openNativeNewTabForPanel = () => {
    const urlbar = window.gURLBar;
    const zenUIManager = window.gZenUIManager;
    if (
      !urlbar
      || typeof urlbar._loadURL !== "function"
      || typeof zenUIManager?.handleNewTab !== "function"
    ) {
      return false;
    }

    // A native new-tab popup may belong to a normal browser action. Never
    // attach the panel route to an already-running native session.
    if (urlbar.hasAttribute("zen-newtab")) return false;
    stopNativeNewTabBridge();

    const originalLoadURL = urlbar._loadURL;
    const onURLBarClosed = () => stopNativeNewTabBridge();
    const interceptLoadURL = function(...args) {
      const bridge = activeNativeNewTabBridge;
      if (bridge?.interceptLoadURL !== interceptLoadURL) {
        return originalLoadURL.apply(this, args);
      }

      const rawURL = args[0];
      if (!addNativeURLToPanel(rawURL)) {
        stopNativeNewTabBridge();
        return originalLoadURL.apply(this, args);
      }

      // UrlbarInput normally calls this before _loadURL. Calling the handler
      // here as well covers direct Enter/heuristic navigation and keeps the
      // native popup cleanup scoped to this panel invocation.
      const closeHandler = urlbar._zenHandleUrlbarClose;
      if (typeof closeHandler === "function") closeHandler(true, true);
      else zenUIManager.handleUrlbarClose(true, true);
      stopNativeNewTabBridge();
      return undefined;
    };

    activeNativeNewTabBridge = {
      interceptLoadURL,
      onURLBarClosed,
      originalLoadURL,
      urlbar,
    };
    urlbar._loadURL = interceptLoadURL;
    window.addEventListener("ZenURLBarClosed", onURLBarClosed);

    const handled = zenUIManager.handleNewTab(false, false, "tab", true);
    if (!handled) stopNativeNewTabBridge();
    return Boolean(handled);
  };

  window[OPEN_NATIVE_NEW_TAB_PROP] = openNativeNewTabForPanel;

  const resizeHandle = document.createXULElement("box");
  resizeHandle.id = "zen-right-side-panel-resize-handle";
  resizeHandle.setAttribute("role", "separator");
  resizeHandle.setAttribute("aria-orientation", "vertical");
  resizeHandle.setAttribute("aria-label", "Resize panel");
  panelBox.appendChild(resizeHandle);
  tabbox.insertBefore(panelBox, tabpanels.nextSibling);

  const railReserve = document.createXULElement("vbox");
  railReserve.id = "zen-right-side-panel-rail-reserve";
  railReserve.setAttribute("class", "chromeclass-extrachrome chrome-block");
  railReserve.hidden = true;
  tabbox.insertBefore(railReserve, panelBox);

  const style = document.createElementNS(
    "http://www.w3.org/1999/xhtml",
    "style"
  );
  style.textContent = `
    #tabbrowser-tabbox {
      position: relative !important;
    }

    #zen-tabbox-wrapper:has(#${PANEL_BOX_ID}) {
      margin-inline-end: 0 !important;
    }

    #${PANEL_BOX_ID} {
      position: relative !important;
      z-index: 1 !important;
      order: 100 !important;
      -moz-box-ordinal-group: 100 !important;
      box-sizing: border-box !important;
      width: var(--zen-right-side-panel-rail-width, ${DEFAULT_RAIL_WIDTH}px) !important;
      min-width: var(--zen-right-side-panel-rail-width, ${DEFAULT_RAIL_WIDTH}px) !important;
      max-width: var(--zen-right-side-panel-rail-width, ${DEFAULT_RAIL_WIDTH}px) !important;
      margin: 0 !important;
      margin-inline-start: calc(-1 * var(--zen-element-separation, 0px)) !important;
      padding: 0 !important;
      overflow: hidden !important;
      border: 0 !important;
      border-radius: var(--border-radius-medium) !important;
      background: transparent !important;
      color: var(--toolbox-text-color) !important;
      box-shadow: none !important;
    }

    #${PANEL_BOX_ID}[zen-right-side-panel-expanded] {
      width: max(${MIN_EXPANDED_WIDTH}px, min(${MAX_EXPANDED_VIEWPORT_RATIO * 100}vw, var(--zen-right-side-panel-expanded-width, ${DEFAULT_EXPANDED_WIDTH}px))) !important;
      min-width: max(${MIN_EXPANDED_WIDTH}px, min(${MAX_EXPANDED_VIEWPORT_RATIO * 100}vw, var(--zen-right-side-panel-expanded-width, ${DEFAULT_EXPANDED_WIDTH}px))) !important;
      max-width: max(${MIN_EXPANDED_WIDTH}px, min(${MAX_EXPANDED_VIEWPORT_RATIO * 100}vw, var(--zen-right-side-panel-expanded-width, ${DEFAULT_EXPANDED_WIDTH}px))) !important;
    }

    #${PANEL_BOX_ID}[zen-right-side-panel-expanded]:not([zen-right-side-panel-floating]) {
      margin-inline-start: 0 !important;
    }

    #${PANEL_BOX_ID}[zen-right-side-panel-floating] {
      position: absolute !important;
      inset-block: 0 !important;
      inset-inline-end: 0 !important;
      height: auto !important;
      margin: 0 !important;
      z-index: 20 !important;
      box-shadow: 0 8px 28px rgb(0 0 0 / 35%) !important;
    }

    :root[inDOMFullscreen="true"] #${PANEL_BOX_ID},
    :root[inDOMFullscreen="true"] #zen-right-side-panel-rail-reserve {
      display: none !important;
    }

    #zen-right-side-panel-rail-reserve {
      position: relative !important;
      order: 100 !important;
      -moz-box-ordinal-group: 100 !important;
      box-sizing: border-box !important;
      width: ${DEFAULT_RAIL_WIDTH}px !important;
      min-width: ${DEFAULT_RAIL_WIDTH}px !important;
      max-width: ${DEFAULT_RAIL_WIDTH}px !important;
      margin: 0 !important;
      margin-inline-start: calc(-1 * var(--zen-element-separation, 0px)) !important;
      padding: 0 !important;
      overflow: hidden !important;
      border: 0 !important;
      background: transparent !important;
    }

    #zen-right-side-panel-resize-handle {
      display: none !important;
      position: absolute !important;
      inset-block: 0 !important;
      inset-inline-start: 0 !important;
      z-index: 30 !important;
      width: 7px !important;
      min-width: 7px !important;
      cursor: ew-resize !important;
      background: transparent !important;
    }

    #${PANEL_BOX_ID}[zen-right-side-panel-expanded] > #zen-right-side-panel-resize-handle {
      display: block !important;
    }

    :root[zen-right-side-panel-resizing],
    :root[zen-right-side-panel-resizing] * {
      cursor: ew-resize !important;
      user-select: none !important;
    }

    :root[zen-right-side-panel-resizing] #${PANEL_BROWSER_ID} {
      pointer-events: none !important;
    }

    #${PANEL_BROWSER_ID} {
      box-sizing: border-box !important;
      width: 100% !important;
      min-width: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      overflow: hidden !important;
      border: 0 !important;
      background: transparent !important;
      color: inherit !important;
      box-shadow: none !important;
    }

  `;
  document.documentElement.appendChild(style);

  const getExpandedWidth = () => {
    const savedWidth = Services.prefs.getIntPref(
      EXPANDED_WIDTH_PREF,
      DEFAULT_EXPANDED_WIDTH
    );
    return savedWidth >= MIN_EXPANDED_WIDTH
      ? Math.min(savedWidth, getMaxExpandedWidth())
      : DEFAULT_EXPANDED_WIDTH;
  };

  const readSeparateWidths = () => {
    try {
      const value = JSON.parse(Services.prefs.getStringPref(SEPARATE_WIDTHS_PREF, "{}"));
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch {
      return {};
    }
  };

  const saveExpandedWidth = width => {
    if (activeWidthIsSeparate && activeWidthKey) {
      const widths = readSeparateWidths();
      widths[activeWidthKey] = width;
      Services.prefs.setStringPref(SEPARATE_WIDTHS_PREF, JSON.stringify(widths));
      return;
    }
    Services.prefs.setIntPref(EXPANDED_WIDTH_PREF, width);
  };

  const getMaxExpandedWidth = () => Math.max(
    MIN_EXPANDED_WIDTH,
    Math.floor(window.innerWidth * MAX_EXPANDED_VIEWPORT_RATIO)
  );

  const setExpandedWidth = (width, save = false) => {
    const nextWidth = Math.max(
      MIN_EXPANDED_WIDTH,
      Math.min(Math.round(width), getMaxExpandedWidth())
    );
    panelBox.style.setProperty("--zen-right-side-panel-expanded-width", `${nextWidth}px`);
    resizeHandle.setAttribute("aria-valuenow", String(nextWidth));
    resizeHandle.setAttribute("aria-valuemin", String(MIN_EXPANDED_WIDTH));
    resizeHandle.setAttribute("aria-valuemax", String(getMaxExpandedWidth()));
    if (save) saveExpandedWidth(nextWidth);
  };

  let stopResizing = null;

  const startResizing = event => {
    if (event.button !== 0 || !panelBox.hasAttribute("zen-right-side-panel-expanded")) return;
    event.preventDefault();

    const startX = event.screenX;
    const startWidth = panelBox.getBoundingClientRect().width;
    const isRTL = getComputedStyle(panelBox).direction === "rtl";

    panelBox.setAttribute("zen-right-side-panel-resizing", "true");
    document.documentElement.setAttribute("zen-right-side-panel-resizing", "true");

    const onMouseMove = moveEvent => {
      const delta = isRTL
        ? moveEvent.screenX - startX
        : startX - moveEvent.screenX;
      setExpandedWidth(startWidth + delta);
    };

    const onMouseUp = () => {
      const width = panelBox.getBoundingClientRect().width;
      panelBox.removeAttribute("zen-right-side-panel-resizing");
      document.documentElement.removeAttribute("zen-right-side-panel-resizing");
      window.removeEventListener("mousemove", onMouseMove, true);
      window.removeEventListener("mouseup", onMouseUp, true);
      window.removeEventListener("blur", onMouseUp, true);
      setExpandedWidth(width, true);
      stopResizing = null;
    };

    stopResizing = onMouseUp;
    window.addEventListener("mousemove", onMouseMove, true);
    window.addEventListener("mouseup", onMouseUp, true);
    window.addEventListener("blur", onMouseUp, true);
  };

  resizeHandle.addEventListener("mousedown", startResizing);

  const setRailOnly = railOnly => {
    panelBox.toggleAttribute("zen-right-side-panel-expanded", !railOnly);
    if (railOnly) {
      panelBox.style.setProperty(
        "--zen-right-side-panel-rail-width",
        `${DEFAULT_RAIL_WIDTH}px`
      );
      panelBox.style.removeProperty("--zen-right-side-panel-expanded-width");
    } else {
      panelBox.style.removeProperty("--zen-right-side-panel-rail-width");
      setExpandedWidth(getExpandedWidth());
    }
  };

  const applyFloatMode = (enabled = Services.prefs.getBoolPref(FLOAT_PREF, false)) => {
    panelBox.toggleAttribute("zen-right-side-panel-floating", enabled);
    railReserve.hidden = !enabled;
  };

  const onPanelStateChange = event => {
    const detail = event.detail && typeof event.detail === "object"
      ? event.detail
      : { open: Boolean(event.detail) };
    activeWidthKey = detail.open ? detail.itemKey || "" : "";
    activeWidthIsSeparate = Boolean(detail.open && detail.separate && activeWidthKey);
    setRailOnly(!detail.open);
    if (detail.open && activeWidthIsSeparate && Number.isFinite(detail.width)) {
      setExpandedWidth(detail.width);
    }
  };
  const onFloatStateChange = event => applyFloatMode(
    typeof event.detail === "boolean" ? event.detail : undefined
  );
  window.addEventListener(PANEL_STATE_EVENT, onPanelStateChange);
  window.addEventListener(FLOAT_STATE_EVENT, onFloatStateChange);

  setRailOnly(true);
  applyFloatMode();

  addUnloadListener(() => {
    stopNativeNewTabBridge();
    if (window[OPEN_NATIVE_NEW_TAB_PROP] === openNativeNewTabForPanel) {
      delete window[OPEN_NATIVE_NEW_TAB_PROP];
    }
    stopResizing?.();
    resizeHandle.removeEventListener("mousedown", startResizing);
    window.removeEventListener(PANEL_STATE_EVENT, onPanelStateChange);
    window.removeEventListener(FLOAT_STATE_EVENT, onFloatStateChange);
    railReserve.remove();
    panelBox.remove();
    style.remove();
  });
})();
