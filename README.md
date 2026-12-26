# Hades-desktop

Application desktop **Hades** basée sur **Tauri v2 (Rust)** + **React + TypeScript (Vite)**.

## Prérequis

- Node.js & npm
- Rust (`rustup`, `cargo`, `rustc`)
- Dépendances système Tauri v2 (Linux : `webkit2gtk-4.1`, `gtk+-3.0`, `librsvg-2.0`, `ayatana-appindicator3-0.1`, etc.)

## Commandes utiles

```bash
# Installer les dépendances
npm install

# Lancer l'application en développement (Frontend + Rust/Tauri)
npm run tauri dev

# Compiler l'application desktop en production
npm run tauri build

# Compiler uniquement le frontend
npm run build
```

## IDE recommandé

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
