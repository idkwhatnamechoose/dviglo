# Dviglo Editor — Native Rust Application

Нативный десктопный редактор на Rust + egui. Без веба, без браузера.

## Требования

- Rust 1.70+ (установить: https://rustup.rs/)
- Для Linux: `libgtk-3-dev`, `libxcb-render0-dev`, `libxcb-shape0-dev`, `libxcb-xfixes0-dev`

## Сборка

```bash
cd rust-editor
cargo build --release
```

## Запуск

```bash
cargo run
```

Или после сборки:

```bash
./target/release/dviglo-editor
```

## Сборка для других платформ

```bash
# Windows (из Windows или cross-compile)
cargo build --release --target x86_64-pc-windows-gnu

# macOS
cargo build --release --target x86_64-apple-darwin

# Linux AppImage
cargo build --release --target x86_64-unknown-linux-gnu
```

## Функции

- ✅ Иерархия объектов (добавление, удаление, выбор)
- ✅ Инспектор свойств (трансформация, компоненты)
- ✅ 3D вьюпорт (сетка, объекты)
- ✅ Консоль (логи)
- ✅ Меню (File, View, Game, Help)
- ✅ Сохранение/загрузка сцен (JSON)

## Структура

```
rust-editor/
├── Cargo.toml          # Зависимости
├── src/
│   ├── main.rs         # Точка входа
│   ├── editor.rs       # Главный редактор
│   ├── scene.rs        # Сцена, объекты, компоненты
│   └── viewport.rs     # 3D вьюпорт
└── README.md
```

## Технологии

- **eframe** — фреймворк для GUI приложений
- **egui** — immediate mode GUI
- **glam** — математика (векторы, матрицы)
- **serde** — сериализация JSON
