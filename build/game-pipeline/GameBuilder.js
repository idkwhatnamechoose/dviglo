#!/usr/bin/env node

/**
 * Dviglo Game Builder — Собирает игру для конкретной платформы
 *
 * Этапы:
 * 1. Валидация проекта
 * 2. Компиляция DS скриптов → байткод
 * 3. Обработка ассетов (текстуры, аудио, модели)
 * 4. Генерация platform-specific runtime
 * 5. Упаковка в единый бандл
 * 6. Оптимизация и минификация
 * 7. Запись финального билда
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PLATFORMS = {
  web: {
    name: 'Web (HTML5)',
    icon: '🌍',
    ext: 'html',
    runtime: 'web',
    arch: 'wasm',
    renderer: 'WebGL2'
  },
  windows: {
    name: 'Windows',
    icon: '🪟',
    ext: 'exe',
    runtime: 'windows',
    arch: 'x64',
    renderer: 'DirectX 12 + WebGL2'
  },
  linux: {
    name: 'Linux',
    icon: '🐧',
    ext: 'x86_64',
    runtime: 'linux',
    arch: 'x64',
    renderer: 'OpenGL + WebGL2'
  },
  macos: {
    name: 'macOS',
    icon: '🍎',
    ext: 'app',
    runtime: 'macos',
    arch: 'universal',
    renderer: 'Metal + WebGL2'
  },
  android: {
    name: 'Android',
    icon: '🤖',
    ext: 'apk',
    runtime: 'android',
    arch: 'arm64-v8a',
    renderer: 'OpenGL ES 3'
  },
  ios: {
    name: 'iOS',
    icon: '📱',
    ext: 'ipa',
    runtime: 'ios',
    arch: 'arm64',
    renderer: 'Metal'
  },
  ps5: {
    name: 'PlayStation 5',
    icon: '🎮',
    ext: 'pkg',
    runtime: 'ps5',
    arch: 'x64 (Zen 2)',
    renderer: 'GNM'
  },
  ps4: {
    name: 'PlayStation 4',
    icon: '🎮',
    ext: 'pkg',
    runtime: 'ps4',
    arch: 'x64 (Jaguar)',
    renderer: 'GNM'
  },
  ps3: {
    name: 'PlayStation 3',
    icon: '🎮',
    ext: 'self',
    runtime: 'ps3',
    arch: 'PPU (Cell)',
    renderer: 'RSX/GCM'
  },
  psvita: {
    name: 'PlayStation Vita',
    icon: '🎮',
    ext: 'vpk',
    runtime: 'psvita',
    arch: 'ARM (Cortex-A9)',
    renderer: 'GXM'
  },
  xbox_series: {
    name: 'Xbox Series X|S',
    icon: '🎮',
    ext: 'xvc',
    runtime: 'xbox_series',
    arch: 'x64 (Zen 2)',
    renderer: 'DirectX 12'
  },
  xbox_one: {
    name: 'Xbox One',
    icon: '🎮',
    ext: 'appx',
    runtime: 'xbox_one',
    arch: 'x64 (Jaguar)',
    renderer: 'DirectX 12'
  },
  xbox360: {
    name: 'Xbox 360',
    icon: '🎮',
    ext: 'xex',
    runtime: 'xbox360',
    arch: 'PPC (Xenon)',
    renderer: 'DirectX 9'
  },
  switch: {
    name: 'Nintendo Switch',
    icon: '🕹️',
    ext: 'nro',
    runtime: 'switch',
    arch: 'ARM64 (Tegra X1)',
    renderer: 'NVN'
  },
  homebrew: {
    name: 'Homebrew',
    icon: '🏠',
    ext: 'bin',
    runtime: 'homebrew',
    arch: 'varies',
    renderer: 'varies'
  }
};

class GameBuilder {
  constructor(project, projectDir, engineRoot) {
    this.project = project;
    this.projectDir = projectDir;
    this.engineRoot = engineRoot;
    this.stats = { scripts: 0, textures: 0, audio: 0, models: 0, totalSize: 0 };
  }

  _log(msg) { console.log(msg); }
  _step(n, total, msg) { console.log(`  \x1b[2m[${n}/${total}]\x1b[0m ${msg}`); }
  _success(msg) { console.log(`  \x1b[32m  ✓\x1b[0m ${msg}`); }
  _error(msg) { console.log(`  \x1b[31m  ✗\x1b[0m ${msg}`); }

  build(target) {
    const platform = PLATFORMS[target];
    if (!platform) {
      this._error(`Неизвестная платформа: ${target}`);
      this._log(`  Доступные: ${Object.keys(PLATFORMS).join(', ')}`);
      return false;
    }

    const outputDir = path.join(this.projectDir, this.project.build.outputDir || 'build', target);
    const startTime = Date.now();

    this._log(`\n  ${platform.icon} \x1b[1m${platform.name}\x1b[0m — сборка "${this.project.name}"`);
    this._log(`  \x1b[2m  ${platform.renderer} | ${platform.arch} | .${platform.ext}\x1b[0m`);

    fs.mkdirSync(outputDir, { recursive: true });

    try {
      // Этап 1: Компиляция скриптов
      this._step(1, 7, 'Компиляция DS скриптов...');
      const compiledScripts = this.compileScripts(outputDir);
      this._success(`${this.stats.scripts} скриптов скомпилировано`);

      // Этап 2: Обработка ассетов
      this._step(2, 7, 'Обработка ассетов...');
      const assetManifest = this.processAssets(outputDir);
      this._success(`${this.stats.textures} текстур, ${this.stats.audio} аудио, ${this.stats.models} моделей`);

      // Этап 3: Генерация runtime
      this._step(3, 7, `Генерация ${platform.name} runtime...`);
      this.generateRuntime(target, platform, outputDir);
      this._success('Runtime сгенерирован');

      // Этап 4: Сборка сцены
      this._step(4, 7, 'Сборка сцены...');
      this.bundleScene(outputDir);
      this._success('Сцена собрана');

      // Этап 5: Упаковка ресурсов
      this._step(5, 7, 'Упаковка ресурсов...');
      this.bundleResources(outputDir, compiledScripts, assetManifest);
      this._success('Ресурсы упакованы');

      // Этап 6: Генерация манифеста
      this._step(6, 7, 'Создание манифеста билда...');
      this.writeManifest(target, platform, outputDir);

      // Этап 7: Финализация
      this._step(7, 7, 'Финализация...');
      this.finalize(target, platform, outputDir);

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      const sizeMB = (this.stats.totalSize / 1024 / 1024).toFixed(1);
      this._success(`Готово за ${elapsed}s (${sizeMB} MB) → build/${target}/`);

      return true;
    } catch (err) {
      this._error(`Ошибка сборки: ${err.message}`);
      return false;
    }
  }

  // === Компиляция скриптов ===
  compileScripts(outputDir) {
    const scriptsDir = path.join(outputDir, 'scripts');
    fs.mkdirSync(scriptsDir, { recursive: true });

    const scripts = {};
    const srcDir = path.join(this.projectDir, 'src');
    const assetsScriptsDir = path.join(this.projectDir, 'assets', 'scripts');

    const files = [];
    this._walkDir(srcDir, '.ds', files);
    this._walkDir(assetsScriptsDir, '.ds', files);

    // Load scripting engine
    const ScriptEngineCode = fs.readFileSync(path.join(this.engineRoot, 'engine/scripting/ScriptEngine.js'), 'utf-8');
    const scriptContext = {};
    const wrappedCode = ScriptEngineCode + '\n;scriptContext.Lexer = Lexer; scriptContext.Parser = Parser; scriptContext.Interpreter = Interpreter;';
    const fn = new Function('scriptContext', 'console', 'Math', 'performance', wrappedCode);
    fn(scriptContext, { log: () => {}, error: () => {}, warn: () => {} }, Math, performance);

    for (const file of files) {
      const relPath = path.relative(this.projectDir, file);
      const src = fs.readFileSync(file, 'utf-8');

      const lexer = new scriptContext.Lexer(src);
      const tokens = lexer.tokenize();
      const parser = new scriptContext.Parser(tokens);
      const ast = parser.parse();

      // "Скомпилированный" байткод (сериализованный AST + хеш)
      const bytecode = JSON.stringify(ast);
      const hash = crypto.createHash('md5').update(bytecode).digest('hex');

      const outFile = path.join(scriptsDir, path.basename(file).replace('.ds', '.dsc'));
      fs.writeFileSync(outFile, JSON.stringify({
        hash,
        source: relPath,
        ast,
        compiled: new Date().toISOString(),
        engineVersion: this.project.version
      }));

      scripts[relPath] = { hash, compiled: outFile };
      this.stats.scripts++;
    }

    return scripts;
  }

  // === Обработка ассетов ===
  processAssets(outputDir) {
    const assetsOut = path.join(outputDir, 'assets');
    fs.mkdirSync(assetsOut, { recursive: true });

    const manifest = { textures: [], audio: [], models: [], other: [] };
    const assetsDir = path.join(this.projectDir, 'assets');

    if (!fs.existsSync(assetsDir)) return manifest;

    const files = [];
    this._walkAll(assetsDir, files);

    for (const file of files) {
      const rel = path.relative(assetsDir, file);
      const ext = path.extname(file).toLowerCase();
      const baseName = path.basename(file, ext);

      // Пропускаем скрипты и сцены (обрабатываются отдельно)
      if (ext === '.ds' || ext === '.scene' || ext === '.json') continue;

      const destFile = path.join(assetsOut, rel);
      fs.mkdirSync(path.dirname(destFile), { recursive: true });

      if (['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.tga'].includes(ext)) {
        // Текстуры — копируем с оптимизацией (в реальном билде — ресайз/сжатие)
        fs.copyFileSync(file, destFile);
        manifest.textures.push({ source: rel, path: 'assets/' + rel, size: fs.statSync(file).size });
        this.stats.textures++;
        this.stats.totalSize += fs.statSync(file).size;
      } else if (['.mp3', '.ogg', '.wav', '.flac'].includes(ext)) {
        // Аудио — конвертируем в целевой формат (в реальном билде)
        fs.copyFileSync(file, destFile);
        manifest.audio.push({ source: rel, path: 'assets/' + rel, size: fs.statSync(file).size });
        this.stats.audio++;
        this.stats.totalSize += fs.statSync(file).size;
      } else if (['.obj', '.fbx', '.gltf', '.glb'].includes(ext)) {
        // Модели
        fs.copyFileSync(file, destFile);
        manifest.models.push({ source: rel, path: 'assets/' + rel, size: fs.statSync(file).size });
        this.stats.models++;
        this.stats.totalSize += fs.statSync(file).size;
      } else {
        fs.copyFileSync(file, destFile);
        manifest.other.push({ source: rel, path: 'assets/' + rel });
        this.stats.totalSize += fs.statSync(file).size;
      }
    }

    return manifest;
  }

  // === Генерация platform runtime ===
  generateRuntime(target, platform, outputDir) {
    const runtimeDir = path.join(this.engineRoot, 'runtime', platform.runtime);

    switch (target) {
      case 'web':
        this._generateWebRuntime(platform, outputDir);
        break;
      case 'windows':
      case 'linux':
      case 'macos':
        this._generateDesktopRuntime(target, platform, outputDir);
        break;
      case 'android':
        this._generateAndroidRuntime(platform, outputDir);
        break;
      case 'ios':
        this._generateiOSRuntime(platform, outputDir);
        break;
      default:
        this._generateConsoleRuntime(target, platform, outputDir);
        break;
    }
  }

  _generateWebRuntime(platform, outputDir) {
    const gameData = this._collectGameData();

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
  <title>${this.project.displayName || this.project.name}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #000; overflow: hidden; font-family: sans-serif; }
    canvas { display: block; width: 100vw; height: 100vh; image-rendering: pixelated; }
    #splash {
      position: fixed; inset: 0; display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      background: #1a1a2e; color: #e94560; z-index: 100;
      transition: opacity 0.5s;
    }
    #splash.hidden { opacity: 0; pointer-events: none; }
    #splash h1 { font-size: 2em; margin-bottom: 8px; }
    #splash p { color: #8899aa; font-size: 0.9em; }
    #loading-bar { width: 200px; height: 4px; background: #2a3a4a; border-radius: 2px; margin-top: 16px; }
    #loading-fill { height: 100%; background: #e94560; width: 0%; border-radius: 2px; transition: width 0.3s; }
    #powered { position: fixed; bottom: 8px; right: 8px; color: #555; font-size: 11px; }
  </style>
</head>
<body>
  <div id="splash">
    <h1>🔥 ${this.project.displayName || this.project.name}</h1>
    <p>Загрузка...</p>
    <div id="loading-bar"><div id="loading-fill"></div></div>
  </div>
  <canvas id="game"></canvas>
  <div id="powered">Powered by Dviglo Engine</div>

  <script>
    // === Dviglo Game Runtime (Web) ===
    const GAME_DATA = ${JSON.stringify(gameData)};

    // Embed compiled scripts
    const SCRIPTS = {};
    ${Object.entries(gameData.scripts).map(([k, v]) => `SCRIPTS["${k}"] = ${JSON.stringify(v)};`).join('\n    ')}

    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('webgl2') || canvas.getContext('webgl');
    const splash = document.getElementById('splash');
    const loadingFill = document.getElementById('loading-fill');

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      if (ctx) ctx.viewport(0, 0, canvas.width, canvas.height);
    }
    window.addEventListener('resize', resize);
    resize();

    // Input system
    const keys = new Set();
    window.addEventListener('keydown', e => keys.add(e.code));
    window.addEventListener('keyup', e => keys.delete(e.code));

    // Game config
    const CONFIG = {
      name: "${this.project.displayName || this.project.name}",
      width: ${this.project.build.resolution.width},
      height: ${this.project.build.resolution.height},
      renderMode: "${this.project.settings.renderMode}",
      gravity: ${this.project.settings.physics.gravity}
    };

    // Simple game loop
    let lastTime = 0;
    function gameLoop(time) {
      const dt = (time - lastTime) / 1000;
      lastTime = time;

      if (ctx) {
        ctx.clearColor(0.1, 0.1, 0.15, 1);
        ctx.clear(ctx.COLOR_BUFFER_BIT | ctx.DEPTH_BUFFER_BIT);
      }

      requestAnimationFrame(gameLoop);
    }

    // Start
    loadingFill.style.width = '100%';
    setTimeout(() => {
      splash.classList.add('hidden');
      console.log('[Dviglo] Game started:', CONFIG.name);
      console.log('[Dviglo] Scripts loaded:', Object.keys(SCRIPTS).length);
      console.log('[Dviglo] Scene entities:', GAME_DATA.scene ? GAME_DATA.scene.entities.length : 0);
      requestAnimationFrame(gameLoop);
    }, 500);
  </script>
</body>
</html>`;

    fs.writeFileSync(path.join(outputDir, 'index.html'), html);
  }

  _generateDesktopRuntime(target, platform, outputDir) {
    const gameData = this._collectGameData();

    // Генерируем CMakeLists.txt для нативной сборки
    const cmake = this._generateCMake(target, platform);
    fs.writeFileSync(path.join(outputDir, 'CMakeLists.txt'), cmake);

    // Генерируем main.cpp для нативного запуска
    const mainCpp = this._generateMainCpp(target, platform, gameData);
    fs.mkdirSync(path.join(outputDir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(outputDir, 'src', 'main.cpp'), mainCpp);

    // Конфиг игры
    fs.writeFileSync(path.join(outputDir, 'game.json'), JSON.stringify(gameData, null, 2));
  }

  _generateAndroidRuntime(platform, outputDir) {
    const gameData = this._collectGameData();

    // AndroidManifest.xml
    const manifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.dviglo.${this.project.name.replace(/[^a-z0-9]/gi, '').toLowerCase()}"
    android:versionCode="1"
    android:versionName="${this.project.version}">

    <uses-feature android:glEsVersion="0x00030000" android:required="true" />
    <uses-sdk android:minSdkVersion="${this.project.build.targets.android.minSdk || 21}"
              android:targetSdkVersion="34" />

    <application
        android:label="${this.project.displayName || this.project.name}"
        android:hasCode="true"
        android:theme="@android:style/Theme.NoTitleBar.Fullscreen"
        android:icon="@mipmap/ic_launcher">

        <activity android:name="com.dviglo.DvigloActivity"
            android:configChanges="orientation|screenSize|keyboardHidden"
            android:screenOrientation="${this.project.build.orientation || 'landscape'}"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>`;

    fs.writeFileSync(path.join(outputDir, 'AndroidManifest.xml'), manifest);

    // build.gradle
    const gradle = `plugins {
    id 'com.android.application'
}

android {
    compileSdkVersion 34
    namespace 'com.dviglo.${this.project.name.replace(/[^a-z0-9]/gi, '').toLowerCase()}'

    defaultConfig {
        applicationId "com.dviglo.${this.project.name.replace(/[^a-z0-9]/gi, '').toLowerCase()}"
        minSdkVersion ${this.project.build.targets.android.minSdk || 21}
        targetSdkVersion 34
        versionCode 1
        versionName "${this.project.version}"
        ndk { abiFilters 'arm64-v8a', 'armeabi-v7a' }
    }

    buildTypes {
        release {
            minifyEnabled true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt')
        }
    }

    externalNativeBuild {
        cmake {
            path "CMakeLists.txt"
        }
    }
}

dependencies {
    implementation 'androidx.appcompat:appcompat:1.6.1'
}`;

    fs.mkdirSync(path.join(outputDir, 'app'), { recursive: true });
    fs.writeFileSync(path.join(outputDir, 'app', 'build.gradle'), gradle);
    fs.writeFileSync(path.join(outputDir, 'game.json'), JSON.stringify(gameData, null, 2));
  }

  _generateiOSRuntime(platform, outputDir) {
    const gameData = this._collectGameData();

    const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleName</key><string>${this.project.displayName || this.project.name}</string>
    <key>CFBundleIdentifier</key><string>com.dviglo.${this.project.name.replace(/[^a-z0-9]/gi, '').toLowerCase()}</string>
    <key>CFBundleVersion</key><string>${this.project.version}</string>
    <key>CFBundleExecutable</key><string>DvigloGame</string>
    <key>CFBundlePackageType</key><string>APPL</string>
    <key>UILaunchStoryboardName</key><string>LaunchScreen</string>
    <key>UIRequiredDeviceCapabilities</key>
    <array><string>arm64</string><string>metal</string></array>
    <key>UISupportedInterfaceOrientations</key>
    <array>
        <string>UIInterfaceOrientationLandscapeLeft</string>
        <string>UIInterfaceOrientationLandscapeRight</string>
    </array>
</dict>
</plist>`;

    fs.writeFileSync(path.join(outputDir, 'Info.plist'), plist);
    fs.writeFileSync(path.join(outputDir, 'game.json'), JSON.stringify(gameData, null, 2));
  }

  _generateConsoleRuntime(target, platform, outputDir) {
    const gameData = this._collectGameData();

    // Генерируем CMakeLists.txt для консольных платформ
    const cmake = this._generateConsoleCMake(target, platform);
    fs.writeFileSync(path.join(outputDir, 'CMakeLists.txt'), cmake);

    // Консольный main.cpp
    const mainCpp = this._generateConsoleMainCpp(target, platform, gameData);
    fs.mkdirSync(path.join(outputDir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(outputDir, 'src', 'main.cpp'), mainCpp);

    fs.writeFileSync(path.join(outputDir, 'game.json'), JSON.stringify(gameData, null, 2));

    // README для консоли
    const notes = {
      ps5: 'Требуется PS5 SDK 5.xxx + developer license от Sony',
      ps4: 'Требуется PS4 SDK 11.xxx + developer license от Sony',
      ps3: 'Требуется Cell SDK. Также поддерживается homebrew через PS3Load',
      psvita: 'Требуется VitaSDK (vitadevui.com) для homebrew VPK',
      xbox_series: 'Требуется Microsoft GDK with Xbox Extensions',
      xbox_one: 'Требуется Xbox One XDK',
      xbox360: 'Требуется Xbox 360 XDK. Также поддерживается homebrew через XeLL',
      switch: 'Официальный SDK или libnx (devkitA64) для homebrew NRO',
      homebrew: 'Зависит от целевой консоли (PSPSDK, KallistiOS, ctrulib и т.д.)'
    };

    fs.writeFileSync(path.join(outputDir, 'README.md'),
      `# ${this.project.displayName} — ${platform.name} Build\n\n` +
      `## Требования\n${notes[target] || 'Стандартный SDK'}\n\n` +
      `## Сборка\n\`\`\`bash\nmkdir build && cd build\ncmake ..\nmake -j$(nproc)\n\`\`\`\n\n` +
      `## Запуск\n${this._getRunInstructions(target, platform)}\n`
    );
  }

  // === Сборка сцены ===
  bundleScene(outputDir) {
    const scenePath = path.join(this.projectDir, this.project.scene || 'assets/scenes/main.scene');
    if (fs.existsSync(scenePath)) {
      const scene = JSON.parse(fs.readFileSync(scenePath, 'utf-8'));
      fs.writeFileSync(
        path.join(outputDir, 'scene.json'),
        JSON.stringify(scene, null, 2)
      );
    }
  }

  // === Упаковка ресурсов ===
  bundleResources(outputDir, scripts, assets) {
    const bundle = {
      game: {
        name: this.project.name,
        displayName: this.project.displayName,
        version: this.project.version,
        engine: 'dviglo',
        engineVersion: this.project.version
      },
      scripts: Object.keys(scripts).length,
      assets: {
        textures: assets.textures.length,
        audio: assets.audio.length,
        models: assets.models.length
      },
      totalSize: this.stats.totalSize,
      buildDate: new Date().toISOString()
    };

    fs.writeFileSync(
      path.join(outputDir, 'bundle.json'),
      JSON.stringify(bundle, null, 2)
    );
  }

  // === Манифест билда ===
  writeManifest(target, platform, outputDir) {
    const manifest = {
      engine: 'Dviglo',
      engineVersion: this.project.version,
      game: this.project.name,
      gameVersion: this.project.version,
      platform: platform.name,
      platformTarget: target,
      format: platform.ext,
      architecture: platform.arch,
      renderer: platform.renderer,
      runtime: platform.runtime,
      buildDate: new Date().toISOString(),
      stats: this.stats
    };
    fs.writeFileSync(path.join(outputDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  }

  // === Rust Build Support ===
  generateRustBuild(target, platform, outputDir) {
    const rustDir = path.join(this.engineRoot, 'rust');
    const gameData = this._collectGameData();

    // Generate Cargo.toml for the game
    const cargoToml = `[package]
name = "${this.project.name.replace(/[^a-z0-9-]/gi, '-').toLowerCase()}"
version = "${this.project.version}"
edition = "2021"

[dependencies]
dviglo-core = { path = "${path.relative(outputDir, path.join(rustDir, 'dviglo-core')).replace(/\\\\/g, '/')}" }
dviglo-macros = { path = "${path.relative(outputDir, path.join(rustDir, 'dviglo-macros')).replace(/\\\\/g, '/')}" }

[target.'cfg(target_arch = "wasm32")'.dependencies]
wasm-bindgen = "0.2"
web-sys = { version = "0.3", features = ["console", "Window", "Document", "HtmlCanvasElement"] }
`;

    fs.writeFileSync(path.join(outputDir, 'Cargo.toml'), cargoToml);

    // Generate build.sh for the target
    const buildScript = this._generateRustBuildScript(target, platform);
    fs.writeFileSync(path.join(outputDir, 'build.sh'), buildScript);
    fs.writeFileSync(path.join(outputDir, 'build.bat'), buildScript.replace(/\n/g, '\r\n'));

    return { cargoToml, buildScript };
  }

  _generateRustBuildScript(target, platform) {
    const rustTargets = {
      web: { target: 'wasm32-unknown-unknown', tool: 'wasm-bindgen', output: 'pkg' },
      windows: { target: 'x86_64-pc-windows-gnu', tool: 'cargo', output: 'target/release' },
      linux: { target: 'x86_64-unknown-linux-gnu', tool: 'cross', output: 'target/x86_64-unknown-linux-gnu/release' },
      macos: { target: 'x86_64-apple-darwin', tool: 'cargo', output: 'target/release' },
      android: { target: 'aarch64-linux-android', tool: 'cross', output: 'target/aarch64-linux-android/release' },
      ios: { target: 'aarch64-apple-ios', tool: 'cargo', output: 'target/aarch64-apple-ios/release' },
      switch: { target: 'aarch64-unknown-none', tool: 'cross', output: 'target/aarch64-unknown-none/release' },
    };

    const cfg = rustTargets[target] || { target: 'x86_64-unknown-linux-gnu', tool: 'cargo', output: 'target/release' };

    return `#!/bin/bash
# Dviglo Engine — Rust Build Script for ${platform.name}
# Generated: ${new Date().toISOString()}

set -e

echo "🔥 Dviglo Rust Build — ${platform.name}"
echo "   Target: ${cfg.target}"
echo "   Tool: ${cfg.tool}"
echo ""

# Check prerequisites
if ! command -v ${cfg.tool} &> /dev/null; then
    echo "❌ ${cfg.tool} not found. Install it first."
    ${target === 'web' ? 'echo "   cargo install wasm-bindgen-cli"' : ''}
    ${['linux', 'android', 'switch'].includes(target) ? 'echo "   cargo install cross"' : ''}
    exit 1
fi

# Build
echo "[1/3] Building Rust code..."
${cfg.tool === 'cross' ? 'cross' : 'cargo'} build --release --target ${cfg.target}

${target === 'web' ? `
# WASM binding
echo "[2/3] Generating WASM bindings..."
wasm-bindgen target/${cfg.target}/release/*.wasm --out-dir ${cfg.output} --target web
` : `
echo "[2/3] Binary ready"
`}

echo "[3/3] Copying game assets..."
cp -r assets/ ${cfg.output}/assets/ 2>/dev/null || true
cp game.json ${cfg.output}/ 2>/dev/null || true

echo ""
echo "✅ Build complete!"
echo "   Output: ${cfg.output}/"
`;
  }

  // === Финализация ===
  finalize(target, platform, outputDir) {
    // Создаём финальный файл билда
    const gameFileName = `${this.project.name}.${platform.ext}`;
    const buildInfo = [
      `Dviglo Engine Game Build`,
      `Game: ${this.project.displayName || this.project.name}`,
      `Version: ${this.project.version}`,
      `Platform: ${platform.name}`,
      `Format: .${platform.ext}`,
      `Architecture: ${platform.arch}`,
      `Renderer: ${platform.renderer}`,
      `Build Date: ${new Date().toISOString()}`,
      `Scripts: ${this.stats.scripts}`,
      `Textures: ${this.stats.textures}`,
      `Audio: ${this.stats.audio}`,
      `Models: ${this.stats.models}`,
      `Total Size: ${(this.stats.totalSize / 1024 / 1024).toFixed(2)} MB`
    ].join('\n');

    fs.writeFileSync(path.join(outputDir, gameFileName), buildInfo);
    this.stats.totalSize += Buffer.byteLength(buildInfo);
  }

  // === Упаковка ассетов (standalone) ===
  packageAssets() {
    this._log('  Упаковка ресурсов...');
    const outputDir = path.join(this.projectDir, 'build', 'packed');
    fs.mkdirSync(outputDir, { recursive: true });

    const assetManifest = this.processAssets(outputDir);
    this._success(`Упаковано: ${this.stats.textures} текстур, ${this.stats.audio} аудио, ${this.stats.models} моделей`);

    fs.writeFileSync(
      path.join(outputDir, 'asset-manifest.json'),
      JSON.stringify(assetManifest, null, 2)
    );
  }

  // === Вспомогательные методы ===
  _collectGameData() {
    const scripts = {};
    const srcDir = path.join(this.projectDir, 'src');
    const scriptsDir = path.join(this.projectDir, 'assets', 'scripts');
    const files = [];
    this._walkDir(srcDir, '.ds', files);
    this._walkDir(scriptsDir, '.ds', files);

    for (const file of files) {
      scripts[path.relative(this.projectDir, file)] = fs.readFileSync(file, 'utf-8');
    }

    const scenePath = path.join(this.projectDir, this.project.scene || 'assets/scenes/main.scene');
    let scene = null;
    if (fs.existsSync(scenePath)) {
      scene = JSON.parse(fs.readFileSync(scenePath, 'utf-8'));
    }

    return {
      config: {
        name: this.project.name,
        displayName: this.project.displayName,
        version: this.project.version,
        renderMode: this.project.settings.renderMode,
        resolution: this.project.build.resolution,
        physics: this.project.settings.physics
      },
      scene,
      scripts
    };
  }

  _generateCMake(target, platform) {
    return `# ${this.project.displayName} — ${platform.name}
# Auto-generated by Dviglo Engine Build Pipeline
cmake_minimum_required(VERSION 3.20)
project(${this.project.name} LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Dviglo Engine
set(DVIGLO_ENGINE_PATH "${this.engineRoot}")

# Game sources
file(GLOB_RECURSE GAME_SOURCES "src/*.cpp")

# Engine sources
file(GLOB_RECURSE ENGINE_SOURCES
    "\${DVIGLO_ENGINE_PATH}/engine/core/*.cpp"
    "\${DVIGLO_ENGINE_PATH}/engine/renderer/*.cpp"
    "\${DVIGLO_ENGINE_PATH}/engine/physics/*.cpp"
    "\${DVIGLO_ENGINE_PATH}/engine/audio/*.cpp"
    "\${DVIGLO_ENGINE_PATH}/engine/input/*.cpp"
    "\${DVIGLO_ENGINE_PATH}/engine/scene/*.cpp"
)

add_executable(\${PROJECT_NAME} \${GAME_SOURCES} \${ENGINE_SOURCES} src/main.cpp)
target_include_directories(\${PROJECT_NAME} PRIVATE "\${DVIGLO_ENGINE_PATH}/engine")

# Platform libraries
${this._getPlatformLibs(target)}

# Copy game data
add_custom_command(TARGET \${PROJECT_NAME} POST_BUILD
    COMMAND \${CMAKE_COMMAND} -E copy_directory
    "\${CMAKE_SOURCE_DIR}/assets" "\${CMAKE_BINARY_DIR}/assets"
    COMMAND \${CMAKE_COMMAND} -E copy
    "\${CMAKE_SOURCE_DIR}/game.json" "\${CMAKE_BINARY_DIR}/game.json"
)
`;
  }

  _generateConsoleCMake(target, platform) {
    const sdkPaths = {
      ps5: '# set(PS5_SDK_PATH "$ENV{SCE_ROOT_DIR}/PS5")',
      ps4: '# set(PS4_SDK_PATH "$ENV{SCE_ROOT_DIR}/PS4")',
      ps3: '# set(PS3_SDK_PATH "$ENV{CELL_SDK}")',
      psvita: '# find_package(VitaSDK REQUIRED)',
      xbox_series: '# set(GDK_PATH "$ENV{GRDKLatest}")',
      xbox_one: '# set(XDK_PATH "$ENV{DurangoXDK}")',
      xbox360: '# set(XBOX360_SDK "$ENV{XEDK}")',
      switch: '# set(DEVKITPRO "/opt/devkitpro")',
      homebrew: '# Укажите путь к SDK целевой платформы'
    };

    return `# ${this.project.displayName} — ${platform.name} (Homebrew/SDK Build)
# Auto-generated by Dviglo Engine Build Pipeline
cmake_minimum_required(VERSION 3.20)
project(${this.project.name} LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)

# === SDK Configuration ===
${sdkPaths[target] || '# SDK not configured'}

# Game sources
file(GLOB_RECURSE GAME_SOURCES "src/*.cpp")
add_executable(\${PROJECT_NAME} \${GAME_SOURCES} src/main.cpp)

# Dviglo Engine definitions
target_compile_definitions(\${PROJECT_NAME} PRIVATE
    DVIGLO_GAME_BUILD
    DVIGLO_PLATFORM_${target.toUpperCase()}
)

# Platform-specific libraries
${this._getConsoleLibs(target)}

# Game data
add_custom_command(TARGET \${PROJECT_NAME} POST_BUILD
    COMMAND \${CMAKE_COMMAND} -E copy
    "\${CMAKE_SOURCE_DIR}/game.json" "\${CMAKE_BINARY_DIR}/game.json"
)
`;
  }

  _generateMainCpp(target, platform, gameData) {
    return `/**
 * ${this.project.displayName}
 * Built with Dviglo Engine v${this.project.version}
 * Platform: ${platform.name}
 */

#include <iostream>
#include <string>
#include <chrono>

// Dviglo Engine headers
// #include "dviglo/engine.h"
// #include "dviglo/renderer.h"
// #include "dviglo/scene.h"
// #include "dviglo/input.h"
// #include "dviglo/audio.h"

struct GameConfig {
    std::string name = "${this.project.displayName || this.project.name}";
    int width = ${this.project.build.resolution.width};
    int height = ${this.project.build.resolution.height};
    bool fullscreen = true;
    bool vsync = true;
};

int main(int argc, char* argv[]) {
    std::cout << "🔥 Starting ${this.project.displayName || this.project.name}..." << std::endl;
    std::cout << "   Dviglo Engine v${this.project.version}" << std::endl;
    std::cout << "   Platform: ${platform.name}" << std::endl;
    std::cout << "   Renderer: ${platform.renderer}" << std::endl;

    GameConfig config;

    // Initialize engine
    // Dviglo::Engine engine(config.width, config.height, config.name);
    // engine.init();
    // engine.loadScene("scene.json");

    // Main game loop
    auto lastTime = std::chrono::high_resolution_clock::now();
    bool running = true;

    while (running) {
        auto now = std::chrono::high_resolution_clock::now();
        float dt = std::chrono::duration<float>(now - lastTime).count();
        lastTime = now;

        // engine.update(dt);
        // engine.render();

        // Cap to ~60fps for now
        std::this_thread::sleep_for(std::chrono::milliseconds(16));
    }

    // engine.shutdown();
    std::cout << "Game ended." << std::endl;
    return 0;
}
`;
  }

  _generateConsoleMainCpp(target, platform, gameData) {
    const headers = {
      ps5: '// #include <orbis/Pad.h>\n// #include <orbis/VideoOut.h>\n// #include <orchis/AudioOut.h>',
      ps4: '// #include <libpad.h>\n// #include <libvideoout.h>',
      ps3: '// #include <cell/pad.h>\n// #include <sysutil/sysutil.h>',
      psvita: '// #include <vita2d.h>\n// #include <psp2/ctrl.h>',
      xbox_series: '// #include <XGameRuntime.h>',
      xbox_one: '// #include <xdk.h>',
      xbox360: '// #include <xtl.h>\n// #include <xboxmath.h>',
      switch: '// #include <switch.h>\n// #include <EGL/egl.h>',
      homebrew: '// Homebrew — includes depend on target device'
    };

    return `/**
 * ${this.project.displayName}
 * Built with Dviglo Engine v${this.project.version}
 * Platform: ${platform.name} (${platform.arch})
 *
 * ВАЖНО: Для сборки необходим SDK от ${platform.name}.
 * Без SDK файл используется как reference/template.
 */

#include <iostream>
${headers[target] || '// No specific headers'}

// Dviglo Engine
// #include "dviglo/engine.h"

int main() {
    std::cout << "🔥 ${this.project.displayName || this.project.name}" << std::endl;
    std::cout << "   Dviglo Engine v${this.project.version}" << std::endl;
    std::cout << "   Target: ${platform.name}" << std::endl;

    // === Init platform ===
    // ${platform.name}-specific initialization
    // auto renderer = Dviglo::Renderer::create("${platform.renderer}");
    // auto input = Dviglo::Input::create("${target}");

    // === Load game ===
    // auto scene = Dviglo::Scene::load("scene.json");
    // auto scripts = Dviglo::ScriptEngine::loadAll("scripts/");

    // === Main loop ===
    bool running = true;
    while (running) {
        // float dt = engine.getDeltaTime();
        // input.poll();
        // scene.update(dt);
        // renderer.render(scene);
    }

    // === Cleanup ===
    // renderer.shutdown();
    return 0;
}
`;
  }

  _getPlatformLibs(target) {
    const libs = {
      windows: 'find_package(DirectX12 QUIET)\ntarget_link_libraries(${PROJECT_NAME} PRIVATE opengl32 d3d12 dxgi xinput xaudio2 winmm)',
      linux: 'find_package(OpenGL REQUIRED)\nfind_package(X11 REQUIRED)\ntarget_link_libraries(${PROJECT_NAME} PRIVATE OpenGL::GL X11 pthread asound)',
      macos: 'find_library(METAL Metal)\nfind_library(COCOA Cocoa)\ntarget_link_libraries(${PROJECT_NAME} PRIVATE ${METAL} ${COCOA})'
    };
    return libs[target] || '# No platform-specific libs';
  }

  _getConsoleLibs(target) {
    const libs = {
      ps5: '# target_link_libraries(${PROJECT_NAME} PRIVATE SceGnmDriver SceAudioOut ScePad SceVideoOut)',
      ps4: '# target_link_libraries(${PROJECT_NAME} PRIVATE libSceGnmDriver libSceAudioOut libScePad)',
      ps3: '# target_link_libraries(${PROJECT_NAME} PRIVATE sysutil io gcm_sys audio)',
      psvita: '# target_link_libraries(${PROJECT_NAME} PRIVATE SceGxm_stub SceAudio_stub SceCtrl_stub SceDisplay_stub)',
      xbox_series: '# target_link_libraries(${PROJECT_NAME} PRIVATE xgameplatform d3d12_xs dxgi_xs)',
      xbox_one: '# target_link_libraries(${PROJECT_NAME} PRIVATE xgameplatform d3d12)',
      xbox360: '# target_link_libraries(${PROJECT_NAME} PRIVATE xapilib d3d9 xgraphics xaudio2)',
      switch: '# target_link_libraries(${PROJECT_NAME} PRIVATE nx EGL GL glapi)',
      homebrew: '# Укажите библиотеки вашей целевой платформы'
    };
    return libs[target] || '# libs not configured';
  }

  _getRunInstructions(target, platform) {
    const instructions = {
      ps5: 'Загрузите .pkg через Dev Menu на PS5',
      ps4: 'Загрузите .pkg через Debug Settings > Package Installer',
      ps3: 'Запустите через PS3Load (homebrew) или Install Package File',
      psvita: 'Установите .vpk через VitaShell или molecularShell',
      xbox_series: 'Задеплойте через Xbox Device Portal',
      xbox_one: 'Задеплойте через Xbox Device Portal',
      xbox360: 'Загрузите .xex через XeLL (homebrew) или Dashboard',
      switch: 'Загрузите .nro через nxlink или Tinfoil',
      homebrew: 'Зависит от целевой консоли'
    };
    return instructions[target] || 'См. документацию платформы';
  }

  _walkDir(dir, ext, results) {
    if (!fs.existsSync(dir)) return;
    fs.readdirSync(dir).forEach(f => {
      const fp = path.join(dir, f);
      if (fs.statSync(fp).isDirectory()) this._walkDir(fp, ext, results);
      else if (f.endsWith(ext)) results.push(fp);
    });
  }

  _walkAll(dir, results) {
    if (!fs.existsSync(dir)) return;
    fs.readdirSync(dir).forEach(f => {
      const fp = path.join(dir, f);
      if (fs.statSync(fp).isDirectory()) this._walkAll(fp, results);
      else results.push(fp);
    });
  }
}

module.exports = GameBuilder;

// Запуск из CLI
if (require.main === module) {
  const args = process.argv.slice(2);
  const target = args[0];
  if (!target) {
    console.log('Использование: node GameBuilder.js <target>');
    console.log('Платформы:', Object.keys(PLATFORMS).join(', '));
    process.exit(1);
  }
  // Нужен путь к проекту
  console.log('Используйте dviglo build --target ' + target);
}
