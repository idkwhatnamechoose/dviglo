//! Интерпретатор DS Script.
//!
//! `Vm` хранит программу, глобальные переменные и экземпляры сущностей (`entity`).
//! Всё, что нужно от движка (позиции, ввод, время), приходит через трейт `Host`.

use std::cell::RefCell;
use std::collections::HashMap;
use std::rc::Rc;

use dviglo_core::scene::Entity;

use crate::ast::*;
use crate::lexer::DsError;

/// Хэндл сущности движка, упакованный в число (`Entity::to_bits`).
pub type Handle = u64;

/// Всё, что интерпретатор может попросить у движка.
pub trait Host {
    fn log(&mut self, msg: &str);
    fn position(&self, h: Handle) -> [f64; 3];
    fn set_position(&mut self, h: Handle, p: [f64; 3]);
    fn translate(&mut self, h: Handle, d: [f64; 3]);
    fn rotate_degrees(&mut self, h: Handle, d: [f64; 3]);
    fn destroy(&mut self, h: Handle);
    fn tags(&self, h: Handle) -> Vec<String>;
    fn key_down(&self, name: &str) -> bool;
    fn key_pressed(&self, name: &str) -> bool;
    fn mouse_position(&self) -> [f64; 2];
    fn delta_time(&self) -> f64;
    fn total_time(&self) -> f64;
    fn frame_count(&self) -> f64;
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct V3 {
    pub x: f64,
    pub y: f64,
    pub z: f64,
}

#[derive(Debug, Clone, PartialEq)]
pub enum Value {
    Null,
    Bool(bool),
    Num(f64),
    Str(String),
    Array(Rc<RefCell<Vec<Value>>>),
    Vec3(V3),
    Entity(Handle),
    Namespace(&'static str),
}

fn fmt_num(n: f64) -> String {
    if n.fract() == 0.0 && n.abs() < 1e15 {
        format!("{}", n as i64)
    } else {
        format!("{}", n)
    }
}

impl Value {
    pub fn truthy(&self) -> bool {
        match self {
            Value::Null => false,
            Value::Bool(b) => *b,
            Value::Num(n) => *n != 0.0,
            Value::Str(s) => !s.is_empty(),
            _ => true,
        }
    }

    /// Текстовое представление для print и интерполяции строк.
    pub fn display(&self) -> String {
        match self {
            Value::Null => "null".to_string(),
            Value::Bool(b) => b.to_string(),
            Value::Num(n) => fmt_num(*n),
            Value::Str(s) => s.clone(),
            Value::Array(a) => {
                let items: Vec<String> = a.borrow().iter().map(|v| v.display()).collect();
                format!("[{}]", items.join(", "))
            }
            Value::Vec3(v) => format!("({}, {}, {})", fmt_num(v.x), fmt_num(v.y), fmt_num(v.z)),
            Value::Entity(h) => format!("entity#{}", Entity::from_bits(*h).index()),
            Value::Namespace(n) => n.to_string(),
        }
    }
}

fn rt(msg: impl Into<String>) -> DsError {
    DsError::new(0, msg)
}

fn namespace_of(name: &str) -> Option<&'static str> {
    match name {
        "Math" => Some("Math"),
        "Vector3" => Some("Vector3"),
        "input" => Some("input"),
        "time" => Some("time"),
        _ => None,
    }
}

/// Экземпляр `entity` в сцене.
pub struct Instance {
    pub class: String,
    pub fields: Rc<RefCell<HashMap<String, Value>>>,
}

struct Frame {
    scopes: Vec<HashMap<String, (Value, bool)>>,
    this: Option<Handle>,
    fields: Option<Rc<RefCell<HashMap<String, Value>>>>,
    class: Option<String>,
}

impl Frame {
    fn new(this: Option<Handle>, fields: Option<Rc<RefCell<HashMap<String, Value>>>>, class: Option<String>) -> Frame {
        Frame { scopes: vec![HashMap::new()], this, fields, class }
    }
}

enum Flow {
    Normal,
    Return(Value),
    Break,
    Continue,
}

const MAX_DEPTH: usize = 200;

pub struct Vm {
    program: Rc<Program>,
    globals: HashMap<String, (Value, bool)>,
    instances: HashMap<Handle, Instance>,
    frames: Vec<Frame>,
    rng: u64,
    depth: usize,
}

impl Vm {
    /// Создаёт виртуальную машину и вычисляет глобальные переменные.
    pub fn new(program: Program, host: &mut dyn Host) -> Result<Vm, DsError> {
        let mut vm = Vm {
            program: Rc::new(program),
            globals: HashMap::new(),
            instances: HashMap::new(),
            frames: Vec::new(),
            rng: 0x9E37_79B9_7F4A_7C15,
            depth: 0,
        };
        let globals = vm.program.globals.clone();
        for g in &globals {
            let v = vm.eval_opt(g.init.as_ref(), host)?;
            vm.globals.insert(g.name.clone(), (v, g.is_const));
        }
        Ok(vm)
    }

    pub fn class_names(&self) -> Vec<String> {
        self.program.entities.iter().map(|e| e.name.clone()).collect()
    }

    pub fn instance_handles(&self) -> Vec<Handle> {
        let mut v: Vec<Handle> = self.instances.keys().copied().collect();
        v.sort();
        v
    }

    pub fn is_instance(&self, h: Handle) -> bool {
        self.instances.contains_key(&h)
    }

    pub fn remove_instance(&mut self, h: Handle) {
        self.instances.remove(&h);
    }

    /// Создаёт экземпляр класса `class` для сущности `handle` и выполняет инициализацию полей.
    pub fn instantiate(&mut self, host: &mut dyn Host, class: &str, handle: Handle) -> Result<(), DsError> {
        let program = Rc::clone(&self.program);
        let chain = program.class_chain(class);
        if chain.is_empty() {
            return Err(rt(format!("неизвестный класс '{}'", class)));
        }
        let fields = Rc::new(RefCell::new(HashMap::new()));
        self.frames.push(Frame::new(Some(handle), Some(Rc::clone(&fields)), Some(class.to_string())));
        let mut result = Ok(());
        'outer: for def in chain.iter().rev() {
            for f in &def.fields {
                match self.eval_opt(f.init.as_ref(), host) {
                    Ok(v) => {
                        fields.borrow_mut().insert(f.name.clone(), v);
                    }
                    Err(e) => {
                        result = Err(e);
                        break 'outer;
                    }
                }
            }
        }
        self.frames.pop();
        result?;
        self.instances.insert(handle, Instance { class: class.to_string(), fields });
        Ok(())
    }

    /// Вызывает обработчик события (`start`, `update`, `collision`, ...).
    /// Возвращает `false`, если у класса такого обработчика нет.
    pub fn call_event(
        &mut self,
        host: &mut dyn Host,
        handle: Handle,
        event: &str,
        arg: Option<Value>,
    ) -> Result<bool, DsError> {
        let (class, fields) = match self.instances.get(&handle) {
            Some(inst) => (inst.class.clone(), Rc::clone(&inst.fields)),
            None => return Ok(false),
        };
        let program = Rc::clone(&self.program);
        let handler = program
            .class_chain(&class)
            .into_iter()
            .find_map(|def| def.handlers.iter().find(|h| h.event == event));
        let handler = match handler {
            Some(h) => h,
            None => return Ok(false),
        };
        let mut frame = Frame::new(Some(handle), Some(fields), Some(class));
        if let (Some(param), Some(value)) = (&handler.param, arg) {
            frame.scopes[0].insert(param.clone(), (value, false));
        }
        self.frames.push(frame);
        let r = self.exec_stmts(&handler.body, host);
        self.frames.pop();
        r?;
        Ok(true)
    }

    // ---------- переменные ----------

    fn lookup_var(&self, name: &str) -> Option<Value> {
        if let Some(f) = self.frames.last() {
            for scope in f.scopes.iter().rev() {
                if let Some((v, _)) = scope.get(name) {
                    return Some(v.clone());
                }
            }
            if let Some(fields) = &f.fields {
                if let Some(v) = fields.borrow().get(name) {
                    return Some(v.clone());
                }
            }
        }
        self.globals.get(name).map(|(v, _)| v.clone())
    }

    fn lookup_value(&self, name: &str) -> Result<Value, DsError> {
        if let Some(v) = self.lookup_var(name) {
            return Ok(v);
        }
        if let Some(ns) = namespace_of(name) {
            return Ok(Value::Namespace(ns));
        }
        Err(rt(format!("неизвестная переменная '{}'", name)))
    }

    fn assign_var(&mut self, name: &str, value: Value) -> Result<(), DsError> {
        if let Some(f) = self.frames.last_mut() {
            for scope in f.scopes.iter_mut().rev() {
                if let Some(slot) = scope.get_mut(name) {
                    if slot.1 {
                        return Err(rt(format!("нельзя менять константу '{}'", name)));
                    }
                    slot.0 = value;
                    return Ok(());
                }
            }
            if let Some(fields) = &f.fields {
                let mut map = fields.borrow_mut();
                if let Some(slot) = map.get_mut(name) {
                    *slot = value;
                    return Ok(());
                }
            }
        }
        if let Some(slot) = self.globals.get_mut(name) {
            if slot.1 {
                return Err(rt(format!("нельзя менять константу '{}'", name)));
            }
            slot.0 = value;
            return Ok(());
        }
        Err(rt(format!("неизвестная переменная '{}'", name)))
    }

    fn define(&mut self, name: &str, value: Value, is_const: bool) {
        match self.frames.last_mut() {
            Some(f) => {
                if let Some(scope) = f.scopes.last_mut() {
                    scope.insert(name.to_string(), (value, is_const));
                }
            }
            None => {
                self.globals.insert(name.to_string(), (value, is_const));
            }
        }
    }

    fn push_scope(&mut self) {
        if let Some(f) = self.frames.last_mut() {
            f.scopes.push(HashMap::new());
        }
    }

    fn pop_scope(&mut self) {
        if let Some(f) = self.frames.last_mut() {
            f.scopes.pop();
        }
    }

    fn this_handle(&self) -> Result<Handle, DsError> {
        self.frames
            .last()
            .and_then(|f| f.this)
            .ok_or_else(|| rt("это действие работает только внутри entity"))
    }

    fn next_random(&mut self) -> f64 {
        // xorshift64 — детерминированный генератор
        let mut x = self.rng;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.rng = x;
        (x >> 11) as f64 / (1u64 << 53) as f64
    }

    // ---------- инструкции ----------

    fn exec_stmts(&mut self, stmts: &[Stmt], host: &mut dyn Host) -> Result<Flow, DsError> {
        for s in stmts {
            match self.exec(s, host)? {
                Flow::Normal => {}
                other => return Ok(other),
            }
        }
        Ok(Flow::Normal)
    }

    fn exec_scoped(&mut self, stmts: &[Stmt], host: &mut dyn Host) -> Result<Flow, DsError> {
        self.push_scope();
        let r = self.exec_stmts(stmts, host);
        self.pop_scope();
        r
    }

    fn exec(&mut self, stmt: &Stmt, host: &mut dyn Host) -> Result<Flow, DsError> {
        match stmt {
            Stmt::Var(decl) => {
                let v = self.eval_opt(decl.init.as_ref(), host)?;
                self.define(&decl.name, v, decl.is_const);
                Ok(Flow::Normal)
            }
            Stmt::Assign { target, op, value } => {
                let rhs = self.eval(value, host)?;
                let new_value = match op {
                    AssignOp::Set => rhs,
                    other => {
                        let current = self.eval(target, host)?;
                        let bin = match other {
                            AssignOp::Add => BinOp::Add,
                            AssignOp::Sub => BinOp::Sub,
                            AssignOp::Mul => BinOp::Mul,
                            _ => BinOp::Div,
                        };
                        binary(bin, current, rhs)?
                    }
                };
                self.assign(target, new_value, host)?;
                Ok(Flow::Normal)
            }
            Stmt::Expr(e) => {
                self.eval(e, host)?;
                Ok(Flow::Normal)
            }
            Stmt::If { cond, then_body, else_body } => {
                if self.eval(cond, host)?.truthy() {
                    self.exec_scoped(then_body, host)
                } else {
                    self.exec_scoped(else_body, host)
                }
            }
            Stmt::While { cond, body } => {
                while self.eval(cond, host)?.truthy() {
                    match self.exec_scoped(body, host)? {
                        Flow::Break => break,
                        Flow::Return(v) => return Ok(Flow::Return(v)),
                        Flow::Normal | Flow::Continue => {}
                    }
                }
                Ok(Flow::Normal)
            }
            Stmt::For { init, cond, step, body } => {
                self.push_scope();
                let r = self.exec_for(init.as_deref(), cond.as_ref(), step.as_deref(), body, host);
                self.pop_scope();
                r
            }
            Stmt::ForIn { name, iterable, body } => {
                let source = self.eval(iterable, host)?;
                let items: Vec<Value> = match source {
                    Value::Array(a) => {
                        let copy = a.borrow().clone();
                        copy
                    }
                    Value::Str(s) => s.chars().map(|c| Value::Str(c.to_string())).collect(),
                    other => return Err(rt(format!("for ... in ожидает массив, а не {}", other.display()))),
                };
                for item in items {
                    self.push_scope();
                    self.define(name, item, false);
                    let flow = self.exec_stmts(body, host);
                    self.pop_scope();
                    match flow? {
                        Flow::Break => break,
                        Flow::Return(v) => return Ok(Flow::Return(v)),
                        Flow::Normal | Flow::Continue => {}
                    }
                }
                Ok(Flow::Normal)
            }
            Stmt::Return(e) => {
                let v = match e {
                    Some(e) => self.eval(e, host)?,
                    None => Value::Null,
                };
                Ok(Flow::Return(v))
            }
            Stmt::Break => Ok(Flow::Break),
            Stmt::Continue => Ok(Flow::Continue),
            Stmt::Block(b) => self.exec_scoped(b, host),
        }
    }

    fn exec_for(
        &mut self,
        init: Option<&Stmt>,
        cond: Option<&Expr>,
        step: Option<&Stmt>,
        body: &[Stmt],
        host: &mut dyn Host,
    ) -> Result<Flow, DsError> {
        if let Some(s) = init {
            self.exec(s, host)?;
        }
        loop {
            if let Some(c) = cond {
                if !self.eval(c, host)?.truthy() {
                    break;
                }
            }
            match self.exec_scoped(body, host)? {
                Flow::Break => break,
                Flow::Return(v) => return Ok(Flow::Return(v)),
                Flow::Normal | Flow::Continue => {}
            }
            if let Some(s) = step {
                self.exec(s, host)?;
            }
        }
        Ok(Flow::Normal)
    }

    fn assign(&mut self, target: &Expr, value: Value, host: &mut dyn Host) -> Result<(), DsError> {
        match target {
            Expr::Ident(name) => self.assign_var(name, value),
            Expr::Index(obj, idx) => {
                let o = self.eval(obj, host)?;
                let i = self.eval(idx, host)?;
                match (o, i) {
                    (Value::Array(arr), Value::Num(n)) => {
                        let mut items = arr.borrow_mut();
                        let k = n as usize;
                        if n < 0.0 || k >= items.len() {
                            return Err(rt(format!("индекс {} вне массива", fmt_num(n))));
                        }
                        items[k] = value;
                        Ok(())
                    }
                    _ => Err(rt("присваивать можно только элементам массива по числовому индексу")),
                }
            }
            _ => Err(rt("слева от '=' должно быть имя или элемент массива")),
        }
    }

    // ---------- выражения ----------

    fn eval_opt(&mut self, e: Option<&Expr>, host: &mut dyn Host) -> Result<Value, DsError> {
        match e {
            Some(e) => self.eval(e, host),
            None => Ok(Value::Null),
        }
    }

    fn eval(&mut self, e: &Expr, host: &mut dyn Host) -> Result<Value, DsError> {
        match e {
            Expr::Num(n) => Ok(Value::Num(*n)),
            Expr::Bool(b) => Ok(Value::Bool(*b)),
            Expr::Null => Ok(Value::Null),
            Expr::Str(parts) => {
                let mut s = String::new();
                for p in parts {
                    match p {
                        StrExprPart::Text(t) => s.push_str(t),
                        StrExprPart::Expr(x) => {
                            let v = self.eval(x, host)?;
                            s.push_str(&v.display());
                        }
                    }
                }
                Ok(Value::Str(s))
            }
            Expr::Ident(name) => self.lookup_value(name),
            Expr::Array(items) => {
                let mut v = Vec::with_capacity(items.len());
                for it in items {
                    v.push(self.eval(it, host)?);
                }
                Ok(Value::Array(Rc::new(RefCell::new(v))))
            }
            Expr::Unary(op, x) => {
                let v = self.eval(x, host)?;
                match op {
                    UnOp::Neg => match v {
                        Value::Num(n) => Ok(Value::Num(-n)),
                        Value::Vec3(p) => Ok(Value::Vec3(V3 { x: -p.x, y: -p.y, z: -p.z })),
                        _ => Err(rt("унарный минус применим к числам и Vector3")),
                    },
                    UnOp::Not => Ok(Value::Bool(!v.truthy())),
                }
            }
            Expr::Binary(BinOp::And, a, b) => {
                if !self.eval(a, host)?.truthy() {
                    return Ok(Value::Bool(false));
                }
                Ok(Value::Bool(self.eval(b, host)?.truthy()))
            }
            Expr::Binary(BinOp::Or, a, b) => {
                if self.eval(a, host)?.truthy() {
                    return Ok(Value::Bool(true));
                }
                Ok(Value::Bool(self.eval(b, host)?.truthy()))
            }
            Expr::Binary(op, a, b) => {
                let l = self.eval(a, host)?;
                let r = self.eval(b, host)?;
                binary(*op, l, r)
            }
            Expr::Ternary(c, a, b) => {
                if self.eval(c, host)?.truthy() {
                    self.eval(a, host)
                } else {
                    self.eval(b, host)
                }
            }
            Expr::Member(obj, name) => {
                let o = self.eval(obj, host)?;
                get_member(o, name, host)
            }
            Expr::Index(obj, idx) => {
                let o = self.eval(obj, host)?;
                let i = self.eval(idx, host)?;
                index_get(o, i)
            }
            Expr::Call(callee, args) => self.eval_call(callee, args, host),
        }
    }

    fn find_method(&self, class: &str, name: &str) -> Option<FuncDef> {
        let program = Rc::clone(&self.program);
        program
            .class_chain(class)
            .into_iter()
            .find_map(|def| def.methods.iter().find(|m| m.name == name).cloned())
    }

    fn eval_call(&mut self, callee: &Expr, args: &[Expr], host: &mut dyn Host) -> Result<Value, DsError> {
        match callee {
            Expr::Ident(name) => {
                let mut argv = Vec::with_capacity(args.len());
                for a in args {
                    argv.push(self.eval(a, host)?);
                }
                // 1) метод текущей entity
                let this = self.frames.last().and_then(|f| f.this);
                let class = self.frames.last().and_then(|f| f.class.clone());
                if let (Some(h), Some(class)) = (this, class.clone()) {
                    if let Some(func) = self.find_method(&class, name) {
                        let fields = self.instances.get(&h).map(|i| Rc::clone(&i.fields));
                        return self.call_user(&func, argv, Some((h, fields, class)), host);
                    }
                }
                // 2) глобальная функция
                let program = Rc::clone(&self.program);
                if let Some(func) = program.funcs.iter().find(|f| f.name == *name) {
                    return self.call_user(func, argv, None, host);
                }
                // 3) встроенная функция
                self.call_builtin(name, argv, host)
            }
            Expr::Member(obj, name) => {
                let o = self.eval(obj, host)?;
                let mut argv = Vec::with_capacity(args.len());
                for a in args {
                    argv.push(self.eval(a, host)?);
                }
                match o {
                    Value::Namespace(ns) => self.call_namespace(ns, name, argv, host),
                    Value::Array(arr) => array_method(&arr, name, argv),
                    Value::Str(s) => string_method(&s, name, argv),
                    other => Err(rt(format!("у значения '{}' нет метода '{}'", other.display(), name))),
                }
            }
            _ => Err(rt("такое выражение нельзя вызвать")),
        }
    }

    fn call_user(
        &mut self,
        func: &FuncDef,
        args: Vec<Value>,
        ctx: Option<(Handle, Option<Rc<RefCell<HashMap<String, Value>>>>, String)>,
        host: &mut dyn Host,
    ) -> Result<Value, DsError> {
        if args.len() != func.params.len() {
            return Err(rt(format!(
                "функция '{}' ожидает {} аргументов, передано {}",
                func.name,
                func.params.len(),
                args.len()
            )));
        }
        if self.depth >= MAX_DEPTH {
            return Err(rt("слишком глубокая рекурсия"));
        }
        let mut frame = match ctx {
            Some((h, fields, class)) => Frame::new(Some(h), fields, Some(class)),
            None => Frame::new(None, None, None),
        };
        for (p, a) in func.params.iter().zip(args) {
            frame.scopes[0].insert(p.clone(), (a, false));
        }
        self.frames.push(frame);
        self.depth += 1;
        let r = self.exec_stmts(&func.body, host);
        self.depth -= 1;
        self.frames.pop();
        match r? {
            Flow::Return(v) => Ok(v),
            _ => Ok(Value::Null),
        }
    }

    fn call_builtin(&mut self, name: &str, args: Vec<Value>, host: &mut dyn Host) -> Result<Value, DsError> {
        match name {
            "print" | "log" => {
                let text: Vec<String> = args.iter().map(|v| v.display()).collect();
                host.log(&text.join(" "));
                Ok(Value::Null)
            }
            "str" => Ok(Value::Str(arg(&args, 0)?.display())),
            "num" => {
                let s = arg(&args, 0)?.display();
                Ok(Value::Num(s.trim().parse::<f64>().unwrap_or(0.0)))
            }
            "len" => match arg(&args, 0)? {
                Value::Array(a) => {
                    let n = a.borrow().len();
                    Ok(Value::Num(n as f64))
                }
                Value::Str(s) => Ok(Value::Num(s.chars().count() as f64)),
                _ => Err(rt("len() принимает массив или строку")),
            },
            "move" => {
                let h = self.this_handle()?;
                let d = vec3_args(&args)?;
                host.translate(h, d);
                Ok(Value::Null)
            }
            "rotate" => {
                let h = self.this_handle()?;
                let d = vec3_args(&args)?;
                host.rotate_degrees(h, d);
                Ok(Value::Null)
            }
            "setPosition" => {
                let h = self.this_handle()?;
                let p = vec3_args(&args)?;
                host.set_position(h, p);
                Ok(Value::Null)
            }
            "getPosition" => {
                let h = self.this_handle()?;
                let p = host.position(h);
                Ok(Value::Vec3(V3 { x: p[0], y: p[1], z: p[2] }))
            }
            "destroy" => {
                let h = self.this_handle()?;
                host.destroy(h);
                Ok(Value::Null)
            }
            _ => Err(rt(format!("неизвестная функция '{}'", name))),
        }
    }

    fn call_namespace(
        &mut self,
        ns: &str,
        name: &str,
        args: Vec<Value>,
        host: &mut dyn Host,
    ) -> Result<Value, DsError> {
        match (ns, name) {
            ("Math", "random") => Ok(Value::Num(self.next_random())),
            ("Math", _) => {
                let n = |i: usize| -> Result<f64, DsError> { num(&arg(&args, i)?) };
                let r = match name {
                    "sin" => n(0)?.sin(),
                    "cos" => n(0)?.cos(),
                    "tan" => n(0)?.tan(),
                    "atan2" => n(0)?.atan2(n(1)?),
                    "sqrt" => n(0)?.sqrt(),
                    "abs" => n(0)?.abs(),
                    "floor" => n(0)?.floor(),
                    "ceil" => n(0)?.ceil(),
                    "round" => n(0)?.round(),
                    "pow" => n(0)?.powf(n(1)?),
                    "min" => n(0)?.min(n(1)?),
                    "max" => n(0)?.max(n(1)?),
                    "clamp" => n(0)?.max(n(1)?).min(n(2)?),
                    _ => return Err(rt(format!("Math.{} не существует", name))),
                };
                Ok(Value::Num(r))
            }
            ("Vector3", "create") => {
                let d = vec3_args(&args)?;
                Ok(Value::Vec3(V3 { x: d[0], y: d[1], z: d[2] }))
            }
            ("Vector3", _) => {
                let a = vec_arg(&args, 0)?;
                let r = match name {
                    "length" => return Ok(Value::Num(length(a))),
                    "normalize" => normalize(a),
                    "dot" => return Ok(Value::Num(a.x * vec_arg(&args, 1)?.x + a.y * vec_arg(&args, 1)?.y + a.z * vec_arg(&args, 1)?.z)),
                    "add" => add(a, vec_arg(&args, 1)?),
                    "sub" => sub(a, vec_arg(&args, 1)?),
                    "scale" => scale(a, num(&arg(&args, 1)?)?),
                    _ => return Err(rt(format!("Vector3.{} не существует", name))),
                };
                Ok(Value::Vec3(r))
            }
            ("input", "key") => {
                let k = arg(&args, 0)?.display();
                Ok(Value::Bool(host.key_down(&k)))
            }
            ("input", "keyPressed") => {
                let k = arg(&args, 0)?.display();
                Ok(Value::Bool(host.key_pressed(&k)))
            }
            ("input", "mousePos") => {
                let m = host.mouse_position();
                Ok(Value::Vec3(V3 { x: m[0], y: m[1], z: 0.0 }))
            }
            _ => Err(rt(format!("{}.{} не существует", ns, name))),
        }
    }
}

// ---------- вспомогательные функции ----------

fn arg(args: &[Value], i: usize) -> Result<Value, DsError> {
    args.get(i).cloned().ok_or_else(|| rt("не хватает аргументов"))
}

fn num(v: &Value) -> Result<f64, DsError> {
    match v {
        Value::Num(n) => Ok(*n),
        Value::Bool(b) => Ok(if *b { 1.0 } else { 0.0 }),
        other => Err(rt(format!("ожидалось число, а не '{}'", other.display()))),
    }
}

/// Три числа или один Vector3.
fn vec3_args(args: &[Value]) -> Result<[f64; 3], DsError> {
    if args.len() == 1 {
        if let Value::Vec3(v) = &args[0] {
            return Ok([v.x, v.y, v.z]);
        }
    }
    if args.len() != 3 {
        return Err(rt("нужно три числа (x, y, z)"));
    }
    Ok([num(&args[0])?, num(&args[1])?, num(&args[2])?])
}

fn vec_arg(args: &[Value], i: usize) -> Result<V3, DsError> {
    match arg(args, i)? {
        Value::Vec3(v) => Ok(v),
        other => Err(rt(format!("ожидался Vector3, а не '{}'", other.display()))),
    }
}

fn length(a: V3) -> f64 {
    (a.x * a.x + a.y * a.y + a.z * a.z).sqrt()
}

fn normalize(a: V3) -> V3 {
    let l = length(a);
    if l < 1e-12 {
        V3 { x: 0.0, y: 0.0, z: 0.0 }
    } else {
        V3 { x: a.x / l, y: a.y / l, z: a.z / l }
    }
}

fn add(a: V3, b: V3) -> V3 {
    V3 { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }
}

fn sub(a: V3, b: V3) -> V3 {
    V3 { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }
}

fn scale(a: V3, s: f64) -> V3 {
    V3 { x: a.x * s, y: a.y * s, z: a.z * s }
}

fn binary(op: BinOp, l: Value, r: Value) -> Result<Value, DsError> {
    use Value::*;
    let bad = |op_name: &str| rt(format!("оператор {} не применим к этим значениям", op_name));
    Ok(match op {
        BinOp::Add => match (&l, &r) {
            (Num(a), Num(b)) => Num(a + b),
            (Vec3(a), Vec3(b)) => Vec3(add(*a, *b)),
            (Str(_), _) | (_, Str(_)) => Str(format!("{}{}", l.display(), r.display())),
            _ => return Err(bad("+")),
        },
        BinOp::Sub => match (&l, &r) {
            (Num(a), Num(b)) => Num(a - b),
            (Vec3(a), Vec3(b)) => Vec3(sub(*a, *b)),
            _ => return Err(bad("-")),
        },
        BinOp::Mul => match (&l, &r) {
            (Num(a), Num(b)) => Num(a * b),
            (Vec3(a), Num(b)) => Vec3(scale(*a, *b)),
            (Num(a), Vec3(b)) => Vec3(scale(*b, *a)),
            _ => return Err(bad("*")),
        },
        BinOp::Div => match (&l, &r) {
            (Num(a), Num(b)) => {
                if *b == 0.0 {
                    return Err(rt("деление на ноль"));
                }
                Num(a / b)
            }
            (Vec3(a), Num(b)) => Vec3(scale(*a, 1.0 / b)),
            _ => return Err(bad("/")),
        },
        BinOp::Mod => match (&l, &r) {
            (Num(a), Num(b)) => {
                if *b == 0.0 {
                    return Err(rt("деление на ноль"));
                }
                Num(a % b)
            }
            _ => return Err(bad("%")),
        },
        BinOp::Eq => Bool(l == r),
        BinOp::Ne => Bool(l != r),
        BinOp::Lt | BinOp::Le | BinOp::Gt | BinOp::Ge => {
            let ord = match (&l, &r) {
                (Num(a), Num(b)) => a.partial_cmp(b),
                (Str(a), Str(b)) => Some(a.cmp(b)),
                _ => return Err(bad("сравнения")),
            };
            let ord = match ord {
                Some(o) => o,
                None => return Ok(Bool(false)),
            };
            Bool(match op {
                BinOp::Lt => ord.is_lt(),
                BinOp::Le => ord.is_le(),
                BinOp::Gt => ord.is_gt(),
                _ => ord.is_ge(),
            })
        }
        BinOp::And => Bool(l.truthy() && r.truthy()),
        BinOp::Or => Bool(l.truthy() || r.truthy()),
    })
}

fn get_member(o: Value, name: &str, host: &mut dyn Host) -> Result<Value, DsError> {
    match o {
        Value::Vec3(v) => match name {
            "x" => Ok(Value::Num(v.x)),
            "y" => Ok(Value::Num(v.y)),
            "z" => Ok(Value::Num(v.z)),
            _ => Err(rt(format!("у Vector3 нет поля '{}'", name))),
        },
        Value::Namespace(ns) => match (ns, name) {
            ("time", "deltaTime") => Ok(Value::Num(host.delta_time())),
            ("time", "totalTime") => Ok(Value::Num(host.total_time())),
            ("time", "frameCount") => Ok(Value::Num(host.frame_count())),
            ("Math", "pi") | ("Math", "PI") => Ok(Value::Num(std::f64::consts::PI)),
            _ => Err(rt(format!("{}.{} не существует", ns, name))),
        },
        Value::Entity(h) => match name {
            "tags" => {
                let tags: Vec<Value> = host.tags(h).into_iter().map(Value::Str).collect();
                Ok(Value::Array(Rc::new(RefCell::new(tags))))
            }
            _ => Err(rt(format!("у entity нет поля '{}'", name))),
        },
        Value::Array(a) if name == "length" => {
            let n = a.borrow().len();
            Ok(Value::Num(n as f64))
        }
        Value::Str(s) if name == "length" => Ok(Value::Num(s.chars().count() as f64)),
        other => Err(rt(format!("у значения '{}' нет поля '{}'", other.display(), name))),
    }
}

fn index_get(o: Value, i: Value) -> Result<Value, DsError> {
    match (o, i) {
        (Value::Array(a), Value::Num(n)) => {
            let items = a.borrow();
            if n < 0.0 || n as usize >= items.len() {
                return Err(rt(format!("индекс {} вне массива", fmt_num(n))));
            }
            Ok(items[n as usize].clone())
        }
        (Value::Str(s), Value::Num(n)) => s
            .chars()
            .nth(n as usize)
            .map(|c| Value::Str(c.to_string()))
            .ok_or_else(|| rt(format!("индекс {} вне строки", fmt_num(n)))),
        _ => Err(rt("индексировать можно массивы и строки числом")),
    }
}

fn array_method(arr: &Rc<RefCell<Vec<Value>>>, name: &str, args: Vec<Value>) -> Result<Value, DsError> {
    match name {
        "has" => {
            let x = arg(&args, 0)?;
            Ok(Value::Bool(arr.borrow().iter().any(|v| *v == x)))
        }
        "push" => {
            let x = arg(&args, 0)?;
            arr.borrow_mut().push(x);
            Ok(Value::Null)
        }
        "len" => Ok(Value::Num(arr.borrow().len() as f64)),
        _ => Err(rt(format!("у массива нет метода '{}'", name))),
    }
}

fn string_method(s: &str, name: &str, args: Vec<Value>) -> Result<Value, DsError> {
    match name {
        "len" => Ok(Value::Num(s.chars().count() as f64)),
        "contains" => {
            let sub = arg(&args, 0)?.display();
            Ok(Value::Bool(s.contains(sub.as_str())))
        }
        _ => Err(rt(format!("у строки нет метода '{}'", name))),
    }
}
