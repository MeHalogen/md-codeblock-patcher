#!/usr/bin/env node

import { extractCodeBlocks, applyBlockPatch } from "./index.js";
import { readFile } from "node:fs/promises";
import path from "node:path";

async function main() {
  const args = process.argv.slice(2);

  if (args.includes("-h") || args.includes("--help") || args.length === 0) {
    console.log(`
Usage: md-codeblock-patcher <markdown-file> [options]

Options:
  --dir <path>          Workspace directory (default: current directory)
  -h, --help            Show help info
`);
    process.exit(0);
  }

  const markdownFile = args[0];
  let cwd = process.cwd();

  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--dir") {
      const val = args[++i];
      if (val) cwd = path.resolve(val);
    }
  }

  try {
    const markdown = await readFile(markdownFile, "utf8");
    const blocks = extractCodeBlocks(markdown);
    
    console.log(`Found ${blocks.length} code blocks.`);

    let appliedCount = 0;
    for (const block of blocks) {
      if (block.filePath) {
        console.log(`Applying patch to: ${block.filePath}...`);
        const success = await applyBlockPatch(block, cwd);
        if (success) {
          console.log(`[Success] Applied patch to ${block.filePath}`);
          appliedCount++;
        } else {
          console.log(`[Failed] Could not apply patch to ${block.filePath}`);
        }
      } else {
        console.log(`[Skipped] Code block (lang: ${block.language}) has no filepath annotation.`);
      }
    }

    console.log(`\nDone. Applied ${appliedCount} patches.`);
  } catch (err: any) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

main();
