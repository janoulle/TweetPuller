import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const write = process.argv.includes('--write');
const versions = {
  linkifyjs: 'linkify',
  'linkify-element': 'linkify-element',
  'linkify-plugin-mention': 'linkify-plugin-mention',
  'linkify-plugin-hashtag': 'linkify-plugin-hashtag'
};
for (const [name, bundle] of Object.entries(versions)) {
  const installed = new URL('../node_modules/' + name + '/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('package.json', installed), 'utf8'));
  if (manifest.version !== '4.4.0') throw new Error('Unexpected pinned browser dependency version');
  for (const [source, target] of [
    ['dist/' + bundle + '.min.js', bundle + '-4.4.0.min.js'],
    ['LICENSE', 'LICENSE-' + name + '-4.4.0.txt']
  ]) {
    const expected = await readFile(new URL(source, installed));
    const destination = new URL('../js/vendor/' + target, import.meta.url);
    if (write) {
      await mkdir(dirname(fileURLToPath(destination)), { recursive: true });
      await writeFile(destination, expected);
    } else if (!expected.equals(await readFile(destination))) {
      throw new Error('Browser distribution differs from its locked package: ' + target);
    }
  }
}
