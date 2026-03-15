import * as vscode from 'vscode';

let decorationType: vscode.TextEditorDecorationType;
let updateTimeout: NodeJS.Timeout | undefined;

const EXCLUDED_SCHEMES = ['git', 'gitfs', 'merge-result', 'vscode-merge-result', 'output', 'debug'];

export function activate(context: vscode.ExtensionContext) {

  const createDecoration = () => {
    const color = vscode.workspace
      .getConfiguration('lineOverflowHighlighter')
      .get<string>('color', 'rgba(255, 150, 0, 0.2)');

    decorationType = vscode.window.createTextEditorDecorationType({
      backgroundColor: color,
      overviewRulerColor: color,
      overviewRulerLane: vscode.OverviewRulerLane.Right,
    });
  };

  const updateDecorations = (editor?: vscode.TextEditor) => {
    editor = editor || vscode.window.activeTextEditor;
    if (!editor) { return; }

    if (EXCLUDED_SCHEMES.includes(editor.document.uri.scheme)) {
      editor.setDecorations(decorationType, []);
      return;
    }

    const isDiffEditor = vscode.window.tabGroups.activeTabGroup.activeTab?.input instanceof vscode.TabInputTextDiff;
    if (isDiffEditor) {
      editor.setDecorations(decorationType, []);
      return;
    }

    const config = vscode.workspace.getConfiguration('lineOverflowHighlighter');

    const patterns = config.get<string[]>('includePatterns', []);
    if (patterns.length > 0) {
      const matches = patterns.some(pattern =>
        vscode.languages.match({ pattern }, editor!.document) > 0
      );
      if (!matches) {
        editor.setDecorations(decorationType, []);
        return;
      }
    }

    const limit = config.get<number>('limit', 120);
    const decorations: vscode.DecorationOptions[] = [];

    for (const visibleRange of editor.visibleRanges) {
      for (let i = visibleRange.start.line; i <= visibleRange.end.line; i++) {
        const line = editor.document.lineAt(i);
        const trimmedLength = line.text.trimEnd().length;

        // Only highlight if actual content (not just whitespace) exceeds the limit
        if (trimmedLength > limit) {
          const decRange = new vscode.Range(
            new vscode.Position(i, 0),
            new vscode.Position(i, trimmedLength) // stop at last non-whitespace char
          );
          decorations.push({
            range: decRange,
            hoverMessage: new vscode.MarkdownString(
              `⚠️ **Line too long** \n\n` +
              `- Limit: **${limit}** chars\n` +
              `- Length: **${trimmedLength}** chars\n` +
              `- Over by: **${trimmedLength - limit}** chars`
            )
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

export function deactivate() {
  if (decorationType) {
    decorationType.dispose();
  }
  if (updateTimeout) {
    clearTimeout(updateTimeout);
  }
}