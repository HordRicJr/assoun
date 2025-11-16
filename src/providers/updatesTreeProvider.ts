import * as vscode from 'vscode';
import { PubspecManager } from '../services/pubspecManager';
import { PubDevAPI } from '../services/pubDevAPI';
import { PackageUpdate } from '../types';

export class UpdateTreeItem extends vscode.TreeItem {
  constructor(
    public readonly packageUpdate: PackageUpdate,
    public readonly collapsibleState: vscode.TreeItemCollapsibleState
  ) {
    super(packageUpdate.name, collapsibleState);

    this.description = `${packageUpdate.currentVersion} → ${packageUpdate.latestVersion}`;
    this.tooltip = `${packageUpdate.name}\nCurrent: ${packageUpdate.currentVersion}\nLatest: ${packageUpdate.latestVersion}`;
    this.iconPath = new vscode.ThemeIcon('arrow-up', new vscode.ThemeColor('charts.yellow'));
    this.contextValue = 'packageUpdate';

    this.command = {
      command: 'assoun.showPackageDetails',
      title: 'Show Package Details',
      arguments: [this]
    };
  }
}

export class UpdatesTreeProvider implements vscode.TreeDataProvider<UpdateTreeItem> {
  private _onDidChangeTreeData: vscode.EventEmitter<UpdateTreeItem | undefined | null | void> = new vscode.EventEmitter<UpdateTreeItem | undefined | null | void>();
  readonly onDidChangeTreeData: vscode.Event<UpdateTreeItem | undefined | null | void> = this._onDidChangeTreeData.event;

  private updates: PackageUpdate[] = [];

  constructor(
    private pubspecManager: PubspecManager,
    private pubDevAPI: PubDevAPI
  ) {}

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  getTreeItem(element: UpdateTreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: UpdateTreeItem): Thenable<UpdateTreeItem[]> {
    if (element) {
      return Promise.resolve([]);
    }

    return Promise.resolve(
      this.updates.map(update => new UpdateTreeItem(update, vscode.TreeItemCollapsibleState.None))
    );
  }

  /**
   * Check for available updates for all installed packages
   */
  async checkForUpdates(): Promise<void> {
    const packages = await this.pubspecManager.getCurrentDependencies();
    
    if (packages.length === 0) {
      this.updates = [];
      this.refresh();
      return;
    }

    await vscode.window.withProgress({
      location: vscode.ProgressLocation.Notification,
      title: 'Checking for package updates...',
      cancellable: false
    }, async (progress) => {
      const updates: PackageUpdate[] = [];
      const total = packages.length;

      for (let i = 0; i < packages.length; i++) {
        const pkg = packages[i];
        progress.report({
          message: `${pkg.name} (${i + 1}/${total})`,
          increment: (100 / total)
        });

        try {
          const updateInfo = await this.pubDevAPI.checkForUpdate(pkg.name, pkg.version);
          
          if (updateInfo.hasUpdate && updateInfo.latestVersion) {
            const score = await this.pubDevAPI.getPackageScore(pkg.name);
            
            updates.push({
              name: pkg.name,
              currentVersion: updateInfo.currentVersionClean,
              latestVersion: updateInfo.latestVersion,
              isDev: pkg.isDev,
              score: score
            });
          }
        } catch (error) {
          console.error(`Error checking update for ${pkg.name}:`, error);
        }
      }

      this.updates = updates;
      this.refresh();

      if (updates.length > 0) {
        vscode.window.showInformationMessage(`Found ${updates.length} package update${updates.length > 1 ? 's' : ''} available`);
      } else {
        vscode.window.showInformationMessage('All packages are up to date');
      }
    });
  }

  /**
   * Get all current updates
   */
  getUpdates(): PackageUpdate[] {
    return this.updates;
  }

  /**
   * Remove an update from the list (after updating)
   */
  removeUpdate(packageName: string): void {
    this.updates = this.updates.filter(u => u.name !== packageName);
    this.refresh();
  }
}
