// Builds the Windows game into godot/build.   npm run godot        Needs Godot 4.7: on the PATH, in GODOT, or its path in godot-path.txt.
import { execFileSync } from 'node:child_process'; import { existsSync, mkdirSync, readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../godot', import.meta.url)), exe = process.env.GODOT || (existsSync(root + '/../godot-path.txt') && readFileSync(root + '/../godot-path.txt', 'utf8').trim()) || 'godot';
mkdirSync(root + '/build', { recursive: true });
execFileSync(exe, ['--headless', '--path', root, '--import'], { stdio: 'inherit' });
execFileSync(exe, ['--headless', '--path', root, '--export-release', 'Windows', 'build/Lampfolk.exe'], { stdio: 'inherit' });
