(() => {
  // ponytail: one known site until the baseline is proven stable.
  const SITE_URL = "https://example.com/";

  window.addEventListener("DOMContentLoaded", () => {
    const browser = document.getElementById("web-panel-browser");
    browser.setAttribute(
      "remoteType",
      ChromeUtils.predictRemoteTypeForURI(SITE_URL, { window })
    );

    const uri = Services.io.newURI(SITE_URL);
    const triggeringPrincipal =
      Services.scriptSecurityManager.createContentPrincipal(uri, {});

    browser.fixupAndLoadURIString(SITE_URL, { triggeringPrincipal });
  }, { once: true });
})();
