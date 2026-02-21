import * as vscode from 'vscode';

let decorationType: vscode.TextEditorDecorationType;
let updateTimeout: NodeJS.Timeout | undefined;

export function activate(context: vscode.ExtensionContext) {

  const createDecoration = () => {
    const color = vscode.workspace
      .getConfiguration('lineOverflowHighlighter')
      .get<string>('color', 'rgba(255, 0, 0, 0.3)');

    decorationType = vscode.window.createTextEditorDecorationType({
      backgroundColor: color
    });
  };

  const updateDecorations = (editor?: vscode.TextEditor) => {
    editor = editor || vscode.window.activeTextEditor;
    if (!editor) { return; }

    const patterns = vscode.workspace
      .getConfiguration('lineOverflowHighlighter')
      .get<string[]>('includePatterns', []);

    if (patterns.length > 0) {
      const fileUri = editor.document.uri;
      const matches = patterns.some(pattern =>
        vscode.languages.match({ pattern }, editor!.document) > 0
      );
      if (!matches) {
        editor.setDecorations(decorationType, []);
        return;
      }
    }

    const limit = vscode.workspace
      .getConfiguration('lineOverflowHighlighter')
      .get<number>('limit', 120);

    const decorations: vscode.DecorationOptions[] = [];

    for (const range of editor.visibleRanges) {
      for (let i = range.start.line; i <= range.end.line; i++) {
        const line = editor.document.lineAt(i);
        if (line.text.length > limit) {
          const decRange = new vscode.Range(
            new vscode.Position(i, limit),
            new vscode.Position(i, line.text.length)
          );

          decorations.push({
            range: decRange,
            hoverMessage: `⚠️ Line exceeds ${limit} characters`
          });
        }
      }
    }

    editor.setDecorations(decorationType, decorations);
  };

  const scheduleUpdate = (editor?: vscode.TextEditor) => {
    if (updateTimeout) {
      clearTimeout(updateTimeout);
    }
    updateTimeout = setTimeout(() => updateDecorations(editor), 150);
  };

  createDecoration();

  if (vscode.window.activeTextEditor) {
    updateDecorations();
  }

  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor(editor => scheduleUpdate(editor)),
    vscode.window.onDidChangeTextEditorVisibleRanges(event => scheduleUpdate(event.textEditor)),
    vscode.workspace.onDidChangeTextDocument(event => {
      if (vscode.window.activeTextEditor?.document === event.document) {
        scheduleUpdate(vscode.window.activeTextEditor);
      }
    }),
    vscode.workspace.onDidChangeConfiguration(event => {
      if (event.affectsConfiguration('lineOverflowHighlighter.limit') ||
          event.affectsConfiguration('lineOverflowHighlighter.includePatterns') ||
          event.affectsConfiguration('lineOverflowHighlighter.color')) {
        decorationType.dispose();
        createDecoration();
        scheduleUpdate();
      }
    })
  );
}