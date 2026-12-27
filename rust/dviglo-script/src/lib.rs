//! DS Script — текстовый язык сценариев Dviglo.
//!
//! Конвейер: `lexer` → `parser` → `vm`. Мост к движку — `bridge::ScriptSystem`,
//! который подключается к `dviglo_core::engine::Engine` как обычная система.
//!
//! Описание языка: docs/DS_SCRIPT.md.

pub mod ast;
pub mod bridge;
pub mod lexer;
pub mod parser;
pub mod vm;

pub use bridge::ScriptSystem;
pub use lexer::DsError;
pub use parser::parse;
