#!/usr/bin/env node

/**
 * 🔥 Dviglo CLI — Управление игровыми проектами
 *
 * Команды:
 *   dviglo new <name> [--template 3d|2d]  — Создать новый проект
 *   dviglo run                             — Запустить игру в редакторе
 *   dviglo build [--target <platform>]     — Собрать игру для платформы
 *   dviglo build --all                     — Собрать для всех платформ
 *   dviglo package                         — Упаковать ресурсы
 *   dviglo validate                        — Проверить проект
 *   dviglo deploy [--target <platform>]    — Задеплоить на устройство
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const args = process.argv.slice(2);
const command = args[0];
const ENGINE_ROOT = path.resolve(__dirname, '..');

// === Цветной вывод ===
const c = {
  red: s => `\x1b[31m${s}\x1b[0m`,
  green: s => `\x1b[32m${s}\x1b[0m`,
  yellow: s => `\x1b[33m${s}\x1b[0m`,
  blue: s => `\x1b[34m${s}\x1b[0m`,
  cyan: s => `\x1b[36m${s}\x1b[0m`,
  bold: s => `\x1b[1m${s}\x1b[0m`,
  dim: s => `\x1b[2m${s}\x1b[0m`
};

function log(msg) { console.log(msg); }
function logStep(step, total, msg) { log(c.dim(`  [${step}/${total}]`) + ' ' + msg); }
function logSuccess(msg) { log(c.green('  ✓ ') + msg); }
function logError(msg) { log(c.red('  ✗ ') + msg); }
function logWarn(msg) { log(c.yellow('  ⚠ ') + msg); }

// === Утилиты ===
function getArg(name) {
  const idx = args.indexOf('--' + name);
  if (idx === -1) return null;
  return args[idx + 1] || true;
}

function hasFlag(name) {
  return args.includes('--' + name);
}

function findProjectRoot(startDir = process.cwd()) {
  let dir = startDir;
  while (dir !== path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'project.dviglo'))) return dir;
    dir = path.dirname(dir);
  }
  return null;
}

function loadProject(projectDir) {
  const configPath = path.join(projectDir, 'project.dviglo');
  if (!fs.existsSync(configPath)) {
    logError('project.dviglo не найден в ' + projectDir);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
}

// ============================================================
//  dviglo new — Создание нового проекта
// ============================================================
function cmdNew() {
  const name = args[1];
  if (!name) {
    log(c.bold('\n🔥 Dviglo — Создание проекта\n'));
    log('Использование: ' + c.cyan('dviglo new <имя> [--template 3d|2d]'));
    log('');
    log('Шаблоны:');
    log('  ' + c.cyan('3d') + '  — 3D игра (FPS, adventure, racing)');
    log('  ' + c.cyan('2d') + '  — 2D игра (platformer, top-down, puzzle)');
    process.exit(1);
  }

  const template = getArg('template') || '3d';
  const projectDir = path.join(process.cwd(), name);

  log(c.bold(`\n🔥 Создание проекта "${name}"\n`));

  if (fs.existsSync(projectDir)) {
    logError(`Директория "${name}" уже существует`);
    process.exit(1);
  }

  // Создание структуры
  logStep(1, 5, 'Создание структуры проекта...');
  fs.mkdirSync(projectDir, { recursive: true });
  fs.mkdirSync(path.join(projectDir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(projectDir, 'assets', 'scenes'), { recursive: true });
  fs.mkdirSync(path.join(projectDir, 'assets', 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(projectDir, 'assets', 'textures'), { recursive: true });
  fs.mkdirSync(path.join(projectDir, 'assets', 'audio'), { recursive: true });
  if (template === '2d') {
    fs.mkdirSync(path.join(projectDir, 'assets', 'sprites'), { recursive: true });
  }
  fs.mkdirSync(path.join(projectDir, 'build'), { recursive: true });

  // project.dviglo
  logStep(2, 5, 'Конфигурация проекта...');
  const config = {
    engine: 'dviglo',
    version: '0.1.0',
    name: name,
    displayName: name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, ' '),
    description: '',
    author: '',
    template: template,
    entry: template === '3d' ? 'src/main.ds' : 'src/main.ds',
    scene: 'assets/scenes/main.scene',
    build: {
      outputDir: './build',
      targets: {
        windows: { enabled: true, arch: 'x64' },
        linux: { enabled: true, arch: 'x64' },
        macos: { enabled: true, arch: 'universal' },
        web: { enabled: true },
        android: { enabled: true, minSdk: 21 },
        ios: { enabled: true, minVersion: '14.0' },
        ps5: { enabled: false },
        ps4: { enabled: false },
        ps3: { enabled: false },
        psvita: { enabled: false },
        xbox_series: { enabled: false },
        xbox_one: { enabled: false },
        xbox360: { enabled: false },
        switch: { enabled: false }
      },
      resolution: { width: 1920, height: 1080 },
      orientation: template === '2d' ? 'landscape' : 'any',
      compression: true
    },
    settings: {
      renderMode: template,
      physics: { gravity: -9.81, fixedDt: 1/60 },
      audio: { maxChannels: 32 }
    }
  };
  fs.writeFileSync(
    path.join(projectDir, 'project.dviglo'),
    JSON.stringify(config, null, 2)
  );

  // Главный скрипт
  logStep(3, 5, 'Генерация стартовых файлов...');
  if (template === '3d') {
    fs.writeFileSync(path.join(projectDir, 'src', 'main.ds'), TEMPLATE_3D_MAIN.replace(/GAME_NAME/g, config.displayName));
  } else {
    fs.writeFileSync(path.join(projectDir, 'src', 'main.ds'), TEMPLATE_2D_MAIN.replace(/GAME_NAME/g, config.displayName));
  }

  // Стартовая сцена
  const scene = {
    name: 'Main Scene',
    entities: template === '3d' ? [
      { name: 'Main Camera', position: [0, 3, 10], components: [{ type: 'Camera', isMain: true, fov: 60 }] },
      { name: 'Directional Light', position: [5, 10, 5], components: [{ type: 'Light', lightType: 'directional', intensity: 1 }] },
      { name: 'Ground', position: [0, -0.5, 0], scale: [20, 1, 20], components: [{ type: 'MeshRenderer', mesh: 'cube' }] },
      { name: 'Player', position: [0, 1, 0], tags: ['player'], components: [{ type: 'MeshRenderer', mesh: 'cube' }, { type: 'ScriptComponent', script: 'src/main.ds' }] }
    ] : [
      { name: 'Main Camera', position: [0, 0, 0], components: [{ type: 'Camera', isMain: true, orthographic: true, orthoSize: 10 }] },
      { name: 'Player', position: [0, 0, 0], tags: ['player'], components: [{ type: 'SpriteRenderer' }, { type: 'ScriptComponent', script: 'src/main.ds' }] },
      { name: 'Ground', position: [0, -5, 0], scale: [20, 1, 1], tags: ['ground'], components: [{ type: 'SpriteRenderer' }] }
    ]
  };
  fs.writeFileSync(
    path.join(projectDir, 'assets', 'scenes', 'main.scene'),
    JSON.stringify(scene, null, 2)
  );

  // .gitignore
  fs.writeFileSync(path.join(projectDir, '.gitignore'), 'build/\ndist/\nnode_modules/\n.cache/\n');

  // README
  logStep(4, 5, 'Создание документации...');
  fs.writeFileSync(path.join(projectDir, 'README.md'),
    `# ${config.displayName}\n\n` +
    `Создано на 🔥 Dviglo Engine\n\n` +
    `## Разработка\n\`\`\`bash\n` +
    `dviglo run          # Запустить в редакторе\ndviglo build --target web    # Собрать для веба\ndviglo build --target windows # Собрать для Windows\n` +
    `dviglo build --all    # Собрать для всех платформ\n\`\`\`\n`
  );

  logStep(5, 5, 'Готово!');
  log('');
  logSuccess(`Проект "${name}" создан!`);
  log('');
  log('  ' + c.dim('Следующие шаги:'));
  log(`  ${c.cyan('cd ' + name)}`);
  log(`  ${c.cyan('dviglo run')}          ${c.dim('— открыть в редакторе')}`);
  log(`  ${c.cyan('dviglo build --target web')}  ${c.dim('— собрать для веба')}`);
  log('');
}

const TEMPLATE_3D_MAIN = `// GAME_NAME — 3D Game
// Создано на Dviglo Engine

entity Player {
  var speed = 5.0
  var jumpForce = 7.0
  var isGrounded = false

  on start {
    print("GAME_NAME — Game Started!")
  }

  on update {
    var mx = 0
    var mz = 0
    if input.key("KeyW") { mz = -1 }
    if input.key("KeyS") { mz = 1 }
    if input.key("KeyA") { mx = -1 }
    if input.key("KeyD") { mx = 1 }

    move(mx * speed, 0, mz * speed)

    if input.key("Space") and isGrounded {
      move(0, jumpForce, 0)
      isGrounded = false
    }
  }

  on collision(other) {
    if other.tags.has("ground") {
      isGrounded = true
    }
  }
}
`;

const TEMPLATE_2D_MAIN = `// GAME_NAME — 2D Game
// Создано на Dviglo Engine

entity Player {
  var speed = 200.0
  var jumpForce = 400.0
  var gravity = 800.0
  var velY = 0
  var isGrounded = false

  on start {
    print("GAME_NAME — Game Started!")
  }

  on update {
    var mx = 0
    if input.key("KeyA") { mx = -1 }
    if input.key("KeyD") { mx = 1 }
    move(mx * speed, 0, 0)

    velY -= gravity * time.deltaTime
    move(0, velY * time.deltaTime, 0)

    if input.key("Space") and isGrounded {
      velY = jumpForce
      isGrounded = false
    }
  }

  on collision(other) {
    if other.tags.has("ground") {
      isGrounded = true
      velY = 0
    }
  }
}
`;

// ============================================================
//  dviglo build — Сборка игры
// ============================================================
function cmdBuild() {
  const projectDir = findProjectRoot();
  if (!projectDir) {
    logError('Не найден project.dviglo — вы не в директории проекта');
    process.exit(1);
  }

  const project = loadProject(projectDir);
  const target = getArg('target');
  const buildAll = hasFlag('all');

  log(c.bold(`\n🔥 Dviglo — Сборка игры "${project.name}"\n`));

  if (buildAll) {
    buildAllPlatforms(project, projectDir);
  } else if (target) {
    buildSingleTarget(project, projectDir, target);
  } else {
    log('Использование: ' + c.cyan('dviglo build [--target <платформа>] [--all]'));
    log('');
    log('Платформы:');
    const targets = Object.entries(project.build.targets);
    for (const [name, cfg] of targets) {
      const status = cfg.enabled ? c.green('✓') : c.dim('○');
      log(`  ${status} ${name}`);
    }
    log('');
    log(c.dim('  Пример: dviglo build --target web'));
    log(c.dim('  Пример: dviglo build --all'));
  }
}

function buildSingleTarget(project, projectDir, target) {
  const GameBuilder = require(path.join(ENGINE_ROOT, 'build/game-pipeline/GameBuilder.js'));
  const builder = new GameBuilder(project, projectDir, ENGINE_ROOT);
  builder.build(target);
}

function buildAllPlatforms(project, projectDir) {
  const GameBuilder = require(path.join(ENGINE_ROOT, 'build/game-pipeline/GameBuilder.js'));
  const builder = new GameBuilder(project, projectDir, ENGINE_ROOT);

  const targets = Object.entries(project.build.targets)
    .filter(([, cfg]) => cfg.enabled)
    .map(([name]) => name);

  log(`  Сборка для ${targets.length} платформ:\n`);

  for (const target of targets) {
    builder.build(target);
  }

  log(c.bold('\n  🎉 Все сборки завершены!\n'));
}

// ============================================================
//  dviglo run — Запуск в редакторе
// ============================================================
function cmdRun() {
  const projectDir = findProjectRoot();
  if (!projectDir) {
    logError('Не найден project.dviglo');
    process.exit(1);
  }

  log(c.bold(`\n🔥 Dviglo — Запуск "${loadProject(projectDir).name}"\n`));
  log('  Запуск редактора с проектом...');
  log('  ' + c.dim('Откройте http://localhost:3000 в браузере'));
  log('');

  try {
    execSync(`node "${path.join(ENGINE_ROOT, 'editor/web-server.js')}"`, {
      stdio: 'inherit',
      cwd: projectDir
    });
  } catch (e) {
    logError('Ошибка запуска: ' + e.message);
  }
}

// ============================================================
//  dviglo validate — Проверка проекта
// ============================================================
function cmdValidate() {
  const projectDir = findProjectRoot();
  if (!projectDir) {
    logError('Не найден project.dviglo');
    process.exit(1);
  }

  const project = loadProject(projectDir);
  let errors = 0;
  let warnings = 0;

  log(c.bold(`\n🔥 Dviglo — Валидация проекта "${project.name}"\n`));

  // Проверка project.dviglo
  logStep(1, 4, 'Конфигурация проекта...');
  const requiredFields = ['name', 'version', 'entry'];
  for (const field of requiredFields) {
    if (!project[field]) {
      logError(`Отсутствует поле: ${field}`);
      errors++;
    }
  }
  if (errors === 0) logSuccess('project.dviglo OK');

  // Проверка скриптов
  logStep(2, 4, 'DS скрипты...');
  const scriptDir = path.join(projectDir, 'assets', 'scripts');
  const srcDir = path.join(projectDir, 'src');
  let scriptCount = 0;

  // Load the scripting engine
  const ScriptEngineCode = fs.readFileSync(path.join(ENGINE_ROOT, 'engine/scripting/ScriptEngine.js'), 'utf-8');
  const scriptContext = {};
  const wrappedCode = ScriptEngineCode + '\n;scriptContext.Lexer = Lexer; scriptContext.Parser = Parser; scriptContext.Interpreter = Interpreter;';
  const fn = new Function('scriptContext', 'console', 'Math', 'performance', wrappedCode);
  fn(scriptContext, console, Math, performance);

  const dsFiles = [];
  function findDSFiles(dir) {
    if (!fs.existsSync(dir)) return;
    fs.readdirSync(dir).forEach(f => {
      const fp = path.join(dir, f);
      if (fs.statSync(fp).isDirectory()) findDSFiles(fp);
      else if (f.endsWith('.ds')) dsFiles.push(fp);
    });
  }
  findDSFiles(srcDir);
  findDSFiles(scriptDir);

  for (const file of dsFiles) {
    try {
      const src = fs.readFileSync(file, 'utf-8');
      const lexer = new scriptContext.Lexer(src);
      const tokens = lexer.tokenize();
      const parser = new scriptContext.Parser(tokens);
      parser.parse();
      scriptCount++;
    } catch (e) {
      logError(`${path.relative(projectDir, file)}: ${e.message}`);
      errors++;
    }
  }
  if (errors === 0) logSuccess(`${scriptCount} скриптов OK`);

  // Проверка сцены
  logStep(3, 4, 'Сцены...');
  const scenePath = path.join(projectDir, project.scene || 'assets/scenes/main.scene');
  if (fs.existsSync(scenePath)) {
    try {
      const scene = JSON.parse(fs.readFileSync(scenePath, 'utf-8'));
      if (!scene.entities) {
        logWarn('Сцена не содержит entities');
        warnings++;
      } else {
        logSuccess(`Сцена "${scene.name}" — ${scene.entities.length} entities`);
      }
    } catch (e) {
      logError('Ошибка сцены: ' + e.message);
      errors++;
    }
  } else {
    logWarn('Файл сцены не найден: ' + project.scene);
    warnings++;
  }

  // Проверка ассетов
  logStep(4, 4, 'Ассеты...');
  const assetDir = path.join(projectDir, 'assets');
  let assetCount = 0;
  function countAssets(dir) {
    if (!fs.existsSync(dir)) return;
    fs.readdirSync(dir).forEach(f => {
      const fp = path.join(dir, f);
      if (fs.statSync(fp).isDirectory()) countAssets(fp);
      else assetCount++;
    });
  }
  countAssets(assetDir);
  logSuccess(`${assetCount} ассетов найдено`);

  // Итог
  log('');
  if (errors > 0) {
    log(c.red(`  ✗ ${errors} ошибок, ${warnings} предупреждений`));
    process.exit(1);
  } else {
    log(c.green(`  ✓ Проект валиден! ${warnings} предупреждений`));
  }
  log('');
}

// ============================================================
//  dviglo package — Упаковка ресурсов
// ============================================================
function cmdPackage() {
  const projectDir = findProjectRoot();
  if (!projectDir) {
    logError('Не найден project.dviglo');
    process.exit(1);
  }

  const project = loadProject(projectDir);
  log(c.bold(`\n🔥 Dviglo — Упаковка ресурсов "${project.name}"\n`));

  const GameBuilder = require(path.join(ENGINE_ROOT, 'build/game-pipeline/GameBuilder.js'));
  const builder = new GameBuilder(project, projectDir, ENGINE_ROOT);
  builder.packageAssets();
}

// ============================================================
//  Главная
// ============================================================
log(c.bold('\n  🔥 Dviglo CLI v0.1.0\n'));

switch (command) {
  case 'new': cmdNew(); break;
  case 'build': cmdBuild(); break;
  case 'run': cmdRun(); break;
  case 'validate': cmdValidate(); break;
  case 'package': cmdPackage(); break;
  case undefined:
  case 'help':
  case '--help':
  case '-h':
    log(c.bold('  Команды:'));
    log(`  ${c.cyan('dviglo new <name>')}           Создать новый проект`);
    log(`  ${c.cyan('dviglo run')}                  Запустить в редакторе`);
    log(`  ${c.cyan('dviglo build')}                Сборка игры`);
    log(`  ${c.cyan('dviglo build --target <plat>')} Сборка для платформы`);
    log(`  ${c.cyan('dviglo build --all')}          Сборка для всех платформ`);
    log(`  ${c.cyan('dviglo validate')}             Проверить проект`);
    log(`  ${c.cyan('dviglo package')}              Упаковать ресурсы`);
    log('');
    log(c.bold('  Платформы:'));
    log(`  ${c.dim('pc:')}      windows, linux, macos`);
    log(`  ${c.dim('web:')}     web`);
    log(`  ${c.dim('mobile:')}  android, ios`);
    log(`  ${c.dim('sony:')}    ps5, ps4, ps3, psvita`);
    log(`  ${c.dim('ms:')}      xbox_series, xbox_one, xbox360`);
    log(`  ${c.dim('other:')}   switch, homebrew`);
    log('');
    break;
  default:
    logError(`Неизвестная команда: ${command}`);
    log('  Запустите ' + c.cyan('dviglo help') + ' для списка команд');
    process.exit(1);
}
