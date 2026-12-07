<div align="center">

<img src="build/icon.png" width="128" height="128" alt="Nandor" />

# Nandor

**Type an equation, get the logic diagram.**
Clean logic gate diagrams from a Boolean equation or a truth table, ready to drop into your report. On Mac, Windows and Linux. No account, works offline.

[![Build](https://github.com/m1shko/nandor/actions/workflows/build.yml/badge.svg)](https://github.com/m1shko/nandor/actions/workflows/build.yml)
[![Latest release](https://img.shields.io/github/v/release/m1shko/nandor?label=release&color=1f3fa8)](https://github.com/m1shko/nandor/releases/latest)
![Platforms](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey)
[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[**Download**](#-install) · [Features](#-features) · [How to use it](#-how-to-use-it) · [Writing equations](#%EF%B8%8F-writing-equations) · [FAQ](#-faq) · [Development](#%EF%B8%8F-development)

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/equations-dark.png" />
  <img src="docs/screenshots/equations-light.png" width="760" alt="Three equations and their logic diagram in Nandor" />
</picture>

</div>

Type this:

```
S = a·b + /c
```

Get this, ready to paste into your document:

<div align="center">
<img src="docs/screenshots/result.png" width="640" alt="The exported image: logic diagram, equation and truth table of S = a·b + /c" />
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

Nothing else to install. `SHA256SUMS.txt` lists the checksum of every file.

> [!NOTE]
> **First launch on macOS:** go to **System Settings → Privacy & Security**, scroll down and click **Open Anyway** next to Nandor.
>
> **On Windows:** click **More info → Run anyway** on the SmartScreen window.
>
> **On Linux:** install the `.deb` with `sudo apt install ./nandor_x.y.z_amd64.deb`. For the AppImage, make it executable (`chmod +x Nandor-x.y.z.AppImage`) and run it. On Ubuntu 24.04 and later the AppImage may refuse to start because of a sandbox restriction: use the `.deb` there, or run the AppImage with `--no-sandbox`.

## 🚀 How to use it

1. **Type your equations**, one per line, or open the **Truth table** tab and click the outputs. New to it? Pick one of the **Examples**.
2. **Check the suggestion**, if there is one: **Use it** takes the shorter equation, **Keep mine** leaves yours alone.
3. **Click Export image**, tick what you want in the picture, then save it as PNG or SVG, or copy it.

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

## ❓ FAQ

<details>
<summary><b>PNG or SVG?</b></summary>

**PNG** works everywhere: Word, Google Docs, a chat. **SVG** stays sharp at any size and can be edited in Inkscape, Illustrator or Figma.
</details>

<details>
<summary><b>The suggestion isn't a sum of products</b></summary>

Nandor suggests the form with the fewest inputs and gates, which can be a factored form like `e2·(e1 + /e0)` or an XOR. If you need a sum of products, click **Keep mine**. Equations made from the **Truth table** tab are always the shortest sum of products.
</details>

<details>
<summary><b>Can I move the gates around?</b></summary>

No, Nandor places everything for you. To adjust a diagram by hand, export it as SVG and open it in a vector editor.
</details>

<details>
<summary><b>Does it simulate the circuit?</b></summary>

No. Nandor draws circuits; the truth table shows what they do.
</details>

<details>
<summary><b>Does anything leave my computer?</b></summary>

No. Nandor has no account and no tracking, and works without the internet.
</details>

<details>
<summary><b>What about Intel Macs?</b></summary>

There is no ready-made build yet, but Nandor runs from source (see below), and `npm run dist:mac` on an Intel Mac produces an Intel build.
</details>

Something wrong or missing? [Open an issue](https://github.com/m1shko/nandor/issues) with the equation you typed.

## 🛠️ Development

Nandor is an [Electron](https://www.electronjs.org/) app with no other runtime dependency. You need [Node.js](https://nodejs.org) 22 or later.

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
