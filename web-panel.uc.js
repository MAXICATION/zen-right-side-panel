(() => {
  const COMMAND_ID = "avoWebPanelTestSidebar";
  const MENU_ID = "menu_avoWebPanelTestSidebar";
  const TITLE = "Web Panel Test";
  const PANEL_URL =
    "chrome://sine/content/avo-web-panel-test/web-panel.xhtml";
  const ICON_URL = "chrome://global/skin/icons/defaultFavicon.svg";
  const FLOAT_PREF = "mod.avo-web-panel-test.float";
  const FLOAT_BUTTON_ID = "avo-web-panel-float-toggle";
  const FLOAT_STYLE_ID = "avo-web-panel-float-style";

  if (location.href !== "chrome://browser/content/browser.xhtml") {
    return;
  }

  const controller = window.SidebarController;
  if (!controller || controller.sidebars.has(COMMAND_ID)) {
    return;
  }

  const sidebarBox = document.getElementById("sidebar-box");
  const sidebarSplitter = document.getElementById("sidebar-splitter");

  const style = document.createElementNS(
    "http://www.w3.org/1999/xhtml",
    "style"
  );
  style.id = FLOAT_STYLE_ID;
  style.textContent = `
    #tabbrowser-tabbox {
      position: relative !important;
    }

    #sidebar-box[avo-web-panel-floating="true"] {
      position: relative !important;
      z-index: 20 !important;
      box-shadow: 0 8px 28px rgb(0 0 0 / 35%) !important;
    }

    #sidebar-box[avo-web-panel-floating="true"] + #sidebar-splitter {
      display: none !important;
    }

    #${FLOAT_BUTTON_ID} {
      appearance: none;
      min-width: 0;
      margin-inline: 4px;
      padding: 4px 8px;
      border: 0;
      border-radius: var(--toolbarbutton-border-radius);
      color: inherit;
      background: transparent;
    }

    #${FLOAT_BUTTON_ID}:hover {
      background: var(--toolbarbutton-hover-background);
    }

    #${FLOAT_BUTTON_ID}[checked="true"] {
      background: var(--toolbarbutton-active-background);
      color: var(--button-primary-bgcolor);
    }
  `;
  document.documentElement.appendChild(style);

  const floatButton = document.createXULElement("toolbarbutton");
  floatButton.id = FLOAT_BUTTON_ID;
  floatButton.setAttribute("label", "Float");
  floatButton.setAttribute("type", "checkbox");
  floatButton.setAttribute(
    "tooltiptext",
    "Float: накладывать панель поверх страницы"
  );

  const closeButton = document.getElementById("sidebar-close");
  closeButton.parentNode.insertBefore(floatButton, closeButton);

  const clearFloatingLayout = () => {
    sidebarBox.style.removeProperty("margin-inline-start");
    sidebarBox.style.removeProperty("margin-inline-end");
    sidebarBox.style.removeProperty("z-index");
    sidebarSplitter.style.removeProperty("display");
  };

  const updateFloatingLayout = () => {
    if (!sidebarBox.hasAttribute("avo-web-panel-floating")) {
      clearFloatingLayout();
      return;
    }

    const width = Math.ceil(sidebarBox.getBoundingClientRect().width);
    if (!width) {
      return;
    }

    const positionEnd = sidebarBox.hasAttribute("sidebar-positionend");
    sidebarBox.style.setProperty(
      "margin-inline-start",
      positionEnd ? `-${width}px` : "0px",
      "important"
    );
    sidebarBox.style.setProperty(
      "margin-inline-end",
      positionEnd ? "0px" : `-${width}px`,
      "important"
    );
    sidebarBox.style.setProperty("z-index", "20", "important");
    sidebarSplitter.style.setProperty("display", "none", "important");
  };

  const floatingResizeObserver = new ResizeObserver(updateFloatingLayout);
  floatingResizeObserver.observe(sidebarBox);

  const applyFloatMode = (activeView = controller.currentID) => {
    const isOurPanel = activeView === COMMAND_ID;
    const isFloating =
      isOurPanel && Services.prefs.getBoolPref(FLOAT_PREF, false);

    floatButton.hidden = !isOurPanel;
    floatButton.setAttribute("checked", String(isFloating));
    sidebarBox.toggleAttribute("avo-web-panel-floating", isFloating);
    requestAnimationFrame(updateFloatingLayout);
  };

  floatButton.addEventListener("command", () => {
    const enabled = !Services.prefs.getBoolPref(FLOAT_PREF, false);
    Services.prefs.setBoolPref(FLOAT_PREF, enabled);
    applyFloatMode(COMMAND_ID);
  });

  const onSidebarShow = (event) => applyFloatMode(event.detail.viewId);
  const onSidebarHide = () => applyFloatMode("");
  const sidebarSwitcher = document.getElementById("sidebar-switcher-target");
  const onSidebarShown = () => applyFloatMode(controller.currentID);
  sidebarBox.addEventListener("sidebar-show", onSidebarShow);
  sidebarBox.addEventListener("sidebar-hide", onSidebarHide);
  sidebarSwitcher.addEventListener("SidebarShown", onSidebarShown);

  const sidebar = {
    title: TITLE,
    label: TITLE,
    url: PANEL_URL,
    menuId: MENU_ID,
    iconUrl: ICON_URL,
  };

  controller.sidebars.set(COMMAND_ID, sidebar);
  controller.toolsAndExtensions.set(COMMAND_ID, {
    view: COMMAND_ID,
    name: COMMAND_ID,
    iconUrl: ICON_URL,
    tooltiptext: TITLE,
    disabled: false,
  });

  const viewSidebarMenu = document.getElementById("viewSidebarMenu");
  if (viewSidebarMenu && !document.getElementById(MENU_ID)) {
    const menuItem = controller.createMenuItem(COMMAND_ID, sidebar);
    menuItem.setAttribute("label", TITLE);
    viewSidebarMenu.appendChild(menuItem);
  }

  if (!controller.sidebarRevampEnabled) {
    const separator = document.getElementById("sidebar-extensions-separator");
    if (separator && !document.getElementById(`${MENU_ID}-switcher`)) {
      const switcherItem = controller.createMenuItem(COMMAND_ID, sidebar);
      switcherItem.id = `${MENU_ID}-switcher`;
      switcherItem.removeAttribute("type");
      switcherItem.setAttribute("label", TITLE);
      separator.parentNode.insertBefore(switcherItem, separator);
    }
  }

  window.dispatchEvent(new CustomEvent("SidebarItemAdded"));
  applyFloatMode();

  addUnloadListener(() => {
    if (controller.currentID === COMMAND_ID) {
      controller.hide();
    }

    controller.sidebars.delete(COMMAND_ID);
    controller.toolsAndExtensions.delete(COMMAND_ID);
    sidebarBox.removeEventListener("sidebar-show", onSidebarShow);
    sidebarBox.removeEventListener("sidebar-hide", onSidebarHide);
    sidebarSwitcher.removeEventListener("SidebarShown", onSidebarShown);
    floatingResizeObserver.disconnect();
    clearFloatingLayout();
    sidebarBox.removeAttribute("avo-web-panel-floating");
    floatButton.remove();
    style.remove();
    document.getElementById(MENU_ID)?.remove();
    document.getElementById(`${MENU_ID}-switcher`)?.remove();
    window.dispatchEvent(new CustomEvent("SidebarItemRemoved"));
  });
})();
