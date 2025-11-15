import * as vscode from 'vscode';
import { PubDevAPI } from './services/pubDevAPI';
import { PubspecManager } from './services/pubspecManager';
import { FlutterCommandRunner } from './services/flutterRunner';
import { DartImportManager } from './services/importManager';
import { PackageTreeProvider } from './providers/packageTreeProvider';
import { SearchWebViewProvider } from './ui/webview';

export function activate(context: vscode.ExtensionContext) {
	console.log('ASSOUN extension is now active!');

	// Get workspace root
	const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
	
	if (!workspaceRoot) {
		console.log('No workspace folder found');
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

	// Initialize TreeView provider
	const packageTreeProvider = new PackageTreeProvider(pubspecManager);
	const treeView = vscode.window.createTreeView('assounPackagesExplorer', {
		treeDataProvider: packageTreeProvider,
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
				prompt: 'Enter package name',
				placeHolder: 'e.g., http, provider, dio',
				validateInput: (value) => {
					return value.trim() ? null : 'Package name cannot be empty';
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
						title: `Searching for ${packageName}...`
					},
					async () => await pubDevAPI.searchPackages(packageName)
				);

				const exactMatch = packages.find(p => p.package === packageName);
				
				if (!exactMatch) {
					vscode.window.showErrorMessage(`Package "${packageName}" not found on pub.dev`);
					return;
				}

				// Add to pubspec.yaml
				const added = await pubspecManager.addDependency(
					packageName,
					exactMatch.latest.version,
					false
				);

				if (!added) {
					return;
				}

				// Run pub get
				await flutterRunner.runPubGet();

				// Ask about import
				const addImport = await vscode.window.showQuickPick(['Yes', 'No'], {
					placeHolder: 'Add import statement to current file?'
				});

				if (addImport === 'Yes') {
					await importManager.addSmartImport(packageName);
				}

				// Refresh tree view
				packageTreeProvider.refresh();

			} catch (error) {
				vscode.window.showErrorMessage(`Failed to add package: ${error}`);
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
				await flutterRunner.runPubGet();
				packageTreeProvider.refresh();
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
		pubspecWatcher,
		flutterRunner
	);

	// Show welcome message for Flutter projects
	if (pubspecManager.exists()) {
		vscode.window.showInformationMessage(
			'ASSOUN: Flutter package manager is ready! 📦',
			'Search Packages'
		).then(selection => {
			if (selection === 'Search Packages') {
				webViewProvider.show();
			}
		});
	}
}

export function deactivate() {
	console.log('ASSOUN extension deactivated');
}
