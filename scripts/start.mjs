/**
 * One-command local app: install deps if needed, build once, then serve the
 * production bundle and open the browser. This is not a development server.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', shell: true, cwd: root });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(' ')} exited ${code}`));
    });
  });
}

if (!existsSync(join(root, 'node_modules'))) {
  console.log('Installing dependencies…');
  await run('npm', ['ci']);
}

if (!existsSync(join(root, 'dist', 'index.html'))) {
  console.log('Building BackLogd…');
  await run('npm', ['run', 'build']);
}

console.log('Opening BackLogd at http://localhost:4173');
console.log('Keep this window open while you use the app. Close it to quit.');
await run('npx', ['vite', 'preview', '--host', '--open', '--port', '4173']);
