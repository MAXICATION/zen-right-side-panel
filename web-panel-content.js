(() => {
  const SITES_PREF = "mod.avo-web-panel-test.sites";
  const ACTIVE_SITE_PREF = "mod.avo-web-panel-test.active-site";
  const DEFAULT_SITES = [{ id: "example", name: "Example", url: "https://example.com/" }];
  const browsers = new Map();
  const buttons = new Map();
  let sites = [];
  let activeSiteId = "";
  let contextSiteId = "";

  const createXUL = (name, attributes = {}) => {
    const element = document.createXULElement(name);
    for (const [key, value] of Object.entries(attributes)) {
      element.setAttribute(key, value);
    }
    return element;
  };

  const buildUI = () => {
    const shell = createXUL("hbox", { id: "web-panel-shell", flex: "1" });
    const rail = createXUL("vbox", { id: "site-rail", align: "center" });
    const list = createXUL("vbox", { id: "site-list", align: "center", flex: "1" });
    const separator = createXUL("box", { id: "rail-separator" });
    const addButton = createXUL("toolbarbutton", {
      id: "add-site-button",
      label: "+",
      tooltiptext: "Добавить сайт",
    });
    const content = createXUL("stack", { id: "site-content", flex: "1" });
    const empty = createXUL("vbox", {
      id: "empty-state",
      align: "center",
      pack: "center",
      flex: "1",
      hidden: "true",
    });
    empty.append(
      createXUL("label", { id: "empty-state-title", value: "Здесь пока нет сайтов" }),
      createXUL("label", { value: "Нажмите +, чтобы добавить первый" })
    );
    content.appendChild(empty);
    rail.append(list, separator, addButton);
    shell.append(rail, content);

    const popupSet = createXUL("popupset", { id: "web-panel-popups" });
    const addPanel = createXUL("panel", {
      id: "add-site-panel",
      type: "arrow",
      noautofocus: "true",
    });
    const form = document.createElementNS("http://www.w3.org/1999/xhtml", "form");
    form.id = "add-site-form";
    form.innerHTML = `
      <h2>Добавить сайт</h2>
      <label for="site-name">Название</label>
      <input id="site-name" autocomplete="off" placeholder="Например, ChatGPT" />
      <label for="site-url">Адрес сайта</label>
      <input id="site-url" type="text" inputmode="url" autocomplete="off" placeholder="https://example.com" />
      <p id="add-site-error" role="alert"></p>
      <div id="add-site-actions">
        <button id="cancel-add-site" type="button">Отмена</button>
        <button type="submit">Добавить</button>
      </div>
    `;
    addPanel.appendChild(form);

    const contextMenu = createXUL("menupopup", { id: "site-context-menu" });
    contextMenu.appendChild(createXUL("menuitem", { id: "remove-site", label: "Удалить сайт" }));
    popupSet.append(addPanel, contextMenu);
    document.documentElement.append(shell, popupSet);
  };

  const readSites = () => {
    try {
      const saved = Services.prefs.getStringPref(SITES_PREF, "");
      if (!saved) return structuredClone(DEFAULT_SITES);
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) throw new Error("Saved sites are not an array");
      return parsed.filter((site) => site?.id && site?.name && /^https?:\/\//i.test(site?.url));
    } catch (error) {
      console.warn("[Web Panels] Could not read saved sites:", error);
      return structuredClone(DEFAULT_SITES);
    }
  };

  const saveSites = () => Services.prefs.setStringPref(SITES_PREF, JSON.stringify(sites));

  const normalizeUrl = (value) => {
    let candidate = value.trim();
    if (!candidate) throw new Error("Введите адрес сайта");
    if (!/^[a-z][a-z\d+.-]*:/i.test(candidate)) candidate = `https://${candidate}`;
    const url = new URL(candidate);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Поддерживаются только http и https адреса");
    return url.href;
  };

  const defaultName = (url) => new URL(url).hostname.replace(/^www\./i, "").split(".")[0];

  const createBrowser = (site) => {
    if (browsers.has(site.id)) return browsers.get(site.id);
    const browser = document.createXULElement("browser");
    browser.className = "site-browser";
    browser.dataset.siteId = site.id;
    browser.hidden = true;
    browser.setAttribute("type", "content");
    browser.setAttribute("flex", "1");
    browser.setAttribute("remote", "true");
    browser.setAttribute("maychangeremoteness", "true");
    browser.setAttribute("remoteType", ChromeUtils.predictRemoteTypeForURI(site.url, { window }));
    browser.setAttribute("context", "contentAreaContextMenu");
    browser.setAttribute("tooltip", "aHTMLTooltip");
    document.getElementById("site-content").appendChild(browser);
    const uri = Services.io.newURI(site.url);
    const triggeringPrincipal = Services.scriptSecurityManager.createContentPrincipal(uri, {});
    browser.fixupAndLoadURIString(site.url, { triggeringPrincipal });
    browsers.set(site.id, browser);
    return browser;
  };

  const selectSite = (siteId) => {
    const site = sites.find((item) => item.id === siteId);
    if (!site) return;
    activeSiteId = site.id;
    Services.prefs.setStringPref(ACTIVE_SITE_PREF, activeSiteId);
    for (const [id, browser] of browsers) browser.hidden = id !== activeSiteId;
    for (const [id, button] of buttons) button.toggleAttribute("selected", id === activeSiteId);
    createBrowser(site).hidden = false;
    document.getElementById("empty-state").hidden = true;
  };

  const createSiteButton = (site) => {
    const button = document.createXULElement("toolbarbutton");
    button.className = "site-button";
    button.dataset.siteId = site.id;
    button.setAttribute("tooltiptext", site.name);
    button.setAttribute("context", "site-context-menu");
    button.setAttribute("aria-label", site.name);
    const icon = document.createXULElement("image");
    icon.className = "site-favicon";
    icon.setAttribute("src", `page-icon:${site.url}`);
    button.appendChild(icon);
    button.addEventListener("click", (event) => {
      if (event.button === 0) selectSite(site.id);
    });
    button.addEventListener("contextmenu", () => { contextSiteId = site.id; });
    document.getElementById("site-list").appendChild(button);
    buttons.set(site.id, button);
  };

  const renderSites = () => {
    document.getElementById("site-list").replaceChildren();
    buttons.clear();
    for (const site of sites) createSiteButton(site);
    const empty = sites.length === 0;
    document.getElementById("empty-state").hidden = !empty;
    if (empty) return;
    const savedActive = Services.prefs.getStringPref(ACTIVE_SITE_PREF, "");
    selectSite(sites.some((site) => site.id === savedActive) ? savedActive : sites[0].id);
  };

  const openAddPanel = () => {
    const panel = document.getElementById("add-site-panel");
    document.getElementById("site-name").value = "";
    document.getElementById("site-url").value = "";
    document.getElementById("add-site-error").textContent = "";
    panel.openPopup(document.getElementById("add-site-button"), "after_end", 8, 0);
  };

  window.addEventListener("DOMContentLoaded", () => {
    buildUI();
    sites = readSites();
    renderSites();
    const addPanel = document.getElementById("add-site-panel");
    const nameInput = document.getElementById("site-name");
    const urlInput = document.getElementById("site-url");
    const errorText = document.getElementById("add-site-error");
    document.getElementById("add-site-button").addEventListener("click", openAddPanel);
    document.getElementById("cancel-add-site").addEventListener("click", () => addPanel.hidePopup());
    addPanel.addEventListener("popupshown", () => urlInput.focus());

    document.getElementById("add-site-form").addEventListener("submit", (event) => {
      event.preventDefault();
      try {
        const url = normalizeUrl(urlInput.value);
        const site = {
          id: `site-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: nameInput.value.trim() || defaultName(url),
          url,
        };
        sites.push(site);
        saveSites();
        createSiteButton(site);
        addPanel.hidePopup();
        selectSite(site.id);
      } catch (error) {
        errorText.textContent = error.message || "Не удалось добавить сайт";
        urlInput.focus();
      }
    });

    document.getElementById("remove-site").addEventListener("command", () => {
      const removedIndex = sites.findIndex((site) => site.id === contextSiteId);
      if (removedIndex === -1) return;
      const wasActive = activeSiteId === contextSiteId;
      sites.splice(removedIndex, 1);
      saveSites();
      browsers.get(contextSiteId)?.remove();
      browsers.delete(contextSiteId);
      buttons.get(contextSiteId)?.remove();
      buttons.delete(contextSiteId);
      if (wasActive) {
        const nextSite = sites[Math.min(removedIndex, sites.length - 1)];
        if (nextSite) selectSite(nextSite.id);
        else document.getElementById("empty-state").hidden = false;
      }
      contextSiteId = "";
    });
  }, { once: true });
})();
