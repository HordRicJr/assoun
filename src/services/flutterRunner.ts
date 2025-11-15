import { exec } from 'child_process';
import { promisify } from 'util';
import * as vscode from 'vscode';

const execAsync = promisify(exec);

export class FlutterCommandRunner {
  private workspaceRoot: string;
  private outputChannel: vscode.OutputChannel;

  constructor(workspaceRoot: string) {
    this.workspaceRoot = workspaceRoot;
    this.outputChannel = vscode.window.createOutputChannel('ASSOUN - Flutter');
  }

  /**
   * Run flutter pub get to install dependencies
   * @returns Success status
   */
  async runPubGet(): Promise<boolean> {
    this.outputChannel.show();
    this.outputChannel.appendLine('Running flutter pub get...');

    return vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: "Running flutter pub get...",
        cancellable: false
      },
      async () => {
        try {
          const { stdout, stderr } = await execAsync('flutter pub get', {
            cwd: this.workspaceRoot
          });

          this.outputChannel.appendLine(stdout);
          if (stderr) {
            this.outputChannel.appendLine(`Warnings: ${stderr}`);
          }

          vscode.window.showInformationMessage('✓ Dependencies installed successfully!');
          return true;
        } catch (error: any) {
          this.outputChannel.appendLine(`Error: ${error.message}`);
          if (error.stderr) {
            this.outputChannel.appendLine(error.stderr);
          }
          vscode.window.showErrorMessage(`Failed to run pub get: ${error.message}`);
          return false;
        }
      }
    );
  }

  /**
   * Run flutter pub upgrade to upgrade dependencies
   * @param packageName Optional specific package to upgrade
   * @returns Success status
   */
  async runPubUpgrade(packageName?: string): Promise<boolean> {
    const command = packageName 
      ? `flutter pub upgrade ${packageName}`
      : 'flutter pub upgrade';

    this.outputChannel.show();
    this.outputChannel.appendLine(`Running ${command}...`);

    return vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: packageName ? `Upgrading ${packageName}...` : "Upgrading all packages...",
        cancellable: false
      },
      async () => {
        try {
          const { stdout, stderr } = await execAsync(command, {
            cwd: this.workspaceRoot
          });
          this.outputChannel.appendLine(stdout);
          if (stderr) {
            this.outputChannel.appendLine(`Warnings: ${stderr}`);
          }
          vscode.window.showInformationMessage('✓ Package(s) upgraded successfully!');
          return true;
        } catch (error: any) {
          this.outputChannel.appendLine(`Error: ${error.message}`);
          vscode.window.showErrorMessage(`Failed to upgrade: ${error.message}`);
          return false;
        }
      }
    );
  }

  /**
   * Run flutter pub outdated to check for outdated packages
   * @returns JSON output of outdated packages
   */
  async runPubOutdated(): Promise<string> {
    try {
      this.outputChannel.appendLine('Checking for outdated packages...');
      const { stdout } = await execAsync('flutter pub outdated --json', {
        cwd: this.workspaceRoot
      });
      return stdout;
    } catch (error: any) {
      this.outputChannel.appendLine(`Error checking outdated packages: ${error.message}`);
      return '';
    }
  }

  /**
   * Check if Flutter is installed and accessible
   * @returns True if Flutter is installed
   */
  async checkFlutterInstalled(): Promise<boolean> {
    try {
      await execAsync('flutter --version');
      return true;
    } catch (error) {
      vscode.window.showErrorMessage(
        'Flutter is not installed or not in PATH. Please install Flutter first.',
        'Install Flutter'
      ).then(selection => {
        if (selection === 'Install Flutter') {
          vscode.env.openExternal(vscode.Uri.parse('https://flutter.dev/docs/get-started/install'));
        }
      });
      return false;
    }
  }

  /**
   * Get Flutter version
   * @returns Flutter version string or null
   */
  async getFlutterVersion(): Promise<string | null> {
    try {
      const { stdout } = await execAsync('flutter --version', {
        cwd: this.workspaceRoot
      });
      const versionMatch = stdout.match(/Flutter\s+([\d.]+)/);
      return versionMatch ? versionMatch[1] : null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Run flutter clean to clean the build
   * @returns Success status
   */
  async runClean(): Promise<boolean> {
    this.outputChannel.show();
    this.outputChannel.appendLine('Running flutter clean...');

    return vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: "Cleaning build...",
        cancellable: false
      },
      async () => {
        try {
          const { stdout } = await execAsync('flutter clean', {
            cwd: this.workspaceRoot
          });
          this.outputChannel.appendLine(stdout);
          vscode.window.showInformationMessage('✓ Build cleaned successfully!');
          return true;
        } catch (error: any) {
          this.outputChannel.appendLine(`Error: ${error.message}`);
          vscode.window.showErrorMessage(`Failed to clean: ${error.message}`);
          return false;
        }
      }
    );
  }

  /**
   * Dispose the output channel
   */
  dispose() {
    this.outputChannel.dispose();
  }
}
