(() => {
  const CONTENT_COLOR_SCHEME_PREF = "layout.css.prefers-color-scheme.content-override";
  const CONTENT_THEME_PREF = "browser.theme.content-theme";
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
    "--zen-primary-color",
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

  const connect = onColorSchemeChange => {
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
        const referenceTab = chromeWindow.gBrowser?.selectedTab
          || referenceTabBackground.closest?.(".tabbrowser-tab")
          || referenceTabBackground;
        const tabStyle = chromeWindow.getComputedStyle(referenceTab);
        const nativeTabValues = {
          "--rail-native-hover-outline": tabStyle.getPropertyValue("--tab-hover-outline-color").trim(),
          "--rail-native-outline": tabStyle.getPropertyValue("--tab-outline").trim(),
          "--rail-native-outline-offset": tabStyle.getPropertyValue("--tab-outline-offset").trim(),
          "--rail-native-selected-color-scheme": tabStyle.getPropertyValue("color-scheme").trim(),
        };
        for (const [token, value] of Object.entries(nativeTabValues)) {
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

  window.ZenRightSidePanelTheme = Object.freeze({ connect });
})();
