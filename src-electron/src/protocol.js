const { net, protocol } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const STRUDEL_SCHEME = 'strudel';

// serves the static astro build (website/dist) at strudel://app/
// astro emits absolute /asset paths, so the site needs a real origin (file:// won't do)
function registerStrudelProtocol(distRoot) {
  protocol.handle(STRUDEL_SCHEME, (request) => {
    const { pathname } = new URL(request.url);
    const rel = decodeURIComponent(pathname);
    const resolved = path.normalize(path.join(distRoot, rel));
    if (resolved !== distRoot && !resolved.startsWith(distRoot + path.sep)) {
      return new Response('Forbidden', { status: 403 });
    }
    const candidates = [resolved];
    // astro's static output uses directory/index.html layout
    if (rel.endsWith('/') || !path.extname(rel)) {
      candidates.push(path.join(resolved, 'index.html'), resolved + '.html');
    }
    for (const file of candidates) {
      if (fs.existsSync(file) && fs.statSync(file).isFile()) {
        return net.fetch(pathToFileURL(file).toString());
      }
    }
    return new Response('Not found', { status: 404 });
  });
}

module.exports = { STRUDEL_SCHEME, registerStrudelProtocol };
