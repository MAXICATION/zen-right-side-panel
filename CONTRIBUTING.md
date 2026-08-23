# Contributing

Thanks for helping improve Zen Right Side Panel.

## Before opening an issue

- Update Zen Browser and Sine to their current versions.
- Confirm the problem still occurs with unrelated UI mods disabled.
- Check the Browser Console with `Cmd/Ctrl + Shift + J`.

Include your operating system, Zen version, Sine version, reproduction steps, and relevant console errors in bug reports. Issues and pull requests are reviewed on a best-effort basis.

## Pull requests

1. Keep changes focused on one behavior or fix.
2. Preserve existing preference keys unless a migration is included.
3. Update the README when user-visible behavior changes.
4. Increase the version in `theme.json` for release-ready changes.
5. Run `npm test` before opening the pull request.

Avoid dependencies and build steps unless they provide a clear benefit. The files installed by Sine should remain readable and directly inspectable.
