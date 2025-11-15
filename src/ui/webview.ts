import * as vscode from 'vscode';
import { PubDevAPI } from '../services/pubDevAPI';
import { PubspecManager } from '../services/pubspecManager';
import { FlutterCommandRunner } from '../services/flutterRunner';
import { DartImportManager } from '../services/importManager';
import { PubDevPackage } from '../types';

export class SearchWebViewProvider {
  private panel: vscode.WebviewPanel | undefined;
  
  constructor(
    private context: vscode.ExtensionContext,
    private pubDevAPI: PubDevAPI,
    private pubspecManager: PubspecManager,
    private flutterRunner: FlutterCommandRunner,
    private importManager: DartImportManager
  ) {}

  /**
   * Show the search webview
   */
  public show() {
    if (this.panel) {
      this.panel.reveal();
      return;
    }

    this.panel = vscode.window.createWebviewPanel(
      'assounPackageSearch',
      'Search Flutter Packages',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: []
      }
    );

    this.panel.webview.html = this.getHtmlContent();

    // Handle messages from webview
    this.panel.webview.onDidReceiveMessage(
      async message => {
        switch (message.command) {
          case 'search':
            await this.handleSearch(message.query);
            break;
          case 'install':
            await this.handleInstall(message.packageName, message.version);
            break;
          case 'getDetails':
            await this.handleGetDetails(message.packageName);
            break;
        }
      },
      undefined,
      this.context.subscriptions
    );

    this.panel.onDidDispose(() => {
      this.panel = undefined;
    });
  }

  /**
   * Handle package search
   */
  private async handleSearch(query: string) {
    try {
      const results = await this.pubDevAPI.searchPackages(query);
      this.panel?.webview.postMessage({ 
        command: 'results', 
        data: results 
      });
    } catch (error) {
      vscode.window.showErrorMessage(`Search failed: ${error}`);
      this.panel?.webview.postMessage({ 
        command: 'error', 
        message: `Search failed: ${error}` 
      });
    }
  }

  /**
   * Handle package installation
   */
  private async handleInstall(packageName: string, version: string) {
    try {
      // Add to pubspec.yaml
      const added = await this.pubspecManager.addDependency(packageName, version, false);
      
      if (!added) {
        return;
      }

      // Run pub get
      await this.flutterRunner.runPubGet();

      // Ask if user wants to add import
      const addImport = await vscode.window.showQuickPick(['Yes', 'No'], {
        placeHolder: 'Add import statement to current Dart file?'
      });

      if (addImport === 'Yes') {
        await this.importManager.addSmartImport(packageName);
      }

      this.panel?.webview.postMessage({ 
        command: 'installed', 
        packageName: packageName 
      });
    } catch (error) {
      vscode.window.showErrorMessage(`Installation failed: ${error}`);
    }
  }

  /**
   * Handle get package details
   */
  private async handleGetDetails(packageName: string) {
    try {
      const [details, score] = await Promise.all([
        this.pubDevAPI.getPackageDetails(packageName),
        this.pubDevAPI.getPackageScore(packageName)
      ]);

      this.panel?.webview.postMessage({ 
        command: 'details', 
        data: { details, score } 
      });
    } catch (error) {
      console.error('Failed to get package details:', error);
    }
  }

  /**
   * Get HTML content for the webview
   */
  private getHtmlContent(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Search Flutter Packages</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    
    body {
      font-family: var(--vscode-font-family);
      color: var(--vscode-foreground);
      background-color: var(--vscode-editor-background);
      padding: 20px;
      line-height: 1.6;
    }
    
    .search-container {
      margin-bottom: 30px;
      position: sticky;
      top: 0;
      background: var(--vscode-editor-background);
      padding: 10px 0;
      z-index: 100;
    }
    
    .search-box {
      width: 100%;
      padding: 12px 16px;
      font-size: 14px;
      border: 1px solid var(--vscode-input-border);
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      border-radius: 4px;
      outline: none;
    }
    
    .search-box:focus {
      border-color: var(--vscode-focusBorder);
    }
    
    .loading {
      text-align: center;
      padding: 40px;
      color: var(--vscode-descriptionForeground);
    }
    
    .package-card {
      border: 1px solid var(--vscode-panel-border);
      padding: 20px;
      margin-bottom: 15px;
      border-radius: 6px;
      background: var(--vscode-editor-background);
      transition: border-color 0.2s;
    }
    
    .package-card:hover {
      border-color: var(--vscode-focusBorder);
    }
    
    .package-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
    }
    
    .package-title {
      font-weight: 600;
      font-size: 18px;
      color: var(--vscode-textLink-foreground);
      margin-bottom: 4px;
    }
    
    .package-version {
      color: var(--vscode-descriptionForeground);
      font-size: 13px;
    }
    
    .package-description {
      color: var(--vscode-foreground);
      margin-bottom: 15px;
      font-size: 14px;
    }
    
    .package-meta {
      display: flex;
      gap: 15px;
      font-size: 12px;
      color: var(--vscode-descriptionForeground);
      margin-bottom: 12px;
    }
    
    .meta-item {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    
    button {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border: none;
      padding: 8px 16px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 13px;
      font-weight: 500;
      transition: background 0.2s;
    }
    
    button:hover {
      background: var(--vscode-button-hoverBackground);
    }
    
    button:active {
      transform: translateY(1px);
    }
    
    .no-results {
      text-align: center;
      padding: 60px 20px;
      color: var(--vscode-descriptionForeground);
    }
    
    .no-results h2 {
      margin-bottom: 10px;
      font-size: 20px;
    }
    
    .error {
      background: var(--vscode-inputValidation-errorBackground);
      border: 1px solid var(--vscode-inputValidation-errorBorder);
      color: var(--vscode-inputValidation-errorForeground);
      padding: 12px;
      border-radius: 4px;
      margin-bottom: 15px;
    }
  </style>
</head>
<body>
  <div class="search-container">
    <input 
      type="text" 
      id="searchInput" 
      class="search-box" 
      placeholder="Search for Flutter packages (e.g., http, provider, dio)..."
      autofocus
    >
  </div>
  
  <div id="results"></div>
  
  <script>
    const vscode = acquireVsCodeApi();
    let searchTimeout;
    
    // Search input handler
    document.getElementById('searchInput').addEventListener('input', (e) => {
      const query = e.target.value.trim();
      
      clearTimeout(searchTimeout);
      
      if (query.length < 2) {
        document.getElementById('results').innerHTML = '';
        return;
      }
      
      document.getElementById('results').innerHTML = '<div class="loading">Searching packages...</div>';
      
      searchTimeout = setTimeout(() => {
        vscode.postMessage({ command: 'search', query: query });
      }, 500);
    });
    
    // Handle messages from extension
    window.addEventListener('message', event => {
      const message = event.data;
      
      switch (message.command) {
        case 'results':
          displayResults(message.data);
          break;
        case 'error':
          displayError(message.message);
          break;
        case 'installed':
          showInstallSuccess(message.packageName);
          break;
      }
    });
    
    function displayResults(packages) {
      const resultsDiv = document.getElementById('results');
      
      if (!packages || packages.length === 0) {
        resultsDiv.innerHTML = \`
          <div class="no-results">
            <h2>No packages found</h2>
            <p>Try a different search term</p>
          </div>
        \`;
        return;
      }
      
      resultsDiv.innerHTML = packages.map(pkg => \`
        <div class="package-card">
          <div class="package-header">
            <div>
              <div class="package-title">\${escapeHtml(pkg.package)}</div>
              <div class="package-version">Latest: \${escapeHtml(pkg.latest.version)}</div>
            </div>
            <button onclick="installPackage('\${escapeHtml(pkg.package)}', '\${escapeHtml(pkg.latest.version)}')">
              Add Package
            </button>
          </div>
          <div class="package-description">
            \${escapeHtml(pkg.latest.pubspec.description || 'No description available')}
          </div>
          <div class="package-meta">
            \${pkg.latest.pubspec.homepage ? \`
              <div class="meta-item">
                <span>🏠</span>
                <a href="\${escapeHtml(pkg.latest.pubspec.homepage)}" style="color: var(--vscode-textLink-foreground)">Homepage</a>
              </div>
            \` : ''}
            <div class="meta-item">
              <span>📦</span>
              <a href="https://pub.dev/packages/\${escapeHtml(pkg.package)}" style="color: var(--vscode-textLink-foreground)">View on pub.dev</a>
            </div>
          </div>
        </div>
      \`).join('');
    }
    
    function displayError(message) {
      const resultsDiv = document.getElementById('results');
      resultsDiv.innerHTML = \`
        <div class="error">
          <strong>Error:</strong> \${escapeHtml(message)}
        </div>
      \`;
    }
    
    function installPackage(name, version) {
      vscode.postMessage({ 
        command: 'install', 
        packageName: name, 
        version: version 
      });
    }
    
    function showInstallSuccess(packageName) {
      // Visual feedback could be added here
      console.log(\`Package \${packageName} installed successfully\`);
    }
    
    function escapeHtml(unsafe) {
      if (!unsafe) return '';
      return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
    }
  </script>
</body>
</html>`;
  }
}
