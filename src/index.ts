import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export interface CodeBlock {
  language: string;
  filePath: string | null;
  content: string;
}

/**
 * Extracts fenced code blocks from a Markdown string.
 * Attempts to parse target filepath from comments inside the block.
 */
export function extractCodeBlocks(markdown: string): CodeBlock[] {
  const blocks: CodeBlock[] = [];
  const regex = /```([a-zA-Z0-9_-]*)\s*\n([\s\S]*?)\n```/g;
  let match;

  while ((match = regex.exec(markdown)) !== null) {
    const language = match[1];
    const content = match[2];
    
    let filePath: string | null = null;
    const fileMatch = content.match(/(?:\/\/\s*filepath:\s*|\/\*\s*filepath:\s*|<!--\s*filepath:\s*|#\s*filepath:\s*)([^\s*]+)/i);
    if (fileMatch) {
      filePath = fileMatch[1];
    }

    blocks.push({
      language,
      filePath,
      content,
    });
  }

  return blocks;
}

/**
 * Applies a code block's changes to the file system.
 * Supports Search/Replace patch blocks or full overwrites.
 */
export async function applyBlockPatch(block: CodeBlock, cwd: string = process.cwd()): Promise<boolean> {
  if (!block.filePath) return false;
  const resolvedPath = path.resolve(cwd, block.filePath);

  if (block.content.includes("<<<<<<< SEARCH")) {
    let fileContent = "";
    try {
      fileContent = await readFile(resolvedPath, "utf8");
    } catch {
      return false;
    }

    const patchRegex = /<<<<<<< SEARCH\r?\n([\s\S]*?)\r?\n=======\r?\n([\s\S]*?)\r?\n>>>>>>> REPLACE/g;
    let patchMatch;
    let updatedContent = fileContent;
    let applied = false;

    // Reset regex index
    patchRegex.lastIndex = 0;
    while ((patchMatch = patchRegex.exec(block.content)) !== null) {
      const search = patchMatch[1];
      const replace = patchMatch[2];
      
      // Clean carriage returns for match consistency
      const cleanSearch = search.replace(/\r/g, "");
      const cleanUpdated = updatedContent.replace(/\r/g, "");

      if (cleanUpdated.includes(cleanSearch)) {
        updatedContent = cleanUpdated.replace(cleanSearch, replace.replace(/\r/g, ""));
        applied = true;
      }
    }

    if (applied) {
      await writeFile(resolvedPath, updatedContent, "utf8");
      return true;
    }
    return false;
  }

  // Full file overwrite (strip the filepath comment from output to keep code clean)
  const cleanContent = block.content
    .replace(/^(?:\/\/\s*filepath:.*|\/\*\s*filepath:.*\*\/|<!--\s*filepath:.*-->|#\s*filepath:.*)\r?\n/im, "")
    .trim();

  try {
    await writeFile(resolvedPath, cleanContent + "\n", "utf8");
    return true;
  } catch {
    return false;
  }
}
