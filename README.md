# ASSOUN - Flutter Package Manager for VS Code

🚀 A lightweight VS Code extension that helps Flutter developers quickly search, preview, and install pub.dev dependencies without leaving the editor.

![Version](https://img.shields.io/badge/version-0.0.1-blue)
![VS Code](https://img.shields.io/badge/VS%20Code-1.106.0+-green)
![Flutter](https://img.shields.io/badge/Flutter-Compatible-blue)

## ✨ Features

### 🔍 Smart Package Search
- **Visual Search Interface**: Beautiful WebView-based package browser with real-time search
- **Instant Results**: Search pub.dev packages as you type with intelligent debouncing
- **Detailed Information**: View package descriptions, versions, homepage links, and pub.dev pages

### 📦 Easy Package Management
- **One-Click Installation**: Add packages to `pubspec.yaml` with a single click
- **Automatic `pub get`**: Automatically runs `flutter pub get` after adding packages
- **Version Management**: Smart version constraint handling (uses `^` prefix automatically)
- **Remove Packages**: Easy package removal with confirmation dialogs

### 📝 Auto-Import Integration
- **Smart Imports**: Automatically adds import statements to your Dart files
- **Multiple Import Options**: Choose from common import patterns or specify custom paths
- **Import Detection**: Prevents duplicate imports intelligently

### 🌳 Package TreeView
- **Sidebar Integration**: View all installed packages in a dedicated sidebar
- **Dependency Types**: Clearly distinguishes between regular and dev dependencies
- **Quick Actions**: Refresh package list with one click
- **Real-time Updates**: Automatically updates when `pubspec.yaml` changes

### ⚡ Flutter CLI Integration
- **Seamless Commands**: Run Flutter commands directly from VS Code
- **Progress Indicators**: Visual feedback for long-running operations
- **Output Channel**: Dedicated output channel for Flutter command logs
- **Flutter Detection**: Automatically checks if Flutter is installed

## 📥 Installation

### From Source (Development)

1. Clone or download this repository
2. Install dependencies: `npm install`
3. Compile the extension: `npm run compile`
4. Press F5 to open a new VS Code window with the extension loaded

### From VSIX (Coming Soon)
```bash
code --install-extension assoun-0.0.1.vsix
```

## 🎯 Usage

### Search for Packages

1. Open Command Palette (`Ctrl+Shift+P`)
2. Type **"ASSOUN: Search Flutter Packages"**
3. Enter your search query
4. Click **"Add Package"** to install

### Add Package by Name

1. Open Command Palette (`Ctrl+Shift+P`)
2. Type **"ASSOUN: Add Package to pubspec.yaml"**
3. Enter the package name (e.g., `http`, `provider`, `dio`)

### View Installed Packages

Click the **Flutter Packages** icon in the Activity Bar to see all your dependencies.

## ⚙️ Requirements

- **VS Code**: Version 1.106.0 or higher
- **Flutter SDK**: Must be installed and accessible in PATH
- **Flutter Project**: A workspace with a `pubspec.yaml` file

## 📋 Commands

| Command | Description |
|---------|-------------|
| `ASSOUN: Search Flutter Packages` | Open visual package search |
| `ASSOUN: Add Package to pubspec.yaml` | Add package by name |
| `ASSOUN: Remove Package` | Remove a package |
| `ASSOUN: Refresh Package List` | Refresh the sidebar |
| `ASSOUN: Run Flutter Pub Get` | Run flutter pub get |

## 🛠️ Development

```bash
npm install           # Install dependencies
npm run watch         # Watch mode (auto-compile)
npm run compile       # Compile once
npm test             # Run tests
vsce package         # Package extension
```

## 📝 Roadmap

- [ ] Package version comparison
- [ ] Dependency graph visualization
- [ ] Outdated package detection
- [ ] Automatic update suggestions
- [ ] Offline package cache

## 📄 License

MIT License

---

**Enjoy faster Flutter development with ASSOUN! 🚀**
