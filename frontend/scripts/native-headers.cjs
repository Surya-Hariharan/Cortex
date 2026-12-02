const { spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
const { mkdtemp, rmdir, unlink, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');

async function download(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error(`Header download failed with HTTP ${response.status}.`);
    return Buffer.from(await response.arrayBuffer());
}

async function run() {
    const target = process.argv[2];
    if (target !== 'node' && target !== 'electron') throw new Error('Expected node or electron.');
    const electron = target === 'electron';
    const version = electron ? require('electron/package.json').version : process.versions.node;
    const base = electron ? 'https://www.electronjs.org/headers' : 'https://nodejs.org/download/release';
    const name = `node-v${version}-headers.tar.gz`;
    const release = `${base}/v${version}`;
    const [archive, checksums] = await Promise.all([
        download(`${release}/${name}`),
        download(`${release}/SHASUMS256.txt`),
    ]);
    const expected = checksums.toString().split(/\r?\n/)
        .map((line) => line.trim().split(/\s+/)).find(([, filename]) => filename === name)?.[0];
    if (!expected || createHash('sha256').update(archive).digest('hex') !== expected) {
        throw new Error(`Checksum verification failed for ${name}.`);
    }

    const directory = await mkdtemp(path.join(tmpdir(), 'cortex-native-'));
    const tarball = path.join(directory, name);
    try {
        await writeFile(tarball, archive);
        const rebuild = () => path.join(path.dirname(require.resolve('@electron/rebuild')), 'cli.js');
        const args = electron ? [rebuild(), '-f', '-w', 'better-sqlite3'] : [process.env.npm_execpath, 'ci'];
        await new Promise((resolve, reject) => {
            const child = spawn(process.execPath, args, {
                env: { ...process.env, npm_config_tarball: tarball },
                stdio: 'inherit',
            });
            child.once('error', reject);
            child.once('close', (code) => code === 0 ? resolve() : reject(new Error(`Native setup exited with code ${code}.`)));
        });
    } finally {
        await unlink(tarball).catch(() => {});
        await rmdir(directory);
    }
}

run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});
