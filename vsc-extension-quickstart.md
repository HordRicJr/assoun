# Welcome to ASSOUN - Flutter Package Manager

 Thank you for installing ASSOUN! This guide will help you get started quickly.

##  Quick Start

### Prerequisites

Before using ASSOUN, make sure you have:
- **Flutter SDK** installed and accessible in your PATH
- A **Flutter project** open in VS Code (with a `pubspec.yaml` file)

### First Steps

1. **Open a Flutter Project**
   - Open any Flutter project in VS Code
   - Look for the **ASSOUN** icon in the Activity Bar (left sidebar)

2. **Search for Packages**
   - Click the ASSOUN icon in the sidebar
   - Click the  **Search** button, or
   - Press `Ctrl+Shift+P` and type "ASSOUN: Search Flutter Packages"

3. **Install Your First Package**
   - Search for a package (try "http" or "provider")
   - Click on the package card to see details
   - Click the  **Install** button
   - The package is automatically added to your `pubspec.yaml`!

##  Features Overview

###  Package Search
- **Visual Search Interface**: Browse pub.dev packages without leaving VS Code
- **Real-time Results**: See results as you type
- **Package Details**: Click any package to view versions, dependencies, and statistics
- **Copy & Install**: Quick copy buttons for YAML, CLI commands, and imports

###  Installed Packages View
- **Sidebar Integration**: View all your dependencies in one place
- **Clear Organization**: Separate views for dependencies and dev_dependencies
- **Quick Refresh**: Update the list with one click

###  Update Management
- **Update Detection**: See which packages have newer versions
- **Bulk Updates**: Update all packages at once
- **Version Comparison**: See current  latest version for each package

##  Common Tasks

### Add a Package

**Method 1: Visual Search**
1. Open ASSOUN sidebar
2. Click  Search icon
3. Type package name
4. Click package  Install button

**Method 2: By Name**
1. Press `Ctrl+Shift+P`
2. Type "ASSOUN: Add Package"
3. Enter package name
4. Press Enter

### Remove a Package

1. Press `Ctrl+Shift+P`
2. Type "ASSOUN: Remove Package"
3. Select package from list
4. Confirm removal

### Check for Updates

1. Open ASSOUN sidebar
2. Go to "Updates Available" view
3. Click  **Check for Updates**
4. Update individual packages or all at once

### View Package Details

1. Click any package in the Installed Packages view
2. Or click the ℹ icon next to a package
3. See full information including:
   - All available versions
   - Dependencies
   - Homepage and repository links
   - Installation instructions with copy buttons

##  Troubleshooting

### Extension Not Working?

**Check if you''re in a Flutter project:**
- Make sure your workspace has a `pubspec.yaml` file
- The extension only activates in Flutter/Dart projects

**Can''t find Flutter?**
- Verify Flutter is installed: Open terminal and run `flutter --version`
- Make sure Flutter is in your system PATH

**Packages not showing?**
- Click the  Refresh icon in the Installed Packages view
- Check that your `pubspec.yaml` syntax is correct

**Network errors?**
- ASSOUN automatically retries failed requests (3 times)
- Check your internet connection
- pub.dev may be temporarily unavailable

##  Tips & Tricks

### Keyboard Shortcuts

- `Ctrl+Shift+P`  Type "ASSOUN" to see all available commands
- Use the Command Palette for quick access to all features

### Copy Installation Info

From any package details page:
- **YAML**: Copy the dependency line for `pubspec.yaml`
- **CLI**: Copy the `flutter pub add` command
- **Import**: Copy the Dart import statement

### Stay Updated

The "Updates Available" view shows:
- Packages with newer versions
- Score and popularity metrics
- Quick update buttons

##  Need Help?

- **View README**: Right-click extension in Extensions view  "Extension Settings"
- **Report Issues**: Visit the GitHub repository
- **Feature Requests**: Open an issue on GitHub

##  What''s Next?

Now that you''re set up:
1. Explore popular Flutter packages
2. Keep your dependencies up to date
3. Use the search to discover new packages
4. Share ASSOUN with your team!

---

**Happy Flutter coding! **

*ASSOUN makes managing Flutter packages effortless. If you find it helpful, consider giving it a  on GitHub!*
