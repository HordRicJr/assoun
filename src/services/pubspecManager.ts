import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { parse, stringify } from 'yaml';
import { PubspecYaml, InstalledPackage } from '../types';

export class PubspecManager {
  private pubspecPath: string;

  constructor(workspaceRoot: string) {
    this.pubspecPath = path.join(workspaceRoot, 'pubspec.yaml');
  }

  /**
   * Read and parse pubspec.yaml
   * @returns Parsed pubspec content or null if not found
   */
  async read(): Promise<PubspecYaml | null> {
    try {
      if (!fs.existsSync(this.pubspecPath)) {
        return null;
      }

      const content = await fs.promises.readFile(this.pubspecPath, 'utf8');
      return parse(content) as PubspecYaml;
    } catch (error) {
      vscode.window.showErrorMessage(`Failed to read pubspec.yaml: ${error}`);
      return null;
    }
  }

  /**
   * Add a dependency to pubspec.yaml
   * @param packageName Name of the package
   * @param version Version constraint (e.g., "^1.0.0")
   * @param isDev Whether to add as dev dependency
   * @returns Success status
   */
  async addDependency(
    packageName: string, 
    version: string, 
    isDev: boolean = false
  ): Promise<boolean> {
    try {
      const pubspec = await this.read();
      if (!pubspec) {
        vscode.window.showErrorMessage('pubspec.yaml not found in workspace');
        return false;
      }

      const depSection = isDev ? 'dev_dependencies' : 'dependencies';
      
      // Initialize section if it doesn't exist
      if (!pubspec[depSection]) {
        pubspec[depSection] = {};
      }

      // Check if package already exists
      if (pubspec[depSection]![packageName]) {
        const overwrite = await vscode.window.showWarningMessage(
          `Package ${packageName} already exists. Overwrite?`,
          'Yes', 'No'
        );
        if (overwrite !== 'Yes') {
          return false;
        }
      }

      // Add package with version constraint
      pubspec[depSection]![packageName] = `^${version}`;

      // Write back to file
      const yamlString = stringify(pubspec, {
        lineWidth: 0,
        defaultStringType: 'PLAIN'
      });

      await fs.promises.writeFile(this.pubspecPath, yamlString, 'utf8');
      
      vscode.window.showInformationMessage(
        `Added ${packageName}: ^${version} to ${depSection}`
      );
      
      return true;
    } catch (error) {
      vscode.window.showErrorMessage(`Failed to add dependency: ${error}`);
      return false;
    }
  }

  /**
   * Remove a dependency from pubspec.yaml
   * @param packageName Name of the package to remove
   * @returns Success status
   */
  async removeDependency(packageName: string): Promise<boolean> {
    try {
      const pubspec = await this.read();
      if (!pubspec) {
        return false;
      }

      let found = false;
      
      // Remove from dependencies
      if (pubspec.dependencies && pubspec.dependencies[packageName]) {
        delete pubspec.dependencies[packageName];
        found = true;
      }
      
      // Remove from dev_dependencies
      if (pubspec.dev_dependencies && pubspec.dev_dependencies[packageName]) {
        delete pubspec.dev_dependencies[packageName];
        found = true;
      }

      if (found) {
        const yamlString = stringify(pubspec, {
          lineWidth: 0,
          defaultStringType: 'PLAIN'
        });
        await fs.promises.writeFile(this.pubspecPath, yamlString, 'utf8');
        vscode.window.showInformationMessage(`Removed ${packageName} from pubspec.yaml`);
        return true;
      } else {
        vscode.window.showWarningMessage(`Package ${packageName} not found in pubspec.yaml`);
        return false;
      }
    } catch (error) {
      vscode.window.showErrorMessage(`Failed to remove dependency: ${error}`);
      return false;
    }
  }

  /**
   * Get all currently installed packages
   * @returns Object with package names and versions
   */
  async getCurrentDependencies(): Promise<InstalledPackage[]> {
    const pubspec = await this.read();
    if (!pubspec) {
      return [];
    }

    const packages: InstalledPackage[] = [];

    // Add regular dependencies
    if (pubspec.dependencies) {
      for (const [name, version] of Object.entries(pubspec.dependencies)) {
        if (name !== 'flutter' && typeof version === 'string') {
          packages.push({
            name,
            version: version,
            isDev: false
          });
        }
      }
    }

    // Add dev dependencies
    if (pubspec.dev_dependencies) {
      for (const [name, version] of Object.entries(pubspec.dev_dependencies)) {
        if (typeof version === 'string') {
          packages.push({
            name,
            version: version,
            isDev: true
          });
        }
      }
    }

    return packages;
  }

  /**
   * Update a package version
   * @param packageName Name of the package
   * @param newVersion New version constraint
   * @returns Success status
   */
  async updatePackageVersion(packageName: string, newVersion: string): Promise<boolean> {
    try {
      const pubspec = await this.read();
      if (!pubspec) {
        return false;
      }

      let updated = false;

      // Update in dependencies
      if (pubspec.dependencies && pubspec.dependencies[packageName]) {
        pubspec.dependencies[packageName] = `^${newVersion}`;
        updated = true;
      }

      // Update in dev_dependencies
      if (pubspec.dev_dependencies && pubspec.dev_dependencies[packageName]) {
        pubspec.dev_dependencies[packageName] = `^${newVersion}`;
        updated = true;
      }

      if (updated) {
        const yamlString = stringify(pubspec, {
          lineWidth: 0,
          defaultStringType: 'PLAIN'
        });
        await fs.promises.writeFile(this.pubspecPath, yamlString, 'utf8');
        vscode.window.showInformationMessage(`Updated ${packageName} to ^${newVersion}`);
        return true;
      }

      return false;
    } catch (error) {
      vscode.window.showErrorMessage(`Failed to update package: ${error}`);
      return false;
    }
  }

  /**
   * Check if pubspec.yaml exists in workspace
   * @returns True if exists
   */
  exists(): boolean {
    return fs.existsSync(this.pubspecPath);
  }

  /**
   * Get the full path to pubspec.yaml
   * @returns Full file path
   */
  getPath(): string {
    return this.pubspecPath;
  }
}
