//! Синтаксическое дерево DS Script.

use crate::lexer::StrPart;

#[derive(Debug, Clone, PartialEq)]
pub enum Expr {
    Num(f64),
    /// Строка: части текста и выражения интерполяции.
    Str(Vec<StrExprPart>),
    Bool(bool),
    Null,
    Ident(String),
    Array(Vec<Expr>),
    Unary(UnOp, Box<Expr>),
    Binary(BinOp, Box<Expr>, Box<Expr>),
    Ternary(Box<Expr>, Box<Expr>, Box<Expr>),
    Member(Box<Expr>, String),
    Index(Box<Expr>, Box<Expr>),
    Call(Box<Expr>, Vec<Expr>),
}

#[derive(Debug, Clone, PartialEq)]
pub enum StrExprPart {
    Text(String),
    Expr(Expr),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum UnOp {
    Neg,
    Not,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BinOp {
    Add,
    Sub,
    Mul,
    Div,
    Mod,
    Eq,
    Ne,
    Lt,
    Le,
    Gt,
    Ge,
    And,
    Or,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AssignOp {
    Set,
    Add,
    Sub,
    Mul,
    Div,
}

#[derive(Debug, Clone, PartialEq)]
pub struct VarDecl {
    pub name: String,
    pub init: Option<Expr>,
    pub is_const: bool,
}

#[derive(Debug, Clone, PartialEq)]
pub enum Stmt {
    Var(VarDecl),
    Assign { target: Expr, op: AssignOp, value: Expr },
    Expr(Expr),
    If { cond: Expr, then_body: Vec<Stmt>, else_body: Vec<Stmt> },
    While { cond: Expr, body: Vec<Stmt> },
    For { init: Option<Box<Stmt>>, cond: Option<Expr>, step: Option<Box<Stmt>>, body: Vec<Stmt> },
    ForIn { name: String, iterable: Expr, body: Vec<Stmt> },
    Return(Option<Expr>),
    Break,
    Continue,
    Block(Vec<Stmt>),
}

#[derive(Debug, Clone, PartialEq)]
pub struct FuncDef {
    pub name: String,
    pub params: Vec<String>,
    pub body: Vec<Stmt>,
}

/// Обработчик события: `on start { }`, `on update { }`, `on collision(other) { }`.
#[derive(Debug, Clone, PartialEq)]
pub struct Handler {
    pub event: String,
    pub param: Option<String>,
    pub body: Vec<Stmt>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct EntityDef {
    pub name: String,
    pub parent: Option<String>,
    pub fields: Vec<VarDecl>,
    pub methods: Vec<FuncDef>,
    pub handlers: Vec<Handler>,
}

#[derive(Debug, Clone, Default, PartialEq)]
pub struct Program {
    pub globals: Vec<VarDecl>,
    pub funcs: Vec<FuncDef>,
    pub entities: Vec<EntityDef>,
}

impl Program {
    pub fn find_entity(&self, name: &str) -> Option<&EntityDef> {
        self.entities.iter().find(|e| e.name == name)
    }

    /// Цепочка классов от самого класса к базовым (через `extends`).
    pub fn class_chain(&self, name: &str) -> Vec<&EntityDef> {
        let mut chain = Vec::new();
        let mut current = self.find_entity(name);
        while let Some(def) = current {
            if chain.iter().any(|c: &&EntityDef| c.name == def.name) {
                break; // защита от циклического extends
            }
            chain.push(def);
            current = def.parent.as_deref().and_then(|p| self.find_entity(p));
        }
        chain
    }
}

/// Преобразование части строки из лексера в часть AST (выражение разбирается позже).
pub fn text_part(part: &StrPart) -> Option<&str> {
    match part {
        StrPart::Text(t) => Some(t.as_str()),
        StrPart::Code(_) => None,
    }
}
