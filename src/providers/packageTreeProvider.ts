import * as vscode from 'vscode';
import { PubspecManager } from '../services/pubspecManager';
import { InstalledPackage } from '../types';

export class PackageTreeItem extends vscode.TreeItem {
  constructor(
    public readonly label: string,
    public readonly version: string,
    public readonly isDev: boolean,
    public readonly collapsibleState: vscode.TreeItemCollapsibleState
  ) {
    super(label, collapsibleState);
    this.tooltip = `${label} ${version}${isDev ? ' (dev)' : ''}`;
    this.description = version;
    this.contextValue = 'package';
    this.iconPath = new vscode.ThemeIcon('symbol-class', new vscode.ThemeColor('symbolIcon.classForeground'));
    
    // Add click command to show package details
    this.command = {
      command: 'assoun.showPackageDetails',
      title: 'Show Package Details',
      arguments: [this]
    };
  }
}

export class PackageTreeProvider implements vscode.TreeDataProvider<PackageTreeItem> {
  private _onDidChangeTreeData = new vscode.EventEmitter<PackageTreeItem | undefined | null>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  constructor(private pubspecManager: PubspecManager) {}

  /**
   * Refresh the tree view
   */
  refresh(): void {
    this._onDidChangeTreeData.fire(undefined);
  }

  /**
   * Get tree item
   */
  getTreeItem(element: PackageTreeItem): vscode.TreeItem {
    return element;
  }

  /**
   * Get children (packages)
   */
  async getChildren(element?: PackageTreeItem): Promise<PackageTreeItem[]> {
    if (element) {
      // No children for package items
      return [];
    }

    try {
      if (!this.pubspecManager.exists()) {
        return [];
      }

      const packages = await this.pubspecManager.getCurrentDependencies();
      
      if (packages.length === 0) {
        return [];
      }

      // Sort packages: regular dependencies first, then dev dependencies
      packages.sort((a, b) => {
        if (a.isDev === b.isDev) {
          return a.name.localeCompare(b.name);
        }
        return a.isDev ? 1 : -1;
      });

      return packages.map(pkg =>
        new PackageTreeItem(
          pkg.name,
          pkg.version,
          pkg.isDev,
          vscode.TreeItemCollapsibleState.None
        )
      );
    } catch (error) {
      console.error('Error getting packages:', error);
      return [];
    }
  }
}
