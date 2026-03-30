import { getMetadata } from "@src/metadata_parser";
function extractExported(input) {
  let result = '';
  const contents = {};
  let i = 0;

  while (i < input.length) {
    if (input.startsWith('exported', i)) {
        let start = i;
        i += 'exported'.length;

        // whitespace
        while (/\s/.test(input[i])) i++;

        // variable name
        let varName = '';
        while (/\w/.test(input[i])) {
            varName += input[i++];
        }
        while (/\s/.test(input[i])) i++;

        if (input[i] !== '=') {
        result += input[start];
        i = start + 1;
        continue;
        }
        i++;

        while (/\s/.test(input[i])) i++;

        if (input[i] !== '{') {
        result += input[start];
        i = start + 1;
        continue;
        }

        // 🔥 Parse with state machine
        let braceCount = 0;
        let state = 'NORMAL';
        let quote = null;

        let contentStart = i;
        let contentEnd = i;

        while (i < input.length) {
        const char = input[i];
        const next = input[i + 1];

        // --- HANDLE STATES ---

        if (state === 'STRING') {
            if (char === '\\') {
            i += 2; // skip escaped char
            continue;
            }
            if (char === quote) {
            state = 'NORMAL';
            quote = null;
            }
        }

        else if (state === 'LINE_COMMENT') {
            if (char === '\n') {
            state = 'NORMAL';
            }
        }

        else if (state === 'BLOCK_COMMENT') {
            if (char === '*' && next === '/') {
            state = 'NORMAL';
            i++;
            }
        }

        else if (state === 'NORMAL') {
            // enter states
            if (char === '"' || char === "'" || char === '`') {
            state = 'STRING';
            quote = char;
            }
            else if (char === '/' && next === '/') {
            state = 'LINE_COMMENT';
            i++;
            }
            else if (char === '/' && next === '*') {
            state = 'BLOCK_COMMENT';
            i++;
            }
            else if (char === '{') {
            braceCount++;
            }
            else if (char === '}') {
            braceCount--;
            if (braceCount === 0) {
                i++; // include closing brace
                contentEnd = i;
                break;
            }
            }
        }

        i++;
        }

        const content = input.slice(contentStart, contentEnd);
        contents[varName] = content;
        result += `const ${varName} = ${content}`;
    } else {
      result += input[i];
      i++;
    }
  }

  return {result: result, contents: contents};
}


export function handleImports(code, project){
    let { result } = extractExported(code);
    if(!project) { return code; }
    result = result.replace(/\buse\s+([^\n]+)/g, (match, content) => {
        const components = content.match(/\{([\s\S]*?)\}/g)[0].replace(/[{}]/g, "").split(", ").map((x) => x.trim());
        const title = content.match(/\"([\s\S]*?)\"/g)[0].replaceAll('"', "") .trim()


        const hit = Object.values(project.patterns).find((el) => getMetadata(el.code).title === title);
        if(hit) {
            const { result, contents } = extractExported(hit.code);
            for (const c of components){
                if (contents[c]) {
                    return handleImports(contents[c], project);
                }
            }
        }
        return match; // TODO: implement user facing error, fallback: keep use with no target --> causes exception
    });
    return result
}