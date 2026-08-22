(() => {
  const LEGACY_COMMAND_ID = "avoWebPanelTestSidebar";
  const PANEL_BOX_ID = "avo-web-panel-box";
  const PANEL_BROWSER_ID = "avo-web-panel-browser";
  const PANEL_URL = "chrome://sine/content/avo-web-panel-test/web-panel.xhtml";
  const FLOAT_PREF = "mod.avo-web-panel-test.float";
  const SEPARATE_WIDTHS_PREF = "mod.avo-web-panel-test.separate-widths";
  const PANEL_STATE_EVENT = "AvoWebPanelStateChange";
  const FLOAT_STATE_EVENT = "AvoWebPanelFloatChange";
  const EXPANDED_WIDTH_PREF = "mod.avo-web-panel-test.expanded-width";
  const MIN_EXPANDED_WIDTH = 320;
  const MAX_EXPANDED_WIDTH = 720;
  const DEFAULT_EXPANDED_WIDTH = 360;
  const DEFAULT_RAIL_WIDTH = 60;

  let activeWidthKey = "";
  let activeWidthIsSeparate = false;

  if (
    location.href !== "chrome://browser/content/browser.xhtml"
    || document.getElementById(PANEL_BOX_ID)
  ) {
    return;
  }

  const tabbox = document.getElementById("tabbrowser-tabbox");
  const tabpanels = document.getElementById("tabbrowser-tabpanels");
  if (!tabbox || !tabpanels) return;

  // Clean up a restored instance of the old SidebarController-based panel.
  const controller = window.SidebarController;
  if (controller?.currentID === LEGACY_COMMAND_ID) controller.hide();
  controller?.sidebars.delete(LEGACY_COMMAND_ID);
  controller?.toolsAndExtensions.delete(LEGACY_COMMAND_ID);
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

  const resizeHandle = document.createXULElement("box");
  resizeHandle.id = "avo-web-panel-resize-handle";
  resizeHandle.setAttribute("role", "separator");
  resizeHandle.setAttribute("aria-orientation", "vertical");
  resizeHandle.setAttribute("aria-label", "Изменить ширину панели");
  panelBox.appendChild(resizeHandle);
  tabbox.insertBefore(panelBox, tabpanels.nextSibling);

  const railReserve = document.createXULElement("vbox");
  railReserve.id = "avo-web-panel-rail-reserve";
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
      width: var(--avo-web-panel-rail-width, ${DEFAULT_RAIL_WIDTH}px) !important;
      min-width: var(--avo-web-panel-rail-width, ${DEFAULT_RAIL_WIDTH}px) !important;
      max-width: var(--avo-web-panel-rail-width, ${DEFAULT_RAIL_WIDTH}px) !important;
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

    #${PANEL_BOX_ID}[avo-web-panel-expanded] {
      width: min(75vw, var(--avo-web-panel-expanded-width, ${DEFAULT_EXPANDED_WIDTH}px)) !important;
      min-width: min(75vw, var(--avo-web-panel-expanded-width, ${DEFAULT_EXPANDED_WIDTH}px)) !important;
      max-width: min(75vw, var(--avo-web-panel-expanded-width, ${DEFAULT_EXPANDED_WIDTH}px)) !important;
    }

    #${PANEL_BOX_ID}[avo-web-panel-expanded]:not([avo-web-panel-floating]) {
      margin-inline-start: 0 !important;
    }

    #${PANEL_BOX_ID}[avo-web-panel-floating] {
      position: absolute !important;
      inset-block: 0 !important;
      inset-inline-end: 0 !important;
      height: auto !important;
      margin: 0 !important;
      z-index: 20 !important;
      box-shadow: 0 8px 28px rgb(0 0 0 / 35%) !important;
    }

    #avo-web-panel-rail-reserve {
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

    #avo-web-panel-resize-handle {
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

    #${PANEL_BOX_ID}[avo-web-panel-expanded] > #avo-web-panel-resize-handle {
      display: block !important;
    }

    #${PANEL_BOX_ID}[avo-web-panel-expanded] > #avo-web-panel-resize-handle:hover,
    #${PANEL_BOX_ID}[avo-web-panel-resizing] > #avo-web-panel-resize-handle {
      background: color-mix(in srgb, AccentColor 42%, transparent) !important;
    }

    :root[avo-web-panel-resizing],
    :root[avo-web-panel-resizing] * {
      cursor: ew-resize !important;
      user-select: none !important;
    }

    :root[avo-web-panel-resizing] #${PANEL_BROWSER_ID} {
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
      ? Math.min(savedWidth, MAX_EXPANDED_WIDTH)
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
    Math.min(MAX_EXPANDED_WIDTH, Math.floor(window.innerWidth * 0.75))
  );

  const setExpandedWidth = (width, save = false) => {
    const nextWidth = Math.max(
      MIN_EXPANDED_WIDTH,
      Math.min(Math.round(width), getMaxExpandedWidth())
    );
    panelBox.style.setProperty("--avo-web-panel-expanded-width", `${nextWidth}px`);
    resizeHandle.setAttribute("aria-valuenow", String(nextWidth));
    resizeHandle.setAttribute("aria-valuemin", String(MIN_EXPANDED_WIDTH));
    resizeHandle.setAttribute("aria-valuemax", String(getMaxExpandedWidth()));
    if (save) saveExpandedWidth(nextWidth);
  };

  let stopResizing = null;

  const startResizing = event => {
    if (event.button !== 0 || !panelBox.hasAttribute("avo-web-panel-expanded")) return;
    event.preventDefault();

    const startX = event.screenX;
    const startWidth = panelBox.getBoundingClientRect().width;
    const isRTL = getComputedStyle(panelBox).direction === "rtl";

    panelBox.setAttribute("avo-web-panel-resizing", "true");
    document.documentElement.setAttribute("avo-web-panel-resizing", "true");

    const onMouseMove = moveEvent => {
      const delta = isRTL
        ? moveEvent.screenX - startX
        : startX - moveEvent.screenX;
      setExpandedWidth(startWidth + delta);
    };

    const onMouseUp = () => {
      const width = panelBox.getBoundingClientRect().width;
      panelBox.removeAttribute("avo-web-panel-resizing");
      document.documentElement.removeAttribute("avo-web-panel-resizing");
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
    panelBox.toggleAttribute("avo-web-panel-expanded", !railOnly);
    if (railOnly) {
      panelBox.style.setProperty(
        "--avo-web-panel-rail-width",
        `${DEFAULT_RAIL_WIDTH}px`
      );
      panelBox.style.removeProperty("--avo-web-panel-expanded-width");
    } else {
      panelBox.style.removeProperty("--avo-web-panel-rail-width");
      setExpandedWidth(getExpandedWidth());
    }
  };

  const applyFloatMode = (enabled = Services.prefs.getBoolPref(FLOAT_PREF, false)) => {
    panelBox.toggleAttribute("avo-web-panel-floating", enabled);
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
    stopResizing?.();
    resizeHandle.removeEventListener("mousedown", startResizing);
    window.removeEventListener(PANEL_STATE_EVENT, onPanelStateChange);
    window.removeEventListener(FLOAT_STATE_EVENT, onFloatStateChange);
    railReserve.remove();
    panelBox.remove();
    style.remove();
  });
})();
