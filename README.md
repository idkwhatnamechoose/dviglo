# 🔥 Dviglo Game Engine

**Кроссплатформенный игровой движок 2D/3D с визуальным скриптованием**

---

## ✨ Возможности

### Рендеринг
- **3D рендеринг** — WebGL2, PBR материалы, освещение, тени
- **2D рендеринг** — спрайты, тайлмапы, 2D физика
- **Переключение 2D/3D** — в один клик

### Скриптование
- **DS Script** — собственный скриптовый язык с простым синтаксисом
- **Blueprint** — визуальное нодовое программирование (как Unreal Engine)
- Оба режима полностью интегрированы

### Платформы
| Платформа | Статус | Формат |
|-----------|--------|--------|
| 🪟 Windows | ✅ | .exe |
| 🐧 Linux | ✅ | ELF |
| 🍎 macOS | ✅ | .app |
| 🌍 Web | ✅ | HTML5/WebGL |
| 🤖 Android | ✅ | .apk |
| 📱 iOS | ✅ | .ipa |
| 🎮 PlayStation 5 | 🔧 | .pkg |
| 🎮 PlayStation 4 | 🔧 | .pkg |
| 🎮 PlayStation 3 | 🔧 | .self |
| 🎮 PlayStation Vita | 🔧 | .vpk (homebrew) |
| 🎮 Xbox Series X\|S | 🔧 | .xvc |
| 🎮 Xbox One | 🔧 | .appx |
| 🎮 Xbox 360 | 🔧 | .xex |
| 🕹️ Nintendo Switch | 🔧 | .nro (homebrew) |
| 🏠 Homebrew | 🔧 | varies |

### Система Entity-Component (ECS)
- Entity/Component/Scene graph
- Transform, MeshRenderer, SpriteRenderer
- Camera, Light, Rigidbody, Collider
- Script, AudioSource, ParticleSystem

### Физика
- 3D физика с гравитацией
- AABB collision detection
- Raycasting
- Триггеры

### Аудио
- Web Audio API
- 2D и 3D звук
- Мастер-громкость

---

## 🚀 Быстрый старт

### Установка
```bash
npm install
```

### Запуск редактора
```bash
npm start
```

### Сборка для платформы
```bash
# Windows
npm run build:win

# Web
npm run build:web

# PS5
npm run build:ps5

# Switch (homebrew)
npm run build:switch
```

---

## 📝 DS Script — Пример

```ds
entity Player {
  var speed = 5.0
  var health = 100

  on start {
    print("Игрок создан!")
    setPosition(0, 1, 0)
  }

  on update {
    if input.key("KeyW") {
      move(0, 0, -speed)
    }
    if input.key("KeyS") {
      move(0, 0, speed)
    }
    if input.key("KeyA") {
      move(-speed, 0, 0)
    }
    if input.key("KeyD") {
      move(speed, 0, 0)
    }
    if input.key("Space") {
      move(0, 5, 0)
    }
  }

  on collision(other) {
    health -= 10
    if health <= 0 {
      print("Game Over!")
      destroy()
    }
  }
}
```

### Синтаксис DS Script

| Конструкция | Пример |
|------------|--------|
| Переменные | `var speed = 5.0` |
| Функции | `func attack() { ... }` |
| Условия | `if health <= 0 { ... } else { ... }` |
| Циклы | `for (var i = 0, i < 10, i++) { ... }` |
| События | `on start`, `on update`, `on collision(other)` |
| Математика | `Math.sin()`, `Math.random()`, `Math.clamp()` |
| Векторы | `Vector3.create(x,y,z)`, `Vector3.normalize(v)` |
| Ввод | `input.key("KeyW")`, `input.mousePos()` |

---

## 🎨 Blueprint (Визуальное скриптование)

Перетащите ноды на холст и соедините пины:

- **Events** — On Start, On Update, On Collision, On Key Press
- **Flow** — Branch, For Loop, Sequence, Delay
- **Math** — Add, Subtract, Multiply, Random, Compare
- **Transform** — Get/Set Position, Move, Rotate
- **Scene** — Spawn Entity, Destroy Entity
- **Input** — Get Input Axis, Is Key Down
- **Variables** — Get/Set Variable
- **Debug** — Print

---

## 📁 Структура проекта

```
dviglo/
├── engine/              # Ядро движка
│   ├── core/           # Engine, Game Loop
│   ├── renderer/       # 2D/3D рендеринг
│   ├── scripting/      # DS Script + Blueprint
│   ├── physics/        # Физика и коллизии
│   ├── audio/          # Звуковая система
│   ├── input/          # Клавиатура, мышь, геймпад
│   ├── scene/          # ECS, компоненты
│   └── resources/      # Менеджер ресурсов
├── editor/             # Десктопный редактор
│   ├── src/            # Electron main process
│   ├── ui/             # Логика редактора
│   └── styles/         # CSS стили
├── build/              # Система сборки
│   └── pipeline/       # Экспорт на платформы
├── export/             # Шаблоны экспорта
├── examples/           # Примеры
└── docs/               # Документация
```

---

## 🎮 Управление

| Клавиша | Действие |
|---------|---------|
| F5 | Play |
| F6 | Pause |
| Shift+F5 | Stop |
| Q/W/E/R | Select/Move/Rotate/Scale |
| Delete | Удалить выбранный объект |
| Ctrl+N | Новый проект |
| Ctrl+S | Сохранить сцену |
| Ctrl+B | Build & Export |
| F11 | Полный экран |

---

## 🔧 Консольные платформы

Для сборки на консоли необходим:
- **PS5/PS4**: Official Sony SDK + developer license
- **PS3**: Cell SDK (legacy)
- **PS Vita**: VitaSDK (homebrew, свободный)
- **Xbox Series/One**: Microsoft GDK with Xbox Extensions
- **Xbox 360**: XDK 2010 (legacy) + XeLL (homebrew)
- **Switch**: Nintendo SDK или libnx (homebrew через devkitA64)
- **Homebrew**: PSPSDK, KallistiOS (Dreamcast), ctrulib (3DS)

Движок предоставляет полный build pipeline с генерацией CMake, манифестов, и нативных точек входа для каждой платформы.

---

## Лицензия

MIT © Dviglo Team
