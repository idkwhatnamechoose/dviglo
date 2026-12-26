/**
 * Dviglo Script Engine — DS Script language
 *
 * Syntax:
 *   entity Player {
 *     var speed = 5.0
 *     var health = 100
 *
 *     on start {
 *       print("Hello!")
 *     }
 *
 *     on update {
 *       if input.key("W") {
 *         move(0, 0, -speed)
 *       }
 *     }
 *
 *     on collision(other) {
 *       health -= 10
 *       if health <= 0 {
 *         destroy()
 *       }
 *     }
 *   }
 *
 * Features:
 *   - Variables, functions, if/else, for/while loops
 *   - Event handlers (on start, on update, on collision, etc.)
 *   - Built-in API: move, rotate, spawn, destroy, input, audio, etc.
 *   - Math, Vector3, Color helpers
 *   - String interpolation
 */

// === LEXER ===
const TokenType = {
  // Keywords
  VAR: 'var', LET: 'let', CONST: 'const',
  FUNC: 'func', RETURN: 'return',
  IF: 'if', ELSE: 'else',
  FOR: 'for', WHILE: 'while', BREAK: 'break', CONTINUE: 'continue',
  ENTITY: 'entity', ON: 'on',
  TRUE: 'true', FALSE: 'false', NULL: 'null',
  AND: 'and', OR: 'or', NOT: 'not',
  // Symbols
  LPAREN: '(', RPAREN: ')',
  LBRACE: '{', RBRACE: '}',
  LBRACKET: '[', RBRACKET: ']',
  COMMA: ',', DOT: '.', COLON: ':',
  ASSIGN: '=', PLUS: '-', MINUS: '-', STAR: '*', SLASH: '/',
  PERCENT: '%',
  EQ: '==', NEQ: '!=',
  LT: '<', GT: '>', LTE: '<=', GTE: '>=',
  ASSIGN_ADD: '+=', ASSIGN_SUB: '-=', ASSIGN_MUL: '*=', ASSIGN_DIV: '/=',
  INCREMENT: '++', DECREMENT: '--',
  ARROW: '->',
  // Literals
  NUMBER: 'NUMBER', STRING: 'STRING', IDENTIFIER: 'IDENTIFIER',
  // Special
  NEWLINE: 'NEWLINE', EOF: 'EOF'
};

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

      // Numbers
      if (this._isDigit(ch) || (ch === '.' && this._isDigit(this.source[this.pos + 1]))) {
        this._readNumber();
        continue;
      }

      // Strings
      if (ch === '"' || ch === "'") {
        this._readString(ch);
        continue;
      }

      // Identifiers / keywords
      if (this._isAlpha(ch) || ch === '_') {
        this._readIdentifier();
        continue;
      }

      // Two-char operators
      const two = this.source.substr(this.pos, 2);
      const twoCharOps = { '==': TokenType.EQ, '!=': TokenType.NEQ, '<=': TokenType.LTE, '>=': TokenType.GTE, '+=': TokenType.ASSIGN_ADD, '-=': TokenType.ASSIGN_SUB, '*=': TokenType.ASSIGN_MUL, '/=': TokenType.ASSIGN_DIV, '->': TokenType.ARROW, '++': TokenType.INCREMENT, '--': TokenType.DECREMENT };
      if (twoCharOps[two]) {
        this._addToken(twoCharOps[two], two);
        this.pos += 2;
        continue;
      }

      // Single char operators
      const singleOps = { '(': TokenType.LPAREN, ')': TokenType.RPAREN, '{': TokenType.LBRACE, '}': TokenType.RBRACE, '[': TokenType.LBRACKET, ']': TokenType.RBRACKET, ',': TokenType.COMMA, '.': TokenType.DOT, ':': TokenType.COLON, '=': TokenType.ASSIGN, '+': TokenType.PLUS, '-': TokenType.MINUS, '*': TokenType.STAR, '/': TokenType.SLASH, '%': TokenType.PERCENT, '<': TokenType.LT, '>': TokenType.GT };
      if (singleOps[ch]) {
        this._addToken(singleOps[ch], ch);
        this.pos++;
        continue;
      }

      // Newlines (significant for some parsers)
      if (ch === '\n') {
        this.line++;
        this.col = 1;
        this.pos++;
        continue;
      }

      this.pos++;
    }

    this._addToken(TokenType.EOF, '');
    return this.tokens;
  }

  _skipWhitespace() {
    while (this.pos < this.source.length) {
      const ch = this.source[this.pos];
      if (ch === ' ' || ch === '\t' || ch === '\r') {
        this.pos++;
        this.col++;
      } else {
        break;
      }
    }
  }

  _isDigit(ch) { return ch >= '0' && ch <= '9'; }
  _isAlpha(ch) { return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_'; }

  _readNumber() {
    let start = this.pos;
    let hasDot = false;
    while (this.pos < this.source.length) {
      const ch = this.source[this.pos];
      if (this._isDigit(ch)) { this.pos++; }
      else if (ch === '.' && !hasDot) { hasDot = true; this.pos++; }
      else break;
    }
    const value = parseFloat(this.source.substring(start, this.pos));
    this._addToken(TokenType.NUMBER, value);
  }

  _readString(quote) {
    this.pos++; // skip opening quote
    let str = '';
    while (this.pos < this.source.length && this.source[this.pos] !== quote) {
      if (this.source[this.pos] === '\\') {
        this.pos++;
        const esc = this.source[this.pos];
        const escapes = { n: '\n', t: '\t', r: '\r', '\\': '\\', '"': '"', "'": "'" };
        str += escapes[esc] || esc;
      } else {
        str += this.source[this.pos];
      }
      this.pos++;
    }
    this.pos++; // skip closing quote
    this._addToken(TokenType.STRING, str);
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
      'if': TokenType.IF, 'else': TokenType.ELSE,
      'for': TokenType.FOR, 'while': TokenType.WHILE,
      'break': TokenType.BREAK, 'continue': TokenType.CONTINUE,
      'entity': TokenType.ENTITY, 'on': TokenType.ON,
      'true': TokenType.TRUE, 'false': TokenType.FALSE, 'null': TokenType.NULL,
      'and': TokenType.AND, 'or': TokenType.OR, 'not': TokenType.NOT
    };
    const type = keywords[word] || TokenType.IDENTIFIER;
    this._addToken(type, word);
  }

  _addToken(type, value) {
    this.tokens.push({ type, value, line: this.line, col: this.col });
    this.col += String(value).length;
  }
}

// === PARSER ===
class ASTNode {
  constructor(type, props = {}) {
    this.type = type;
    Object.assign(this, props);
  }
}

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
    if (token.type === TokenType.VAR || token.type === TokenType.LET) return this._parseVarDecl();
    if (token.type === TokenType.CONST) return this._parseVarDecl(true);
    if (token.type === TokenType.FUNC) return this._parseFuncDecl();
    if (token.type === TokenType.ON) return this._parseEventHandler();
    if (token.type === TokenType.IF) return this._parseIf();
    if (token.type === TokenType.FOR) return this._parseFor();
    if (token.type === TokenType.WHILE) return this._parseWhile();
    if (token.type === TokenType.RETURN) return this._parseReturn();
    if (token.type === TokenType.LBRACE) return this._parseBlock();

    return this._parseExpression();
  }

  _parseEntity() {
    this._expect(TokenType.ENTITY);
    const name = this._expect(TokenType.IDENTIFIER).value;
    this._expect(TokenType.LBRACE);
    const body = [];
    while (!this._check(TokenType.RBRACE) && !this._isAtEnd()) {
      const stmt = this._parseStatement();
      if (stmt) body.push(stmt);
    }
    this._expect(TokenType.RBRACE);
    return new ASTNode('EntityDecl', { name, body });
  }

  _parseVarDecl(isConst = false) {
    this._advance(); // skip var/let/const
    const name = this._expect(TokenType.IDENTIFIER).value;
    let init = null;
    if (this._check(TokenType.ASSIGN)) {
      this._advance();
      init = this._parseExpression();
    }
    return new ASTNode('VarDecl', { name, init, isConst });
  }

  _parseFuncDecl() {
    this._advance(); // skip func
    const name = this._expect(TokenType.IDENTIFIER).value;
    this._expect(TokenType.LPAREN);
    const params = [];
    while (!this._check(TokenType.RPAREN)) {
      params.push(this._expect(TokenType.IDENTIFIER).value);
      if (this._check(TokenType.COMMA)) this._advance();
    }
    this._expect(TokenType.RPAREN);
    const body = this._parseBlock();
    return new ASTNode('FuncDecl', { name, params, body });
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
    this._expect(TokenType.LPAREN);
    const init = this._parseStatement();
    const condition = this._parseExpression();
    this._expect(TokenType.COMMA) || this._expect(TokenType.COMMA);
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
    let left = this._parseOr();
    const assignOps = [TokenType.ASSIGN, TokenType.ASSIGN_ADD, TokenType.ASSIGN_SUB, TokenType.ASSIGN_MUL, TokenType.ASSIGN_DIV];
    if (assignOps.includes(this._peek().type)) {
      const op = this._advance().value;
      const right = this._parseAssignment();
      return new ASTNode('Assignment', { target: left, op, value: right });
    }
    return left;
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
    let left = this._parseComparison();
    while (this._check(TokenType.AND)) {
      this._advance();
      const right = this._parseComparison();
      left = new ASTNode('BinaryOp', { op: 'and', left, right });
    }
    return left;
  }

  _parseComparison() {
    let left = this._parseAddition();
    const compOps = [TokenType.EQ, TokenType.NEQ, TokenType.LT, TokenType.GT, TokenType.LTE, TokenType.GTE];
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
    let left = this._parseUnary();
    while (this._check(TokenType.STAR) || this._check(TokenType.SLASH) || this._check(TokenType.PERCENT)) {
      const op = this._advance().value;
      const right = this._parseUnary();
      left = new ASTNode('BinaryOp', { op, left, right });
    }
    return left;
  }

  _parseUnary() {
    if (this._check(TokenType.NOT) || this._check(TokenType.MINUS)) {
      const op = this._advance().value;
      const operand = this._parseUnary();
      return new ASTNode('UnaryOp', { op, operand });
    }
    return this._parseCall();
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
    if (token.type === TokenType.TRUE) {
      this._advance();
      return new ASTNode('BooleanLiteral', { value: true });
    }
    if (token.type === TokenType.FALSE) {
      this._advance();
      return new ASTNode('BooleanLiteral', { value: false });
    }
    if (token.type === TokenType.NULL) {
      this._advance();
      return new ASTNode('NullLiteral', { value: null });
    }
    if (token.type === TokenType.IDENTIFIER) {
      this._advance();
      return new ASTNode('Identifier', { name: token.value });
    }
    if (token.type === TokenType.LBRACKET) {
      return this._parseArray();
    }
    if (token.type === TokenType.LPAREN) {
      this._advance();
      const expr = this._parseExpression();
      this._expect(TokenType.RPAREN);
      return expr;
    }
    if (token.type === TokenType.LBRACE) {
      return this._parseObjectLiteral();
    }

    this._advance();
    return new ASTNode('Error', { message: `Unexpected token: ${token.type}` });
  }

  _parseArray() {
    this._advance();
    const elements = [];
    while (!this._check(TokenType.RBRACKET)) {
      elements.push(this._parseExpression());
      if (this._check(TokenType.COMMA)) this._advance();
    }
    this._expect(TokenType.RBRACKET);
    return new ASTNode('ArrayLiteral', { elements });
  }

  _parseObjectLiteral() {
    this._advance();
    const properties = [];
    while (!this._check(TokenType.RBRACE)) {
      const key = this._expect(TokenType.IDENTIFIER).value;
      this._expect(TokenType.ASSIGN);
      const value = this._parseExpression();
      properties.push({ key, value });
      if (this._check(TokenType.COMMA)) this._advance();
    }
    this._expect(TokenType.RBRACE);
    return new ASTNode('ObjectLiteral', { properties });
  }

  // Helpers
  _peek() { return this.tokens[this.pos] || { type: TokenType.EOF }; }
  _check(type) { return this._peek().type === type; }
  _advance() { return this.tokens[this.pos++]; }
  _expect(type) {
    if (this._check(type)) return this._advance();
    const t = this._peek();
    throw new Error(`Expected ${type} but got ${t.type} (${t.value}) at line ${t.line}:${t.col}`);
  }
  _isAtEnd() { return this._peek().type === TokenType.EOF; }
}

// === INTERPRETER (Tree-walking) ===
class Interpreter {
  constructor(engine) {
    this.engine = engine;
    this.globals = new Environment();
    this._initBuiltins();
  }

  _initBuiltins() {
    const g = this.globals;

    // Print
    g.set('print', (...args) => console.log('[DS]', ...args));
    g.set('log', (...args) => console.log('[DS]', ...args));

    // Math
    g.set('Math', {
      PI: Math.PI, E: Math.E,
      sin: Math.sin, cos: Math.cos, tan: Math.tan,
      sqrt: Math.sqrt, pow: Math.pow, abs: Math.abs,
      floor: Math.floor, ceil: Math.ceil, round: Math.round,
      min: Math.min, max: Math.max, random: Math.random,
      clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
      lerp: (a, b, t) => a + (b - a) * t,
      sign: Math.sign
    });

    // Vector3
    g.set('Vector3', {
      create: (x, y, z) => ({ x: x||0, y: y||0, z: z||0 }),
      add: (a, b) => ({ x: a.x+b.x, y: a.y+b.y, z: a.z+b.z }),
      sub: (a, b) => ({ x: a.x-b.x, y: a.y-b.y, z: a.z-b.z }),
      mul: (v, s) => ({ x: v.x*s, y: v.y*s, z: v.z*s }),
      dot: (a, b) => a.x*b.x + a.y*b.y + a.z*b.z,
      cross: (a, b) => ({ x: a.y*b.z-a.z*b.y, y: a.z*b.x-a.x*b.z, z: a.x*b.y-a.y*b.x }),
      length: (v) => Math.sqrt(v.x*v.x + v.y*v.y + v.z*v.z),
      normalize: (v) => {
        const l = Math.sqrt(v.x*v.x + v.y*v.y + v.z*v.z);
        return l > 0 ? { x: v.x/l, y: v.y/l, z: v.z/l } : { x:0, y:0, z:0 };
      },
      distance: (a, b) => {
        const dx = a.x-b.x, dy = a.y-b.y, dz = a.z-b.z;
        return Math.sqrt(dx*dx + dy*dy + dz*dz);
      },
      ZERO: { x: 0, y: 0, z: 0 },
      ONE: { x: 1, y: 1, z: 1 },
      UP: { x: 0, y: 1, z: 0 },
      FORWARD: { x: 0, y: 0, z: -1 }
    });

    // Color
    g.set('Color', {
      create: (r, g, b, a) => ({ r, g, b, a: a !== undefined ? a : 1 }),
      WHITE: { r: 1, g: 1, b: 1, a: 1 },
      BLACK: { r: 0, g: 0, b: 0, a: 1 },
      RED: { r: 1, g: 0, b: 0, a: 1 },
      GREEN: { r: 0, g: 1, b: 0, a: 1 },
      BLUE: { r: 0, g: 0, b: 1, a: 1 },
      YELLOW: { r: 1, g: 1, b: 0, a: 1 },
      lerp: (a, b, t) => ({ r: a.r+(b.r-a.r)*t, g: a.g+(b.g-a.g)*t, b: a.b+(b.b-a.b)*t })
    });

    // String helpers
    g.set('str', (v) => String(v));
    g.set('len', (v) => {
      if (typeof v === 'string') return v.length;
      if (Array.isArray(v)) return v.length;
      return 0;
    });

    // Type checking
    g.set('typeof', (v) => typeof v);
    g.set('isnull', (v) => v === null || v === undefined);
  }

  execute(ast, context = {}) {
    const env = new Environment(this.globals);
    // Set context variables
    for (const [key, val] of Object.entries(context)) {
      env.set(key, val);
    }
    return this._eval(ast, env);
  }

  _eval(node, env) {
    if (!node) return null;

    switch (node.type) {
      case 'Program':
        return this._evalProgram(node, env);
      case 'NumberLiteral': return node.value;
      case 'StringLiteral': return node.value;
      case 'BooleanLiteral': return node.value;
      case 'NullLiteral': return null;
      case 'ArrayLiteral':
        return node.elements.map(e => this._eval(e, env));
      case 'ObjectLiteral': {
        const obj = {};
        node.properties.forEach(p => { obj[p.key] = this._eval(p.value, env); });
        return obj;
      }
      case 'Identifier':
        return env.get(node.name);
      case 'BinaryOp':
        return this._evalBinaryOp(node, env);
      case 'UnaryOp':
        return this._evalUnaryOp(node, env);
      case 'Assignment':
        return this._evalAssignment(node, env);
      case 'CallExpr':
        return this._evalCall(node, env);
      case 'MemberExpr': {
        const obj = this._eval(node.object, env);
        if (obj === null || obj === undefined) return null;
        return obj[node.property];
      }
      case 'IndexExpr': {
        const obj = this._eval(node.object, env);
        const idx = this._eval(node.index, env);
        return obj[idx];
      }
      case 'VarDecl': {
        const value = node.init ? this._eval(node.init, env) : null;
        env.set(node.name, value);
        return value;
      }
      case 'FuncDecl': {
        const func = {
          __isFunc: true,
          params: node.params,
          body: node.body,
          env: env
        };
        env.set(node.name, func);
        return func;
      }
      case 'Block':
        return this._evalBlock(node, env);
      case 'IfStatement':
        return this._evalIf(node, env);
      case 'ForStatement':
        return this._evalFor(node, env);
      case 'WhileStatement':
        return this._evalWhile(node, env);
      case 'ReturnStatement':
        throw { __return: true, value: node.value ? this._eval(node.value, env) : null };
      case 'EventHandler':
      case 'EntityDecl':
        // Handled at a higher level
        return null;
      default:
        console.warn('[DS] Unknown node type:', node.type);
        return null;
    }
  }

  _evalProgram(node, env) {
    let result = null;
    for (const stmt of node.body) {
      result = this._eval(stmt, env);
    }
    return result;
  }

  _evalBlock(node, env) {
    const blockEnv = new Environment(env);
    let result = null;
    for (const stmt of node.stmts) {
      result = this._eval(stmt, blockEnv);
    }
    return result;
  }

  _evalBinaryOp(node, env) {
    const left = this._eval(node.left, env);
    const right = this._eval(node.right, env);
    switch (node.op) {
      case '+': return (typeof left === 'string') ? left + right : left + right;
      case '-': return left - right;
      case '*': return left * right;
      case '/': return left / right;
      case '%': return left % right;
      case '==': return left === right;
      case '!=': return left !== right;
      case '<': return left < right;
      case '>': return left > right;
      case '<=': return left <= right;
      case '>=': return left >= right;
      case 'and': return left && right;
      case 'or': return left || right;
      default: throw new Error(`Unknown operator: ${node.op}`);
    }
  }

  _evalUnaryOp(node, env) {
    const operand = this._eval(node.operand, env);
    switch (node.op) {
      case '-': return -operand;
      case 'not': return !operand;
      default: throw new Error(`Unknown unary op: ${node.op}`);
    }
  }

  _evalAssignment(node, env) {
    const value = this._eval(node.value, env);
    let name;
    if (node.target.type === 'Identifier') {
      name = node.target.name;
    } else if (node.target.type === 'MemberExpr') {
      const obj = this._eval(node.target.object, env);
      if (node.op === '=') obj[node.target.property] = value;
      else {
        const cur = obj[node.target.property];
        obj[node.target.property] = this._applyCompoundOp(node.op, cur, value);
      }
      return value;
    }

    switch (node.op) {
      case '=': env.set(name, value); break;
      case '+=': env.set(name, this._applyCompoundOp('+=', env.get(name), value)); break;
      case '-=': env.set(name, this._applyCompoundOp('-=', env.get(name), value)); break;
      case '*=': env.set(name, this._applyCompoundOp('*=', env.get(name), value)); break;
      case '/=': env.set(name, this._applyCompoundOp('/=', env.get(name), value)); break;
    }
    return value;
  }

  _applyCompoundOp(op, left, right) {
    switch (op) {
      case '+=': case '+': return left + right;
      case '-=': case '-': return left - right;
      case '*=': case '*': return left * right;
      case '/=': case '/': return left / right;
      default: return left;
    }
  }

  _evalCall(node, env) {
    const callee = this._eval(node.callee, env);
    const args = node.args.map(a => this._eval(a, env));
    if (typeof callee === 'function') {
      return callee(...args);
    }
    if (callee && callee.__isFunc) {
      const funcEnv = new Environment(callee.env);
      callee.params.forEach((p, i) => funcEnv.set(p, args[i]));
      try {
        this._eval(callee.body, funcEnv);
      } catch (e) {
        if (e.__return) return e.value;
        throw e;
      }
      return null;
    }
    throw new Error(`Not a function: ${JSON.stringify(node.callee)}`);
  }

  _evalIf(node, env) {
    const cond = this._eval(node.condition, env);
    if (cond) {
      return this._eval(node.thenBlock, env);
    } else if (node.elseBlock) {
      return this._eval(node.elseBlock, env);
    }
  }

  _evalFor(node, env) {
    const forEnv = new Environment(env);
    if (node.init) this._eval(node.init, forEnv);
    while (this._eval(node.condition, forEnv)) {
      this._eval(node.body, forEnv);
      this._eval(node.update, forEnv);
    }
  }

  _evalWhile(node, env) {
    while (this._eval(node.condition, env)) {
      this._eval(node.body, env);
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
    throw new Error(`Undefined variable: ${name}`);
  }

  set(name, value) {
    this._vars.set(name, value);
  }

  has(name) {
    if (this._vars.has(name)) return true;
    if (this._parent) return this._parent.has(name);
    return false;
  }
}

// === SCRIPT ENGINE (integrates with the engine) ===
class DvigloScriptEngine {
  constructor(engine) {
    this.engine = engine;
    this.interpreter = new Interpreter(engine);
    this._entities = new Map(); // entity id -> script instance
    this._compiledScripts = new Map(); // source -> AST
  }

  compile(source) {
    if (this._compiledScripts.has(source)) {
      return this._compiledScripts.get(source);
    }
    const lexer = new Lexer(source);
    const tokens = lexer.tokenize();
    const parser = new Parser(tokens);
    const ast = parser.parse();
    this._compiledScripts.set(source, ast);
    return ast;
  }

  createInstance(source, scriptComponent) {
    const ast = this.compile(source);

    // Extract entity declarations and event handlers
    const instance = {
      _vars: {},
      _handlers: {},
      _scriptComponent: scriptComponent,

      callHandler(name, ...args) {
        const handler = this._handlers[name];
        if (handler && typeof handler === 'function') {
          return handler(...args);
        }
      }
    };

    // Process the AST to extract handlers and variables
    if (ast.body) {
      for (const node of ast.body) {
        if (node.type === 'VarDecl') {
          instance._vars[node.name] = node.init ? this.interpreter._eval(node.init, this.interpreter.globals) : null;
        }
        if (node.type === 'EventHandler') {
          instance._handlers[node.event] = (...args) => {
            const env = new Environment(this.interpreter.globals);
            // Set entity vars
            for (const [k, v] of Object.entries(instance._vars)) {
              env.set(k, v);
            }
            // Set params
            node.params.forEach((p, i) => env.set(p, args[i]));
            // Set API functions
            env.set('move', (x, y, z) => {
              if (scriptComponent && scriptComponent.entity) {
                scriptComponent.entity.translate(x * (this.engine.deltaTime || 0.016), y * (this.engine.deltaTime || 0.016), z * (this.engine.deltaTime || 0.016));
              }
            });
            env.set('rotate', (x, y, z) => {
              if (scriptComponent && scriptComponent.entity) {
                scriptComponent.entity.rotation.x += x * 0.016;
                scriptComponent.entity.rotation.y += y * 0.016;
                scriptComponent.entity.rotation.z += z * 0.016;
              }
            });
            env.set('setPosition', (x, y, z) => {
              if (scriptComponent && scriptComponent.entity) {
                scriptComponent.entity.setPosition(x, y, z);
              }
            });
            env.set('getPosition', () => {
              if (scriptComponent && scriptComponent.entity) {
                return scriptComponent.entity.getWorldPosition();
              }
              return { x: 0, y: 0, z: 0 };
            });
            env.set('destroy', () => {
              if (scriptComponent && scriptComponent.entity) {
                this.engine.scene.destroyEntity(scriptComponent.entity.id);
              }
            });
            env.set('spawn', (name) => {
              return this.engine.scene.createEntity(name);
            });
            env.set('input', {
              key: (k) => this.engine.input.isKeyDown(k),
              mousePos: () => this.engine.input.getMousePosition(),
              mouseDown: () => this.engine.input.isMouseDown(0)
            });
            env.set('time', {
              deltaTime: this.engine.deltaTime,
              totalTime: this.engine.totalTime
            });

            try {
              this.interpreter._eval(node.body, env);
              // Sync vars back
              for (const k of Object.keys(instance._vars)) {
                if (env._vars.has(k)) {
                  instance._vars[k] = env._vars.get(k);
                }
              }
            } catch (e) {
              if (e.__return) return e.value;
              console.error('[DS Script Error]', e);
            }
          };
        }
        if (node.type === 'FuncDecl') {
          instance._vars[node.name] = (...args) => {
            const env = new Environment(this.interpreter.globals);
            for (const [k, v] of Object.entries(instance._vars)) {
              if (typeof v !== 'function') env.set(k, v);
            }
            node.params.forEach((p, i) => env.set(p, args[i]));
            try {
              this.interpreter._eval(node.body, env);
            } catch (e) {
              if (e.__return) return e.value;
              throw e;
            }
          };
        }
      }
    }

    // Call 'start' handler
    instance.callHandler('start');

    return instance;
  }

  update(dt) {
    // Update all script instances
    for (const [, instance] of this._entities) {
      instance.callHandler('update', dt);
    }
  }

  destroy() {
    this._entities.clear();
    this._compiledScripts.clear();
  }
}
