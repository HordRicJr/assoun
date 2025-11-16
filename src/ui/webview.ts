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
      'ASSOUN - Search Packages',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: []
      }
    );

    this.panel.webview.html = this.getHtmlContent();

    // Load popular packages by default
    this.loadPopularPackages();

    // Handle messages from webview
    this.panel.webview.onDidReceiveMessage(
      async message => {
        console.log('[ASSOUN] Received message from webview:', message);
        switch (message.command) {
          case 'search':
            await this.handleSearch(message.query, message.page || 1);
            break;
          case 'install':
            await this.handleInstall(message.packageName, message.version);
            break;
          case 'showDetails':
            console.log('[ASSOUN] Processing showDetails for:', message.packageName);
            await this.handleShowDetails(message.packageName);
            break;
          case 'backToSearch':
            this.panel?.webview.postMessage({ command: 'showSearch' });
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
   * Handle package search with pagination support and caching
   */
  private async handleSearch(query: string, page: number = 1) {
    try {
      console.log(`[ASSOUN] Searching for: "${query}", page: ${page}`);
      
      // Check cache first
      const { getCachedResults, updateCache } = require('../extension');
      const cached = getCachedResults(this.context, query, page);
      
      if (cached) {
        console.log(`[ASSOUN] Cache hit! Found ${cached.length} packages`);
        this.panel?.webview.postMessage({ 
          command: 'results', 
          data: cached,
          page: page,
          fromCache: true
        });
        return;
      }
      
      console.log(`[ASSOUN] Cache miss, fetching from API...`);
      
      // Fetch from API
      const results = await this.pubDevAPI.searchPackages(query, page);
      
      console.log(`[ASSOUN] API returned ${results.length} packages`);
      console.log(`[ASSOUN] First package:`, results[0]);
      
      // Update cache
      updateCache(this.context, query, page, results);
      
      this.panel?.webview.postMessage({ 
        command: 'results', 
        data: results,
        page: page,
        fromCache: false
      });
    } catch (error) {
      console.error('[ASSOUN] Search error:', error);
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
   * Load popular packages on startup
   */
  private async loadPopularPackages() {
    try {
      const popularPackages = await this.pubDevAPI.searchPackages('flutter', 1);
      this.panel?.webview.postMessage({ 
        command: 'popularPackages', 
        data: popularPackages 
      });
    } catch (error) {
      console.error('[ASSOUN] Failed to load popular packages:', error);
    }
  }

  /**
   * Handle showing package details page
   */
  private async handleShowDetails(packageName: string) {
    try {
      console.log('[ASSOUN] handleShowDetails called for:', packageName);
      
      const [details, score] = await Promise.all([
        this.pubDevAPI.getPackageDetails(packageName),
        this.pubDevAPI.getPackageScore(packageName)
      ]);

      console.log('[ASSOUN] Got details for', packageName, ':', {
        hasDetails: !!details,
        hasLatest: !!details?.latest,
        version: details?.latest?.version,
        hasScore: !!score
      });

      this.panel?.webview.postMessage({ 
        command: 'showDetailsPage', 
        data: { details, score, packageName } 
      });
      
      console.log('[ASSOUN] Details page message sent to webview');
    } catch (error) {
      console.error('[ASSOUN] Failed to get package details:', error);
      vscode.window.showErrorMessage(`Failed to load package details: ${error}`);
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
    
    .loading-indicator {
      text-align: center;
      padding: 30px 20px;
      transition: opacity 0.3s ease;
    }
    
    .loading-indicator.hidden {
      display: none;
      opacity: 0;
    }
    
    .spinner {
      width: 40px;
      height: 40px;
      margin: 0 auto 16px;
      position: relative;
    }
    
    .spinner::before {
      content: '';
      box-sizing: border-box;
      position: absolute;
      width: 100%;
      height: 100%;
      border-radius: 50%;
      border: 3px solid transparent;
      border-top-color: #0175C2;
      animation: spin 1s ease-in-out infinite;
    }
    
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    
    .loading-text {
      background: linear-gradient(135deg, #0175C2 0%, #02569B 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
      font-weight: 500;
      font-size: 14px;
    }
    
    .end-message {
      background: #E8F5E9;
      color: #2E7D32;
      padding: 16px;
      border-radius: 8px;
      text-align: center;
      margin: 16px 0;
      font-weight: 500;
      transition: opacity 0.3s ease;
    }
    
    .end-message.hidden {
      display: none;
      opacity: 0;
    }
    
    .error-state {
      text-align: center;
    }
    
    #retry-btn:hover {
      background: #02569B !important;
    }
    
    #sentinel {
      height: 1px;
      margin: 20px 0;
    }
  </style>
</head>
<body>
  <!-- Search View -->
  <div id="search-view" style="display: block;">
    <div class="search-container">
      <input 
        type="text" 
        id="searchInput" 
        class="search-box" 
        placeholder="Search for Flutter packages (e.g., http, provider, dio)..."
        autofocus
      >
      <div id="counter" style="display:none; margin-top: 10px; font-size: 12px; color: var(--vscode-descriptionForeground);">
        Affichage de <span id="range-start">0</span>-<span id="range-end">0</span> sur <span id="total">0</span>+ packages
      </div>
    </div>
    
    <div id="results"></div>
    
    <div id="loading-indicator" class="loading-indicator hidden">
      <div class="spinner"></div>
      <div class="loading-text">Chargement de plus de packages...</div>
    </div>
    
    <div id="sentinel" style="height: 1px;"></div>
    
    <div id="end-message" class="end-message hidden">
      ✓ Tous les packages ont été chargés
    </div>
  </div>
  
  <!-- Details View -->
  <div id="details-view" style="display: none;">
    <div id="details-content"></div>
  </div>
  
  <script>
    console.log('[WEBVIEW] Script loading...');
    const vscode = acquireVsCodeApi();
    console.log('[WEBVIEW] vscode API acquired');
    
    // Visual confirmation that script loaded
    setTimeout(() => {
      const searchInput = document.getElementById('search-input');
      if (searchInput) {
        searchInput.placeholder = '🟢 Rechercher des packages Flutter (script chargé)';
      }
    }, 100);
    
    let searchTimeout;
    let scrollTimeout;
    
    // State management
    let allPackages = [];
    let currentPage = 1;
    let isLoading = false;
    let hasMore = true;
    let currentQuery = '';
    let itemsPerPage = Math.ceil(window.innerHeight / 150) || 20;
    let visibleRange = { start: 0, end: itemsPerPage };
    
    // Recalculate items per page on resize
    window.addEventListener('resize', () => {
      itemsPerPage = Math.ceil(window.innerHeight / 150) || 20;
    });
    
    // Search input handler
    document.getElementById('searchInput').addEventListener('input', (e) => {
      const query = e.target.value.trim();
      
      clearTimeout(searchTimeout);
      
      if (query.length < 2) {
        document.getElementById('results').innerHTML = '';
        document.getElementById('counter').style.display = 'none';
        allPackages = [];
        currentPage = 1;
        hasMore = true;
        return;
      }
      
      document.getElementById('results').innerHTML = '<div class="loading">Searching packages...</div>';
      
      searchTimeout = setTimeout(() => {
        console.log('[WEBVIEW] Sending search request for:', query);
        // Reset state for new search
        allPackages = [];
        currentPage = 1;
        hasMore = true;
        currentQuery = query;
        visibleRange = { start: 0, end: itemsPerPage };
        
        vscode.postMessage({ command: 'search', query: query, page: 1 });
      }, 500);
    });
    
    // Handle messages from extension
    console.log('[WEBVIEW] Setting up message listener');
    window.addEventListener('message', event => {
      const message = event.data;
      console.log('[WEBVIEW] Received message:', message);
      
      switch (message.command) {
        case 'results':
          handleResults(message.data, message.page);
          break;
        case 'popularPackages':
          handlePopularPackages(message.data);
          break;
        case 'error':
          displayError(message.message);
          break;
        case 'installed':
          showInstallSuccess(message.packageName);
          break;
        case 'showDetailsPage':
          showDetailsPage(message.data);
          break;
        case 'showSearch':
          showSearchPage();
          break;
      }
    });
    
    // Setup event delegation once at startup
    console.log('[WEBVIEW] Setting up event delegation');
    setupEventDelegation();
    console.log('[WEBVIEW] Script fully loaded and ready');
    
    // Scroll handler for virtual scrolling
    let lastScrollTop = 0;
    document.addEventListener('scroll', () => {
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(() => {
        updateVisibleRange();
      }, 100); // Throttle to 100ms
    });
    
    // Intersection Observer for infinite scroll
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting && !isLoading && hasMore && currentQuery) {
          setTimeout(() => {
            loadNextPage();
          }, 300); // 300ms delay before loading
        }
      });
    }, { threshold: 0.8 }); // Trigger at 80% visibility
    
    observer.observe(document.getElementById('sentinel'));
    
    function handlePopularPackages(packages) {
      console.log('[WEBVIEW] Popular packages loaded:', packages?.length);
      if (packages && packages.length > 0) {
        allPackages = packages;
        hasMore = false;
        visibleRange.end = Math.min(itemsPerPage, allPackages.length);
        renderVisiblePackages();
        updateCounter();
        document.getElementById('results').insertAdjacentHTML('afterbegin', 
          '<h2 style="margin-bottom: 20px; color: var(--vscode-descriptionForeground); font-size: 16px;">📦 Packages populaires Flutter</h2>'
        );
      }
    }
    
    function handleResults(packages, page) {
      console.log('[WEBVIEW] handleResults called - packages:', packages, 'page:', page);
      console.log('[WEBVIEW] Number of packages:', packages ? packages.length : 0);
      
      isLoading = false;
      document.getElementById('loading-indicator').classList.add('hidden');
      
      if (!packages || packages.length === 0) {
        if (page === 1) {
          document.getElementById('results').innerHTML = \`
            <div class="no-results">
              <h2>No packages found</h2>
              <p>Try a different search term</p>
            </div>
          \`;
        }
        hasMore = false;
        document.getElementById('end-message').classList.remove('hidden');
        document.getElementById('sentinel').style.display = 'none';
        return;
      }
      
      // Accumulate packages
      allPackages = allPackages.concat(packages);
      
      // Check if we have fewer than expected (end of results)
      if (packages.length < 10) {
        hasMore = false;
        document.getElementById('end-message').classList.remove('hidden');
        document.getElementById('sentinel').style.display = 'none';
      }
      
      // Update visible range and render
      visibleRange.end = Math.min(visibleRange.end, allPackages.length);
      renderVisiblePackages();
      updateCounter();
      
      // Restore scroll position from sessionStorage
      const savedScroll = sessionStorage.getItem('scrollPosition');
      if (savedScroll && page === 1) {
        setTimeout(() => window.scrollTo(0, parseInt(savedScroll)), 100);
      }
    }
    
    function updateVisibleRange() {
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      const itemHeight = 150; // Approximate height per package card
      
      const newStart = Math.max(0, Math.floor(scrollTop / itemHeight) - 5);
      const newEnd = Math.min(allPackages.length, newStart + itemsPerPage + 10);
      
      if (newStart !== visibleRange.start || newEnd !== visibleRange.end) {
        visibleRange = { start: newStart, end: newEnd };
        renderVisiblePackages();
        updateCounter();
      }
      
      // Save scroll position
      sessionStorage.setItem('scrollPosition', scrollTop.toString());
      lastScrollTop = scrollTop;
    }
    
    function renderVisiblePackages() {
      const resultsDiv = document.getElementById('results');
      const visiblePackages = allPackages.slice(visibleRange.start, visibleRange.end);
      
      if (visiblePackages.length === 0) return;
      
      // Add offset for proper positioning
      const topOffset = visibleRange.start * 150;
      const bottomOffset = (allPackages.length - visibleRange.end) * 150;
      
      resultsDiv.innerHTML = \`
        <div style="height: \${topOffset}px;"></div>
        \${visiblePackages.map(pkg => renderPackageCard(pkg)).join('')}
        <div style="height: \${bottomOffset}px;"></div>
      \`;
    }
    
    function renderPackageCard(pkg) {
      const cardId = 'pkg-' + escapeHtml(pkg.package).replace(/[^a-zA-Z0-9]/g, '-');
      return \`
        <div class="package-card" id="\${cardId}" data-package="\${escapeHtml(pkg.package)}" style="cursor: pointer;">
          <div class="package-header">
            <div>
              <div class="package-title">\${escapeHtml(pkg.package)}</div>
              <div class="package-version">Latest: \${escapeHtml(pkg.latest?.version || 'unknown')}</div>
            </div>
            <button class="install-btn" data-package="\${escapeHtml(pkg.package)}" data-version="\${escapeHtml(pkg.latest?.version || 'unknown')}">
              Add Package
            </button>
          </div>
          <div class="package-description">
            \${escapeHtml(pkg.latest?.pubspec?.description || 'No description available')}
          </div>
          <div class="package-meta">
            \${pkg.latest?.pubspec?.homepage ? \`
              <div class="meta-item">
                <span>🏠</span>
                <a href="\${escapeHtml(pkg.latest.pubspec.homepage)}" onclick="event.stopPropagation()" style="color: var(--vscode-textLink-foreground)">Homepage</a>
              </div>
            \` : ''}
            <div class="meta-item">
              <span>📦</span>
              <a href="https://pub.dev/packages/\${escapeHtml(pkg.package)}" onclick="event.stopPropagation()" style="color: var(--vscode-textLink-foreground)">View on pub.dev</a>
            </div>
          </div>
        </div>
      \`;
    }
    
    // Setup event delegation (called once at startup)
    function setupEventDelegation() {
      const resultsContainer = document.getElementById('results');
      if (!resultsContainer) {
        console.error('[WEBVIEW] Results container not found!');
        return;
      }
      
      console.log('[WEBVIEW] Attaching click handler to results container');
      resultsContainer.addEventListener('click', (e) => {
        const target = e.target;
        
        // Handle install button clicks
        const installBtn = target.closest('.install-btn');
        if (installBtn) {
          e.stopPropagation();
          const packageName = installBtn.getAttribute('data-package');
          const version = installBtn.getAttribute('data-version');
          if (packageName && version) {
            console.log('[WEBVIEW] Installing:', packageName, version);
            vscode.postMessage({ 
              command: 'install', 
              packageName: packageName, 
              version: version 
            });
          }
          return;
        }
        
        // Handle package card clicks (but not links)
        if (target.closest('a')) {
          return; // Let links work normally
        }
        
        const card = target.closest('.package-card');
        if (card) {
          const packageName = card.getAttribute('data-package');
          if (packageName) {
            console.log('[WEBVIEW] Showing details for:', packageName);
            vscode.postMessage({ 
              command: 'showDetails', 
              packageName: packageName 
            });
          }
        }
      });
    }
    
    function showDetailsPage(data) {
      console.log('[WEBVIEW] showDetailsPage called with data:', {
        hasData: !!data,
        hasDetails: !!data?.details,
        hasScore: !!data?.score,
        packageName: data?.packageName
      });
      
      const { details, score, packageName } = data;
      
      console.log('[WEBVIEW] Extracted values:', {
        hasDetails: !!details,
        hasScore: !!score,
        packageName: packageName,
        version: details?.latest?.version
      });
      
      // Switch views
      document.getElementById('search-view').style.display = 'none';
      document.getElementById('details-view').style.display = 'block';
      
      const detailsContent = document.getElementById('details-content');
      
      const scoreBar = score ? \`
        <div style="background: var(--vscode-editor-background); padding: 20px; border-radius: 8px; border: 1px solid var(--vscode-panel-border); margin: 20px 0;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 13px;">
            <span>❤️ Likes: \${score.likeCount || 0}</span>
            <span>📊 Points: \${score.grantedPoints || 0}/\${score.maxPoints || 0}</span>
            <span>🔥 Popularité: \${score.popularityScore ? (score.popularityScore * 100).toFixed(0) : 0}%</span>
          </div>
          <div style="width: 100%; background: #333; height: 10px; border-radius: 5px; overflow: hidden;">
            <div style="width: \${((score.grantedPoints || 0) / (score.maxPoints || 1) * 100)}%; background: linear-gradient(90deg, #0175C2, #02569B); height: 100%;"></div>
          </div>
        </div>
      \` : '';
      
      const links = [];
      if (details.latest?.pubspec?.homepage) {
        links.push(\`<a href="\${escapeHtml(details.latest.pubspec.homepage)}" style="color: #0175C2; text-decoration: none;">🏠 Homepage</a>\`);
      }
      if (details.latest?.pubspec?.repository) {
        links.push(\`<a href="\${escapeHtml(details.latest.pubspec.repository)}" style="color: #0175C2; text-decoration: none;">📁 Repository</a>\`);
      }
      links.push(\`<a href="https://pub.dev/packages/\${escapeHtml(packageName)}" style="color: #0175C2; text-decoration: none;">📦 View on pub.dev</a>\`);
      
      const publishedDate = details.latest?.published ? new Date(details.latest.published).toLocaleDateString('fr-FR', { 
        year: 'numeric', month: 'long', day: 'numeric' 
      }) : '';
      
      // Ensure versions is an array and extract version strings
      const versionsArray = Array.isArray(details.versions) ? details.versions : [];
      const versionStrings = versionsArray.map(v => typeof v === 'string' ? v : v.version);
      const versionsSection = versionStrings.length > 0 ? \`
        <div class="section" style="background: var(--vscode-editor-background); padding: 20px; border-radius: 8px; border-left: 3px solid #0175C2; margin: 20px 0;">
          <h3 style="color: #0175C2; margin: 0 0 15px 0; font-size: 18px;">📦 Versions disponibles</h3>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            \${versionStrings.slice(0, 15).map(v => \`<span style="background: #333; padding: 6px 12px; border-radius: 4px; font-size: 12px; color: #0175C2; font-family: monospace;">\${escapeHtml(String(v))}</span>\`).join('')}
            \${versionsArray.length > 15 ? \`<span style="color: #888; font-size: 12px; padding: 6px 12px;">+\${versionsArray.length - 15} autres</span>\` : ''}
          </div>
        </div>
      \` : '';
      
      detailsContent.innerHTML = \`
        <div class="details-page" style="max-width: 900px; margin: 0 auto;">
          <button onclick="backToSearch()" style="margin-bottom: 20px; background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); padding: 8px 16px; border: none; border-radius: 4px; cursor: pointer; font-size: 14px;">
            ← Retour à la recherche
          </button>
          
          <div style="border-bottom: 2px solid #0175C2; padding-bottom: 15px; margin-bottom: 20px;">
            <h1 style="font-size: 32px; margin: 0 0 10px 0; color: #fff;">\${escapeHtml(packageName)}</h1>
            \${publishedDate ? \`<div style="color: #888; font-size: 13px; margin-bottom: 10px;">📅 Publié: \${publishedDate}</div>\` : ''}
            <p style="font-size: 16px; color: #b0b0b0; margin: 15px 0;">
              \${escapeHtml(details.latest?.pubspec?.description || 'No description available')}
            </p>
          </div>
          
          \${scoreBar}
          
          <button onclick="installPackageFromDetails('\${escapeHtml(packageName)}', '\${escapeHtml(details.latest?.version)}')" 
                  style="width: 100%; padding: 14px 32px; font-size: 16px; background: #0175C2; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; margin: 20px 0; transition: background 0.2s;"
                  onmouseover="this.style.background='#02569B'" onmouseout="this.style.background='#0175C2'">
            📦 Installer \${escapeHtml(details.latest?.version)}
          </button>
          
          <div style="display: flex; gap: 20px; margin: 20px 0; flex-wrap: wrap;">
            \${links.join(' • ')}
          </div>
          
          <div class="section" style="background: var(--vscode-editor-background); padding: 20px; border-radius: 8px; border-left: 3px solid #0175C2; margin: 20px 0;">
            <h3 style="color: #0175C2; margin: 0 0 15px 0; font-size: 18px;">📥 Installation</h3>
            <p style="margin-bottom: 10px; color: #b0b0b0;">Ajoutez ceci à votre <code style="background: #333; padding: 2px 6px; border-radius: 3px;">pubspec.yaml</code>:</p>
            <div style="background: #1e1e1e; padding: 15px; border-radius: 6px; border: 1px solid #333; position: relative; margin: 10px 0;">
              <button onclick="copyToClipboard('dep-\${escapeHtml(packageName)}', this)" style="position: absolute; top: 8px; right: 8px; background: #0175C2; color: white; border: none; padding: 6px 12px; border-radius: 4px; font-size: 11px; cursor: pointer;">
                Copy
              </button>
              <code id="dep-\${escapeHtml(packageName)}" style="color: #d4d4d4; font-family: 'Consolas', monospace; font-size: 14px;">\${escapeHtml(packageName)}: ^\${escapeHtml(details.latest?.version)}</code>
            </div>
            <p style="margin: 15px 0 10px 0; color: #b0b0b0;">Ou exécutez cette commande:</p>
            <div style="background: #1e1e1e; padding: 15px; border-radius: 6px; border: 1px solid #333; position: relative;">
              <button onclick="copyToClipboard('cmd-\${escapeHtml(packageName)}', this)" style="position: absolute; top: 8px; right: 8px; background: #0175C2; color: white; border: none; padding: 6px 12px; border-radius: 4px; font-size: 11px; cursor: pointer;">
                Copy
              </button>
              <code id="cmd-\${escapeHtml(packageName)}" style="color: #d4d4d4; font-family: 'Consolas', monospace; font-size: 14px;">flutter pub add \${escapeHtml(packageName)}</code>
            </div>
          </div>
          
          <div class="section" style="background: var(--vscode-editor-background); padding: 20px; border-radius: 8px; border-left: 3px solid #0175C2; margin: 20px 0;">
            <h3 style="color: #0175C2; margin: 0 0 15px 0; font-size: 18px;">📝 Import</h3>
            <p style="margin-bottom: 10px; color: #b0b0b0;">Ajoutez cet import dans votre fichier Dart:</p>
            <div style="background: #1e1e1e; padding: 15px; border-radius: 6px; border: 1px solid #333; position: relative;">
              <button onclick="copyToClipboard('import-\${escapeHtml(packageName)}', this)" style="position: absolute; top: 8px; right: 8px; background: #0175C2; color: white; border: none; padding: 6px 12px; border-radius: 4px; font-size: 11px; cursor: pointer;">
                Copy
              </button>
              <code id="import-\${escapeHtml(packageName)}" style="color: #d4d4d4; font-family: 'Consolas', monospace; font-size: 14px;">import 'package:\${escapeHtml(packageName)}/\${escapeHtml(packageName)}.dart';</code>
            </div>
          </div>
          
          \${versionsSection}
          
          \${details.latest?.pubspec?.dependencies && Object.keys(details.latest.pubspec.dependencies).length > 0 ? \`
          <div class="section" style="background: var(--vscode-editor-background); padding: 20px; border-radius: 8px; border-left: 3px solid #0175C2; margin: 20px 0;">
            <h3 style="color: #0175C2; margin: 0 0 15px 0; font-size: 18px;">🔗 Dépendances</h3>
            <div style="background: #1e1e1e; padding: 15px; border-radius: 6px; border: 1px solid #333; max-height: 300px; overflow-y: auto;">
              <pre style="margin: 0; color: #d4d4d4; font-family: 'Consolas', monospace; font-size: 13px; line-height: 1.6;">\${escapeHtml(JSON.stringify(details.latest.pubspec.dependencies, null, 2))}</pre>
            </div>
          </div>
          \` : ''}
          
          \${score?.tags && score.tags.length > 0 ? \`
          <div class="section" style="background: var(--vscode-editor-background); padding: 20px; border-radius: 8px; border-left: 3px solid #0175C2; margin: 20px 0;">
            <h3 style="color: #0175C2; margin: 0 0 15px 0; font-size: 18px;">🏷️ Tags</h3>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              \${score.tags.map(tag => \`<span style="background: #02569B; color: white; padding: 6px 12px; border-radius: 4px; font-size: 12px;">\${escapeHtml(tag)}</span>\`).join('')}
            </div>
          </div>
          \` : ''}
        </div>
      \`;
      
      // Scroll to top when showing details
      window.scrollTo(0, 0);
    }
    
    function copyToClipboard(id, button) {
      const element = document.getElementById(id);
      const text = element.textContent;
      navigator.clipboard.writeText(text).then(() => {
        const originalText = button.textContent;
        button.textContent = '✓ Copié';
        button.style.background = '#4CAF50';
        setTimeout(() => {
          button.textContent = originalText;
          button.style.background = '#0175C2';
        }, 2000);
      });
    }
    
    function showSearchPage() {
      console.log('[WEBVIEW] Switching to search view');
      
      // Hide details view, show search view
      document.getElementById('details-view').style.display = 'none';
      document.getElementById('search-view').style.display = 'block';
      
      // Clear details content to free memory
      document.getElementById('details-content').innerHTML = '';
      
      // Scroll to top
      window.scrollTo(0, 0);
    }
    
    // Make functions globally accessible
    window.backToSearch = function() {
      showSearchPage();
    };
    
    window.installPackageFromDetails = function(name, version) {
      vscode.postMessage({ 
        command: 'install', 
        packageName: name, 
        version: version 
      });
    };
    
    window.copyToClipboard = function(id, button) {
      const element = document.getElementById(id);
      if (!element) return;
      const text = element.textContent;
      navigator.clipboard.writeText(text).then(() => {
        const originalText = button.textContent;
        button.textContent = '✓ Copié';
        button.style.background = '#4CAF50';
        setTimeout(() => {
          button.textContent = originalText;
          button.style.background = '#0175C2';
        }, 2000);
      }).catch(err => {
        console.error('Failed to copy:', err);
      });
    };
    
    function updateCounter() {
      const counter = document.getElementById('counter');
      if (allPackages.length > 0) {
        counter.style.display = 'block';
        document.getElementById('range-start').textContent = visibleRange.start + 1;
        document.getElementById('range-end').textContent = Math.min(visibleRange.end, allPackages.length);
        document.getElementById('total').textContent = allPackages.length;
      } else {
        counter.style.display = 'none';
      }
    }
    
    function loadNextPage() {
      if (isLoading || !hasMore) return;
      
      isLoading = true;
      currentPage++;
      document.getElementById('loading-indicator').classList.remove('hidden');
      
      vscode.postMessage({ 
        command: 'search', 
        query: currentQuery, 
        page: currentPage 
      });
    }
    
    function displayError(message) {
      isLoading = false;
      const loadingIndicator = document.getElementById('loading-indicator');
      
      // Show retry button in loading indicator
      loadingIndicator.innerHTML = \`
        <div class="error-state">
          <p style="color: var(--vscode-errorForeground); margin-bottom: 12px;">❌ Erreur de chargement</p>
          <button id="retry-btn" style="background: #0175C2; color: white; border: none; padding: 8px 24px; border-radius: 4px; cursor: pointer; transition: background 0.2s;">
            Réessayer
          </button>
        </div>
      \`;
      loadingIndicator.classList.remove('hidden');
      
      document.getElementById('retry-btn').addEventListener('click', () => {
        loadingIndicator.classList.add('hidden');
        loadNextPage();
      });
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
    
    // Make functions globally accessible for onclick attributes
    window.backToSearch = function() {
      showSearchPage();
    };
    
    window.installPackageFromDetails = function(name, version) {
      installPackage(name, version);
    };
    
    window.copyToClipboard = function(id, button) {
      const element = document.getElementById(id);
      if (!element) {
        console.error('Element not found:', id);
        return;
      }
      const text = element.textContent;
      navigator.clipboard.writeText(text).then(() => {
        const originalText = button.textContent;
        button.textContent = '✓ Copié';
        button.style.background = '#4CAF50';
        setTimeout(() => {
          button.textContent = originalText;
          button.style.background = '#0175C2';
        }, 2000);
      }).catch(err => {
        console.error('Failed to copy:', err);
        button.textContent = '❌ Erreur';
      });
    };
  </script>
</body>
</html>`;
  }
}
