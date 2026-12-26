/**
 * Dviglo Blueprint Visual Scripting System
 * Node-based visual programming similar to Unreal Engine Blueprints
 */

class BlueprintNode {
  constructor(type, id) {
    this.id = id || 'node_' + Math.random().toString(36).substr(2, 9);
    this.type = type;
    this.title = '';
    this.category = 'General';
    this.x = 0;
    this.y = 0;
    this.width = 180;
    this.height = 80;
    this.inputs = [];   // { name, type, value, connected }
    this.outputs = [];  // { name, type, value, connected }
    this.color = '#4a6fa5';
    this.comment = '';
  }

  addInput(name, type = 'any', value = null) {
    this.inputs.push({ name, type, value, connected: false, nodeId: this.id });
    return this;
  }

  addOutput(name, type = 'any') {
    this.outputs.push({ name, type, value: null, connected: false, nodeId: this.id });
    return this;
  }

  toJSON() {
    return {
      id: this.id, type: this.type, title: this.title,
      x: this.x, y: this.y,
      inputs: this.inputs.map(i => ({ name: i.name, type: i.type, value: i.value })),
      outputs: this.outputs.map(o => ({ name: o.name, type: o.type })),
      color: this.color, comment: this.comment
    };
  }
}

class BlueprintConnection {
  constructor(fromNodeId, fromPin, toNodeId, toPin) {
    this.fromNodeId = fromNodeId;
    this.fromPin = fromPin;
    this.toNodeId = toNodeId;
    this.toPin = toPin;
  }

  toJSON() {
    return {
      fromNodeId: this.fromNodeId, fromPin: this.fromPin,
      toNodeId: this.toNodeId, toPin: this.toPin
    };
  }
}

class BlueprintGraph {
  constructor(name = 'Blueprint') {
    this.name = name;
    this.nodes = [];
    this.connections = [];
    this._nodeIdCounter = 0;
  }

  createNode(type, x = 0, y = 0) {
    const factory = BlueprintNodeFactory;
    const node = factory.create(type, `bp_${this._nodeIdCounter++}`);
    node.x = x;
    node.y = y;
    this.nodes.push(node);
    return node;
  }

  removeNode(nodeId) {
    this.nodes = this.nodes.filter(n => n.id !== nodeId);
    this.connections = this.connections.filter(c =>
      c.fromNodeId !== nodeId && c.toNodeId !== nodeId
    );
  }

  connect(fromNodeId, fromPin, toNodeId, toPin) {
    // Prevent duplicate connections
    const exists = this.connections.some(c =>
      c.fromNodeId === fromNodeId && c.fromPin === fromPin &&
      c.toNodeId === toNodeId && c.toPin === toPin
    );
    if (exists) return;

    const conn = new BlueprintConnection(fromNodeId, fromPin, toNodeId, toPin);
    this.connections.push(conn);
    return conn;
  }

  disconnect(fromNodeId, fromPin, toNodeId, toPin) {
    this.connections = this.connections.filter(c =>
      !(c.fromNodeId === fromNodeId && c.fromPin === fromPin &&
        c.toNodeId === toNodeId && c.toPin === toPin)
    );
  }

  getNode(id) {
    return this.nodes.find(n => n.id === id);
  }

  // Execute the blueprint graph
  execute(context = {}) {
    const env = { ...context, _results: {} };
    // Find event nodes (starting points)
    const eventNodes = this.nodes.filter(n => n.type.startsWith('event_'));
    // Find start nodes
    const startNodes = eventNodes.filter(n => n.type === 'event_start');

    for (const start of startNodes) {
      this._executeFromNode(start, env);
    }
    return env;
  }

  executeEvent(eventName, params = {}) {
    const env = { ...params, _results: {} };
    const events = this.nodes.filter(n => n.type === `event_${eventName}`);
    for (const event of events) {
      this._executeFromNode(event, env);
    }
    return env;
  }

  _executeFromNode(node, env) {
    const exec = BlueprintExecutor;
    return exec.executeNode(node, this, env);
  }

  toJSON() {
    return {
      name: this.name,
      nodes: this.nodes.map(n => n.toJSON()),
      connections: this.connections.map(c => c.toJSON())
    };
  }

  static fromJSON(data) {
    const graph = new BlueprintGraph(data.name);
    data.nodes.forEach(nd => {
      const node = graph.createNode(nd.type, nd.x, nd.y);
      Object.assign(node, { title: nd.title, color: nd.color, comment: nd.comment });
    });
    data.connections.forEach(cd => {
      graph.connect(cd.fromNodeId, cd.fromPin, cd.toNodeId, cd.toPin);
    });
    return graph;
  }
}

// === Node Factory ===
const BlueprintNodeFactory = {
  create(type, id) {
    const templates = {
      // Events
      event_start: () => {
        const n = new BlueprintNode('event_start', id);
        n.title = '▶ On Start';
        n.category = 'Events';
        n.color = '#e74c3c';
        n.addOutput('▶', 'exec');
        return n;
      },
      event_update: () => {
        const n = new BlueprintNode('event_update', id);
        n.title = '▶ On Update';
        n.category = 'Events';
        n.color = '#e74c3c';
        n.addOutput('▶', 'exec');
        n.addOutput('dt', 'float');
        return n;
      },
      event_collision: () => {
        const n = new BlueprintNode('event_collision', id);
        n.title = '▶ On Collision';
        n.category = 'Events';
        n.color = '#e74c3c';
        n.addOutput('▶', 'exec');
        n.addOutput('other', 'entity');
        return n;
      },
      event_key_press: () => {
        const n = new BlueprintNode('event_key_press', id);
        n.title = '▶ On Key Press';
        n.category = 'Events';
        n.color = '#e74c3c';
        n.inputs = [{ name: 'Key', type: 'string', value: 'Space', connected: false, nodeId: id }];
        n.addOutput('▶', 'exec');
        return n;
      },

      // Flow
      branch: () => {
        const n = new BlueprintNode('branch', id);
        n.title = '⚡ Branch';
        n.category = 'Flow';
        n.color = '#2ecc71';
        n.addInput('▶', 'exec');
        n.addInput('Condition', 'bool', true);
        n.addOutput('True', 'exec');
        n.addOutput('False', 'exec');
        return n;
      },
      for_loop: () => {
        const n = new BlueprintNode('for_loop', id);
        n.title = '🔁 For Loop';
        n.category = 'Flow';
        n.color = '#2ecc71';
        n.addInput('▶', 'exec');
        n.addInput('Start', 'int', 0);
        n.addInput('End', 'int', 10);
        n.addOutput('▶ Loop Body', 'exec');
        n.addOutput('Index', 'int');
        n.addOutput('▶ Completed', 'exec');
        return n;
      },
      sequence: () => {
        const n = new BlueprintNode('sequence', id);
        n.title = '📋 Sequence';
        n.category = 'Flow';
        n.color = '#2ecc71';
        n.addInput('▶', 'exec');
        n.addOutput('Then 0', 'exec');
        n.addOutput('Then 1', 'exec');
        n.addOutput('Then 2', 'exec');
        return n;
      },
      delay: () => {
        const n = new BlueprintNode('delay', id);
        n.title = '⏱ Delay';
        n.category = 'Flow';
        n.color = '#2ecc71';
        n.addInput('▶', 'exec');
        n.addInput('Duration', 'float', 1.0);
        n.addOutput('▶', 'exec');
        return n;
      },

      // Math
      add: () => {
        const n = new BlueprintNode('add', id);
        n.title = '➕ Add';
        n.category = 'Math';
        n.color = '#9b59b6';
        n.addInput('A', 'float', 0);
        n.addInput('B', 'float', 0);
        n.addOutput('Result', 'float');
        return n;
      },
      subtract: () => {
        const n = new BlueprintNode('subtract', id);
        n.title = '➖ Subtract';
        n.category = 'Math';
        n.color = '#9b59b6';
        n.addInput('A', 'float', 0);
        n.addInput('B', 'float', 0);
        n.addOutput('Result', 'float');
        return n;
      },
      multiply: () => {
        const n = new BlueprintNode('multiply', id);
        n.title = '✖ Multiply';
        n.category = 'Math';
        n.color = '#9b59b6';
        n.addInput('A', 'float', 0);
        n.addInput('B', 'float', 0);
        n.addOutput('Result', 'float');
        return n;
      },
      random: () => {
        const n = new BlueprintNode('random', id);
        n.title = '🎲 Random';
        n.category = 'Math';
        n.color = '#9b59b6';
        n.addInput('Min', 'float', 0);
        n.addInput('Max', 'float', 1);
        n.addOutput('Value', 'float');
        return n;
      },
      compare: () => {
        const n = new BlueprintNode('compare', id);
        n.title = '🔍 Compare';
        n.category = 'Math';
        n.color = '#9b59b6';
        n.addInput('A', 'float', 0);
        n.addInput('B', 'float', 0);
        n.addOutput('A > B', 'bool');
        n.addOutput('A == B', 'bool');
        n.addOutput('A < B', 'bool');
        return n;
      },

      // Transform
      get_position: () => {
        const n = new BlueprintNode('get_position', id);
        n.title = '📍 Get Position';
        n.category = 'Transform';
        n.color = '#f39c12';
        n.addInput('Entity', 'entity');
        n.addOutput('Position', 'vector3');
        return n;
      },
      set_position: () => {
        const n = new BlueprintNode('set_position', id);
        n.title = '📍 Set Position';
        n.category = 'Transform';
        n.color = '#f39c12';
        n.addInput('▶', 'exec');
        n.addInput('Entity', 'entity');
        n.addInput('Position', 'vector3', {x:0,y:0,z:0});
        n.addOutput('▶', 'exec');
        return n;
      },
      move: () => {
        const n = new BlueprintNode('move', id);
        n.title = '🚶 Move';
        n.category = 'Transform';
        n.color = '#f39c12';
        n.addInput('▶', 'exec');
        n.addInput('Direction', 'vector3', {x:0,y:0,z:0});
        n.addInput('Speed', 'float', 1);
        n.addOutput('▶', 'exec');
        return n;
      },
      rotate: () => {
        const n = new BlueprintNode('rotate', id);
        n.title = '🔄 Rotate';
        n.category = 'Transform';
        n.color = '#f39c12';
        n.addInput('▶', 'exec');
        n.addInput('Axis', 'vector3', {x:0,y:1,z:0});
        n.addInput('Angle', 'float', 1);
        n.addOutput('▶', 'exec');
        return n;
      },

      // Spawning
      spawn_entity: () => {
        const n = new BlueprintNode('spawn_entity', id);
        n.title = '✨ Spawn Entity';
        n.category = 'Scene';
        n.color = '#1abc9c';
        n.addInput('▶', 'exec');
        n.addInput('Name', 'string', 'Entity');
        n.addInput('Position', 'vector3', {x:0,y:0,z:0});
        n.addOutput('▶', 'exec');
        n.addOutput('Entity', 'entity');
        return n;
      },
      destroy_entity: () => {
        const n = new BlueprintNode('destroy_entity', id);
        n.title = '💀 Destroy Entity';
        n.category = 'Scene';
        n.color = '#1abc9c';
        n.addInput('▶', 'exec');
        n.addInput('Entity', 'entity');
        n.addOutput('▶', 'exec');
        return n;
      },

      // Input
      get_input_axis: () => {
        const n = new BlueprintNode('get_input_axis', id);
        n.title = '🎮 Get Input Axis';
        n.category = 'Input';
        n.color = '#e67e22';
        n.inputs = [{ name: 'Axis', type: 'string', value: 'Horizontal', connected: false, nodeId: id }];
        n.addOutput('Value', 'float');
        return n;
      },
      is_key_down: () => {
        const n = new BlueprintNode('is_key_down', id);
        n.title = '⌨️ Is Key Down';
        n.category = 'Input';
        n.color = '#e67e22';
        n.inputs = [{ name: 'Key', type: 'string', value: 'Space', connected: false, nodeId: id }];
        n.addOutput('Is Down', 'bool');
        return n;
      },

      // Print
      print: () => {
        const n = new BlueprintNode('print', id);
        n.title = '📝 Print';
        n.category = 'Debug';
        n.color = '#95a5a6';
        n.addInput('▶', 'exec');
        n.addInput('Message', 'string', 'Hello!');
        n.addOutput('▶', 'exec');
        return n;
      },

      // Variables
      get_variable: () => {
        const n = new BlueprintNode('get_variable', id);
        n.title = '📦 Get Variable';
        n.category = 'Variables';
        n.color = '#3498db';
        n.inputs = [{ name: 'Name', type: 'string', value: 'myVar', connected: false, nodeId: id }];
        n.addOutput('Value', 'any');
        return n;
      },
      set_variable: () => {
        const n = new BlueprintNode('set_variable', id);
        n.title = '📦 Set Variable';
        n.category = 'Variables';
        n.color = '#3498db';
        n.addInput('▶', 'exec');
        n.addInput('Name', 'string', 'myVar');
        n.addInput('Value', 'any', null);
        n.addOutput('▶', 'exec');
        return n;
      }
    };

    const factory = templates[type];
    if (!factory) {
      const n = new BlueprintNode(type, id);
      n.title = type;
      n.color = '#666';
      return n;
    }
    return factory();
  },

  getAvailableNodes() {
    return [
      { category: 'Events', nodes: ['event_start', 'event_update', 'event_collision', 'event_key_press'] },
      { category: 'Flow', nodes: ['branch', 'for_loop', 'sequence', 'delay'] },
      { category: 'Math', nodes: ['add', 'subtract', 'multiply', 'random', 'compare'] },
      { category: 'Transform', nodes: ['get_position', 'set_position', 'move', 'rotate'] },
      { category: 'Scene', nodes: ['spawn_entity', 'destroy_entity'] },
      { category: 'Input', nodes: ['get_input_axis', 'is_key_down'] },
      { category: 'Debug', nodes: ['print'] },
      { category: 'Variables', nodes: ['get_variable', 'set_variable'] }
    ];
  }
};

// === Blueprint Executor ===
const BlueprintExecutor = {
  executeNode(node, graph, env) {
    if (!node) return env;

    // First, evaluate all data inputs
    for (const input of node.inputs) {
      if (input.connected) {
        const conn = graph.connections.find(c =>
          c.toNodeId === node.id && c.toPin === input.name
        );
        if (conn) {
          const sourceNode = graph.getNode(conn.fromNodeId);
          if (sourceNode) {
            const sourceOutput = sourceNode.outputs.find(o => o.name === conn.fromPin);
            if (sourceOutput && sourceOutput.value !== null) {
              input.value = sourceOutput.value;
            }
          }
        }
      }
    }

    // Execute node logic
    switch (node.type) {
      case 'event_start':
        return this._followExecOutput(node, graph, env, '▶');
      case 'event_update':
        return this._followExecOutput(node, graph, env, '▶');
      case 'branch': {
        const cond = this._getInput(node, 'Condition', env);
        return cond
          ? this._followExecOutput(node, graph, env, 'True')
          : this._followExecOutput(node, graph, env, 'False');
      }
      case 'for_loop': {
        const start = this._getInput(node, 'Start', env) || 0;
        const end = this._getInput(node, 'End', env) || 10;
        for (let i = start; i < end; i++) {
          env._index = i;
          node.outputs.find(o => o.name === 'Index').value = i;
          this._followExecOutput(node, graph, env, '▶ Loop Body');
        }
        return this._followExecOutput(node, graph, env, '▶ Completed');
      }
      case 'sequence': {
        this._followExecOutput(node, graph, env, 'Then 0');
        this._followExecOutput(node, graph, env, 'Then 1');
        return this._followExecOutput(node, graph, env, 'Then 2');
      }
      case 'add':
        node.outputs[0].value = this._getInput(node, 'A', env) + this._getInput(node, 'B', env);
        return env;
      case 'subtract':
        node.outputs[0].value = this._getInput(node, 'A', env) - this._getInput(node, 'B', env);
        return env;
      case 'multiply':
        node.outputs[0].value = this._getInput(node, 'A', env) * this._getInput(node, 'B', env);
        return env;
      case 'random': {
        const min = this._getInput(node, 'Min', env) || 0;
        const max = this._getInput(node, 'Max', env) || 1;
        node.outputs[0].value = min + Math.random() * (max - min);
        return env;
      }
      case 'compare': {
        const a = this._getInput(node, 'A', env);
        const b = this._getInput(node, 'B', env);
        node.outputs[0].value = a > b;
        node.outputs[1].value = a === b;
        node.outputs[2].value = a < b;
        return env;
      }
      case 'print': {
        const msg = this._getInput(node, 'Message', env);
        console.log('[Blueprint]', msg);
        return this._followExecOutput(node, graph, env, '▶');
      }
      case 'set_variable': {
        const name = this._getInput(node, 'Name', env);
        const value = this._getInput(node, 'Value', env);
        env[name] = value;
        return this._followExecOutput(node, graph, env, '▶');
      }
      case 'get_variable': {
        const name = this._getInput(node, 'Name', env);
        node.outputs[0].value = env[name];
        return env;
      }
      case 'move': {
        const dir = this._getInput(node, 'Direction', env) || {x:0,y:0,z:0};
        const speed = this._getInput(node, 'Speed', env) || 1;
        if (env._entity) {
          env._entity.translate(dir.x * speed * 0.016, dir.y * speed * 0.016, dir.z * speed * 0.016);
        }
        return this._followExecOutput(node, graph, env, '▶');
      }
      default:
        return this._followExecOutput(node, graph, env, '▶');
    }
  },

  _getInput(node, name, env) {
    const input = node.inputs.find(i => i.name === name);
    return input ? input.value : null;
  },

  _followExecOutput(node, graph, env, pinName) {
    const conn = graph.connections.find(c =>
      c.fromNodeId === node.id && c.fromPin === pinName
    );
    if (conn) {
      const nextNode = graph.getNode(conn.toNodeId);
      if (nextNode) {
        return this.executeNode(nextNode, graph, env);
      }
    }
    return env;
  }
};
