import { describe, it, expect } from "vitest";
import { extractCodeBlocks, applyBlockPatch } from "../src/index.js";
import { writeFile, readFile, unlink, mkdir, rm } from "node:fs/promises";
import path from "node:path";

describe("extractCodeBlocks", () => {
  it("should parse file paths from annotations", () => {
    const markdown = `
# Changes

\`\`\`typescript
// filepath: src/math.ts
export function add(a, b) {
  return a + b;
}
\`\`\`
    `;
    const blocks = extractCodeBlocks(markdown);
    expect(blocks.length).toBe(1);
    expect(blocks[0].filePath).toBe("src/math.ts");
    expect(blocks[0].content).toContain("return a + b;");
  });
});

describe("applyBlockPatch", () => {
  it("should apply Search/Replace diffs successfully", async () => {
    const tmpDir = path.resolve("tests/tmp-patch-project");
    await mkdir(tmpDir, { recursive: true });

    const targetFile = path.join(tmpDir, "index.js");
    await writeFile(targetFile, "const val = 1;\nconsole.log(val);\n", "utf8");

    const block = {
      language: "javascript",
      filePath: "index.js",
      content: `
<<<<<<< SEARCH
const val = 1;
console.log(val);
=======
const val = 42;
console.log("value is", val);
>>>>>>> REPLACE
      `
    };

    const success = await applyBlockPatch(block, tmpDir);
    expect(success).toBe(true);

    const updated = await readFile(targetFile, "utf8");
    expect(updated).toContain("const val = 42;");
    expect(updated).toContain("value is");

    // Clean up
    await rm(tmpDir, { recursive: true, force: true });
  });
});
