export function withMarkdownHint(text: string) {
  return `${text.trimEnd()}\n\n## Markdown\n\nTo get a documentation page as Markdown, send \`Accept: text/markdown\` to its URL without the \`index.md\` suffix.\n`;
}
