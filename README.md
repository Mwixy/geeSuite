# geeSuite

Launcher for [geeMail](https://github.com/Mwixy/geeMail), [geePresent](https://github.com/Mwixy/geePresent)
and [geeWrite](https://github.com/Mwixy/geeWrite). It shows each app, finds the installed ones and opens them.

When geeSuite runs as a Snap or Flatpak, the sandbox doesn't allow starting other apps, so its button opens
the app's page in your software store instead.

## Install

- Debian/Ubuntu: `sudo apt install geesuite` after adding the [gee-apps](https://github.com/Mwixy/gee-apps) repository
  (it installs the three apps too)
- Windows: installer and zip on the [releases page](https://github.com/Mwixy/geeSuite/releases)

## Develop

```sh
npm install
npm start
npm run shots     # re-capture the screenshots (needs the three app projects in sibling folders)
npm run dist      # Linux .deb and AppImage
npm run dist:win  # Windows installer and zip
```

MIT licensed.
