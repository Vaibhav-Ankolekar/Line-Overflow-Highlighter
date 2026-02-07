import * as vscode from 'vscode';

let decorationType: vscode.TextEditorDecorationType;

export function activate(context: vscode.ExtensionContext) {

  const createDecoration = () => {
    const color = vscode.workspace
      .getConfiguration('lineOverflowHighlighter')
      .get<string>('color', 'rgba(255, 0, 0, 0.3)');

    decorationType = vscode.window.createTextEditorDecorationType({
      backgroundColor: color
    });
  };

  const updateDecorations = () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) { return; }

    const limit = vscode.workspace
      .getConfiguration('lineOverflowHighlighter')
      .get<number>('limit', 120);

    const decorations: vscode.DecorationOptions[] = [];

    for (let i = 0; i < editor.document.lineCount; i++) {
      const line = editor.document.lineAt(i);
      if (line.text.length > limit) {
        const range = new vscode.Range(
          new vscode.Position(i, limit),
          new vscode.Position(i, line.text.length)
        );
        decorations.push({
          range,
          hoverMessage: `⚠️ Line exceeds ${limit} characters`
        });
      }
    }

    editor.setDecorations(decorationType, decorations);
  };

  // Create initial decoration type
  createDecoration();

  // Run once initially
  if (vscode.window.activeTextEditor) {
    updateDecorations();
  }

  // Update on changes
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor(updateDecorations),
    vscode.workspace.onDidChangeTextDocument(updateDecorations),
    vscode.workspace.onDidChangeConfiguration(event => {
      if (event.affectsConfiguration('lineOverflowHighlighter.limit')) {
        updateDecorations();
      }

      // If color changes, recreate decoration
      if (event.affectsConfiguration('lineOverflowHighlighter.color')) {
        decorationType.dispose();
        createDecoration();
        updateDecorations();
      }
    })
  );
}

export function deactivate() {}
