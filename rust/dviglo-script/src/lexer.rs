//! Лексер DS Script: превращает исходный текст в список токенов.

use std::fmt;

/// Ошибка с номером строки (для ошибок времени выполнения номер строки равен 0).
#[derive(Debug, Clone, PartialEq)]
pub struct DsError {
    pub line: usize,
    pub message: String,
}

impl DsError {
    pub fn new(line: usize, message: impl Into<String>) -> Self {
        Self { line, message: message.into() }
    }
}

impl fmt::Display for DsError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        if self.line > 0 {
            write!(f, "строка {}: {}", self.line, self.message)
        } else {
            write!(f, "{}", self.message)
        }
    }
}

impl std::error::Error for DsError {}

/// Часть строкового литерала: обычный текст или код внутри `${...}`.
#[derive(Debug, Clone, PartialEq)]
pub enum StrPart {
    Text(String),
    Code(String),
}

#[derive(Debug, Clone, PartialEq)]
pub enum Tok {
    Ident(String),
    Num(f64),
    Str(Vec<StrPart>),
    Sym(&'static str),
    Eof,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Token {
    pub kind: Tok,
    pub line: usize,
}

const SYMS2: [&str; 10] = ["==", "!=", "<=", ">=", "&&", "||", "+=", "-=", "*=", "/="];

fn sym1(c: char) -> Option<&'static str> {
    Some(match c {
        '+' => "+",
        '-' => "-",
        '*' => "*",
        '/' => "/",
        '%' => "%",
        '=' => "=",
        '<' => "<",
        '>' => ">",
        '!' => "!",
        '(' => "(",
        ')' => ")",
        '[' => "[",
        ']' => "]",
        '{' => "{",
        '}' => "}",
        ',' => ",",
        '.' => ".",
        ';' => ";",
        ':' => ":",
        '?' => "?",
        _ => return None,
    })
}

pub fn lex(src: &str) -> Result<Vec<Token>, DsError> {
    let chars: Vec<char> = src.chars().collect();
    let n = chars.len();
    let mut i = 0usize;
    let mut line = 1usize;
    let mut out = Vec::new();

    while i < n {
        let c = chars[i];
        let next = if i + 1 < n { chars[i + 1] } else { '\0' };

        if c == '\n' {
            line += 1;
            i += 1;
            continue;
        }
        if c.is_whitespace() {
            i += 1;
            continue;
        }
        // Комментарии
        if c == '/' && next == '/' {
            while i < n && chars[i] != '\n' {
                i += 1;
            }
            continue;
        }
        if c == '/' && next == '*' {
            i += 2;
            loop {
                if i + 1 >= n {
                    return Err(DsError::new(line, "незакрытый комментарий /*"));
                }
                if chars[i] == '*' && chars[i + 1] == '/' {
                    i += 2;
                    break;
                }
                if chars[i] == '\n' {
                    line += 1;
                }
                i += 1;
            }
            continue;
        }
        // Идентификаторы и ключевые слова
        if c.is_ascii_alphabetic() || c == '_' {
            let start = i;
            while i < n && (chars[i].is_ascii_alphanumeric() || chars[i] == '_') {
                i += 1;
            }
            let word: String = chars[start..i].iter().collect();
            out.push(Token { kind: Tok::Ident(word), line });
            continue;
        }
        // Числа: 12, 3.5 (точка только если за ней цифра)
        if c.is_ascii_digit() {
            let start = i;
            while i < n && chars[i].is_ascii_digit() {
                i += 1;
            }
            if i + 1 < n && chars[i] == '.' && chars[i + 1].is_ascii_digit() {
                i += 1;
                while i < n && chars[i].is_ascii_digit() {
                    i += 1;
                }
            }
            let text: String = chars[start..i].iter().collect();
            let value: f64 = text
                .parse()
                .map_err(|_| DsError::new(line, format!("некорректное число '{}'", text)))?;
            out.push(Token { kind: Tok::Num(value), line });
            continue;
        }
        // Строки с интерполяцией
        if c == '"' {
            let start_line = line;
            i += 1;
            let mut parts = Vec::new();
            let mut buf = String::new();
            loop {
                if i >= n {
                    return Err(DsError::new(start_line, "незакрытая строка"));
                }
                let ch = chars[i];
                if ch == '"' {
                    i += 1;
                    break;
                }
                if ch == '\n' {
                    return Err(DsError::new(line, "строка не может содержать перевод строки"));
                }
                if ch == '\\' && i + 1 < n {
                    let esc = chars[i + 1];
                    buf.push(match esc {
                        'n' => '\n',
                        't' => '\t',
                        '"' => '"',
                        '\\' => '\\',
                        '$' => '$',
                        other => other,
                    });
                    i += 2;
                    continue;
                }
                if ch == '$' && i + 1 < n && chars[i + 1] == '{' {
                    if !buf.is_empty() {
                        parts.push(StrPart::Text(std::mem::take(&mut buf)));
                    }
                    i += 2;
                    let mut depth = 1;
                    let mut code = String::new();
                    loop {
                        if i >= n {
                            return Err(DsError::new(start_line, "незакрытая интерполяция ${...}"));
                        }
                        let inner = chars[i];
                        if inner == '{' {
                            depth += 1;
                        } else if inner == '}' {
                            depth -= 1;
                            if depth == 0 {
                                i += 1;
                                break;
                            }
                        }
                        code.push(inner);
                        i += 1;
                    }
                    parts.push(StrPart::Code(code));
                    continue;
                }
                buf.push(ch);
                i += 1;
            }
            if !buf.is_empty() || parts.is_empty() {
                parts.push(StrPart::Text(buf));
            }
            out.push(Token { kind: Tok::Str(parts), line: start_line });
            continue;
        }
        // Двухсимвольные операторы
        let pair: String = [c, next].iter().collect();
        if let Some(sym) = SYMS2.iter().copied().find(|s| *s == pair.as_str()) {
            out.push(Token { kind: Tok::Sym(sym), line });
            i += 2;
            continue;
        }
        // Односимвольные операторы
        if let Some(sym) = sym1(c) {
            out.push(Token { kind: Tok::Sym(sym), line });
            i += 1;
            continue;
        }
        return Err(DsError::new(line, format!("неизвестный символ '{}'", c)));
    }

    out.push(Token { kind: Tok::Eof, line });
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lexes_numbers_idents_and_symbols() {
        let toks = lex("var x = 5.5 + y2 >= 3").unwrap();
        let kinds: Vec<Tok> = toks.into_iter().map(|t| t.kind).collect();
        assert_eq!(
            kinds,
            vec![
                Tok::Ident("var".into()),
                Tok::Ident("x".into()),
                Tok::Sym("="),
                Tok::Num(5.5),
                Tok::Sym("+"),
                Tok::Ident("y2".into()),
                Tok::Sym(">="),
                Tok::Num(3.0),
                Tok::Eof,
            ]
        );
    }

    #[test]
    fn string_interpolation_is_split_into_parts() {
        let toks = lex(r#""HP: ${hp + 1}!""#).unwrap();
        assert_eq!(
            toks[0].kind,
            Tok::Str(vec![
                StrPart::Text("HP: ".into()),
                StrPart::Code("hp + 1".into()),
                StrPart::Text("!".into()),
            ])
        );
    }

    #[test]
    fn comments_are_skipped_and_lines_counted() {
        let toks = lex("// hi\n/* a\nb */ x").unwrap();
        assert_eq!(toks[0].kind, Tok::Ident("x".into()));
        assert_eq!(toks[0].line, 3);
    }

    #[test]
    fn unterminated_string_is_an_error() {
        assert!(lex("\"abc").is_err());
    }
}
