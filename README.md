<h1 align="center">Zen Right Side Panel</h1>

<p align="center">
  Add websites and web apps to a persistent right-side panel in Zen Browser.
</p>

<!-- Add the store preview here when it is ready:
<p align="center">
  <img src="assets/preview.png" alt="Zen Right Side Panel preview" width="900">
</p>
-->

Zen Right Side Panel adds a compact icon rail to the right side of Zen Browser. Add your favorite websites and web apps, then open them without replacing the current page. Bookmarks, history, and downloads are also available as built-in panel tabs.

## Features

- Add websites and web apps through the **+** button in the panel.
- Floating mode for one panel or every panel.
- Desktop and Mobile user-agent modes for each website.
- A separate remembered width for any panel or website.
- Optional Bookmarks, History, and Downloads panels from Firefox.
- Show or hide built-in panels from the empty rail area's right-click menu.
- Drag-and-drop reordering for panel items.

## Installation

### From the Sine Store

Once the mod is listed in the store:

1. Install [Sine](https://github.com/CosmoCreeper/Sine).
2. Open **Zen Settings → Sine Mods**.
3. Search for **Zen Right Side Panel**.
4. Install and enable the mod, then restart Zen if prompted.

### From GitHub

Until the store listing is available:

1. Install [Sine](https://github.com/CosmoCreeper/Sine).
2. Open **Zen Settings → Sine Mods**, then open Sine's settings.
3. Enable **Install JavaScript from unofficial sources**. JavaScript mods can control browser UI, so only install repositories you trust.
4. Paste this repository URL into **Add your own locally from a GitHub repo**:

   ```text
   https://github.com/MAXICATION/zen-right-side-panel
   ```

5. Install and enable the mod, then restart Zen if prompted.

Updates are delivered through Sine whenever the version in `theme.json` changes.

## Usage

- Select **Bookmarks**, **History**, or **Downloads** from the right-side rail.
- Use the **+** button in the panel to add a website or web app.
- Right-click an empty area of the rail (or the **+** button) to add a website or choose which built-in panels appear.
- Select the active icon again to collapse the expanded panel.
- Drag icons to reorder them.
- Right-click a website or built-in panel to open its options.

### Context menu

| Option | What it does |
| --- | --- |
| Home | Returns a website to its saved home address. |
| Reload | Reloads the selected website or built-in panel. |
| Floating → Only this panel | Keeps only the selected item above the current page. |
| Floating → All panels | Uses floating mode for every panel item. |
| Site version | Switches an individual website between Desktop and Mobile mode. |
| Separate width | Remembers a dedicated width for the selected item. |
| Hide panel | Hides a built-in panel. Use the rail's right-click menu to bring it back. |
| Remove site | Removes the selected website and its saved per-site settings. |

## Compatibility

- Requires [Zen Browser](https://zen-browser.app/) and [Sine](https://github.com/CosmoCreeper/Sine).
- Uses privileged browser UI APIs and cannot be installed as a regular Firefox extension.
- Designed for the Zen release available at the time of publication. Browser UI changes may occasionally require a mod update.
- Other mods that replace the same browser layout or right-side area may conflict.

## Maintenance

This is a personal project maintained on a best-effort basis. There is no guaranteed response time or long-term compatibility promise. If a future Zen update breaks the panel, feel free to open an issue with details, but keep in mind that fixes may take time or may not be possible.

## Privacy and security

The mod has no telemetry and does not send usage data anywhere. Added websites are loaded inside normal Firefox browser elements and use the browser's existing cookies, permissions, and network settings.

Because Sine JavaScript mods run with browser privileges, review the source and install only from the repository linked above.

## Troubleshooting

- Make sure the latest Sine version is installed.
- Confirm that the mod and unofficial JavaScript support are enabled.
- Restart Zen after installation or an update if the panel does not appear.
- Open the Browser Console with `Cmd/Ctrl + Shift + J` and include relevant errors when reporting a problem.
- Report reproducible issues in the repository's **Issues** section with your Zen, Sine, and operating-system versions.

## Project structure

- `web-panel.uc.js` — integration with the main Zen browser window.
- `web-panel.xhtml` — panel markup and commands.
- `web-panel-content.js` — panel, website, menu, and reordering behavior.
- `panel.css` — panel interface styling.
- `panel-transparent.css` — transparent styling for built-in browser panels.
- `storage.js` — validated preference storage.
- `theme-sync.js` — synchronization with the active Zen theme.

## Contributing

Bug reports and focused pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) before submitting a change.

## License

[MIT](LICENSE)
