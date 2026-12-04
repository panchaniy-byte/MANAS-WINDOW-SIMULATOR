import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const distHtmlPath = path.join(rootDir, 'dist', 'index.html');
const androidDir = path.join(rootDir, 'android');
const publicDir = path.join(rootDir, 'public');
const outputApkPath = path.join(publicDir, 'manas-window.apk');
const keystorePath = path.join(androidDir, 'manas-release.keystore');
const buildDir = '/tmp/manas-apk-build';

function findExistingPath(candidates) {
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

function getAndroidHomeCandidates() {
  return [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    '/usr/local/lib/android/sdk',
    '/usr/lib/android-sdk',
    '/usr/share/android-sdk',
  ].filter(Boolean);
}

function findAndroidJar() {
  for (const sdkRoot of getAndroidHomeCandidates()) {
    const platformsDir = path.join(sdkRoot, 'platforms');
    if (fs.existsSync(platformsDir)) {
      const dirs = fs
        .readdirSync(platformsDir)
        .filter((d) => /^android-\d+$/.test(d))
        .sort((a, b) => Number(b.slice(8)) - Number(a.slice(8)));
      for (const d of dirs) {
        const jar = path.join(platformsDir, d, 'android.jar');
        if (fs.existsSync(jar)) return jar;
      }
    }
  }
  return null;
}

function findBuildTool(toolName) {
  for (const sdkRoot of getAndroidHomeCandidates()) {
    const btDir = path.join(sdkRoot, 'build-tools');
    if (fs.existsSync(btDir)) {
      const versions = fs
        .readdirSync(btDir)
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
      for (const ver of versions) {
        const candidate = path.join(btDir, ver, toolName);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return findExistingPath([
    `/usr/bin/${toolName}`,
    `/usr/local/bin/${toolName}`,
    `/usr/lib/android-sdk/build-tools/debian/${toolName}`,
  ]);
}

function collectClassFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectClassFiles(full));
    } else if (entry.name.endsWith('.class')) {
      results.push(full);
    }
  }
  return results;
}

if (!fs.existsSync(distHtmlPath)) {
  throw new Error('dist/index.html not found. Run npm run build first.');
}

const androidJar = findAndroidJar();
if (!androidJar) {
  throw new Error(
    'android.jar not found. Set ANDROID_HOME or install Android SDK platforms.'
  );
}

const aaptBin = findBuildTool('aapt') || 'aapt';
const zipalignBin = findBuildTool('zipalign') || 'zipalign';
const apksignerBin = findBuildTool('apksigner') || 'apksigner';
const d8Bin = findBuildTool('d8');
const dxBin =
  findBuildTool('dx') || findExistingPath(['/usr/bin/dalvik-exchange']);

if (!d8Bin && !dxBin) {
  throw new Error('Neither d8 nor dx / dalvik-exchange binary found.');
}

fs.rmSync(buildDir, { recursive: true, force: true });
fs.mkdirSync(path.join(buildDir, 'assets'), { recursive: true });
fs.mkdirSync(path.join(buildDir, 'classes'), { recursive: true });
fs.mkdirSync(path.join(buildDir, 'gen'), { recursive: true });

// 1. Copy standalone single-file web bundle into APK assets
fs.copyFileSync(distHtmlPath, path.join(buildDir, 'assets', 'index.html'));

// 2. Copy launcher icons across mipmap densities
const icon192 = path.join(publicDir, 'pwa-192x192.png');
const icon512 = path.join(publicDir, 'pwa-512x512.png');
for (const [density, srcIcon] of [
  ['mipmap-mdpi', icon192],
  ['mipmap-hdpi', icon192],
  ['mipmap-xhdpi', icon192],
  ['mipmap-xxhdpi', icon512],
  ['mipmap-xxxhdpi', icon512],
]) {
  const dir = path.join(buildDir, 'res', density);
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(srcIcon, path.join(dir, 'ic_launcher.png'));
}

// 3. Package resources & assets into unsigned APK
const unsignedUnaligned = path.join(buildDir, 'unsigned-unaligned.apk');
execFileSync(
  aaptBin,
  [
    'package',
    '-f',
    '-m',
    '-J',
    path.join(buildDir, 'gen'),
    '-M',
    path.join(androidDir, 'AndroidManifest.xml'),
    '-S',
    path.join(buildDir, 'res'),
    '-A',
    path.join(buildDir, 'assets'),
    '-I',
    androidJar,
    '-F',
    unsignedUnaligned,
  ],
  { stdio: 'inherit' }
);

// 4. Compile Java source targeting Java 8 bytecode
execFileSync(
  'javac',
  [
    '--release',
    '8',
    '-encoding',
    'UTF-8',
    '-classpath',
    androidJar,
    '-d',
    path.join(buildDir, 'classes'),
    path.join(androidDir, 'src', 'com', 'manas', 'window', 'MainActivity.java'),
  ],
  { stdio: 'inherit' }
);

// 5. Convert Java classes to Dalvik classes.dex
const dexPath = path.join(buildDir, 'classes.dex');
if (dxBin) {
  execFileSync(
    dxBin,
    ['--dex', `--output=${dexPath}`, path.join(buildDir, 'classes')],
    { stdio: 'inherit' }
  );
} else {
  const classFiles = collectClassFiles(path.join(buildDir, 'classes'));
  execFileSync(
    d8Bin,
    ['--min-api', '23', '--lib', androidJar, '--output', buildDir, ...classFiles],
    { stdio: 'inherit' }
  );
}

// 6. Add classes.dex to APK root
execFileSync(aaptBin, ['add', unsignedUnaligned, 'classes.dex'], {
  cwd: buildDir,
  stdio: 'inherit',
});

// 7. Zipalign APK on 4-byte boundary
const unsignedAligned = path.join(buildDir, 'unsigned-aligned.apk');
execFileSync(zipalignBin, ['-f', '-p', '4', unsignedUnaligned, unsignedAligned], {
  stdio: 'inherit',
});

// 8. Ensure release signing keystore exists
if (!fs.existsSync(keystorePath)) {
  execFileSync(
    'keytool',
    [
      '-genkeypair',
      '-v',
      '-keystore',
      keystorePath,
      '-alias',
      'manas',
      '-keyalg',
      'RSA',
      '-keysize',
      '2048',
      '-validity',
      '10000',
      '-storepass',
      'manaswindow',
      '-keypass',
      'manaswindow',
      '-dname',
      'CN=MANAS Enterprise, OU=Window Manufacturing, O=MANAS, L=Gujarat, ST=Gujarat, C=IN',
    ],
    { stdio: 'inherit' }
  );
}

// 9. Sign APK with apksigner (v1 + v2 + v3, no v4 .idsig sidecar)
execFileSync(
  apksignerBin,
  [
    'sign',
    '--v4-signing-enabled',
    'false',
    '--ks',
    keystorePath,
    '--ks-key-alias',
    'manas',
    '--ks-pass',
    'pass:manaswindow',
    '--key-pass',
    'pass:manaswindow',
    '--out',
    outputApkPath,
    unsignedAligned,
  ],
  { stdio: 'inherit' }
);

// 10. Verify APK signature
execFileSync(apksignerBin, ['verify', '--verbose', outputApkPath], {
  stdio: 'inherit',
});

const sizeKb = Math.round(fs.statSync(outputApkPath).size / 1024);
console.log(`\nAPK built and verified: ${outputApkPath} (${sizeKb} KB)`);
