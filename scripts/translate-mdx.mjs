#!/usr/bin/env node
/**
 * translate-mdx.mjs — Auto-translate Strudel MDX workshop pages.
 *
 * Usage:
 *   node scripts/translate-mdx.mjs <source-mdx> <target-lang>
 *
 * Example:
 *   node scripts/translate-mdx.mjs website/src/pages/workshop/first-sounds.mdx zh-tw
 *
 * Prerequisites:
 *   - ANTHROPIC_API_KEY environment variable set
 *   - npm install @anthropic-ai/sdk  (or run via npx)
 *
 * The script:
 *   1. Reads the English MDX source
 *   2. Computes a SHA256 hash for staleness tracking
 *   3. Sends the MDX to Claude with a translation prompt
 *   4. Validates that JSX component counts match
 *   5. Writes the translated file with a source-hash comment
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, relative, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const LANG_NAMES = {
  'zh-tw': 'Traditional Chinese (繁體中文)',
  de: 'German (Deutsch)',
  ja: 'Japanese (日本語)',
  es: 'Spanish (Español)',
  fr: 'French (Français)',
};

async function main() {
  const [, , sourcePath, targetLang] = process.argv;

  if (!sourcePath || !targetLang) {
    console.error('Usage: node scripts/translate-mdx.mjs <source-mdx> <target-lang>');
    console.error('Example: node scripts/translate-mdx.mjs website/src/pages/workshop/first-sounds.mdx zh-tw');
    process.exit(1);
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('Error: ANTHROPIC_API_KEY environment variable is required');
    process.exit(1);
  }

  const langName = LANG_NAMES[targetLang] || targetLang;
  const source = readFileSync(sourcePath, 'utf-8');
  const hash = createHash('sha256').update(source).digest('hex');

  console.log(`Source: ${sourcePath}`);
  console.log(`Target language: ${langName}`);
  console.log(`Source hash: ${hash}`);

  // Compute output path: workshop/foo.mdx -> zh-tw/workshop/foo.mdx
  const pagesDir = sourcePath.includes('src/pages/')
    ? sourcePath.split('src/pages/')[0] + 'src/pages/'
    : '';
  const relFromPages = sourcePath.includes('src/pages/')
    ? sourcePath.split('src/pages/')[1]
    : basename(sourcePath);
  const outPath = resolve(pagesDir, targetLang, relFromPages);

  console.log(`Output: ${outPath}`);

  // Dynamic import of Anthropic SDK
  let Anthropic;
  try {
    const mod = await import('@anthropic-ai/sdk');
    Anthropic = mod.default || mod.Anthropic;
  } catch {
    console.error('Error: @anthropic-ai/sdk not found. Install it with: npm install @anthropic-ai/sdk');
    process.exit(1);
  }

  const client = new Anthropic();

  const systemPrompt = `You are a professional translator for developer documentation. You translate MDX files from English to ${langName}.

CRITICAL RULES:
1. Translate ONLY prose text (headings, paragraphs, list items, box instructions).
2. PRESERVE EXACTLY — do NOT modify in any way:
   - All JSX components (<MiniRepl>, <Box>, <QA>) and their props
   - All HTML tags (<img>, <a>, etc.) and their attributes
   - All code blocks (fenced with backticks)
   - All inline code (backtick-wrapped)
   - All import statements
   - All markdown table structure (translate cell text only where it's prose)
   - Emoji characters
3. In the frontmatter:
   - Translate the title value
   - Change layout path from "../../layouts/" to "../../../layouts/" (add one ../ level)
4. Adjust internal links: change paths like "/workshop/first-notes" to "/${targetLang}/workshop/first-notes"
5. Keep keyboard shortcuts as-is (ctrl, enter, etc.)
6. Output ONLY the translated MDX content. No explanations, no wrapping.`;

  console.log('Translating via Claude API...');

  const response = await client.messages.create({
    model: 'claude-sonnet-4-5-20250929',
    max_tokens: 8192,
    system: systemPrompt,
    messages: [
      {
        role: 'user',
        content: `Translate this MDX file to ${langName}. Output ONLY the translated MDX:\n\n${source}`,
      },
    ],
  });

  let translated = response.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('');

  // Validate JSX component counts
  const countComponents = (text) => {
    const components = ['MiniRepl', 'Box', 'QA'];
    const counts = {};
    for (const comp of components) {
      counts[comp] = (text.match(new RegExp(`<${comp}[\\s/>]`, 'g')) || []).length;
    }
    return counts;
  };

  const srcCounts = countComponents(source);
  const tgtCounts = countComponents(translated);

  for (const [comp, count] of Object.entries(srcCounts)) {
    if (tgtCounts[comp] !== count) {
      console.warn(`⚠️  Component count mismatch: <${comp}> source=${count} translated=${tgtCounts[comp]}`);
    }
  }

  // Insert source hash comment after frontmatter (must not precede the --- delimiter)
  translated = translated.replace(/^(---\n[\s\S]*?\n---\n)/, `$1\n{/* source-hash: ${hash} */}\n`);

  // Write output
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, translated, 'utf-8');
  console.log(`✅ Written to ${outPath}`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
