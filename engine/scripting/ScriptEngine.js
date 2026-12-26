/**
 * Dviglo Script Engine v2 — DS Script Language
 *
 * Расширенный синтаксис:
 *
 *   // === Переменные и типы ===
 *   var speed = 5.0
 *   let name = "Player"          // неизменяемая
 *   const MAX_HP = 100           // константа
 *   var items: Array = []
 *   var pos: Vector3 = Vector3(1, 2, 3)
 *
 *   // === Классы и наследование ===
 *   class Enemy extends Entity {
 *     var health = 50
 *     var damage = 10
 *
 *     func init() {
 *       super.init()
 *       print("Enemy created")
 *     }
 *
 *     func takeDamage(amount) {
 *       health -= amount
 *       if health <= 0 { die() }
 *     }
 *   }
 *
 *   class Boss extends Enemy {
 *     var phase = 1
 *     func takeDamage(amount) {
 *       super.takeDamage(amount)
 *       if health < 25 { phase = 2 }
 *     }
 *   }
 *
 *   // === Строковая интерполяция ===
 *   print("Player ${name} has ${health}HP")
 *
 *   // === Лямбды и коллбэки ===
 *   var double = (x) => x * 2
 *   items.forEach((item) => print(item))
 *   timer.after(2.0, () => print("2 seconds passed"))
 *
 *   // === Enum ===
 *   enum Direction { Up, Down, Left, Right }
 *   var dir = Direction.Up
 *
 *   // === Struct ===
 *   struct Point { x, y }
 *   var p = Point(10, 20)
 *
 *   // === Async ===
 *   async func loadLevel(name) {
 *     var data = await loadAsset("levels/" + name)
 *     spawn(data)
 *   }
 *
 *   // === Pattern Matching ===
 *   match weapon {
 *     "sword" => attack_melee()
 *     "bow" => attack_ranged()
 *     _ => print("unknown weapon")
 *   }
 *
 *   // === Модули / Импорт ===
 *   import "utils/math"
 *   import "combat/damage"
 *
 *   // === Try/Catch ===
 *   try {
 *     var data = loadAsset("missing.txt")
 *   } catch (err) {
 *     print("Failed: " + err.message)
 *   }
 *
 *   // === Циклы с range ===
 *   for i in range(0, 10) { ... }
 *   for item in inventory { ... }
 *   for (key, val) in dict { ... }
 *
 *   // === Array/Object методы ===
 *   arr.push(1), arr.pop(), arr.length
 *   arr.map(fn), arr.filter(fn), arr.find(fn)
 *   str.split(","), str.trim(), str.contains("x")
 */

// === TOKEN TYPES ===
const TokenType = {
  // Keywords
  VAR: 'var', LET: 'let', CONST: 'const',
  FUNC: 'func', RETURN: 'return',
  IF: 'if', ELSE: 'else', ELSIF: 'elsif',
  FOR: 'for', WHILE: 'while', DO: 'do',
  BREAK: 'break', CONTINUE: 'continue',
  ENTITY: 'entity', ON: 'on',
  CLASS: 'class', EXTENDS: 'extends', SUPER: 'super', THIS: 'this',
  NEW: 'new', IMPORT: 'import', EXPORT: 'export',
  ENUM: 'enum', STRUCT: 'struct',
  MATCH: 'match',
  ASYNC: 'async', AWAIT: 'await',
  TRY: 'try', CATCH: 'catch', THROW: 'throw',
  IN: 'in', RANGE: 'range',
  TRUE: 'true', FALSE: 'false', NULL: 'null', NIL: 'nil',
  AND: 'and', OR: 'or', NOT: 'not',
  SELF: 'self',
  STATIC: 'static', PRIVATE: 'private', PUBLIC: 'public',
  TYPEOF: 'typeof', INSTANCEOF: 'instanceof',
  YIELD: 'yield',
  // Symbols
  LPAREN: '(', RPAREN: ')',
  LBRACE: '{', RBRACE: '}',
  LBRACKET: '[', RBRACKET: ']',
  COMMA: ',', DOT: '.', COLON: ':',
  SEMICOLON: ';',
  ARROW: '=>', FAT_ARROW: '->',
  ASSIGN: '=', PLUS: '+', MINUS: '-', STAR: '*', SLASH: '/',
  PERCENT: '%', POWER: '**',
  EQ: '==', NEQ: '!=',
  LT: '<', GT: '>', LTE: '<=', GTE: '>=',
  ASSIGN_ADD: '+=', ASSIGN_SUB: '-=', ASSIGN_MUL: '*=', ASSIGN_DIV: '/=',
  ASSIGN_MOD: '%=', ASSIGN_POW: '**=',
  INCREMENT: '++', DECREMENT: '--',
  SPREAD: '...',
  PIPE: '|', AMPERSAND: '&',
  QUESTION: '?',
  AT: '@', HASH: '#',
  DOLLAR: '$',
  TEMPLATE_START: '${',
  // Literals
  NUMBER: 'NUMBER', STRING: 'STRING', IDENTIFIER: 'IDENTIFIER',
  INTERPOLATED_STRING: 'INTERPOLATED_STRING',
  // Special
  NEWLINE: 'NEWLINE', EOF: 'EOF'
};

// === LEXER v2 ===
class Lexer {
  constructor(source) {
    this.source = source;
    this.pos = 0;
    this.line = 1;
    this.col = 1;
    this.tokens = [];
  }

  tokenize() {
    while (this.pos < this.source.length) {
      this._skipWhitespace();
      if (this.pos >= this.source.length) break;

      const ch = this.source[this.pos];

      // Comments
      if (ch === '/' && this.source[this.pos + 1] === '/') {
        while (this.pos < this.source.length && this.source[this.pos] !== '\n') this.pos++;
        continue;
      }
      if (ch === '/' && this.source[this.pos + 1] === '*') {
        this.pos += 2;
        while (this.pos < this.source.length - 1 && !(this.source[this.pos] === '*' && this.source[this.pos+1] === '/')) {
          if (this.source[this.pos] === '\n') { this.line++; this.col = 1; }
          this.pos++;
        }
        this.pos += 2;
        continue;
      }

      // Numbers (including hex, binary)
      if (this._isDigit(ch) || (ch === '.' && this._isDigit(this.source[this.pos + 1]))) {
        this._readNumber();
        continue;
      }

      // Strings
      if (ch === '"' || ch === "'") {
        this._readString(ch);
        continue;
      }

      // Template strings `...${expr}...`
      if (ch === '`') {
        this._readTemplateString();
        continue;
      }

      // Identifiers / keywords
      if (this._isAlpha(ch) || ch === '_' || ch === '@') {
        this._readIdentifier();
        continue;
      }

      // Spread operator
      if (ch === '.' && this.source[this.pos+1] === '.' && this.source[this.pos+2] === '.') {
        this._addToken(TokenType.SPREAD, '...');
        this.pos += 3;
        continue;
      }

      // Arrow / fat arrow
      if (ch === '=' && this.source[this.pos + 1] === '>') {
        this._addToken(TokenType.ARROW, '=>');
        this.pos += 2;
        continue;
      }
      if (ch === '-' && this.source[this.pos + 1] === '>') {
        this._addToken(TokenType.FAT_ARROW, '->');
        this.pos += 2;
        continue;
      }

      // Power operator
      if (ch === '*' && this.source[this.pos + 1] === '*') {
        if (this.source[this.pos + 2] === '=') {
          this._addToken(TokenType.ASSIGN_POW, '**=');
          this.pos += 3;
        } else {
          this._addToken(TokenType.POWER, '**');
          this.pos += 2;
        }
        continue;
      }

      // Two-char operators
      const two = this.source.substr(this.pos, 2);
      const twoCharOps = {
        '==': TokenType.EQ, '!=': TokenType.NEQ,
        '<=': TokenType.LTE, '>=': TokenType.GTE,
        '+=': TokenType.ASSIGN_ADD, '-=': TokenType.ASSIGN_SUB,
        '*=': TokenType.ASSIGN_MUL, '/=': TokenType.ASSIGN_DIV,
        '%=': TokenType.ASSIGN_MOD,
        '++': TokenType.INCREMENT, '--': TokenType.DECREMENT,
        '${': TokenType.TEMPLATE_START
      };
      if (twoCharOps[two]) {
        this._addToken(twoCharOps[two], two);
        this.pos += 2;
        continue;
      }

      // Single char operators
      const singleOps = {
        '(': TokenType.LPAREN, ')': TokenType.RPAREN,
        '{': TokenType.LBRACE, '}': TokenType.RBRACE,
        '[': TokenType.LBRACKET, ']': TokenType.RBRACKET,
        ',': TokenType.COMMA, '.': TokenType.DOT,
        ':': TokenType.COLON, ';': TokenType.SEMICOLON,
        '=': TokenType.ASSIGN, '+': TokenType.PLUS, '-': TokenType.MINUS,
        '*': TokenType.STAR, '/': TokenType.SLASH, '%': TokenType.PERCENT,
        '<': TokenType.LT, '>': TokenType.GT,
        '|': TokenType.PIPE, '&': TokenType.AMPERSAND,
        '?': TokenType.QUESTION, '$': TokenType.DOLLAR,
        '#': TokenType.HASH
      };
      if (singleOps[ch]) {
        this._addToken(singleOps[ch], ch);
        this.pos++;
        continue;
      }

      if (ch === '\n') { this.line++; this.col = 1; this.pos++; continue; }
      this.pos++;
    }

    this._addToken(TokenType.EOF, '');
    return this.tokens;
  }

  _skipWhitespace() {
    while (this.pos < this.source.length) {
      const ch = this.source[this.pos];
      if (ch === ' ' || ch === '\t' || ch === '\r') {
        this.pos++; this.col++;
      } else break;
    }
  }

  _isDigit(ch) { return ch >= '0' && ch <= '9'; }
  _isAlpha(ch) { return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_'; }

  _readNumber() {
    let start = this.pos;
    let hasDot = false;

    // Hex: 0xFF, Binary: 0b1010
    if (this.source[this.pos] === '0' && this.pos + 1 < this.source.length) {
      const next = this.source[this.pos + 1];
      if (next === 'x' || next === 'X') {
        this.pos += 2;
        while (this.pos < this.source.length && /[0-9a-fA-F]/.test(this.source[this.pos])) this.pos++;
        this._addToken(TokenType.NUMBER, parseInt(this.source.substring(start, this.pos), 16));
        return;
      }
      if (next === 'b' || next === 'B') {
        this.pos += 2;
        while (this.pos < this.source.length && (this.source[this.pos] === '0' || this.source[this.pos] === '1')) this.pos++;
        this._addToken(TokenType.NUMBER, parseInt(this.source.substring(start + 2, this.pos), 2));
        return;
      }
    }

    while (this.pos < this.source.length) {
      const ch = this.source[this.pos];
      if (this._isDigit(ch)) this.pos++;
      else if (ch === '.' && !hasDot) { hasDot = true; this.pos++; }
      else if (ch === '_') this.pos++; // 1_000_000
      else break;
    }
    const value = parseFloat(this.source.substring(start, this.pos).replace(/_/g, ''));
    this._addToken(TokenType.NUMBER, value);
  }

  _readString(quote) {
    this.pos++;
    let str = '';
    while (this.pos < this.source.length && this.source[this.pos] !== quote) {
      if (this.source[this.pos] === '\\') {
        this.pos++;
        const esc = this.source[this.pos];
        const escapes = { n: '\n', t: '\t', r: '\r', '\\': '\\', '"': '"', "'": "'", '0': '\0' };
        str += escapes[esc] || esc;
      } else {
        str += this.source[this.pos];
      }
      this.pos++;
    }
    this.pos++;
    this._addToken(TokenType.STRING, str);
  }

  _readTemplateString() {
    this.pos++; // skip `
    let parts = [];
    let current = '';

    while (this.pos < this.source.length && this.source[this.pos] !== '`') {
      if (this.source[this.pos] === '$' && this.source[this.pos + 1] === '{') {
        if (current) parts.push({ type: 'string', value: current });
        current = '';
        this.pos += 2; // skip ${
        let expr = '';
        let depth = 1;
        while (this.pos < this.source.length && depth > 0) {
          if (this.source[this.pos] === '{') depth++;
          if (this.source[this.pos] === '}') depth--;
          if (depth > 0) expr += this.source[this.pos];
          this.pos++;
        }
        parts.push({ type: 'expression', value: expr });
      } else if (this.source[this.pos] === '\\') {
        this.pos++;
        const esc = this.source[this.pos];
        const escapes = { n: '\n', t: '\t', '`': '`', '$': '$' };
        current += escapes[esc] || esc;
        this.pos++;
      } else {
        current += this.source[this.pos];
        this.pos++;
      }
    }
    if (current) parts.push({ type: 'string', value: current });
    this.pos++; // skip closing `

    this._addToken(TokenType.INTERPOLATED_STRING, parts);
  }

  _readIdentifier() {
    let start = this.pos;
    while (this.pos < this.source.length && (this._isAlpha(this.source[this.pos]) || this._isDigit(this.source[this.pos]))) {
      this.pos++;
    }
    const word = this.source.substring(start, this.pos);
    const keywords = {
      'var': TokenType.VAR, 'let': TokenType.LET, 'const': TokenType.CONST,
      'func': TokenType.FUNC, 'return': TokenType.RETURN,
      'if': TokenType.IF, 'else': TokenType.ELSE, 'elsif': TokenType.ELSIF,
      'for': TokenType.FOR, 'while': TokenType.WHILE, 'do': TokenType.DO,
      'break': TokenType.BREAK, 'continue': TokenType.CONTINUE,
      'entity': TokenType.ENTITY, 'on': TokenType.ON,
      'class': TokenType.CLASS, 'extends': TokenType.EXTENDS, 'super': TokenType.SUPER, 'this': TokenType.THIS,
      'new': TokenType.NEW, 'import': TokenType.IMPORT, 'export': TokenType.EXPORT,
      'enum': TokenType.ENUM, 'struct': TokenType.STRUCT,
      'match': TokenType.MATCH,
      'async': TokenType.ASYNC, 'await': TokenType.AWAIT,
      'try': TokenType.TRY, 'catch': TokenType.CATCH, 'throw': TokenType.THROW,
      'in': TokenType.IN, 'range': TokenType.RANGE,
      'true': TokenType.TRUE, 'false': TokenType.FALSE, 'null': TokenType.NULL, 'nil': TokenType.NIL,
      'and': TokenType.AND, 'or': TokenType.OR, 'not': TokenType.NOT,
      'self': TokenType.SELF,
      'static': TokenType.STATIC, 'private': TokenType.PRIVATE, 'public': TokenType.PUBLIC,
      'typeof': TokenType.TYPEOF, 'instanceof': TokenType.INSTANCEOF,
      'yield': TokenType.YIELD
    };
    const type = keywords[word] || TokenType.IDENTIFIER;
    this._addToken(type, word);
  }

  _addToken(type, value) {
    this.tokens.push({ type, value, line: this.line, col: this.col });
    this.col += String(value).length;
  }
}

// === AST NODES ===
class ASTNode {
  constructor(type, props = {}) {
    this.type = type;
    Object.assign(this, props);
  }
}

// === PARSER v2 ===
class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }

  parse() {
    const program = [];
    while (!this._isAtEnd()) {
      const stmt = this._parseStatement();
      if (stmt) program.push(stmt);
    }
    return new ASTNode('Program', { body: program });
  }

  _parseStatement() {
    const token = this._peek();

    if (token.type === TokenType.ENTITY) return this._parseEntity();
    if (token.type === TokenType.CLASS) return this._parseClass();
    if (token.type === TokenType.ENUM) return this._parseEnum();
    if (token.type === TokenType.STRUCT) return this._parseStruct();
    if (token.type === TokenType.VAR || token.type === TokenType.LET) return this._parseVarDecl();
    if (token.type === TokenType.CONST) return this._parseVarDecl(true);
    if (token.type === TokenType.FUNC || token.type === TokenType.ASYNC) return this._parseFuncDecl();
    if (token.type === TokenType.ON) return this._parseEventHandler();
    if (token.type === TokenType.IF) return this._parseIf();
    if (token.type === TokenType.FOR) return this._parseFor();
    if (token.type === TokenType.WHILE) return this._parseWhile();
    if (token.type === TokenType.RETURN) return this._parseReturn();
    if (token.type === TokenType.BREAK) { this._advance(); return new ASTNode('BreakStatement'); }
    if (token.type === TokenType.CONTINUE) { this._advance(); return new ASTNode('ContinueStatement'); }
    if (token.type === TokenType.MATCH) return this._parseMatch();
    if (token.type === TokenType.TRY) return this._parseTryCatch();
    if (token.type === TokenType.THROW) return this._parseThrow();
    if (token.type === TokenType.IMPORT) return this._parseImport();
    if (token.type === TokenType.EXPORT) return this._parseExport();
    if (token.type === TokenType.LBRACE) return this._parseBlock();
    if (token.type === TokenType.SEMICOLON) { this._advance(); return null; }

    return this._parseExpression();
  }

  _parseEntity() {
    this._expect(TokenType.ENTITY);
    const name = this._expect(TokenType.IDENTIFIER).value;
    let parent = null;
    if (this._check(TokenType.EXTENDS)) {
      this._advance();
      parent = this._expect(TokenType.IDENTIFIER).value;
    }
    this._expect(TokenType.LBRACE);
    const body = [];
    while (!this._check(TokenType.RBRACE) && !this._isAtEnd()) {
      const stmt = this._parseStatement();
      if (stmt) body.push(stmt);
    }
    this._expect(TokenType.RBRACE);
    return new ASTNode('EntityDecl', { name, parent, body });
  }

  _parseClass() {
    this._expect(TokenType.CLASS);
    const name = this._expect(TokenType.IDENTIFIER).value;
    let parent = null;
    if (this._check(TokenType.EXTENDS)) {
      this._advance();
      parent = this._expect(TokenType.IDENTIFIER).value;
    }
    this._expect(TokenType.LBRACE);
    const body = [];
    while (!this._check(TokenType.RBRACE) && !this._isAtEnd()) {
      const stmt = this._parseStatement();
      if (stmt) body.push(stmt);
    }
    this._expect(TokenType.RBRACE);
    return new ASTNode('ClassDecl', { name, parent, body });
  }

  _parseEnum() {
    this._expect(TokenType.ENUM);
    const name = this._expect(TokenType.IDENTIFIER).value;
    this._expect(TokenType.LBRACE);
    const values = [];
    while (!this._check(TokenType.RBRACE) && !this._isAtEnd()) {
      values.push(this._expect(TokenType.IDENTIFIER).value);
      if (this._check(TokenType.COMMA)) this._advance();
    }
    this._expect(TokenType.RBRACE);
    return new ASTNode('EnumDecl', { name, values });
  }

  _parseStruct() {
    this._expect(TokenType.STRUCT);
    const name = this._expect(TokenType.IDENTIFIER).value;
    this._expect(TokenType.LPAREN);
    const fields = [];
    while (!this._check(TokenType.RPAREN)) {
      fields.push(this._expect(TokenType.IDENTIFIER).value);
      if (this._check(TokenType.COMMA)) this._advance();
    }
    this._expect(TokenType.RPAREN);
    return new ASTNode('StructDecl', { name, fields });
  }

  _parseVarDecl(isConst = false) {
    this._advance(); // skip var/let/const
    const name = this._expect(TokenType.IDENTIFIER).value;
    let typeAnnotation = null;
    if (this._check(TokenType.COLON)) {
      this._advance();
      typeAnnotation = this._expect(TokenType.IDENTIFIER).value;
    }
    let init = null;
    if (this._check(TokenType.ASSIGN)) {
      this._advance();
      init = this._parseExpression();
    }
    return new ASTNode('VarDecl', { name, init, isConst, typeAnnotation });
  }

  _parseFuncDecl() {
    let isAsync = false;
    if (this._check(TokenType.ASYNC)) {
      isAsync = true;
      this._advance();
    }
    this._expect(TokenType.FUNC);
    const name = this._expect(TokenType.IDENTIFIER).value;
    this._expect(TokenType.LPAREN);
    const params = [];
    while (!this._check(TokenType.RPAREN)) {
      const param = { name: this._expect(TokenType.IDENTIFIER).value, defaultVal: null };
      if (this._check(TokenType.ASSIGN)) {
        this._advance();
        param.defaultVal = this._parseExpression();
      }
      params.push(param);
      if (this._check(TokenType.COMMA)) this._advance();
    }
    this._expect(TokenType.RPAREN);
    let returnType = null;
    if (this._check(TokenType.COLON)) {
      this._advance();
      returnType = this._expect(TokenType.IDENTIFIER).value;
    }
    const body = this._parseBlock();
    return new ASTNode('FuncDecl', { name, params, body, isAsync, returnType });
  }

  _parseEventHandler() {
    this._advance(); // skip on
    const event = this._expect(TokenType.IDENTIFIER).value;
    const params = [];
    if (this._check(TokenType.LPAREN)) {
      this._advance();
      while (!this._check(TokenType.RPAREN)) {
        params.push(this._expect(TokenType.IDENTIFIER).value);
        if (this._check(TokenType.COMMA)) this._advance();
      }
      this._expect(TokenType.RPAREN);
    }
    const body = this._parseBlock();
    return new ASTNode('EventHandler', { event, params, body });
  }

  _parseIf() {
    this._advance(); // skip if
    const condition = this._parseExpression();
    const thenBlock = this._parseBlock();
    let elseBlock = null;
    if (this._check(TokenType.ELSE)) {
      this._advance();
      elseBlock = this._check(TokenType.IF) ? this._parseIf() : this._parseBlock();
    }
    return new ASTNode('IfStatement', { condition, thenBlock, elseBlock });
  }

  _parseFor() {
    this._advance();
    // for x in collection { }
    if (this._check(TokenType.IDENTIFIER)) {
      const varName = this._expect(TokenType.IDENTIFIER).value;
      if (this._check(TokenType.IN)) {
        this._advance();
        const iterable = this._parseExpression();
        const body = this._parseBlock();
        return new ASTNode('ForInStatement', { varName, iterable, body });
      }
    }
    // for (init, cond, update) { }
    this._expect(TokenType.LPAREN);
    const init = this._parseStatement();
    const condition = this._parseExpression();
    if (this._check(TokenType.COMMA) || this._check(TokenType.SEMICOLON)) this._advance();
    const update = this._parseExpression();
    this._expect(TokenType.RPAREN);
    const body = this._parseBlock();
    return new ASTNode('ForStatement', { init, condition, update, body });
  }

  _parseWhile() {
    this._advance();
    const condition = this._parseExpression();
    const body = this._parseBlock();
    return new ASTNode('WhileStatement', { condition, body });
  }

  _parseReturn() {
    this._advance();
    let value = null;
    if (!this._check(TokenType.RBRACE) && !this._isAtEnd()) {
      value = this._parseExpression();
    }
    return new ASTNode('ReturnStatement', { value });
  }

  _parseMatch() {
    this._advance();
    const subject = this._parseExpression();
    this._expect(TokenType.LBRACE);
    const arms = [];
    while (!this._check(TokenType.RBRACE) && !this._isAtEnd()) {
      let pattern;
      if (this._check(TokenType.IDENTIFIER) && this.source_at('_')) {
        this._advance();
        pattern = new ASTNode('WildcardPattern');
      } else {
        pattern = this._parseExpression();
      }
      this._expect(TokenType.FAT_ARROW);
      const body = this._parseExpression();
      arms.push({ pattern, body });
      if (this._check(TokenType.COMMA)) this._advance();
    }
    this._expect(TokenType.RBRACE);
    return new ASTNode('MatchStatement', { subject, arms });
  }

  _parseTryCatch() {
    this._advance();
    const tryBlock = this._parseBlock();
    this._expect(TokenType.CATCH);
    const errParam = this._check(TokenType.LPAREN) ? (() => { this._advance(); const n = this._expect(TokenType.IDENTIFIER).value; this._expect(TokenType.RPAREN); return n; })() : 'err';
    const catchBlock = this._parseBlock();
    return new ASTNode('TryCatchStatement', { tryBlock, errParam, catchBlock });
  }

  _parseThrow() {
    this._advance();
    const value = this._parseExpression();
    return new ASTNode('ThrowStatement', { value });
  }

  _parseImport() {
    this._advance();
    const path = this._expect(TokenType.STRING).value;
    return new ASTNode('ImportStatement', { path });
  }

  _parseExport() {
    this._advance();
    const stmt = this._parseStatement();
    return new ASTNode('ExportStatement', { statement: stmt });
  }

  _parseBlock() {
    this._expect(TokenType.LBRACE);
    const stmts = [];
    while (!this._check(TokenType.RBRACE) && !this._isAtEnd()) {
      const stmt = this._parseStatement();
      if (stmt) stmts.push(stmt);
    }
    this._expect(TokenType.RBRACE);
    return new ASTNode('Block', { stmts });
  }

  _parseExpression() {
    return this._parseAssignment();
  }

  _parseAssignment() {
    let left = this._parseTernary();
    const assignOps = [TokenType.ASSIGN, TokenType.ASSIGN_ADD, TokenType.ASSIGN_SUB, TokenType.ASSIGN_MUL, TokenType.ASSIGN_DIV, TokenType.ASSIGN_MOD, TokenType.ASSIGN_POW];
    if (assignOps.includes(this._peek().type)) {
      const op = this._advance().value;
      const right = this._parseAssignment();
      return new ASTNode('Assignment', { target: left, op, value: right });
    }
    return left;
  }

  _parseTernary() {
    let expr = this._parseOr();
    if (this._check(TokenType.QUESTION)) {
      this._advance();
      const thenExpr = this._parseExpression();
      this._expect(TokenType.COLON);
      const elseExpr = this._parseExpression();
      return new ASTNode('TernaryExpr', { condition: expr, thenExpr, elseExpr });
    }
    return expr;
  }

  _parseOr() {
    let left = this._parseAnd();
    while (this._check(TokenType.OR)) {
      this._advance();
      const right = this._parseAnd();
      left = new ASTNode('BinaryOp', { op: 'or', left, right });
    }
    return left;
  }

  _parseAnd() {
    let left = this._parseEquality();
    while (this._check(TokenType.AND)) {
      this._advance();
      const right = this._parseEquality();
      left = new ASTNode('BinaryOp', { op: 'and', left, right });
    }
    return left;
  }

  _parseEquality() {
    let left = this._parseComparison();
    while (this._check(TokenType.EQ) || this._check(TokenType.NEQ)) {
      const op = this._advance().value;
      const right = this._parseComparison();
      left = new ASTNode('BinaryOp', { op, left, right });
    }
    return left;
  }

  _parseComparison() {
    let left = this._parseAddition();
    const compOps = [TokenType.LT, TokenType.GT, TokenType.LTE, TokenType.GTE, TokenType.INSTANCEOF];
    while (compOps.includes(this._peek().type)) {
      const op = this._advance().value;
      const right = this._parseAddition();
      left = new ASTNode('BinaryOp', { op, left, right });
    }
    return left;
  }

  _parseAddition() {
    let left = this._parseMultiplication();
    while (this._check(TokenType.PLUS) || this._check(TokenType.MINUS)) {
      const op = this._advance().value;
      const right = this._parseMultiplication();
      left = new ASTNode('BinaryOp', { op, left, right });
    }
    return left;
  }

  _parseMultiplication() {
    let left = this._parsePower();
    while (this._check(TokenType.STAR) || this._check(TokenType.SLASH) || this._check(TokenType.PERCENT)) {
      const op = this._advance().value;
      const right = this._parsePower();
      left = new ASTNode('BinaryOp', { op, left, right });
    }
    return left;
  }

  _parsePower() {
    let left = this._parseUnary();
    if (this._check(TokenType.POWER)) {
      this._advance();
      const right = this._parsePower(); // right-associative
      left = new ASTNode('BinaryOp', { op: '**', left, right });
    }
    return left;
  }

  _parseUnary() {
    if (this._check(TokenType.NOT) || this._check(TokenType.MINUS) || this._check(TokenType.TYPEOF)) {
      const op = this._advance().value;
      const operand = this._parseUnary();
      return new ASTNode('UnaryOp', { op, operand });
    }
    if (this._check(TokenType.AWAIT)) {
      this._advance();
      const operand = this._parseUnary();
      return new ASTNode('AwaitExpr', { operand });
    }
    if (this._check(TokenType.INCREMENT) || this._check(TokenType.DECREMENT)) {
      const op = this._advance().value;
      const operand = this._parseUnary();
      return new ASTNode('PrefixUpdate', { op, operand });
    }
    return this._parseLambdaOrCall();
  }

  _parseLambdaOrCall() {
    // Lambda: (x) => expr  or  (x, y) => { block }
    if (this._check(TokenType.LPAREN)) {
      const saved = this.pos;
      try {
        const params = this._tryParseLambdaParams();
        if (params !== null && this._check(TokenType.ARROW)) {
          this._advance(); // skip =>
          let body;
          if (this._check(TokenType.LBRACE)) {
            body = this._parseBlock();
          } else {
            body = this._parseExpression();
          }
          return new ASTNode('LambdaExpr', { params, body });
        }
        this.pos = saved; // backtrack
      } catch (e) {
        this.pos = saved;
      }
    }

    return this._parseCall();
  }

  _tryParseLambdaParams() {
    this._expect(TokenType.LPAREN);
    const params = [];
    while (!this._check(TokenType.RPAREN)) {
      if (!this._check(TokenType.IDENTIFIER)) return null;
      params.push(this._advance().value);
      if (this._check(TokenType.COMMA)) this._advance();
    }
    this._expect(TokenType.RPAREN);
    return params;
  }

  _parseCall() {
    let expr = this._parsePrimary();
    while (true) {
      if (this._check(TokenType.LPAREN)) {
        this._advance();
        const args = [];
        while (!this._check(TokenType.RPAREN)) {
          args.push(this._parseExpression());
          if (this._check(TokenType.COMMA)) this._advance();
        }
        this._expect(TokenType.RPAREN);
        expr = new ASTNode('CallExpr', { callee: expr, args });
      } else if (this._check(TokenType.DOT)) {
        this._advance();
        const prop = this._expect(TokenType.IDENTIFIER).value;
        expr = new ASTNode('MemberExpr', { object: expr, property: prop });
      } else if (this._check(TokenType.LBRACKET)) {
        this._advance();
        const index = this._parseExpression();
        this._expect(TokenType.RBRACKET);
        expr = new ASTNode('IndexExpr', { object: expr, index });
      } else if (this._check(TokenType.INCREMENT) || this._check(TokenType.DECREMENT)) {
        const op = this._advance().value;
        expr = new ASTNode('PostfixUpdate', { op, operand: expr });
      } else if (this._check(TokenType.QUESTION) && this._peekAt(1).type === TokenType.DOT) {
        // Optional chaining: obj?.prop
        this._advance(); // ?
        this._advance(); // .
        const prop = this._expect(TokenType.IDENTIFIER).value;
        expr = new ASTNode('OptionalMember', { object: expr, property: prop });
      } else {
        break;
      }
    }
    return expr;
  }

  _parsePrimary() {
    const token = this._peek();

    if (token.type === TokenType.NUMBER) {
      this._advance();
      return new ASTNode('NumberLiteral', { value: token.value });
    }
    if (token.type === TokenType.STRING) {
      this._advance();
      return new ASTNode('StringLiteral', { value: token.value });
    }
    if (token.type === TokenType.INTERPOLATED_STRING) {
      this._advance();
      return new ASTNode('InterpolatedString', { parts: token.value });
    }
    if (token.type === TokenType.TRUE) { this._advance(); return new ASTNode('BooleanLiteral', { value: true }); }
    if (token.type === TokenType.FALSE) { this._advance(); return new ASTNode('BooleanLiteral', { value: false }); }
    if (token.type === TokenType.NULL || token.type === TokenType.NIL) { this._advance(); return new ASTNode('NullLiteral', { value: null }); }
    if (token.type === TokenType.THIS || token.type === TokenType.SELF) {
      this._advance();
      return new ASTNode('ThisExpr');
    }
    if (token.type === TokenType.SUPER) {
      this._advance();
      return new ASTNode('SuperExpr');
    }
    if (token.type === TokenType.IDENTIFIER) {
      this._advance();
      return new ASTNode('Identifier', { name: token.value });
    }
    if (token.type === TokenType.NEW) {
      this._advance();
      const className = this._expect(TokenType.IDENTIFIER).value;
      this._expect(TokenType.LPAREN);
      const args = [];
      while (!this._check(TokenType.RPAREN)) {
        args.push(this._parseExpression());
        if (this._check(TokenType.COMMA)) this._advance();
      }
      this._expect(TokenType.RPAREN);
      return new ASTNode('NewExpr', { className, args });
    }
    if (token.type === TokenType.LBRACKET) {
      return this._parseArray();
    }
    if (token.type === TokenType.LBRACE) {
      return this._parseObjectLiteral();
    }
    if (token.type === TokenType.LPAREN) {
      this._advance();
      const expr = this._parseExpression();
      this._expect(TokenType.RPAREN);
      return expr;
    }
    if (token.type === TokenType.RANGE) {
      this._advance();
      this._expect(TokenType.LPAREN);
      const start = this._parseExpression();
      this._expect(TokenType.COMMA);
      const end = this._parseExpression();
      let step = null;
      if (this._check(TokenType.COMMA)) {
        this._advance();
        step = this._parseExpression();
      }
      this._expect(TokenType.RPAREN);
      return new ASTNode('RangeExpr', { start, end, step });
    }

    this._advance();
    return new ASTNode('Error', { message: `Unexpected token: ${token.type} (${token.value})` });
  }

  _parseArray() {
    this._advance();
    const elements = [];
    while (!this._check(TokenType.RBRACKET)) {
      if (this._check(TokenType.SPREAD)) {
        this._advance();
        elements.push(new ASTNode('SpreadExpr', { expr: this._parseExpression() }));
      } else {
        elements.push(this._parseExpression());
      }
      if (this._check(TokenType.COMMA)) this._advance();
    }
    this._expect(TokenType.RBRACKET);
    return new ASTNode('ArrayLiteral', { elements });
  }

  _parseObjectLiteral() {
    this._advance();
    const properties = [];
    while (!this._check(TokenType.RBRACE)) {
      const key = this._check(TokenType.STRING) ? this._advance().value : this._expect(TokenType.IDENTIFIER).value;
      let value;
      if (this._check(TokenType.ASSIGN) || this._check(TokenType.COLON)) {
        this._advance();
        value = this._parseExpression();
      } else {
        value = new ASTNode('Identifier', { name: key });
      }
      properties.push({ key, value });
      if (this._check(TokenType.COMMA)) this._advance();
    }
    this._expect(TokenType.RBRACE);
    return new ASTNode('ObjectLiteral', { properties });
  }

  // Helpers
  _peek() { return this.tokens[this.pos] || { type: TokenType.EOF }; }
  _peekAt(offset) { return this.tokens[this.pos + offset] || { type: TokenType.EOF }; }
  _check(type) { return this._peek().type === type; }
  _advance() { return this.tokens[this.pos++]; }
  _expect(type) {
    if (this._check(type)) return this._advance();
    const t = this._peek();
    throw new Error(`Expected ${type} but got ${t.type} (${t.value}) at line ${t.line}:${t.col}`);
  }
  _isAtEnd() { return this._peek().type === TokenType.EOF; }
  source_at(str) {
    return this.tokens[this.pos] && this.tokens[this.pos].value === str;
  }
}

// === INTERPRETER v2 ===
class Interpreter {
  constructor(engine) {
    this.engine = engine;
    this.globals = new Environment();
    this._initBuiltins();
  }

  _initBuiltins() {
    const g = this.globals;

    // Output
    g.set('print', (...args) => console.log('[DS]', ...args));
    g.set('log', (...args) => console.log('[DS]', ...args));
    g.set('warn', (...args) => console.warn('[DS]', ...args));
    g.set('error', (...args) => console.error('[DS]', ...args));
    g.set('debug', (...args) => console.log('[DS Debug]', ...args));

    // String functions
    g.set('str', (v) => String(v));
    g.set('len', (v) => {
      if (typeof v === 'string' || Array.isArray(v)) return v.length;
      if (v && typeof v === 'object') return Object.keys(v).length;
      return 0;
    });

    // Type checking
    g.set('typeof', (v) => typeof v);
    g.set('isnull', (v) => v === null || v === undefined);
    g.set('isnum', (v) => typeof v === 'number');
    g.set('isstr', (v) => typeof v === 'string');
    g.set('isarr', (v) => Array.isArray(v));
    g.set('toint', (v) => parseInt(v) || 0);
    g.set('tofloat', (v) => parseFloat(v) || 0);
    g.set('tostr', (v) => String(v));

    // Math
    g.set('Math', {
      PI: Math.PI, E: Math.E, TAU: Math.PI * 2,
      INF: Infinity, NAN: NaN,
      sin: Math.sin, cos: Math.cos, tan: Math.tan,
      asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2,
      sqrt: Math.sqrt, cbrt: Math.cbrt, pow: Math.pow,
      abs: Math.abs, sign: Math.sign,
      floor: Math.floor, ceil: Math.ceil, round: Math.round, trunc: Math.trunc,
      min: Math.min, max: Math.max,
      random: Math.random,
      clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
      lerp: (a, b, t) => a + (b - a) * t,
      inverseLerp: (a, b, v) => (v - a) / (b - a),
      remap: (v, fromMin, fromMax, toMin, toMax) => toMin + (v - fromMin) / (fromMax - fromMin) * (toMax - toMin),
      deg2rad: (d) => d * Math.PI / 180,
      rad2deg: (r) => r * 180 / Math.PI,
      smoothstep: (edge0, edge1, x) => { const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0))); return t * t * (3 - 2 * t); }
    });

    // Vector3
    g.set('Vector3', {
      create: (x, y, z) => ({ x: x||0, y: y||0, z: z||0, type: 'vec3' }),
      add: (a, b) => ({ x: a.x+b.x, y: a.y+b.y, z: a.z+b.z, type: 'vec3' }),
      sub: (a, b) => ({ x: a.x-b.x, y: a.y-b.y, z: a.z-b.z, type: 'vec3' }),
      mul: (v, s) => ({ x: v.x*s, y: v.y*s, z: v.z*s, type: 'vec3' }),
      div: (v, s) => ({ x: v.x/s, y: v.y/s, z: v.z/s, type: 'vec3' }),
      dot: (a, b) => a.x*b.x + a.y*b.y + a.z*b.z,
      cross: (a, b) => ({ x: a.y*b.z-a.z*b.y, y: a.z*b.x-a.x*b.z, z: a.x*b.y-a.y*b.x, type: 'vec3' }),
      length: (v) => Math.sqrt(v.x*v.x + v.y*v.y + v.z*v.z),
      lengthSq: (v) => v.x*v.x + v.y*v.y + v.z*v.z,
      normalize: (v) => { const l = Math.sqrt(v.x*v.x+v.y*v.y+v.z*v.z); return l > 0 ? { x:v.x/l, y:v.y/l, z:v.z/l, type:'vec3' } : { x:0,y:0,z:0,type:'vec3' }; },
      distance: (a, b) => { const dx=a.x-b.x,dy=a.y-b.y,dz=a.z-b.z; return Math.sqrt(dx*dx+dy*dy+dz*dz); },
      lerp: (a, b, t) => ({ x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t, z:a.z+(b.z-a.z)*t, type:'vec3' }),
      ZERO: { x:0, y:0, z:0, type:'vec3' },
      ONE: { x:1, y:1, z:1, type:'vec3' },
      UP: { x:0, y:1, z:0, type:'vec3' },
      DOWN: { x:0, y:-1, z:0, type:'vec3' },
      FORWARD: { x:0, y:0, z:-1, type:'vec3' },
      BACK: { x:0, y:0, z:1, type:'vec3' },
      RIGHT: { x:1, y:0, z:0, type:'vec3' },
      LEFT: { x:-1, y:0, z:0, type:'vec3' }
    });

    // Vector2
    g.set('Vector2', {
      create: (x, y) => ({ x: x||0, y: y||0, type: 'vec2' }),
      add: (a, b) => ({ x: a.x+b.x, y: a.y+b.y, type: 'vec2' }),
      sub: (a, b) => ({ x: a.x-b.x, y: a.y-b.y, type: 'vec2' }),
      mul: (v, s) => ({ x: v.x*s, y: v.y*s, type: 'vec2' }),
      length: (v) => Math.sqrt(v.x*v.x + v.y*v.y),
      normalize: (v) => { const l = Math.sqrt(v.x*v.x+v.y*v.y); return l > 0 ? {x:v.x/l, y:v.y/l, type:'vec2'} : {x:0,y:0,type:'vec2'}; },
      distance: (a, b) => { const dx=a.x-b.x, dy=a.y-b.y; return Math.sqrt(dx*dx+dy*dy); },
      dot: (a, b) => a.x*b.x + a.y*b.y,
      angle: (a, b) => Math.atan2(b.y-a.y, b.x-a.x),
      ZERO: { x:0, y:0, type:'vec2' }, ONE: { x:1, y:1, type:'vec2' }
    });

    // Color
    g.set('Color', {
      create: (r, g, b, a) => ({ r, g, b, a: a !== undefined ? a : 1, type: 'color' }),
      fromHex: (hex) => { const n = parseInt(hex.replace('#',''), 16); return { r:((n>>16)&255)/255, g:((n>>8)&255)/255, b:(n&255)/255, a:1, type:'color' }; },
      toHex: (c) => '#' + ((1<<24)+(Math.round(c.r*255)<<16)+(Math.round(c.g*255)<<8)+Math.round(c.b*255)).toString(16).slice(1),
      lerp: (a, b, t) => ({ r:a.r+(b.r-a.r)*t, g:a.g+(b.g-a.g)*t, b:a.b+(b.b-a.b)*t, a:a.a+(b.a-a.a)*t, type:'color' }),
      WHITE: {r:1,g:1,b:1,a:1,type:'color'}, BLACK: {r:0,g:0,b:0,a:1,type:'color'},
      RED: {r:1,g:0,b:0,a:1,type:'color'}, GREEN: {r:0,g:1,b:0,a:1,type:'color'},
      BLUE: {r:0,g:0,b:1,a:1,type:'color'}, YELLOW: {r:1,g:1,b:0,a:1,type:'color'},
      CYAN: {r:0,g:1,b:1,a:1,type:'color'}, MAGENTA: {r:1,g:0,b:1,a:1,type:'color'},
      ORANGE: {r:1,g:0.65,b:0,a:1,type:'color'}, PURPLE: {r:0.5,g:0,b:0.5,a:1,type:'color'},
      GRAY: {r:0.5,g:0.5,b:0.5,a:1,type:'color'}
    });

    // Timer utilities
    g.set('timer', {
      after: (seconds, callback) => setTimeout(callback, seconds * 1000),
      every: (seconds, callback) => setInterval(callback, seconds * 1000),
      delay: (seconds) => new Promise(resolve => setTimeout(resolve, seconds * 1000))
    });

    // Random utilities
    g.set('Random', {
      float: (min = 0, max = 1) => min + Math.random() * (max - min),
      int: (min, max) => Math.floor(min + Math.random() * (max - min + 1)),
      bool: (chance = 0.5) => Math.random() < chance,
      pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
      shuffle: (arr) => { const a = [...arr]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; },
      seed: 0,
      seeded: function(s) { this.seed = s; },
      next: function() { this.seed = (this.seed * 9301 + 49297) % 233280; return this.seed / 233280; }
    });
  }

  execute(ast, context = {}) {
    const env = new Environment(this.globals);
    for (const [key, val] of Object.entries(context)) {
      env.set(key, val);
    }
    return this._eval(ast, env);
  }

  _eval(node, env) {
    if (!node) return null;

    switch (node.type) {
      case 'Program': return this._evalProgram(node, env);
      case 'NumberLiteral': return node.value;
      case 'StringLiteral': return node.value;
      case 'BooleanLiteral': return node.value;
      case 'NullLiteral': return null;
      case 'ThisExpr': return env.get('this');
      case 'SuperExpr': return env.get('super');

      case 'InterpolatedString': {
        let result = '';
        for (const part of node.parts) {
          if (part.type === 'string') result += part.value;
          else {
            const lexer = new Lexer(part.value);
            const tokens = lexer.tokenize();
            const parser = new Parser(tokens);
            const expr = parser.parse().body[0];
            result += String(this._eval(expr, env));
          }
        }
        return result;
      }

      case 'ArrayLiteral':
        return node.elements.map(e => {
          if (e.type === 'SpreadExpr') return this._eval(e.expr, env);
          return this._eval(e, env);
        });
      case 'ObjectLiteral': {
        const obj = {};
        node.properties.forEach(p => { obj[p.key] = this._eval(p.value, env); });
        return obj;
      }

      case 'RangeExpr': {
        const start = this._eval(node.start, env);
        const end = this._eval(node.end, env);
        const step = node.step ? this._eval(node.step, env) : (start <= end ? 1 : -1);
        const arr = [];
        if (step > 0) for (let i = start; i < end; i += step) arr.push(i);
        else for (let i = start; i > end; i += step) arr.push(i);
        return arr;
      }

      case 'Identifier':
        return env.get(node.name);

      case 'BinaryOp':
        return this._evalBinaryOp(node, env);
      case 'UnaryOp':
        return this._evalUnaryOp(node, env);
      case 'Assignment':
        return this._evalAssignment(node, env);
      case 'TernaryExpr':
        return this._eval(node.condition, env) ? this._eval(node.thenExpr, env) : this._eval(node.elseExpr, env);

      case 'CallExpr':
        return this._evalCall(node, env);
      case 'NewExpr':
        return this._evalNew(node, env);
      case 'MemberExpr': {
        const obj = this._eval(node.object, env);
        if (obj === null || obj === undefined) return null;
        const val = obj[node.property];
        if (typeof val === 'function') return val.bind(obj);
        return val;
      }
      case 'OptionalMember': {
        const obj = this._eval(node.object, env);
        if (obj === null || obj === undefined) return null;
        return obj[node.property];
      }
      case 'IndexExpr': {
        const obj = this._eval(node.object, env);
        const idx = this._eval(node.index, env);
        return obj ? obj[idx] : null;
      }

      case 'VarDecl': {
        const value = node.init ? this._eval(node.init, env) : null;
        env.set(node.name, value);
        return value;
      }
      case 'FuncDecl': {
        const func = { __isFunc: true, params: node.params, body: node.body, env, isAsync: node.isAsync };
        env.set(node.name, func);
        return func;
      }
      case 'LambdaExpr': {
        return { __isFunc: true, params: node.params.map(p => ({ name: p })), body: node.body, env };
      }

      case 'ClassDecl':
        return this._evalClass(node, env);
      case 'EnumDecl': {
        const enumObj = {};
        node.values.forEach((v, i) => { enumObj[v] = i; });
        env.set(node.name, enumObj);
        return enumObj;
      }
      case 'StructDecl': {
        const structFn = (...args) => {
          const obj = {};
          node.fields.forEach((f, i) => { obj[f] = args[i]; });
          obj.__struct = node.name;
          return obj;
        };
        structFn.__isStruct = true;
        structFn.__fields = node.fields;
        env.set(node.name, structFn);
        return structFn;
      }

      case 'Block':
        return this._evalBlock(node, env);
      case 'IfStatement':
        return this._evalIf(node, env);
      case 'ForStatement':
        return this._evalFor(node, env);
      case 'ForInStatement':
        return this._evalForIn(node, env);
      case 'WhileStatement':
        return this._evalWhile(node, env);
      case 'MatchStatement':
        return this._evalMatch(node, env);
      case 'TryCatchStatement':
        return this._evalTryCatch(node, env);
      case 'ThrowStatement':
        throw this._eval(node.value, env);
      case 'ReturnStatement':
        throw { __return: true, value: node.value ? this._eval(node.value, env) : null };
      case 'BreakStatement':
        throw { __break: true };
      case 'ContinueStatement':
        throw { __continue: true };

      case 'AwaitExpr':
        return this._eval(node.operand, env); // synchronous fallback

      case 'PrefixUpdate': {
        const val = env.get(node.operand.name);
        const newVal = node.op === '++' ? val + 1 : val - 1;
        env.set(node.operand.name, newVal);
        return newVal;
      }
      case 'PostfixUpdate': {
        const val = this._eval(node.operand, env);
        const newVal = node.op === '++' ? val + 1 : val - 1;
        if (node.operand.type === 'Identifier') env.set(node.operand.name, newVal);
        return val;
      }

      case 'EventHandler':
      case 'EntityDecl':
      case 'ImportStatement':
      case 'ExportStatement':
        return null;

      default:
        console.warn('[DS] Unknown node:', node.type);
        return null;
    }
  }

  _evalProgram(node, env) {
    let result = null;
    for (const stmt of node.body) { result = this._eval(stmt, env); }
    return result;
  }

  _evalBlock(node, env) {
    const blockEnv = new Environment(env);
    let result = null;
    for (const stmt of node.stmts) { result = this._eval(stmt, blockEnv); }
    return result;
  }

  _evalBinaryOp(node, env) {
    const left = this._eval(node.left, env);
    const right = this._eval(node.right, env);
    switch (node.op) {
      case '+': return (typeof left === 'string' || typeof right === 'string') ? String(left) + String(right) : left + right;
      case '-': return left - right;
      case '*': return left * right;
      case '/': return right !== 0 ? left / right : NaN;
      case '%': return left % right;
      case '**': return Math.pow(left, right);
      case '==': return left === right;
      case '!=': return left !== right;
      case '<': return left < right;
      case '>': return left > right;
      case '<=': return left <= right;
      case '>=': return left >= right;
      case 'and': return left && right;
      case 'or': return left || right;
      case 'instanceof': return left && left.__class === right;
      default: throw new Error(`Unknown op: ${node.op}`);
    }
  }

  _evalUnaryOp(node, env) {
    const operand = this._eval(node.operand, env);
    switch (node.op) {
      case '-': return -operand;
      case 'not': return !operand;
      case 'typeof': return typeof operand;
      default: throw new Error(`Unknown unary: ${node.op}`);
    }
  }

  _evalAssignment(node, env) {
    const value = this._eval(node.value, env);
    let target = node.target;

    if (target.type === 'Identifier') {
      switch (node.op) {
        case '=': env.set(target.name, value); break;
        case '+=': env.set(target.name, env.get(target.name) + value); break;
        case '-=': env.set(target.name, env.get(target.name) - value); break;
        case '*=': env.set(target.name, env.get(target.name) * value); break;
        case '/=': env.set(target.name, env.get(target.name) / value); break;
        case '%=': env.set(target.name, env.get(target.name) % value); break;
        case '**=': env.set(target.name, Math.pow(env.get(target.name), value)); break;
      }
    } else if (target.type === 'MemberExpr') {
      const obj = this._eval(target.object, env);
      if (node.op === '=') obj[target.property] = value;
      else {
        const cur = obj[target.property];
        switch (node.op) {
          case '+=': obj[target.property] = cur + value; break;
          case '-=': obj[target.property] = cur - value; break;
          case '*=': obj[target.property] = cur * value; break;
          case '/=': obj[target.property] = cur / value; break;
        }
      }
    } else if (target.type === 'IndexExpr') {
      const obj = this._eval(target.object, env);
      const idx = this._eval(target.index, env);
      if (node.op === '=') obj[idx] = value;
      else obj[idx] = obj[idx] + value; // simplified
    }
    return value;
  }

  _evalCall(node, env) {
    const callee = this._eval(node.callee, env);
    const args = node.args.map(a => this._eval(a, env));
    if (typeof callee === 'function') return callee(...args);
    if (callee && callee.__isFunc) {
      const funcEnv = new Environment(callee.env);
      callee.params.forEach((p, i) => {
        const name = typeof p === 'string' ? p : p.name;
        funcEnv.set(name, args[i] !== undefined ? args[i] : (p.defaultVal ? this._eval(p.defaultVal, env) : null));
      });
      try { this._eval(callee.body, funcEnv); }
      catch (e) { if (e.__return) return e.value; throw e; }
      return null;
    }
    throw new Error(`Not callable: ${JSON.stringify(node.callee)}`);
  }

  _evalNew(node, env) {
    const Cls = env.get(node.className);
    const args = node.args.map(a => this._eval(a, env));
    if (typeof Cls === 'function') return new Cls(...args);
    if (Cls && Cls.__isStruct) return Cls(...args);
    if (Cls && Cls.__isClass) {
      const instance = Object.create(Cs.prototype || {});
      instance.__class = Cls;
      const initEnv = new Environment(Cls.env);
      initEnv.set('this', instance);
      if (Cls.init) {
        const initFn = Cls.body.find(s => s.type === 'FuncDecl' && s.name === 'init');
        if (initFn) {
          const fnEnv = new Environment(initFn.env || Cls.env);
          fnEnv.set('this', instance);
          initFn.params.forEach((p, i) => fnEnv.set(p.name || p, args[i]));
          this._eval(initFn.body, fnEnv);
        }
      }
      return instance;
    }
    throw new Error(`Not a constructor: ${node.className}`);
  }

  _evalClass(node, env) {
    const classDef = {
      __isClass: true,
      name: node.name,
      parent: node.parent,
      body: node.body,
      env: env,
      staticMethods: {}
    };

    // Register methods
    for (const stmt of node.body) {
      if (stmt.type === 'FuncDecl') {
        classDef[stmt.name] = { __isFunc: true, params: stmt.params, body: stmt.body, env };
      }
      if (stmt.type === 'VarDecl') {
        classDef[stmt.name] = stmt.init ? this._eval(stmt.init, env) : null;
      }
    }

    env.set(node.name, classDef);
    return classDef;
  }

  _evalIf(node, env) {
    if (this._eval(node.condition, env)) return this._eval(node.thenBlock, env);
    else if (node.elseBlock) return this._eval(node.elseBlock, env);
  }

  _evalFor(node, env) {
    const forEnv = new Environment(env);
    if (node.init) this._eval(node.init, forEnv);
    while (this._eval(node.condition, forEnv)) {
      try { this._eval(node.body, forEnv); }
      catch (e) { if (e.__break) break; if (e.__continue) { this._eval(node.update, forEnv); continue; } throw e; }
      this._eval(node.update, forEnv);
    }
  }

  _evalForIn(node, env) {
    const iterable = this._eval(node.iterable, env);
    const forEnv = new Environment(env);

    if (Array.isArray(iterable)) {
      for (const item of iterable) {
        forEnv.set(node.varName, item);
        try { this._eval(node.body, forEnv); }
        catch (e) { if (e.__break) break; if (e.__continue) continue; throw e; }
      }
    } else if (iterable && typeof iterable === 'object') {
      for (const [key, val] of Object.entries(iterable)) {
        forEnv.set(node.varName, key);
        try { this._eval(node.body, forEnv); }
        catch (e) { if (e.__break) break; if (e.__continue) continue; throw e; }
      }
    }
  }

  _evalWhile(node, env) {
    while (this._eval(node.condition, env)) {
      try { this._eval(node.body, env); }
      catch (e) { if (e.__break) break; if (e.__continue) continue; throw e; }
    }
  }

  _evalMatch(node, env) {
    const subject = this._eval(node.subject, env);
    for (const arm of node.arms) {
      if (arm.pattern.type === 'WildcardPattern') return this._eval(arm.body, env);
      const pattern = this._eval(arm.pattern, env);
      if (subject === pattern) return this._eval(arm.body, env);
    }
    return null;
  }

  _evalTryCatch(node, env) {
    try { return this._eval(node.tryBlock, env); }
    catch (e) {
      const catchEnv = new Environment(env);
      catchEnv.set(node.errParam, { message: e.message || String(e), error: e });
      return this._eval(node.catchBlock, catchEnv);
    }
  }
}

class Environment {
  constructor(parent = null) {
    this._vars = new Map();
    this._parent = parent;
  }
  get(name) {
    if (this._vars.has(name)) return this._vars.get(name);
    if (this._parent) return this._parent.get(name);
    throw new Error(`Undefined: ${name}`);
  }
  set(name, value) { this._vars.set(name, value); }
  has(name) { return this._vars.has(name) || (this._parent && this._parent.has(name)); }
}

// === SCRIPT ENGINE v2 ===
class DvigloScriptEngine {
  constructor(engine) {
    this.engine = engine;
    this.interpreter = new Interpreter(engine);
    this._entities = new Map();
    this._compiledScripts = new Map();
    this._modules = new Map();
  }

  compile(source) {
    if (this._compiledScripts.has(source)) return this._compiledScripts.get(source);
    const lexer = new Lexer(source);
    const tokens = lexer.tokenize();
    const parser = new Parser(tokens);
    const ast = parser.parse();
    this._compiledScripts.set(source, ast);
    return ast;
  }

  createInstance(source, scriptComponent) {
    const ast = this.compile(source);
    const instance = { _vars: {}, _handlers: {}, _scriptComponent: scriptComponent,
      callHandler(name, ...args) { const h = this._handlers[name]; if (h) return h(...args); }
    };

    if (ast.body) {
      for (const node of ast.body) {
        if (node.type === 'VarDecl') {
          instance._vars[node.name] = node.init ? this.interpreter._eval(node.init, this.interpreter.globals) : null;
        }
        if (node.type === 'EventHandler') {
          instance._handlers[node.event] = (...args) => {
            const env = new Environment(this.interpreter.globals);
            for (const [k, v] of Object.entries(instance._vars)) env.set(k, v);
            node.params.forEach((p, i) => env.set(p, args[i]));
            this._setupScriptAPI(env, scriptComponent);
            try { this.interpreter._eval(node.body, env); for (const k of Object.keys(instance._vars)) { if (env._vars.has(k)) instance._vars[k] = env._vars.get(k); } }
            catch (e) { if (e.__return) return e.value; if (!e.__break && !e.__continue) console.error('[DS Error]', e); }
          };
        }
        if (node.type === 'FuncDecl') {
          instance._vars[node.name] = (...args) => {
            const env = new Environment(this.interpreter.globals);
            for (const [k, v] of Object.entries(instance._vars)) { if (typeof v !== 'function') env.set(k, v); }
            node.params.forEach((p, i) => env.set(p.name || p, args[i]));
            try { this.interpreter._eval(node.body, env); } catch (e) { if (e.__return) return e.value; throw e; }
          };
        }
      }
    }
    instance.callHandler('start');
    return instance;
  }

  _setupScriptAPI(env, scriptComponent) {
    const dt = this.engine ? (this.engine.deltaTime || 0.016) : 0.016;
    env.set('move', (x, y, z) => { if (scriptComponent && scriptComponent.entity) scriptComponent.entity.translate(x * dt, y * dt, z * dt); });
    env.set('rotate', (x, y, z) => { if (scriptComponent && scriptComponent.entity) { scriptComponent.entity.rotation.x += x * dt; scriptComponent.entity.rotation.y += y * dt; scriptComponent.entity.rotation.z += z * dt; }});
    env.set('setPosition', (x, y, z) => { if (scriptComponent && scriptComponent.entity) scriptComponent.entity.setPosition(x, y, z); });
    env.set('getPosition', () => (scriptComponent && scriptComponent.entity) ? scriptComponent.entity.getWorldPosition() : { x: 0, y: 0, z: 0 });
    env.set('destroy', () => { if (scriptComponent && scriptComponent.entity && this.engine) this.engine.scene.destroyEntity(scriptComponent.entity.id); });
    env.set('spawn', (name) => this.engine ? this.engine.scene.createEntity(name) : null);
    env.set('input', {
      key: (k) => this.engine ? this.engine.input.isKeyDown(k) : false,
      keyPressed: (k) => this.engine ? this.engine.input.isKeyPressed(k) : false,
      mousePos: () => this.engine ? this.engine.input.getMousePosition() : { x: 0, y: 0 },
      mouseDown: () => this.engine ? this.engine.input.isMouseDown(0) : false,
      axis: (name) => this.engine ? this.engine.input.getAxis(name) : 0
    });
    env.set('time', {
      deltaTime: dt,
      totalTime: this.engine ? this.engine.totalTime : 0,
      frameCount: this.engine ? this.engine.frameCount : 0
    });
  }

  update(dt) { for (const [, inst] of this._entities) inst.callHandler('update', dt); }
  destroy() { this._entities.clear(); this._compiledScripts.clear(); }
}
