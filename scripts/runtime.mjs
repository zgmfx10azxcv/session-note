import {createHash} from 'node:crypto';
import {readFileSync, lstatSync} from 'node:fs';
import {join} from 'node:path';

export const files = [
  '.agents/plugins/marketplace.json', 'LICENSE',
  ...['plugin.json','mcp.json','panel.html','server.cjs','run.sh','assets/icon.svg',
    'THIRD-PARTY.txt','skills/thread-notes/SKILL.md'].map(name => 'plugins/thread-notes/' + name)
];

// Only these regular files belong in the persistent marketplace.
export function checksums(root, names = files) {
  return Object.fromEntries(names.map(name => {
    let path = root;
    for (const part of name.split('/')) {
      path = join(path, part);
      if (lstatSync(path).isSymbolicLink()) throw new Error('Unexpected symlink: ' + name);
    }
    if (!lstatSync(path).isFile()) throw new Error('Invalid file: ' + name);
    return [name, createHash('sha256').update(readFileSync(path)).digest('hex')];
  }));
}
