//! Парсер DS Script: токены → `Program` (AST).
//!
//! Грамматика — см. docs/DS_SCRIPT.md в корне репозитория.

use crate::ast::*;
use crate::lexer::{lex, DsError, StrPart, Tok, Token};

pub fn parse(src: &str) -> Result<Program, DsError> {
    let tokens = lex(src)?;
    Parser { tokens, pos: 0 }.program()
}

/// Разбор выражения из строки (используется для `${...}` внутри строк).
fn parse_expr_text(code: &str, line: usize) -> Result<Expr, DsError> {
    let tokens: Vec<Token> = lex(code)?
        .into_iter()
        .map(|mut t| {
            t.line = line;
            t
        })
        .collect();
    let mut p = Parser { tokens, pos: 0 };
    let expr = p.expr()?;
    if !p.at_eof() {
        return Err(p.error("лишний текст внутри ${...}"));
    }
    Ok(expr)
}

struct Parser {
    tokens: Vec<Token>,
    pos: usize,
}

const KEYWORDS: [&str; 22] = [
    "entity", "extends", "func", "var", "let", "const", "if", "else", "while", "for", "in", "return",
    "break", "continue", "on", "true", "false", "null", "and", "or", "not", "import",
];

impl Parser {
    fn peek(&self) -> &Tok {
        &self.tokens[self.pos].kind
    }

    fn line(&self) -> usize {
        self.tokens[self.pos].line
    }

    fn at_eof(&self) -> bool {
        matches!(self.peek(), Tok::Eof)
    }

    fn advance(&mut self) -> Tok {
        let t = self.tokens[self.pos].kind.clone();
        if self.pos + 1 < self.tokens.len() {
            self.pos += 1;
        }
        t
    }

    fn error(&self, msg: impl Into<String>) -> DsError {
        DsError::new(self.line(), msg)
    }

    fn is_sym(&self, s: &str) -> bool {
        matches!(self.peek(), Tok::Sym(x) if *x == s)
    }

    fn is_kw(&self, s: &str) -> bool {
        matches!(self.peek(), Tok::Ident(x) if x == s)
    }

    fn eat_sym(&mut self, s: &str) -> bool {
        if self.is_sym(s) {
            self.advance();
            true
        } else {
            false
        }
    }

    fn expect_sym(&mut self, s: &str) -> Result<(), DsError> {
        if self.eat_sym(s) {
            Ok(())
        } else {
            Err(self.error(format!("ожидался '{}'", s)))
        }
    }

    fn expect_ident(&mut self) -> Result<String, DsError> {
        match self.peek().clone() {
            Tok::Ident(name) if !KEYWORDS.contains(&name.as_str()) => {
                self.advance();
                Ok(name)
            }
            _ => Err(self.error("ожидалось имя")),
        }
    }

    // ---------- верхний уровень ----------

    fn program(&mut self) -> Result<Program, DsError> {
        let mut prog = Program::default();
        while !self.at_eof() {
            if self.is_kw("entity") {
                prog.entities.push(self.entity()?);
            } else if self.is_kw("func") {
                prog.funcs.push(self.func()?);
            } else if self.is_kw("var") || self.is_kw("let") || self.is_kw("const") {
                prog.globals.push(self.var_decl()?);
                self.eat_sym(";");
            } else if self.is_kw("import") {
                return Err(self.error("import пока не поддерживается"));
            } else if self.eat_sym(";") {
                // пустая инструкция
            } else {
                return Err(self.error("ожидалось 'entity', 'func' или 'var' на верхнем уровне"));
            }
        }
        Ok(prog)
    }

    fn entity(&mut self) -> Result<EntityDef, DsError> {
        self.advance(); // entity
        let name = self.expect_ident()?;
        let parent = if self.is_kw("extends") {
            self.advance();
            Some(self.expect_ident()?)
        } else {
            None
        };
        self.expect_sym("{")?;
        let mut def = EntityDef { name, parent, fields: Vec::new(), methods: Vec::new(), handlers: Vec::new() };
        while !self.eat_sym("}") {
            if self.at_eof() {
                return Err(self.error("не хватает '}' в объявлении entity"));
            }
            if self.is_kw("var") || self.is_kw("let") || self.is_kw("const") {
                def.fields.push(self.var_decl()?);
                self.eat_sym(";");
            } else if self.is_kw("func") {
                def.methods.push(self.func()?);
            } else if self.is_kw("on") {
                self.advance();
                let event = self.expect_ident()?;
                let param = if self.eat_sym("(") {
                    let p = self.expect_ident()?;
                    self.expect_sym(")")?;
                    Some(p)
                } else {
                    None
                };
                let body = self.block()?;
                def.handlers.push(Handler { event, param, body });
            } else if self.eat_sym(";") {
                // пусто
            } else {
                return Err(self.error("в entity ожидались 'var', 'func' или 'on'"));
            }
        }
        Ok(def)
    }

    fn func(&mut self) -> Result<FuncDef, DsError> {
        self.advance(); // func
        let name = self.expect_ident()?;
        self.expect_sym("(")?;
        let mut params = Vec::new();
        if !self.is_sym(")") {
            loop {
                params.push(self.expect_ident()?);
                if !self.eat_sym(",") {
                    break;
                }
            }
        }
        self.expect_sym(")")?;
        let body = self.block()?;
        Ok(FuncDef { name, params, body })
    }

    /// `var name [: Type] [= expr]` — без завершающей точки с запятой.
    fn var_decl(&mut self) -> Result<VarDecl, DsError> {
        let is_const = self.is_kw("const");
        self.advance(); // var / let / const
        let name = self.expect_ident()?;
        if self.eat_sym(":") {
            self.expect_ident()?; // тип игнорируется
        }
        let init = if self.eat_sym("=") { Some(self.expr()?) } else { None };
        Ok(VarDecl { name, init, is_const })
    }

    // ---------- инструкции ----------

    fn block(&mut self) -> Result<Vec<Stmt>, DsError> {
        self.expect_sym("{")?;
        let mut stmts = Vec::new();
        while !self.eat_sym("}") {
            if self.at_eof() {
                return Err(self.error("не хватает '}'"));
            }
            if self.eat_sym(";") {
                continue;
            }
            stmts.push(self.statement()?);
        }
        Ok(stmts)
    }

    fn statement(&mut self) -> Result<Stmt, DsError> {
        let stmt = if self.is_kw("if") {
            return self.if_stmt();
        } else if self.is_kw("while") {
            self.advance();
            let cond = self.expr()?;
            let body = self.block()?;
            return Ok(Stmt::While { cond, body });
        } else if self.is_kw("for") {
            return self.for_stmt();
        } else if self.is_kw("return") {
            self.advance();
            if self.is_sym(";") || self.is_sym("}") {
                Stmt::Return(None)
            } else {
                Stmt::Return(Some(self.expr()?))
            }
        } else if self.is_kw("break") {
            self.advance();
            Stmt::Break
        } else if self.is_kw("continue") {
            self.advance();
            Stmt::Continue
        } else if self.is_sym("{") {
            return Ok(Stmt::Block(self.block()?));
        } else {
            self.simple_stmt()?
        };
        self.eat_sym(";");
        Ok(stmt)
    }

    /// Объявление, присваивание или выражение — без точки с запятой.
    fn simple_stmt(&mut self) -> Result<Stmt, DsError> {
        if self.is_kw("var") || self.is_kw("let") || self.is_kw("const") {
            return Ok(Stmt::Var(self.var_decl()?));
        }
        let expr = self.expr()?;
        let op = match self.peek() {
            Tok::Sym("=") => Some(AssignOp::Set),
            Tok::Sym("+=") => Some(AssignOp::Add),
            Tok::Sym("-=") => Some(AssignOp::Sub),
            Tok::Sym("*=") => Some(AssignOp::Mul),
            Tok::Sym("/=") => Some(AssignOp::Div),
            _ => None,
        };
        match op {
            Some(op) => {
                if !matches!(expr, Expr::Ident(_) | Expr::Member(..) | Expr::Index(..)) {
                    return Err(self.error("слева от '=' должно быть имя, поле или элемент массива"));
                }
                self.advance();
                let value = self.expr()?;
                Ok(Stmt::Assign { target: expr, op, value })
            }
            None => Ok(Stmt::Expr(expr)),
        }
    }

    fn if_stmt(&mut self) -> Result<Stmt, DsError> {
        self.advance(); // if
        let cond = self.expr()?;
        let then_body = self.block()?;
        let else_body = if self.is_kw("else") {
            self.advance();
            if self.is_kw("if") {
                vec![self.if_stmt()?]
            } else {
                self.block()?
            }
        } else {
            Vec::new()
        };
        Ok(Stmt::If { cond, then_body, else_body })
    }

    fn for_stmt(&mut self) -> Result<Stmt, DsError> {
        self.advance(); // for
        // for x in выражение { }
        if let Tok::Ident(name) = self.peek().clone() {
            let is_in = matches!(
                self.tokens.get(self.pos + 1).map(|t| &t.kind),
                Some(Tok::Ident(k)) if k.as_str() == "in"
            );
            if is_in && !KEYWORDS.contains(&name.as_str()) {
                self.advance();
                self.advance(); // in
                let iterable = self.expr()?;
                let body = self.block()?;
                return Ok(Stmt::ForIn { name, iterable, body });
            }
        }
        // for (init; cond; step) { }
        self.expect_sym("(")?;
        let init = if self.is_sym(";") { None } else { Some(Box::new(self.simple_stmt()?)) };
        self.expect_sym(";")?;
        let cond = if self.is_sym(";") { None } else { Some(self.expr()?) };
        self.expect_sym(";")?;
        let step = if self.is_sym(")") { None } else { Some(Box::new(self.simple_stmt()?)) };
        self.expect_sym(")")?;
        let body = self.block()?;
        Ok(Stmt::For { init, cond, step, body })
    }

    // ---------- выражения ----------

    pub(crate) fn expr(&mut self) -> Result<Expr, DsError> {
        let cond = self.or_expr()?;
        if self.eat_sym("?") {
            let a = self.expr()?;
            self.expect_sym(":")?;
            let b = self.expr()?;
            return Ok(Expr::Ternary(Box::new(cond), Box::new(a), Box::new(b)));
        }
        Ok(cond)
    }

    fn or_expr(&mut self) -> Result<Expr, DsError> {
        let mut left = self.and_expr()?;
        while self.is_sym("||") || self.is_kw("or") {
            self.advance();
            let right = self.and_expr()?;
            left = Expr::Binary(BinOp::Or, Box::new(left), Box::new(right));
        }
        Ok(left)
    }

    fn and_expr(&mut self) -> Result<Expr, DsError> {
        let mut left = self.eq_expr()?;
        while self.is_sym("&&") || self.is_kw("and") {
            self.advance();
            let right = self.eq_expr()?;
            left = Expr::Binary(BinOp::And, Box::new(left), Box::new(right));
        }
        Ok(left)
    }

    fn eq_expr(&mut self) -> Result<Expr, DsError> {
        let mut left = self.cmp_expr()?;
        loop {
            let op = if self.is_sym("==") {
                BinOp::Eq
            } else if self.is_sym("!=") {
                BinOp::Ne
            } else {
                break;
            };
            self.advance();
            let right = self.cmp_expr()?;
            left = Expr::Binary(op, Box::new(left), Box::new(right));
        }
        Ok(left)
    }

    fn cmp_expr(&mut self) -> Result<Expr, DsError> {
        let mut left = self.add_expr()?;
        loop {
            let op = if self.is_sym("<") {
                BinOp::Lt
            } else if self.is_sym("<=") {
                BinOp::Le
            } else if self.is_sym(">") {
                BinOp::Gt
            } else if self.is_sym(">=") {
                BinOp::Ge
            } else {
                break;
            };
            self.advance();
            let right = self.add_expr()?;
            left = Expr::Binary(op, Box::new(left), Box::new(right));
        }
        Ok(left)
    }

    fn add_expr(&mut self) -> Result<Expr, DsError> {
        let mut left = self.mul_expr()?;
        loop {
            let op = if self.is_sym("+") {
                BinOp::Add
            } else if self.is_sym("-") {
                BinOp::Sub
            } else {
                break;
            };
            self.advance();
            let right = self.mul_expr()?;
            left = Expr::Binary(op, Box::new(left), Box::new(right));
        }
        Ok(left)
    }

    fn mul_expr(&mut self) -> Result<Expr, DsError> {
        let mut left = self.unary()?;
        loop {
            let op = if self.is_sym("*") {
                BinOp::Mul
            } else if self.is_sym("/") {
                BinOp::Div
            } else if self.is_sym("%") {
                BinOp::Mod
            } else {
                break;
            };
            self.advance();
            let right = self.unary()?;
            left = Expr::Binary(op, Box::new(left), Box::new(right));
        }
        Ok(left)
    }

    fn unary(&mut self) -> Result<Expr, DsError> {
        if self.eat_sym("-") {
            return Ok(Expr::Unary(UnOp::Neg, Box::new(self.unary()?)));
        }
        if self.eat_sym("!") || self.is_kw("not") {
            if self.is_kw("not") {
                self.advance();
            }
            return Ok(Expr::Unary(UnOp::Not, Box::new(self.unary()?)));
        }
        self.postfix()
    }

    fn postfix(&mut self) -> Result<Expr, DsError> {
        let mut e = self.primary()?;
        loop {
            if self.eat_sym("(") {
                let mut args = Vec::new();
                if !self.is_sym(")") {
                    loop {
                        args.push(self.expr()?);
                        if !self.eat_sym(",") {
                            break;
                        }
                    }
                }
                self.expect_sym(")")?;
                e = Expr::Call(Box::new(e), args);
            } else if self.eat_sym(".") {
                let name = match self.advance() {
                    Tok::Ident(n) => n,
                    _ => return Err(self.error("ожидалось имя после '.'")),
                };
                e = Expr::Member(Box::new(e), name);
            } else if self.eat_sym("[") {
                let idx = self.expr()?;
                self.expect_sym("]")?;
                e = Expr::Index(Box::new(e), Box::new(idx));
            } else {
                break;
            }
        }
        Ok(e)
    }

    fn primary(&mut self) -> Result<Expr, DsError> {
        match self.peek().clone() {
            Tok::Num(n) => {
                self.advance();
                Ok(Expr::Num(n))
            }
            Tok::Str(parts) => {
                let line = self.line();
                self.advance();
                let mut out = Vec::new();
                for part in parts {
                    match part {
                        StrPart::Text(t) => out.push(StrExprPart::Text(t)),
                        StrPart::Code(code) => out.push(StrExprPart::Expr(parse_expr_text(&code, line)?)),
                    }
                }
                Ok(Expr::Str(out))
            }
            Tok::Ident(name) => {
                if name == "true" {
                    self.advance();
                    Ok(Expr::Bool(true))
                } else if name == "false" {
                    self.advance();
                    Ok(Expr::Bool(false))
                } else if name == "null" {
                    self.advance();
                    Ok(Expr::Null)
                } else if KEYWORDS.contains(&name.as_str()) {
                    Err(self.error(format!("неожиданное ключевое слово '{}'", name)))
                } else {
                    self.advance();
                    Ok(Expr::Ident(name))
                }
            }
            Tok::Sym("(") => {
                self.advance();
                let e = self.expr()?;
                self.expect_sym(")")?;
                Ok(e)
            }
            Tok::Sym("[") => {
                self.advance();
                let mut items = Vec::new();
                if !self.is_sym("]") {
                    loop {
                        items.push(self.expr()?);
                        if !self.eat_sym(",") {
                            break;
                        }
                    }
                }
                self.expect_sym("]")?;
                Ok(Expr::Array(items))
            }
            _ => Err(self.error("ожидалось выражение")),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_entity_with_fields_and_handlers() {
        let prog = parse(
            "entity Player { var speed = 5.0\n on start { speed += 1 }\n on collision(other) { } }",
        )
        .unwrap();
        let e = &prog.entities[0];
        assert_eq!(e.name, "Player");
        assert_eq!(e.fields.len(), 1);
        assert_eq!(e.handlers.len(), 2);
        assert_eq!(e.handlers[1].param.as_deref(), Some("other"));
    }

    #[test]
    fn operator_precedence_is_standard() {
        let prog = parse("var x = 1 + 2 * 3").unwrap();
        let init = prog.globals[0].init.clone().unwrap();
        match init {
            Expr::Binary(BinOp::Add, _, right) => {
                assert!(matches!(*right, Expr::Binary(BinOp::Mul, _, _)));
            }
            other => panic!("неожиданное дерево: {:?}", other),
        }
    }

    #[test]
    fn c_style_for_and_for_in_parse() {
        parse("func f() { for (var i = 0; i < 3; i += 1) { } for x in [1, 2] { } }").unwrap();
    }

    #[test]
    fn missing_brace_reports_line() {
        let err = parse("entity A {\n var x = 1\n").unwrap_err();
        assert!(err.message.contains("'}'"));
    }

    #[test]
    fn example_scripts_from_repo_parse() {
        for src in [
            include_str!("../../../examples/basic_3d/game.ds"),
            include_str!("../../../examples/basic_2d/platformer.ds"),
            include_str!("../../../examples/my_first_game/src/main.ds"),
        ] {
            if let Err(e) = parse(src) {
                panic!("пример не парсится: {}", e);
            }
        }
    }
}
