# Change Log

All notable changes to ASSOUN will be documented in this file.

## [1.0.1] - November 16, 2025

### Changed
- Updated README documentation
- Improved marketplace listing

## [1.0.0] - Initial Release - November 16, 2025

🎉 **Welcome to ASSOUN!** The first stable release brings powerful Flutter package management to VS Code.

###  Key Features

####  Visual Package Search
- **Search Interface**: Beautiful WebView-based browser for pub.dev packages
- **Real-time Search**: Instant results as you type with smart debouncing
- **Infinite Scroll**: Automatically loads more packages as you scroll
- **Package Details**: Click any package to see complete information including:
  - All available versions (shows 15 most recent)
  - Dependencies and tags
  - Score metrics (likes, points, popularity)
  - Homepage, repository, and pub.dev links
  - Copy-ready installation commands

####  Package Management
- **One-Click Installation**: Add packages directly from search results
- **Automatic pub get**: Runs `flutter pub get` after package installation
- **Easy Removal**: Remove packages with confirmation dialogs
- **Smart Imports**: Option to automatically add import statements
- **Version Control**: Automatic `^` prefix for semantic versioning

####  Sidebar Integration
- **Installed Packages View**: See all your dependencies in one place
  - Separate sections for dependencies () and dev_dependencies ()
  - Current version display for each package
  - Quick refresh and search buttons
  - View details for any installed package

- **Updates Available View**: Track package updates
  - Shows packages with newer versions available
  - Displays current  latest version
  - Package scores and popularity metrics
  - Update individual packages or all at once
  - Manual update check button

####  Performance & Reliability
- **Smart Caching**: 10-minute cache for search results
- **Network Resilience**: Automatic retry on failures (3 attempts with delays: 1s, 2s, 3s)
- **Extended Timeouts**: 30-second timeout for API requests
- **Virtual Scrolling**: Renders only visible packages for smooth performance
- **Error Handling**: User-friendly error messages with retry options

###  Commands Available

- `ASSOUN: Search Flutter Packages` - Open visual search interface
- `ASSOUN: Add Package to pubspec.yaml` - Add package by name
- `ASSOUN: Remove Package` - Remove an installed package
- `ASSOUN: Refresh Package List` - Reload installed packages
- `ASSOUN: Run Flutter Pub Get` - Manually run pub get
- `ASSOUN: Show Package Details` - View package information
- `ASSOUN: Check for Updates` - Scan for package updates
- `ASSOUN: Update Package` - Update specific package
- `ASSOUN: Update All Packages` - Update all packages at once

###  Bug Fixes

- Fixed multiple click handlers causing duplicate requests
- Fixed package versions displaying as `[object Object]`
- Fixed WebView HTML not refreshing properly
- Fixed event listeners accumulating on panel reuse
- Improved stability of package details page

###  Requirements

- VS Code 1.106.0 or higher
- Flutter SDK installed and in PATH
- Flutter project with `pubspec.yaml` file

---

## Future Releases

Stay tuned for upcoming features:
- Dependency graph visualization
- Multi-workspace support
- Offline package cache
- Private repository support
- AI-powered package recommendations

---

**Thank you for using ASSOUN!** 

Found a bug or have a suggestion? Visit our [GitHub repository](https://github.com/assoun-dev/assoun) to report issues or contribute.
