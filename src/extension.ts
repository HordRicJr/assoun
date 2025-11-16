import * as vscode from 'vscode';
import { PubDevAPI } from './services/pubDevAPI';
import { PubspecManager } from './services/pubspecManager';
import { FlutterCommandRunner } from './services/flutterRunner';
import { DartImportManager } from './services/importManager';
import { PackageTreeProvider, PackageTreeItem } from './providers/packageTreeProvider';
import { UpdatesTreeProvider, UpdateTreeItem } from './providers/updatesTreeProvider';
import { SearchWebViewProvider } from './ui/webview';
import { PackageDetailsViewData } from './types';

// Cache interface
interface CacheEntry {
	packages: any[][];
	timestamp: number;
	totalPages: number;
}

export function activate(context: vscode.ExtensionContext) {
	console.log('ASSOUN extension is now active!');

	// Clean expired cache entries on startup
	cleanExpiredCache(context);

	// Get workspace root
	const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
	
	if (!workspaceRoot) {
		vscode.window.showWarningMessage(
			'Aucun projet Flutter détecté. Ouvrez un dossier contenant un fichier pubspec.yaml pour utiliser ASSOUN.',
			'En savoir plus'
		).then(selection => {
			if (selection === 'En savoir plus') {
				vscode.env.openExternal(vscode.Uri.parse('https://docs.flutter.dev/development/tools/pubspec'));
			}
		});
		return;
	}

	// Initialize services
	const pubDevAPI = new PubDevAPI();
	const pubspecManager = new PubspecManager(workspaceRoot);
	const flutterRunner = new FlutterCommandRunner(workspaceRoot);
	const importManager = new DartImportManager();

	// Check if Flutter is installed
	flutterRunner.checkFlutterInstalled().then(installed => {
		if (installed) {
			console.log('Flutter detected in system');
		}
	});

	// Initialize TreeView providers
	const packageTreeProvider = new PackageTreeProvider(pubspecManager);
	const treeView = vscode.window.createTreeView('assounPackagesExplorer', {
		treeDataProvider: packageTreeProvider,
		showCollapseAll: false
	});

	const updatesTreeProvider = new UpdatesTreeProvider(pubspecManager, pubDevAPI);
	const updatesTreeView = vscode.window.createTreeView('assounUpdatesExplorer', {
		treeDataProvider: updatesTreeProvider,
		showCollapseAll: false
	});

	// Initialize WebView provider
	const webViewProvider = new SearchWebViewProvider(
		context,
		pubDevAPI,
		pubspecManager,
		flutterRunner,
		importManager
	);

	// Register commands
	const commands = [
		// Search packages command
		vscode.commands.registerCommand('assoun.searchPackages', () => {
			webViewProvider.show();
		}),

		// Add package command
		vscode.commands.registerCommand('assoun.addPackage', async () => {
			const packageName = await vscode.window.showInputBox({
				prompt: 'Nom du package à ajouter',
				placeHolder: 'ex: http, provider, dio',
				validateInput: (value) => {
					return value.trim() ? null : 'Le nom du package ne peut pas être vide';
				}
			});

			if (!packageName) {
				return;
			}

			try {
				// Search for the package
				const packages = await vscode.window.withProgress(
					{
						location: vscode.ProgressLocation.Notification,
						title: `Recherche de ${packageName}...`
					},
					async () => await pubDevAPI.searchPackages(packageName, 1)
				);

				if (!packages || packages.length === 0) {
					vscode.window.showErrorMessage(`Package "${packageName}" introuvable sur pub.dev`);
					return;
				}

				const exactMatch = packages.find(p => p.package === packageName);
				
			if (!exactMatch || !exactMatch.latest) {
				// Show similar packages
				const suggestions = packages
					.filter(p => p.latest)
					.slice(0, 5)
					.map(p => ({
						label: p.package,
						description: p.latest!.version,
						detail: p.latest!.pubspec.description
					}));					const selected = await vscode.window.showQuickPick(suggestions, {
						placeHolder: `"${packageName}" introuvable. Voulez-vous installer un package similaire ?`
					});
					
					if (!selected) {
						return;
					}
					
					const selectedPackage = packages.find(p => p.package === selected.label);
					if (selectedPackage && selectedPackage.latest) {
						await addPackageToPubspec(selectedPackage.package, selectedPackage.latest.version, pubspecManager, flutterRunner, importManager, packageTreeProvider);
					}
					return;
				}

				if (exactMatch.latest) {
					await addPackageToPubspec(exactMatch.package, exactMatch.latest.version, pubspecManager, flutterRunner, importManager, packageTreeProvider);
				}

			} catch (error) {
				vscode.window.showErrorMessage(`Échec de l'ajout du package: ${error}`);
				console.error('[ASSOUN] Add package error:', error);
			}
		}),

		// Remove package command
		vscode.commands.registerCommand('assoun.removePackage', async (item) => {
			let packageName: string | undefined;

			if (item && item.label) {
				packageName = item.label;
			} else {
				const packages = await pubspecManager.getCurrentDependencies();
				const selected = await vscode.window.showQuickPick(
					packages.map(p => ({
						label: p.name,
						description: p.version,
						detail: p.isDev ? 'Dev dependency' : 'Dependency'
					})),
					{
						placeHolder: 'Select package to remove'
					}
				);

				packageName = selected?.label;
			}

			if (!packageName) {
				return;
			}

			const confirm = await vscode.window.showWarningMessage(
				`Remove "${packageName}" from pubspec.yaml?`,
				{ modal: true },
				'Remove'
			);

			if (confirm === 'Remove') {
				await pubspecManager.removeDependency(packageName);
				
				// Remove imports from all Dart files
				const removedCount = await importManager.removePackageImports(packageName);
				if (removedCount > 0) {
					vscode.window.showInformationMessage(`Removed imports from ${removedCount} file${removedCount > 1 ? 's' : ''}`);
				}
				
				await flutterRunner.runPubGet();
				packageTreeProvider.refresh();
				updatesTreeProvider.removeUpdate(packageName);
			}
		}),

		// Refresh packages command
		vscode.commands.registerCommand('assoun.refreshPackages', () => {
			packageTreeProvider.refresh();
			vscode.window.showInformationMessage('Package list refreshed');
		}),

		// Run pub get command
		vscode.commands.registerCommand('assoun.runPubGet', async () => {
			await flutterRunner.runPubGet();
			packageTreeProvider.refresh();
		}),

		// Show package details command
		vscode.commands.registerCommand('assoun.showPackageDetails', async (item: PackageTreeItem | UpdateTreeItem) => {
			let packageName: string;
			let currentVersion: string;
			let isDev: boolean;
			
			if (item instanceof PackageTreeItem) {
				packageName = item.label;
				currentVersion = item.version;
				isDev = item.isDev;
			} else {
				packageName = item.packageUpdate.name;
				currentVersion = item.packageUpdate.currentVersion;
				isDev = item.packageUpdate.isDev;
			}

			await handleShowPackageDetails(packageName, currentVersion, isDev, pubDevAPI, pubspecManager, flutterRunner, importManager, packageTreeProvider, updatesTreeProvider);
		}),

		// Update package command
		vscode.commands.registerCommand('assoun.updatePackage', async (item: UpdateTreeItem) => {
			const packageName = item.packageUpdate.name;
			const latestVersion = item.packageUpdate.latestVersion;
			const isDev = item.packageUpdate.isDev;

			await handleUpdatePackage(packageName, latestVersion, isDev, pubspecManager, flutterRunner, packageTreeProvider, updatesTreeProvider);
		}),

		// Check for updates command
		vscode.commands.registerCommand('assoun.checkUpdates', async () => {
			await updatesTreeProvider.checkForUpdates();
		}),

		// Update all packages command
		vscode.commands.registerCommand('assoun.updateAllPackages', async () => {
			const updates = updatesTreeProvider.getUpdates();
			
			if (updates.length === 0) {
				vscode.window.showInformationMessage('No updates available');
				return;
			}

			const confirm = await vscode.window.showWarningMessage(
				`Update ${updates.length} package${updates.length > 1 ? 's' : ''}?`,
				{ modal: true },
				'Update All'
			);

			if (confirm !== 'Update All') {
				return;
			}

			await vscode.window.withProgress({
				location: vscode.ProgressLocation.Notification,
				title: 'Updating packages...',
				cancellable: false
			}, async (progress) => {
				let successCount = 0;
				const total = updates.length;

				for (let i = 0; i < updates.length; i++) {
					const update = updates[i];
					progress.report({
						message: `${update.name} (${i + 1}/${total})`,
						increment: (100 / total)
					});

					try {
						await pubspecManager.addDependency(update.name, update.latestVersion, update.isDev);
						updatesTreeProvider.removeUpdate(update.name);
						successCount++;
					} catch (error) {
						console.error(`Failed to update ${update.name}:`, error);
					}
				}

				await flutterRunner.runPubGet();
				packageTreeProvider.refresh();

				vscode.window.showInformationMessage(`Updated ${successCount} of ${total} packages successfully`);
			});
		})
	];

	// Watch for pubspec.yaml changes
	const pubspecWatcher = vscode.workspace.createFileSystemWatcher(
		'**/pubspec.yaml'
	);

	pubspecWatcher.onDidChange(() => {
		packageTreeProvider.refresh();
	});

	pubspecWatcher.onDidCreate(() => {
		packageTreeProvider.refresh();
	});

	pubspecWatcher.onDidDelete(() => {
		packageTreeProvider.refresh();
	});

	// Add all disposables to context
	context.subscriptions.push(
		...commands,
		treeView,
		updatesTreeView,
		pubspecWatcher,
		flutterRunner
	);

}

/**
 * Clean expired cache entries (older than 10 minutes)
 */
function cleanExpiredCache(context: vscode.ExtensionContext) {
	const cache = context.globalState.get<{[key: string]: CacheEntry}>('searchCache') || {};
	const now = Date.now();
	const TTL = 10 * 60 * 1000; // 10 minutes
	
	let cleaned = false;
	for (const key in cache) {
		if (now - cache[key].timestamp > TTL) {
			delete cache[key];
			cleaned = true;
		}
	}
	
	if (cleaned) {
		context.globalState.update('searchCache', cache);
	}
}

/**
 * Get cached search results if still valid
 */
export function getCachedResults(context: vscode.ExtensionContext, query: string, page: number): any[] | null {
	const cache = context.globalState.get<{[key: string]: CacheEntry}>('searchCache') || {};
	const cacheKey = query.toLowerCase().trim();
	const entry = cache[cacheKey];
	
	if (!entry) {
		return null;
	}
	
	const now = Date.now();
	const TTL = 10 * 60 * 1000; // 10 minutes
	
	// Check if cache is still valid
	if (now - entry.timestamp > TTL) {
		delete cache[cacheKey];
		context.globalState.update('searchCache', cache);
		return null;
	}
	
	// Return cached page if available
	return entry.packages[page - 1] || null;
}

/**
 * Update cache with new search results
 */
export function updateCache(context: vscode.ExtensionContext, query: string, page: number, packages: any[]) {
	const cache = context.globalState.get<{[key: string]: CacheEntry}>('searchCache') || {};
	const cacheKey = query.toLowerCase().trim();
	
	if (!cache[cacheKey]) {
		cache[cacheKey] = {
			packages: [],
			timestamp: Date.now(),
			totalPages: 1
		};
	}
	
	// Update cache entry
	cache[cacheKey].packages[page - 1] = packages;
	cache[cacheKey].timestamp = Date.now();
	cache[cacheKey].totalPages = Math.max(cache[cacheKey].totalPages, page);
	
	context.globalState.update('searchCache', cache);
}

/**
 * Helper function to add package to pubspec.yaml
 */
async function addPackageToPubspec(
	packageName: string, 
	version: string, 
	pubspecManager: PubspecManager, 
	flutterRunner: FlutterCommandRunner, 
	importManager: DartImportManager,
	packageTreeProvider: PackageTreeProvider
) {
	// Add to pubspec.yaml
	const added = await pubspecManager.addDependency(packageName, version, false);
	
	if (!added) {
		return;
	}

	// Run pub get
	await flutterRunner.runPubGet();

	// Ask about import
	const addImport = await vscode.window.showQuickPick(['Oui', 'Non'], {
		placeHolder: 'Ajouter l\'import dans le fichier Dart actuel ?'
	});

	if (addImport === 'Oui') {
		await importManager.addSmartImport(packageName);
	}

	// Refresh tree view
	packageTreeProvider.refresh();
	
	vscode.window.showInformationMessage(`✓ Package "${packageName}" ajouté avec succès !`);
}

/**
 * Show package details in a WebView
 */
async function handleShowPackageDetails(
	packageName: string,
	currentVersion: string,
	isDev: boolean,
	pubDevAPI: PubDevAPI,
	pubspecManager: PubspecManager,
	flutterRunner: FlutterCommandRunner,
	importManager: DartImportManager,
	packageTreeProvider: PackageTreeProvider,
	updatesTreeProvider: UpdatesTreeProvider
) {
	const panel = vscode.window.createWebviewPanel(
		'packageDetails',
		`📦 ${packageName}`,
		vscode.ViewColumn.One,
		{
			enableScripts: true,
			retainContextWhenHidden: true
		}
	);

	panel.webview.html = '<div style="padding: 20px; text-align: center;">Loading package details...</div>';

	try {
		const [details, score, updateInfo] = await Promise.all([
			pubDevAPI.getPackageDetails(packageName),
			pubDevAPI.getPackageScore(packageName),
			pubDevAPI.checkForUpdate(packageName, currentVersion)
		]);

		const viewData: PackageDetailsViewData = {
			name: packageName,
			currentVersion: updateInfo.currentVersionClean,
			latestVersion: updateInfo.latestVersion,
		hasUpdate: updateInfo.hasUpdate,
		isDev: isDev,
		score: score,
		description: details.latest?.pubspec?.description || 'No description available',
		homepage: details.latest?.pubspec?.homepage,
		repository: details.latest?.pubspec?.repository,
		readme: details.latest?.readme,
		published: details.latest?.published,
		versions: details.versions?.map(v => typeof v === 'string' ? v : v.version) || []
	};		panel.webview.html = getPackageDetailsHtml(viewData);

		panel.webview.onDidReceiveMessage(
			async message => {
				switch (message.command) {
					case 'update':
						await handleUpdatePackage(packageName, viewData.latestVersion!, isDev, pubspecManager, flutterRunner, packageTreeProvider, updatesTreeProvider);
						panel.dispose();
						break;
					case 'uninstall':
						await handleUninstallPackage(packageName, pubspecManager, flutterRunner, importManager, packageTreeProvider, updatesTreeProvider);
						panel.dispose();
						break;
				}
			}
		);

	} catch (error) {
		panel.webview.html = `<div style="padding: 20px; color: #f44336;">Error loading package details: ${error}</div>`;
	}
}

/**
 * Update a package to the latest version
 */
async function handleUpdatePackage(
	packageName: string,
	latestVersion: string,
	isDev: boolean,
	pubspecManager: PubspecManager,
	flutterRunner: FlutterCommandRunner,
	packageTreeProvider: PackageTreeProvider,
	updatesTreeProvider: UpdatesTreeProvider
) {
	try {
		await pubspecManager.addDependency(packageName, latestVersion, isDev);
		await flutterRunner.runPubGet();
		packageTreeProvider.refresh();
		updatesTreeProvider.removeUpdate(packageName);
		vscode.window.showInformationMessage(`✓ Updated ${packageName} to ${latestVersion}`);
	} catch (error) {
		vscode.window.showErrorMessage(`Failed to update ${packageName}: ${error}`);
	}
}

/**
 * Uninstall a package and remove its imports
 */
async function handleUninstallPackage(
	packageName: string,
	pubspecManager: PubspecManager,
	flutterRunner: FlutterCommandRunner,
	importManager: DartImportManager,
	packageTreeProvider: PackageTreeProvider,
	updatesTreeProvider: UpdatesTreeProvider
) {
	const confirm = await vscode.window.showWarningMessage(
		`Remove "${packageName}" and all its imports?`,
		{ modal: true },
		'Remove'
	);

	if (confirm === 'Remove') {
		await pubspecManager.removeDependency(packageName);
		
		const removedCount = await importManager.removePackageImports(packageName);
		if (removedCount > 0) {
			vscode.window.showInformationMessage(`Removed imports from ${removedCount} file${removedCount > 1 ? 's' : ''}`);
		}
		
		await flutterRunner.runPubGet();
		packageTreeProvider.refresh();
		updatesTreeProvider.removeUpdate(packageName);
		vscode.window.showInformationMessage(`✓ Removed ${packageName}`);
	}
}

/**
 * Generate HTML for package details WebView
 */
function getPackageDetailsHtml(data: PackageDetailsViewData): string {
	const scoreBar = data.score ? `
		<div style="margin: 20px 0;">
			<div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
				<span>Likes: ${data.score.likeCount || 0}</span>
				<span>Pub Points: ${data.score.grantedPoints || 0}/${data.score.maxPoints || 0}</span>
				<span>Popularity: ${data.score.popularityScore ? (data.score.popularityScore * 100).toFixed(0) : 0}%</span>
			</div>
			<div style="width: 100%; background: #333; height: 8px; border-radius: 4px; overflow: hidden;">
				<div style="width: ${((data.score.grantedPoints || 0) / (data.score.maxPoints || 1) * 100)}%; background: linear-gradient(90deg, #0175C2, #02569B); height: 100%;"></div>
			</div>
		</div>
	` : '';

	const updateSection = data.hasUpdate ? `
		<div style="background: #fff3cd; color: #856404; padding: 12px; border-radius: 6px; margin: 15px 0;">
			<strong>Update available:</strong> ${data.currentVersion} → ${data.latestVersion}
		</div>
	` : `
		<div style="background: #d4edda; color: #155724; padding: 12px; border-radius: 6px; margin: 15px 0;">
			✓ Up to date (${data.currentVersion})
		</div>
	`;

	const links = [];
	if (data.homepage) {
		links.push(`<a href="${data.homepage}" style="color: #0175C2;">Homepage</a>`);
	}
	if (data.repository) {
		links.push(`<a href="${data.repository}" style="color: #0175C2;">Repository</a>`);
	}
	links.push(`<a href="https://pub.dev/packages/${data.name}" style="color: #0175C2;">View on pub.dev</a>`);

	const versionsSection = data.versions && data.versions.length > 0 ? `
		<div class="section">
			<h3>📦 Available Versions</h3>
			<div class="versions">
				${data.versions.slice(0, 10).map(v => `<span class="version-tag">${v}</span>`).join('')}
				${data.versions.length > 10 ? `<span class="version-more">+${data.versions.length - 10} more</span>` : ''}
			</div>
		</div>
	` : '';

	const publishedDate = data.published ? new Date(data.published).toLocaleDateString('fr-FR', { 
		year: 'numeric', month: 'long', day: 'numeric' 
	}) : '';

	return `
		<!DOCTYPE html>
		<html lang="en">
		<head>
			<meta charset="UTF-8">
			<meta name="viewport" content="width=device-width, initial-scale=1.0">
			<title>${data.name}</title>
			<style>
				body {
					font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
					padding: 30px;
					background: #1e1e1e;
					color: #d4d4d4;
					line-height: 1.6;
					max-width: 900px;
					margin: 0 auto;
				}
				.header {
					border-bottom: 2px solid #0175C2;
					padding-bottom: 15px;
					margin-bottom: 25px;
				}
				h1 {
					margin: 0 0 10px 0;
					color: #fff;
					font-size: 32px;
				}
				h3 {
					color: #0175C2;
					margin: 20px 0 12px 0;
					font-size: 18px;
				}
				.badge {
					display: inline-block;
					background: #02569B;
					color: white;
					padding: 4px 10px;
					border-radius: 4px;
					font-size: 12px;
					margin-left: 10px;
				}
				.meta {
					color: #888;
					font-size: 13px;
					margin-top: 8px;
				}
				.description {
					font-size: 16px;
					color: #b0b0b0;
					margin: 15px 0;
				}
				.actions {
					display: flex;
					gap: 12px;
					margin: 25px 0;
				}
				button {
					padding: 10px 20px;
					border: none;
					border-radius: 6px;
					cursor: pointer;
					font-size: 14px;
					font-weight: 600;
					transition: all 0.2s;
				}
				.btn-update {
					background: #0175C2;
					color: white;
				}
				.btn-update:hover {
					background: #02569B;
				}
				.btn-uninstall {
					background: #d32f2f;
					color: white;
				}
				.btn-uninstall:hover {
					background: #b71c1c;
				}
				.btn-update:disabled {
					background: #555;
					cursor: not-allowed;
				}
				.links {
					margin: 20px 0;
					display: flex;
					gap: 15px;
					flex-wrap: wrap;
				}
				.section {
					background: #252526;
					padding: 20px;
					border-radius: 8px;
					margin: 20px 0;
					border-left: 3px solid #0175C2;
				}
				.code-block {
					background: #1e1e1e;
					padding: 15px;
					border-radius: 6px;
					border: 1px solid #333;
					margin: 10px 0;
					position: relative;
				}
				.code-block code {
					color: #d4d4d4;
					font-family: 'Consolas', 'Courier New', monospace;
					font-size: 14px;
				}
				.copy-btn {
					position: absolute;
					top: 8px;
					right: 8px;
					background: #0175C2;
					color: white;
					border: none;
					padding: 6px 12px;
					border-radius: 4px;
					font-size: 11px;
					cursor: pointer;
					opacity: 0.8;
				}
				.copy-btn:hover {
					opacity: 1;
				}
				.versions {
					display: flex;
					gap: 8px;
					flex-wrap: wrap;
					margin-top: 10px;
				}
				.version-tag {
					background: #333;
					padding: 4px 10px;
					border-radius: 4px;
					font-size: 12px;
					color: #0175C2;
					font-family: monospace;
				}
				.version-more {
					color: #888;
					font-size: 12px;
					padding: 4px 10px;
				}
				.readme {
					max-height: 600px;
					overflow-y: auto;
					padding-right: 10px;
				}
				.readme::-webkit-scrollbar {
					width: 8px;
				}
				.readme::-webkit-scrollbar-track {
					background: #1e1e1e;
				}
				.readme::-webkit-scrollbar-thumb {
					background: #0175C2;
					border-radius: 4px;
				}
			</style>
		</head>
		<body>
			<div class="header">
				<h1>
					${data.name}
					<span class="badge">${data.isDev ? 'DEV' : 'PROD'}</span>
				</h1>
				${publishedDate ? `<div class="meta">📅 Published: ${publishedDate}</div>` : ''}
				<div class="description">${data.description}</div>
			</div>

			${updateSection}
			${scoreBar}

			<div class="actions">
				<button class="btn-update" onclick="updatePackage()" ${!data.hasUpdate ? 'disabled' : ''}>
					${data.hasUpdate ? '⬆ Update to ' + data.latestVersion : '✓ Up to date'}
				</button>
				<button class="btn-uninstall" onclick="uninstallPackage()">
					🗑 Uninstall
				</button>
			</div>

			<div class="links">
				${links.join(' • ')}
			</div>

			<div class="section">
				<h3>📥 Installation</h3>
				<p>Add this package to your <code>pubspec.yaml</code>:</p>
				<div class="code-block">
					<button class="copy-btn" onclick="copyToClipboard('dep')">Copy</button>
					<code id="dep">${data.name}: ^${data.latestVersion || data.currentVersion}</code>
				</div>
				<p>Or run this command:</p>
				<div class="code-block">
					<button class="copy-btn" onclick="copyToClipboard('cmd')">Copy</button>
					<code id="cmd">flutter pub add ${data.name}</code>
				</div>
			</div>

			<div class="section">
				<h3>📝 Import</h3>
				<p>Add this import to your Dart file:</p>
				<div class="code-block">
					<button class="copy-btn" onclick="copyToClipboard('import')">Copy</button>
					<code id="import">import 'package:${data.name}/${data.name}.dart';</code>
				</div>
			</div>

			${versionsSection}

			<script>
				const vscode = acquireVsCodeApi();

				function updatePackage() {
					vscode.postMessage({ command: 'update' });
				}

				function uninstallPackage() {
					vscode.postMessage({ command: 'uninstall' });
				}

				function copyToClipboard(id) {
					const element = document.getElementById(id);
					const text = element.textContent;
					navigator.clipboard.writeText(text).then(() => {
						const btn = element.parentElement.querySelector('.copy-btn');
						const originalText = btn.textContent;
						btn.textContent = '✓ Copied';
						setTimeout(() => {
							btn.textContent = originalText;
						}, 2000);
					});
				}
			</script>
		</body>
		</html>
	`;
}

export function deactivate() {
	console.log('ASSOUN extension deactivated');
}
