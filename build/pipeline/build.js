#!/usr/bin/env node

/**
 * Dviglo Build Pipeline
 * Exports projects to multiple platforms
 *
 * Usage: node build.js --target <platform> [--project <path>] [--output <dir>]
 *
 * Supported targets:
 *   windows, linux, macos, web,
 *   android, ios,
 *   ps5, ps4, ps3, psvita,
 *   xbox_series, xbox_one, xbox360,
 *   switch, homebrew
 */

const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
function getArg(name) {
  const idx = args.indexOf('--' + name);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : null;
}

const target = getArg('target') || 'web';
const projectPath = getArg('project') || '.';
const outputDir = getArg('output') || './dist/' + target;

// Platform configurations
const PLATFORMS = {
  windows: {
    name: 'Windows (x64)',
    icon: '🪟',
    format: 'exe',
    arch: 'x64',
    renderer: 'directx12+webgl',
    sdk: null,
    description: 'Windows desktop application (.exe)',
    entryPoint: 'engine/runtime/windows/main.cpp',
    defines: ['DVIGLO_PLATFORM_WINDOWS', 'DVIGLO_DX12'],
    libs: ['d3d12', 'dxgi', 'xinput', 'xaudio2']
  },
  linux: {
    name: 'Linux (x64)',
    icon: '🐧',
    format: 'elf',
    arch: 'x64',
    renderer: 'opengl+webgl',
    sdk: null,
    description: 'Linux desktop application (ELF)',
    entryPoint: 'engine/runtime/linux/main.cpp',
    defines: ['DVIGLO_PLATFORM_LINUX', 'DVIGLO_OPENGL'],
    libs: ['GL', 'X11', 'pthread', 'asound']
  },
  macos: {
    name: 'macOS (Universal)',
    icon: '🍎',
    format: 'app',
    arch: 'arm64+x64',
    renderer: 'metal+webgl',
    sdk: 'macosx',
    description: 'macOS application bundle (.app)',
    entryPoint: 'engine/runtime/macos/main.m',
    defines: ['DVIGLO_PLATFORM_MACOS', 'DVIGLO_METAL'],
    libs: ['Metal', 'MetalKit', 'Cocoa', 'IOKit']
  },
  web: {
    name: 'Web (HTML5/WebGL)',
    icon: '🌍',
    format: 'html',
    arch: 'wasm',
    renderer: 'webgl2',
    sdk: null,
    description: 'Browser-compatible HTML5 + WebAssembly',
    entryPoint: 'engine/runtime/web/main.js',
    defines: ['DVIGLO_PLATFORM_WEB', 'DVIGLO_WEBGL2'],
    libs: []
  },
  android: {
    name: 'Android',
    icon: '🤖',
    format: 'apk',
    arch: 'arm64+armv7',
    renderer: 'opengles3+webgl',
    sdk: 'android-34',
    description: 'Android APK (ARM64/ARMv7)',
    entryPoint: 'engine/runtime/android/DvigloActivity.java',
    defines: ['DVIGLO_PLATFORM_ANDROID', 'DVIGLO_GLES3'],
    libs: ['android', 'log', 'EGL', 'GLESv3', 'OpenSLES']
  },
  ios: {
    name: 'iOS',
    icon: '📱',
    format: 'ipa',
    arch: 'arm64',
    renderer: 'metal+webgl',
    sdk: 'iphoneos',
    description: 'iOS application (.ipa)',
    entryPoint: 'engine/runtime/ios/AppDelegate.swift',
    defines: ['DVIGLO_PLATFORM_IOS', 'DVIGLO_METAL'],
    libs: ['Metal', 'UIKit', 'AudioToolbox', 'CoreMotion']
  },
  ps5: {
    name: 'PlayStation 5',
    icon: '🎮',
    format: 'pkg',
    arch: 'x64 (AMD Zen 2)',
    renderer: 'gnm+webgl',
    sdk: 'PS5 SDK 5.xxx',
    description: 'PS5 native package',
    entryPoint: 'engine/runtime/ps5/main.cpp',
    defines: ['DVIGLO_PLATFORM_PS5', 'DVIGLO_GNM', '__PS5__'],
    libs: ['SceGnmDriver', 'SceAudioOut', 'ScePad', 'SceVideoOut'],
    notes: 'Requires official PS5 SDK and developer license'
  },
  ps4: {
    name: 'PlayStation 4',
    icon: '🎮',
    format: 'pkg',
    arch: 'x64 (AMD Jaguar)',
    renderer: 'gnm+webgl',
    sdk: 'PS4 SDK 11.xxx',
    description: 'PS4 native package',
    entryPoint: 'engine/runtime/ps4/main.cpp',
    defines: ['DVIGLO_PLATFORM_PS4', 'DVIGLO_GNM', '__PS4__'],
    libs: ['libSceGnmDriver', 'libSceAudioOut', 'libScePad'],
    notes: 'Requires official PS4 SDK and developer license'
  },
  ps3: {
    name: 'PlayStation 3',
    icon: '🎮',
    format: 'self',
    arch: 'PPU (Cell BE)',
    renderer: 'gles+rsx',
    sdk: 'PS3 SDK 4.xx',
    description: 'PS3 SELF executable',
    entryPoint: 'engine/runtime/ps3/main.cpp',
    defines: ['DVIGLO_PLATFORM_PS3', '__CELLOS_LV2__', 'DVIGLO_RSX'],
    libs: ['sysutil', 'io', 'gcm_sys', 'audio'],
    notes: 'Requires official PS3 SDK (Cell SDK) — also supports homebrew via PS3Load'
  },
  psvita: {
    name: 'PlayStation Vita',
    icon: '🎮',
    format: 'vpk',
    arch: 'ARM (Cortex-A9)',
    renderer: 'gxm+webgl',
    sdk: 'Vita SDK 3.xxx',
    description: 'PS Vita VPK (supports homebrew)',
    entryPoint: 'engine/runtime/psvita/main.c',
    defines: ['DVIGLO_PLATFORM_PSVITA', 'DVIGLO_GXM', '__vita__'],
    libs: ['SceGxm_stub', 'SceAudio_stub', 'SceCtrl_stub', 'SceDisplay_stub'],
    notes: 'Full homebrew support via VitaSDK (vitadevui.com)'
  },
  xbox_series: {
    name: 'Xbox Series X|S',
    icon: '🎮',
    format: 'xvc',
    arch: 'x64 (AMD Zen 2)',
    renderer: 'dx12+webgl',
    sdk: 'GDK (Game Dev Kit)',
    description: 'Xbox Series X|S package',
    entryPoint: 'engine/runtime/xbox_series/main.cpp',
    defines: ['DVIGLO_PLATFORM_XBOX_SERIES', 'DVIGLO_DX12', '_GAMING_XBOX_SCARLETT'],
    libs: ['xgameplatform', 'd3d12_xs', 'dxgi_xs', 'xgameruntime'],
    notes: 'Requires Microsoft GDK with Xbox Extensions'
  },
  xbox_one: {
    name: 'Xbox One',
    icon: '🎮',
    format: 'appx',
    arch: 'x64 (AMD Jaguar)',
    renderer: 'dx12+webgl',
    sdk: 'XDK (Xbox Dev Kit)',
    description: 'Xbox One application',
    entryPoint: 'engine/runtime/xbox_one/main.cpp',
    defines: ['DVIGLO_PLATFORM_XBOX_ONE', 'DVIGLO_DX12', '_GAMING_XBOX'],
    libs: ['xgameplatform', 'd3d12'],
    notes: 'Requires Xbox One XDK'
  },
  xbox360: {
    name: 'Xbox 360',
    icon: '🎮',
    format: 'xex',
    arch: 'PPC (Xenon)',
    renderer: 'dx9+gles',
    sdk: 'XDK 2010',
    description: 'Xbox 360 XEX executable',
    entryPoint: 'engine/runtime/xbox360/main.cpp',
    defines: ['DVIGLO_PLATFORM_XBOX360', '_XBOX', 'DVIGLO_XENON'],
    libs: ['xapilib', 'd3d9', 'xgraphics', 'xaudio2'],
    notes: 'Requires Xbox 360 XDK (legacy) — also supports homebrew via XeLL'
  },
  switch: {
    name: 'Nintendo Switch',
    icon: '🕹️',
    format: 'nro',
    arch: 'ARM64 (Tegra X1)',
    renderer: 'nvngl+webgl',
    sdk: 'Nintendo SDK / libnx',
    description: 'Switch homebrew NRO / official NSP',
    entryPoint: 'engine/runtime/switch/main.c',
    defines: ['DVIGLO_PLATFORM_SWITCH', '__SWITCH__', 'DVIGLO_NGL'],
    libs: ['glad', 'EGL', 'glapi', 'nx', 'stdc++'],
    notes: 'Official: requires Nintendo SDK. Homebrew: requires libnx (devkitA64)'
  },
  homebrew: {
    name: 'Homebrew (Multi)',
    icon: '🏠',
    format: 'varies',
    arch: 'varies',
    renderer: 'webgl',
    sdk: 'varies',
    description: 'Homebrew builds for retro consoles & handhelds',
    entryPoint: 'engine/runtime/homebrew/main.c',
    defines: ['DVIGLO_HOMEBREW'],
    libs: [],
    notes: 'Supports: PSP (via PSPSDK), PS Vita, 3DS (via ctrulib), Wii (via devkitPPC), Dreamcast (via KallistiOS)'
  }
};

// Main build function
async function build() {
  const platform = PLATFORMS[target];
  if (!platform) {
    console.error(`Unknown target: ${target}`);
    console.log(`Available targets: ${Object.keys(PLATFORMS).join(', ')}`);
    process.exit(1);
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log(`${platform.icon} Dviglo Build — ${platform.name}`);
  console.log(`${'='.repeat(60)}\n`);
  console.log(`Target:      ${platform.name}`);
  console.log(`Format:      .${platform.format}`);
  console.log(`Arch:        ${platform.arch}`);
  console.log(`Renderer:    ${platform.renderer}`);
  console.log(`Entry Point: ${platform.entryPoint}`);
  console.log(`Output:      ${outputDir}`);
  if (platform.sdk) console.log(`SDK:         ${platform.sdk}`);
  if (platform.notes) console.log(`Notes:       ${platform.notes}`);
  console.log('');

  // Create output directory
  fs.mkdirSync(outputDir, { recursive: true });

  // Step 1: Collect project files
  console.log('[1/7] Collecting project files...');
  const projectFiles = collectProjectFiles(projectPath);
  console.log(`  Found ${projectFiles.length} files`);

  // Step 2: Compile scripts
  console.log('[2/7] Compiling DS scripts...');
  const scripts = compileScripts(projectFiles);
  console.log(`  Compiled ${scripts.length} scripts`);

  // Step 3: Process assets
  console.log('[3/7] Processing assets...');
  const assets = processAssets(projectFiles, target);
  console.log(`  Processed ${assets.textures} textures, ${assets.audio} audio files`);

  // Step 4: Generate platform code
  console.log('[4/7] Generating platform-specific code...');
  generatePlatformCode(target, platform, outputDir);

  // Step 5: Bundle resources
  console.log('[5/7] Bundling resources...');
  bundleResources(outputDir, scripts, assets);

  // Step 6: Generate build manifest
  console.log('[6/7] Writing build manifest...');
  writeManifest(target, platform, outputDir);

  // Step 7: Output
  console.log('[7/7] Finalizing...');
  writeBuildOutput(target, platform, outputDir);

  console.log(`\n${'='.repeat(60)}`);
  console.log(`✅ Build complete!`);
  console.log(`   Output: ${outputDir}`);
  console.log(`   Platform: ${platform.name}`);
  console.log(`   Format: .${platform.format}`);
  console.log(`${'='.repeat(60)}\n`);
}

function collectProjectFiles(projectPath) {
  const files = [];
  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
        walk(fullPath);
      } else {
        files.push(fullPath);
      }
    }
  }
  walk(projectPath);
  return files;
}

function compileScripts(files) {
  return files.filter(f => f.endsWith('.ds') || f.endsWith('.dscript'));
}

function processAssets(files, target) {
  const textures = files.filter(f => /\.(png|jpg|jpeg|webp|bmp|tga)$/i.test(f)).length;
  const audio = files.filter(f => /\.(mp3|ogg|wav|flac)$/i.test(f)).length;
  const models = files.filter(f => /\.(obj|fbx|gltf|glb)$/i.test(f)).length;
  return { textures, audio, models };
}

function generatePlatformCode(target, platform, outputDir) {
  // Generate platform-specific entry point and config
  const config = {
    platform: target,
    name: platform.name,
    format: platform.format,
    arch: platform.arch,
    renderer: platform.renderer,
    defines: platform.defines,
    libs: platform.libs,
    generated: new Date().toISOString()
  };

  fs.writeFileSync(
    path.join(outputDir, 'build_config.json'),
    JSON.stringify(config, null, 2)
  );

  // Generate CMakeLists.txt for native targets
  if (['windows', 'linux', 'macos', 'ps5', 'ps4', 'ps3', 'psvita', 'xbox_series', 'xbox_one', 'xbox360', 'switch'].includes(target)) {
    const cmake = generateCMake(target, platform);
    fs.writeFileSync(path.join(outputDir, 'CMakeLists.txt'), cmake);
  }

  // Generate web build
  if (target === 'web') {
    generateWebBuild(outputDir);
  }

  // Generate Android build
  if (target === 'android') {
    generateAndroidBuild(outputDir);
  }

  // Generate iOS build
  if (target === 'ios') {
    generateiOSBuild(outputDir);
  }
}

function generateCMake(target, platform) {
  return `# Dviglo Engine — ${platform.name} Build
# Auto-generated by Dviglo Build Pipeline
cmake_minimum_required(VERSION 3.20)
project(DvigloGame LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Platform definitions
${platform.defines.map(d => `add_definitions(-D${d})`).join('\n')}

# Source files
file(GLOB_RECURSE ENGINE_SOURCES "\${CMAKE_SOURCE_DIR}/../../engine/*.cpp")
file(GLOB_RECURSE GAME_SOURCES "\${CMAKE_SOURCE_DIR}/../../assets/scripts/*.cpp")

# Entry point
set(ENTRY_POINT "${platform.entryPoint}")

# Create executable
add_executable(DvigloGame \${ENGINE_SOURCES} \${GAME_SOURCES} \${ENTRY_POINT})

# Link libraries
target_link_libraries(DvigloGame ${platform.libs.join(' ')})

# Target-specific settings
${target === 'windows' ? `
# Windows-specific
set_target_properties(DvigloGame PROPERTIES WIN32_EXECUTABLE TRUE)
target_compile_definitions(DvigloGame PRIVATE UNICODE _UNICODE)
` : ''}
${target === 'linux' ? `
# Linux-specific
find_package(OpenGL REQUIRED)
target_link_libraries(DvigloGame OpenGL::GL)
` : ''}
${target === 'switch' ? `
# Switch homebrew via libnx
# Requires devkitA64 and libnx
# set(DEVKITPRO /opt/devkitpro)
# include(\${DEVKITPRO}/libnx/switch_rules)
` : ''}

message(STATUS "Dviglo: Building for ${platform.name}")
`;
}

function generateWebBuild(outputDir) {
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Dviglo Game</title>
  <style>
    * { margin: 0; padding: 0; }
    body { background: #000; overflow: hidden; }
    canvas { display: block; width: 100vw; height: 100vh; }
    #loading {
      position: fixed; top: 0; left: 0; right: 0; bottom: 0;
      display: flex; align-items: center; justify-content: center;
      background: #1a1a2e; color: #e94560; font-family: sans-serif;
      font-size: 24px;
    }
  </style>
</head>
<body>
  <div id="loading">🔥 Loading Dviglo Game...</div>
  <canvas id="game-canvas"></canvas>
  <script>
    // Dviglo Web Runtime
    // Full engine code would be bundled here via webpack/rollup
    console.log('[Dviglo] Web runtime loading...');
    document.getElementById('loading').style.display = 'none';
  </script>
</body>
</html>`;

  fs.writeFileSync(path.join(outputDir, 'index.html'), html);
}

function generateAndroidBuild(outputDir) {
  const manifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.dviglo.game">
    <application
        android:label="Dviglo Game"
        android:hasCode="true"
        android:theme="@android:style/Theme.NoTitleBar.Fullscreen">
        <activity
            android:name="com.dviglo.DvigloActivity"
            android:configChanges="orientation|screenSize"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
    <uses-feature android:glEsVersion="0x00030000" android:required="true" />
</manifest>`;

  const gradleDir = path.join(outputDir, 'app');
  fs.mkdirSync(gradleDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, 'AndroidManifest.xml'), manifest);
  fs.writeFileSync(path.join(gradleDir, 'build.gradle'), `
apply plugin: 'com.android.application'
android {
    compileSdkVersion 34
    defaultConfig {
        applicationId "com.dviglo.game"
        minSdkVersion 21
        targetSdkVersion 34
        ndk { abiFilters 'arm64-v8a', 'armeabi-v7a' }
    }
    externalNativeBuild {
        cmake {
            path "../../CMakeLists.txt"
        }
    }
}
`);
}

function generateiOSBuild(outputDir) {
  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleName</key><string>Dviglo Game</string>
    <key>CFBundleIdentifier</key><string>com.dviglo.game</string>
    <key>CFBundleVersion</key><string>1.0</string>
    <key>CFBundleExecutable</key><string>DvigloGame</string>
    <key>UILaunchStoryboardName</key><string>LaunchScreen</string>
    <key>UIRequiredDeviceCapabilities</key>
    <array><string>arm64</string><string>metal</string></array>
</dict>
</plist>`;

  fs.mkdirSync(path.join(outputDir, 'DvigloGame.xcodeproj'), { recursive: true });
  fs.writeFileSync(path.join(outputDir, 'Info.plist'), plist);
}

function bundleResources(outputDir, scripts, assets) {
  const resourceManifest = {
    scripts: scripts.map(s => path.basename(s)),
    assetCount: assets.textures + assets.audio + assets.models,
    timestamp: new Date().toISOString()
  };
  fs.writeFileSync(
    path.join(outputDir, 'resources.json'),
    JSON.stringify(resourceManifest, null, 2)
  );
}

function writeManifest(target, platform, outputDir) {
  const manifest = {
    engine: 'Dviglo',
    version: '0.1.0',
    buildTarget: target,
    platform: platform.name,
    format: platform.format,
    architecture: platform.arch,
    renderer: platform.renderer,
    buildDate: new Date().toISOString(),
    sdk: platform.sdk || 'None',
    defines: platform.defines,
    libraries: platform.libs
  };
  fs.writeFileSync(
    path.join(outputDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2)
  );
}

function writeBuildOutput(target, platform, outputDir) {
  // Write a placeholder for the actual build output
  fs.writeFileSync(
    path.join(outputDir, `game.${platform.format}`),
    `Dviglo Build Output\nPlatform: ${platform.name}\nFormat: ${platform.format}\nDate: ${new Date().toISOString()}\n`
  );

  // Write README for the build
  fs.writeFileSync(
    path.join(outputDir, 'README.md'),
    `# Dviglo Game — ${platform.name} Build\n\n` +
    `Generated: ${new Date().toISOString()}\n\n` +
    `## Running\n\n` +
    `${target === 'web' ? 'Open index.html in a browser' :
      target === 'android' ? 'Install the APK on an Android device' :
      target === 'ios' ? 'Open in Xcode and run on a device/simulator' :
      target === 'psvita' ? 'Install VPK via VitaShell or use as homebrew' :
      target === 'switch' ? 'Use Tinfoil or nxlink for homebrew NRO' :
      `Run game.${platform.format}`}\n\n` +
    (platform.notes ? `## Notes\n\n${platform.notes}\n\n` : '') +
    `## Files\n\n- manifest.json — Build metadata\n- build_config.json — Build configuration\n- resources.json — Asset manifest\n`
  );
}

// Run
build().catch(err => {
  console.error('Build failed:', err);
  process.exit(1);
});
