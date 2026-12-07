<div align="center">

<img src="build/icon.png" width="128" height="128" alt="Nandor" />

# Nandor

**Type an equation, get the logic diagram.**
Clean logic gate diagrams from a Boolean equation or a truth table, ready to drop into your report. On Mac, Windows and Linux. No account, works offline.

[![Build](https://github.com/m1shko/nandor/actions/workflows/build.yml/badge.svg)](https://github.com/m1shko/nandor/actions/workflows/build.yml)
[![Latest release](https://img.shields.io/github/v/release/m1shko/nandor?label=release&color=1f3fa8)](https://github.com/m1shko/nandor/releases/latest)
![Platforms](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey)
[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[**Download**](#-install) · [Features](#-features) · [Writing equations](#%EF%B8%8F-writing-equations) · [Development](#%EF%B8%8F-development)

<br />

<img src="docs/screenshots/equations-light.png" width="760" alt="Three equations and their logic diagrams in Nandor" />

</div>

## ✨ Features

| Feature | What it does |
| --- | --- |
| ✍️ **Equations** | Type one equation per line, the diagram follows as you type. Gates and wires are placed for you |
| 🔢 **Truth table** | Fill in the outputs instead, and get the shortest sum of products. Use `X` when a value doesn't matter. Up to 6 inputs |
| 💡 **Shorter forms** | When a shorter equation exists, Nandor shows it next to yours. Use it or keep your own: nothing changes unless you say so. Up to 8 inputs |
| 🖼️ **Export** | PNG, SVG or straight to the clipboard, with or without the equations, the truth table and the white background |
| 🔀 **Two layouts** | One diagram per output, or a single circuit sharing the same inputs |
| 🇺🇸 🇪🇺 **Symbols** | American shapes, or European rectangles (`&`, `≥1`, `=1`) in **Settings** |

<div align="center">
<img src="docs/screenshots/shorter.png" width="400" alt="Nandor suggesting a shorter equation" />
<img src="docs/screenshots/table.png" width="400" alt="Filling in a truth table" />
<br />
<img src="docs/screenshots/european.png" width="400" alt="A full adder with European symbols" />
<img src="docs/screenshots/export.png" width="400" alt="Exporting the diagram with its truth table" />
</div>

## 📦 Install

Head to [**Releases**](https://github.com/m1shko/nandor/releases/latest) and grab the file for your computer:

| System | File |
| --- | --- |
| macOS (Apple Silicon: M1, M2, M3…) | `Nandor-x.y.z-arm64.dmg` |
| Windows 10 / 11 (installer) | `Nandor.Setup.x.y.z.exe` |
| Windows (portable, no install) | `Nandor.x.y.z.exe` |
| Linux: Ubuntu, Debian, Mint… | `nandor_x.y.z_amd64.deb` |
| Linux: any other distribution | `Nandor-x.y.z.AppImage` |

> [!NOTE]
> **First launch on macOS:** go to **System Settings → Privacy & Security**, scroll down and click **Open Anyway** next to Nandor.
>
> **On Windows:** click **More info → Run anyway** on the SmartScreen window.
>
> **On Linux:** install the `.deb` with `sudo apt install ./nandor_x.y.z_amd64.deb`. For the AppImage, make it executable (`chmod +x Nandor-x.y.z.AppImage`) and run it. On Ubuntu 24.04 and later the AppImage may refuse to start because of a sandbox restriction: use the `.deb` there.

## ✏️ Writing equations

```
s1 = e1·/e0 + e2·/e1·e0
s0 = e2·(e1 + /e0)
```

| Gate | Any of these |
| --- | --- |
| NOT | `/a` `!a` `~a` `¬a` `a'` `not a` |
| AND | `a·b` `a.b` `a*b` `a & b` `a b` `a and b` |
| OR | `a + b` `a \| b` `a or b` |
| XOR | `a ⊕ b` `a ^ b` `a xor b` |
| NAND, NOR, XNOR | `a nand b` `a nor b` `a xnor b`, or a NOT in front of brackets: `/(a·b)` |

- NOT goes first, then AND, XOR and OR. Use brackets for anything else.
- `e2e1` means `e2·e1`, and capitals side by side are a product too: `AB` means `A·B`. Other words, like `Cin`, are a single name. For a name in capitals like `EN`, declare it in the **Truth table** tab first.
- An equation can use another output: `P = a ⊕ b`, then `S = P ⊕ c`.

| Shortcut | |
| --- | --- |
| <kbd>⌘</kbd> / <kbd>Ctrl</kbd> + <kbd>E</kbd> | Export image |
| <kbd>⌘</kbd> / <kbd>Ctrl</kbd> + <kbd>,</kbd> | Settings |

## 🛠️ Development

You need [Node.js](https://nodejs.org) 22 or later.

```bash
git clone https://github.com/m1shko/nandor.git
cd nandor
npm install
npm start            # run the app
npm test             # unit tests
npm run dist:mac     # or dist:win, dist:linux: builds into dist/
npm run screenshots  # redo the images of this README
```

Every push to `main` builds all three versions with GitHub Actions (*Actions* tab → artifacts). Pushing a `vX.Y.Z` tag publishes a release with all of them.

```
src/
├── main/        main process: window, save dialog, clipboard
├── preload.js   safe bridge between the interface and the main process
└── renderer/    interface (plain HTML, CSS and JS, no framework)
    ├── logic.js   equations, truth tables, shorter forms
    ├── draw.js    layout and SVG drawing
    ├── i18n.js    texts, ready for more languages
    └── app.js     the interface itself
```

## License

[MIT](LICENSE) © m1shko
