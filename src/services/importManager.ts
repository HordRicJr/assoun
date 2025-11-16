import * as vscode from 'vscode';

export class DartImportManager {
  
  /**
   * Add an import statement to a Dart file
   * @param packageName Name of the package to import
   * @param filePath Optional specific file path, uses active editor if not provided
   * @returns Success status
   */
  async addImport(packageName: string, filePath?: string): Promise<boolean> {
    const editor = filePath 
      ? await this.openFile(filePath)
      : vscode.window.activeTextEditor;

    if (!editor) {
      vscode.window.showErrorMessage('No active Dart file');
      return false;
    }

    const document = editor.document;
    if (document.languageId !== 'dart') {
      vscode.window.showWarningMessage('Current file is not a Dart file');
      return false;
    }

    const importStatement = `import 'package:${packageName}/${packageName}.dart';\n`;
    
    // Check if import already exists
    if (this.importExists(document, packageName)) {
      vscode.window.showInformationMessage(`Import for ${packageName} already exists`);
      return true;
    }

    // Find the correct position to insert import
    const insertPosition = this.findImportInsertPosition(document);

    // Insert the import
    await editor.edit(editBuilder => {
      editBuilder.insert(insertPosition, importStatement);
    });

    // Save the file
    await document.save();
    
    vscode.window.showInformationMessage(`Added import for ${packageName}`);
    return true;
  }

  /**
   * Find the appropriate position to insert an import statement
   * @param document VSCode text document
   * @returns Position to insert the import
   */
  private findImportInsertPosition(document: vscode.TextDocument): vscode.Position {
    let lastImportLine = -1;
    let firstNonCommentLine = 0;
    let inMultilineComment = false;

    // Find the last import statement or first non-comment line
    for (let i = 0; i < document.lineCount; i++) {
      const line = document.lineAt(i);
      const text = line.text.trim();

      // Handle multiline comments
      if (text.includes('/*')) {
        inMultilineComment = true;
      }
      if (text.includes('*/')) {
        inMultilineComment = false;
        continue;
      }
      if (inMultilineComment) {
        continue;
      }

      // Find import statements
      if (text.startsWith('import ') || text.startsWith("import '") || text.startsWith('import "')) {
        lastImportLine = i;
      } else if (text.startsWith('//') || text === '') {
        // Skip comments and empty lines
        continue;
      } else if (lastImportLine === -1 && text) {
        // Found first non-comment, non-import line
        firstNonCommentLine = i;
        break;
      }
    }

    // Insert after last import with a blank line, or at the beginning
    if (lastImportLine >= 0) {
      return new vscode.Position(lastImportLine + 1, 0);
    } else {
      return new vscode.Position(firstNonCommentLine, 0);
    }
  }

  /**
   * Check if an import for a package already exists
   * @param document VSCode text document
   * @param packageName Name of the package
   * @returns True if import exists
   */
  private importExists(document: vscode.TextDocument, packageName: string): boolean {
    const text = document.getText();
    const importPattern = new RegExp(`import\\s+['"]package:${packageName}/`, 'm');
    return importPattern.test(text);
  }

  /**
   * Open a file in the editor
   * @param filePath Path to the file
   * @returns Text editor or undefined
   */
  private async openFile(filePath: string): Promise<vscode.TextEditor | undefined> {
    try {
      const document = await vscode.workspace.openTextDocument(filePath);
      return await vscode.window.showTextDocument(document);
    } catch (error) {
      vscode.window.showErrorMessage(`Failed to open file: ${error}`);
      return undefined;
    }
  }

  /**
   * Add import with user selection of the specific import path
   * @param packageName Name of the package
   * @returns Success status
   */
  async addSmartImport(packageName: string): Promise<boolean> {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.languageId !== 'dart') {
      vscode.window.showWarningMessage('Please open a Dart file first');
      return false;
    }

    // Offer common import patterns
    const importOptions = [
      {
        label: `package:${packageName}/${packageName}.dart`,
        description: 'Main library import',
        path: `package:${packageName}/${packageName}.dart`
      },
      {
        label: `package:${packageName}/src/${packageName}.dart`,
        description: 'Source library import',
        path: `package:${packageName}/src/${packageName}.dart`
      },
      {
        label: 'Custom path...',
        description: 'Enter a custom import path',
        path: 'custom'
      }
    ];

    const selected = await vscode.window.showQuickPick(importOptions, {
      placeHolder: 'Select the import path to add'
    });

    if (!selected) {
      return false;
    }

    let importPath: string;

    if (selected.path === 'custom') {
      const customPath = await vscode.window.showInputBox({
        prompt: 'Enter the import path',
        placeHolder: `package:${packageName}/...`,
        value: `package:${packageName}/`
      });

      if (!customPath) {
        return false;
      }
      importPath = customPath;
    } else {
      importPath = selected.path;
    }

    // Check if import already exists
    if (this.importExists(editor.document, packageName)) {
      vscode.window.showInformationMessage(`Import for ${packageName} already exists`);
      return true;
    }

    const importStatement = `import '${importPath}';\n`;
    const insertPosition = this.findImportInsertPosition(editor.document);
    
    await editor.edit(editBuilder => {
      editBuilder.insert(insertPosition, importStatement);
    });
    
    await editor.document.save();
    vscode.window.showInformationMessage(`Added import: ${importPath}`);
    return true;
  }

  /**
   * Get all import statements in the current file
   * @returns Array of import statements
   */
  async getCurrentImports(): Promise<string[]> {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.languageId !== 'dart') {
      return [];
    }

    const imports: string[] = [];
    const text = editor.document.getText();
    const importRegex = /import\s+['"]([^'"]+)['"]/g;
    let match;

    while ((match = importRegex.exec(text)) !== null) {
      imports.push(match[1]);
    }

    return imports;
  }

  /**
   * Remove all imports for a specific package from all Dart files in the workspace
   * @param packageName Name of the package to remove imports for
   * @returns Number of files modified
   */
  async removePackageImports(packageName: string): Promise<number> {
    const files = await this.findFilesImportingPackage(packageName);
    let modifiedCount = 0;

    for (const file of files) {
      const document = await vscode.workspace.openTextDocument(file);
      const text = document.getText();
      const lines = text.split('\n');
      const importRegex = new RegExp(`^\\s*import\\s+['"]package:${packageName}/[^'"]*['"];?\\s*$`, 'gm');
      
      let modified = false;
      const newLines = lines.filter(line => {
        if (importRegex.test(line)) {
          modified = true;
          return false;
        }
        return true;
      });

      if (modified) {
        const edit = new vscode.WorkspaceEdit();
        const fullRange = new vscode.Range(
          document.positionAt(0),
          document.positionAt(text.length)
        );
        edit.replace(file, fullRange, newLines.join('\n'));
        await vscode.workspace.applyEdit(edit);
        await document.save();
        modifiedCount++;
      }
    }

    return modifiedCount;
  }

  /**
   * Find all Dart files that import a specific package
   * @param packageName Name of the package to search for
   * @returns Array of file URIs
   */
  async findFilesImportingPackage(packageName: string): Promise<vscode.Uri[]> {
    const dartFiles = await vscode.workspace.findFiles('**/*.dart', '**/.*');
    const matchingFiles: vscode.Uri[] = [];
    const importRegex = new RegExp(`import\\s+['"]package:${packageName}/`, 'i');

    for (const file of dartFiles) {
      const document = await vscode.workspace.openTextDocument(file);
      const text = document.getText();
      
      if (importRegex.test(text)) {
        matchingFiles.push(file);
      }
    }

    return matchingFiles;
  }
}
