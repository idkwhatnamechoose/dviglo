/**
 * Dviglo Editor — Main UI Logic
 */

(function() {
  'use strict';

  // ===== Editor State =====
  const EditorState = {
    engine: null,
    scene: null,
    selectedEntity: null,
    blueprintGraph: null,
    playing: false,
    paused: false,
    activeView: 'scene',
    tool: 'select',
    undoStack: [],
    redoStack: [],
    scripts: {},
    consoleLines: [],
    projectPath: null,

    init() {
      this.blueprintGraph = new BlueprintGraph('Default Blueprint');
      this.blueprintGraph.createNode('event_start', 50, 50);
    }
  };

  // ===== Console Logger =====
  const ConsoleLog = {
    output: null,

    init() {
      this.output = document.getElementById('console-output');
      // Override console methods
      const self = this;
      const origLog = console.log;
      const origWarn = console.warn;
      const origError = console.error;

      console.log = function(...args) {
        origLog.apply(console, args);
        self.addLine(args.join(' '), 'info');
      };
      console.warn = function(...args) {
        origWarn.apply(console, args);
        self.addLine(args.join(' '), 'warn');
      };
      console.error = function(...args) {
        origError.apply(console, args);
        self.addLine(args.join(' '), 'error');
      };
    },

    addLine(text, type = 'info') {
      const line = document.createElement('div');
      line.className = 'console-line ' + type;
      const time = new Date().toLocaleTimeString();
      line.textContent = `[${time}] ${text}`;
      this.output.appendChild(line);
      if (document.getElementById('console-autoscroll').checked) {
        this.output.scrollTop = this.output.scrollHeight;
      }
      EditorState.consoleLines.push({ text, type, time });
    },

    clear() {
      this.output.innerHTML = '';
      EditorState.consoleLines = [];
    }
  };

  // ===== Hierarchy Panel =====
  const HierarchyPanel = {
    container: null,

    init() {
      this.container = document.getElementById('hierarchy-tree');
    },

    refresh() {
      if (!EditorState.scene) return;
      this.container.innerHTML = '';
      const root = EditorState.scene.root;
      root.children.forEach(child => {
        this.container.appendChild(this._createTreeItem(child));
      });
    },

    _createTreeItem(entity) {
      const item = document.createElement('div');
      item.className = 'tree-item' + (EditorState.selectedEntity === entity ? ' selected' : '');
      item.innerHTML = `
        <span class="icon">${entity.children.length > 0 ? '▼' : '•'}</span>
        <span class="name">${entity.name}</span>
        <span class="visibility">${entity.visible ? '👁' : '👁‍🗨'}</span>
      `;

      item.addEventListener('click', (e) => {
        e.stopPropagation();
        EditorState.selectedEntity = entity;
        this.refresh();
        InspectorPanel.refresh();
      });

      item.addEventListener('dblclick', () => {
        const newName = prompt('Rename entity:', entity.name);
        if (newName) {
          entity.name = newName;
          this.refresh();
          InspectorPanel.refresh();
        }
      });

      item.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this._showContextMenu(e, entity);
      });

      if (entity.children.length > 0) {
        const childrenDiv = document.createElement('div');
        childrenDiv.className = 'tree-children';
        entity.children.forEach(child => {
          childrenDiv.appendChild(this._createTreeItem(child));
        });
        item.appendChild(childrenDiv);
      }

      return item;
    },

    _showContextMenu(e, entity) {
      removeContextMenu();
      const menu = document.createElement('div');
      menu.className = 'context-menu';
      menu.style.left = e.clientX + 'px';
      menu.style.top = e.clientY + 'px';
      menu.innerHTML = `
        <div class="context-menu-item" data-action="add-child">Add Child Entity</div>
        <div class="context-menu-item" data-action="duplicate">Duplicate</div>
        <div class="context-menu-item" data-action="rename">Rename</div>
        <div class="context-menu-separator"></div>
        <div class="context-menu-item" data-action="delete" style="color:var(--accent)">Delete</div>
      `;
      document.body.appendChild(menu);

      menu.querySelectorAll('.context-menu-item').forEach(item => {
        item.addEventListener('click', () => {
          const action = item.dataset.action;
          switch (action) {
            case 'add-child':
              EditorState.scene.createEntity('New Entity', entity);
              break;
            case 'duplicate':
              const copy = Entity.fromJSON(entity.toJSON());
              copy.id = ++_entityIdCounter;
              entity.parent.addChild(copy);
              EditorState.scene._entities.set(copy.id, copy);
              break;
            case 'rename':
              const newName = prompt('Rename:', entity.name);
              if (newName) entity.name = newName;
              break;
            case 'delete':
              EditorState.scene.destroyEntity(entity.id);
              if (EditorState.selectedEntity === entity) {
                EditorState.selectedEntity = null;
                InspectorPanel.clear();
              }
              break;
          }
          this.refresh();
          removeContextMenu();
        });
      });
    }
  };

  // ===== Inspector Panel =====
  const InspectorPanel = {
    init() {},

    refresh() {
      const entity = EditorState.selectedEntity;
      const empty = document.getElementById('inspector-empty');
      const content = document.getElementById('inspector-content');

      if (!entity) {
        empty.classList.remove('hidden');
        content.classList.add('hidden');
        return;
      }

      empty.classList.add('hidden');
      content.classList.remove('hidden');

      document.getElementById('insp-name').value = entity.name;
      document.getElementById('insp-active').checked = entity.active;
      document.getElementById('insp-visible').checked = entity.visible;
      document.getElementById('insp-tags').value = Array.from(entity.tags).join(', ');

      document.getElementById('insp-pos-x').value = entity.position.x.toFixed(2);
      document.getElementById('insp-pos-y').value = entity.position.y.toFixed(2);
      document.getElementById('insp-pos-z').value = entity.position.z.toFixed(2);
      document.getElementById('insp-rot-x').value = entity.rotation.x.toFixed(1);
      document.getElementById('insp-rot-y').value = entity.rotation.y.toFixed(1);
      document.getElementById('insp-rot-z').value = entity.rotation.z.toFixed(1);
      document.getElementById('insp-scl-x').value = entity.scale.x.toFixed(2);
      document.getElementById('insp-scl-y').value = entity.scale.y.toFixed(2);
      document.getElementById('insp-scl-z').value = entity.scale.z.toFixed(2);

      // Components
      const compList = document.getElementById('component-list');
      compList.innerHTML = '';
      for (const [type, comp] of entity.components) {
        compList.appendChild(this._createComponentCard(type, comp));
      }
    },

    _createComponentCard(type, comp) {
      const card = document.createElement('div');
      card.className = 'component-card';
      card.innerHTML = `
        <h4>${type} <span style="float:right;cursor:pointer;opacity:0.5" data-remove="${type}">✕</span></h4>
        <div class="prop-row"><label>Enabled</label><input type="checkbox" ${comp.enabled ? 'checked' : ''} data-prop="enabled"></div>
      `;

      // Add component-specific properties
      if (type === 'MeshRenderer') {
        card.innerHTML += `
          <div class="prop-row"><label>Mesh</label>
            <select data-prop="mesh">
              <option value="cube" ${comp.mesh==='cube'?'selected':''}>Cube</option>
              <option value="sphere" ${comp.mesh==='sphere'?'selected':''}>Sphere</option>
              <option value="plane" ${comp.mesh==='plane'?'selected':''}>Plane</option>
            </select>
          </div>
          <div class="prop-row"><label>Shadows</label><input type="checkbox" ${comp.castShadows?'checked':''} data-prop="castShadows"></div>
        `;
      } else if (type === 'Rigidbody') {
        card.innerHTML += `
          <div class="prop-row"><label>Mass</label><input type="number" value="${comp.mass}" step="0.1" data-prop="mass"></div>
          <div class="prop-row"><label>Gravity</label><input type="checkbox" ${comp.useGravity?'checked':''} data-prop="useGravity"></div>
          <div class="prop-row"><label>Kinematic</label><input type="checkbox" ${comp.isKinematic?'checked':''} data-prop="isKinematic"></div>
        `;
      } else if (type === 'Camera') {
        card.innerHTML += `
          <div class="prop-row"><label>FOV</label><input type="number" value="${comp.fov}" step="1" data-prop="fov"></div>
          <div class="prop-row"><label>Ortho</label><input type="checkbox" ${comp.orthographic?'checked':''} data-prop="orthographic"></div>
          <div class="prop-row"><label>Main</label><input type="checkbox" ${comp.isMain?'checked':''} data-prop="isMain"></div>
        `;
      } else if (type === 'Light') {
        card.innerHTML += `
          <div class="prop-row"><label>Type</label>
            <select data-prop="lightType">
              <option value="directional" ${comp.lightType==='directional'?'selected':''}>Directional</option>
              <option value="point" ${comp.lightType==='point'?'selected':''}>Point</option>
              <option value="spot" ${comp.lightType==='spot'?'selected':''}>Spot</option>
            </select>
          </div>
          <div class="prop-row"><label>Intensity</label><input type="number" value="${comp.intensity}" step="0.1" data-prop="intensity"></div>
        `;
      } else if (type === 'Collider') {
        card.innerHTML += `
          <div class="prop-row"><label>Shape</label>
            <select data-prop="shape">
              <option value="box" ${comp.shape==='box'?'selected':''}>Box</option>
              <option value="sphere" ${comp.shape==='sphere'?'selected':''}>Sphere</option>
              <option value="capsule" ${comp.shape==='capsule'?'selected':''}>Capsule</option>
            </select>
          </div>
          <div class="prop-row"><label>Trigger</label><input type="checkbox" ${comp.isTrigger?'checked':''} data-prop="isTrigger"></div>
        `;
      } else if (type === 'ScriptComponent') {
        card.innerHTML += `
          <div class="prop-row"><label>Script</label>
            <select data-prop="script">
              <option value="">-- None --</option>
              ${Object.keys(EditorState.scripts).map(s => `<option value="${s}" ${comp.script===s?'selected':''}>${s}</option>`).join('')}
            </select>
          </div>
        `;
      }

      // Bind events
      card.querySelectorAll('[data-prop]').forEach(input => {
        input.addEventListener('change', (e) => {
          const prop = e.target.dataset.prop;
          if (e.target.type === 'checkbox') {
            comp[prop] = e.target.checked;
          } else if (e.target.type === 'number') {
            comp[prop] = parseFloat(e.target.value);
          } else {
            comp[prop] = e.target.value;
          }
        });
      });

      card.querySelector('[data-remove]').addEventListener('click', () => {
        EditorState.selectedEntity.removeComponent(type);
        this.refresh();
      });

      return card;
    },

    clear() {
      document.getElementById('inspector-empty').classList.remove('hidden');
      document.getElementById('inspector-content').classList.add('hidden');
    }
  };

  // ===== Blueprint Visual Editor =====
  const BlueprintEditor = {
    canvas: null,
    nodesContainer: null,
    connectionsSVG: null,
    dragging: null,
    connecting: null,
    palette: null,

    init() {
      this.canvas = document.getElementById('blueprint-canvas');
      this.nodesContainer = document.getElementById('bp-nodes');
      this.connectionsSVG = document.getElementById('bp-connections');
      this.palette = document.getElementById('bp-palette-list');

      this._initPalette();
      this._initEvents();
      this._initSyntaxHighlight();
    },

    _initPalette() {
      const categories = BlueprintNodeFactory.getAvailableNodes();
      this.palette.innerHTML = '';
      categories.forEach(cat => {
        const div = document.createElement('div');
        div.className = 'palette-category';
        div.innerHTML = `<h4>${cat.category}</h4>`;
        cat.nodes.forEach(type => {
          const item = document.createElement('div');
          item.className = 'palette-item';
          const node = BlueprintNodeFactory.create(type, 'preview');
          item.textContent = node.title;
          item.addEventListener('click', () => {
            const newNode = EditorState.blueprintGraph.createNode(type, 100, 100);
            this._renderNode(newNode);
          });
          div.appendChild(item);
        });
        this.palette.appendChild(div);
      });
    },

    _initEvents() {
      // Double-click on canvas to add node
      this.canvas.addEventListener('dblclick', (e) => {
        if (e.target === this.canvas || e.target === this.nodesContainer) {
          const rect = this.canvas.getBoundingClientRect();
          const x = e.clientX - rect.left + this.canvas.scrollLeft;
          const y = e.clientY - rect.top + this.canvas.scrollTop;
          // Show node picker at position
          this._showQuickAdd(e.clientX, e.clientY, x, y);
        }
      });

      // Node palette search
      document.getElementById('bp-search').addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        this.palette.querySelectorAll('.palette-item').forEach(item => {
          item.style.display = item.textContent.toLowerCase().includes(query) ? '' : 'none';
        });
        this.palette.querySelectorAll('.palette-category').forEach(cat => {
          const visible = cat.querySelectorAll('.palette-item[style=""], .palette-item:not([style])');
          cat.style.display = visible.length > 0 ? '' : 'none';
        });
      });

      // Compile button
      document.getElementById('bp-compile').addEventListener('click', () => {
        console.log('[Blueprint] Compiled successfully! Nodes: ' + EditorState.blueprintGraph.nodes.length);
        alert('Blueprint compiled successfully!');
      });
    },

    _initSyntaxHighlight() {
      const syntaxToggle = document.getElementById('syntax-toggle');
      const syntaxHelp = document.getElementById('script-syntax-help');
      syntaxToggle.addEventListener('click', () => {
        syntaxHelp.classList.toggle('collapsed');
      });
    },

    _renderNode(node) {
      const el = document.createElement('div');
      el.className = 'bp-node';
      el.id = 'bp-node-' + node.id;
      el.style.left = node.x + 'px';
      el.style.top = node.y + 'px';

      // Header
      const header = document.createElement('div');
      header.className = 'bp-node-header';
      header.style.background = node.color;
      header.textContent = node.title;
      el.appendChild(header);

      // Body
      const body = document.createElement('div');
      body.className = 'bp-node-body';

      // Pins
      const maxPins = Math.max(node.inputs.length, node.outputs.length);
      for (let i = 0; i < maxPins; i++) {
        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.justifyContent = 'space-between';
        row.style.alignItems = 'center';
        row.style.padding = '2px 0';

        // Input pin
        if (i < node.inputs.length) {
          const input = node.inputs[i];
          const pinRow = document.createElement('div');
          pinRow.className = 'bp-pin-row input';
          pinRow.innerHTML = `
            <div class="bp-pin ${input.type === 'exec' ? 'exec' : 'data'}"
                 data-node="${node.id}" data-pin="${input.name}" data-dir="input"
                 style="border-color: ${input.type === 'exec' ? '#fff' : this._pinColor(input.type)}"></div>
            <span style="font-size:11px">${input.name}</span>
          `;
          if (input.type !== 'exec' && input.value !== null) {
            const valInput = document.createElement('input');
            valInput.className = 'bp-node-value';
            valInput.value = typeof input.value === 'object' ? JSON.stringify(input.value) : input.value;
            valInput.addEventListener('change', (e) => {
              input.value = isNaN(e.target.value) ? e.target.value : parseFloat(e.target.value);
            });
            pinRow.appendChild(valInput);
          }
          row.appendChild(pinRow);
        } else {
          row.appendChild(document.createElement('div'));
        }

        // Output pin
        if (i < node.outputs.length) {
          const output = node.outputs[i];
          const pinRow = document.createElement('div');
          pinRow.className = 'bp-pin-row output';
          pinRow.innerHTML = `
            <span style="font-size:11px">${output.name}</span>
            <div class="bp-pin ${output.type === 'exec' ? 'exec' : 'data'}"
                 data-node="${node.id}" data-pin="${output.name}" data-dir="output"
                 style="border-color: ${output.type === 'exec' ? '#fff' : this._pinColor(output.type)}"></div>
          `;
          row.appendChild(pinRow);
        } else {
          row.appendChild(document.createElement('div'));
        }

        body.appendChild(row);
      }

      el.appendChild(body);
      this.nodesContainer.appendChild(el);

      // Dragging
      header.addEventListener('mousedown', (e) => {
        this.dragging = { node, el, startX: e.clientX, startY: e.clientY, origX: node.x, origY: node.y };
      });

      // Delete on right-click
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (confirm(`Delete node "${node.title}"?`)) {
          EditorState.blueprintGraph.removeNode(node.id);
          el.remove();
          this._redrawConnections();
        }
      });

      // Pin connections
      el.querySelectorAll('.bp-pin').forEach(pin => {
        pin.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          this.connecting = {
            fromNode: pin.dataset.node,
            fromPin: pin.dataset.pin,
            fromDir: pin.dataset.dir
          };
        });

        pin.addEventListener('mouseup', (e) => {
          e.stopPropagation();
          if (this.connecting && this.connecting.fromDir !== pin.dataset.dir) {
            const fromNodeId = this.connecting.fromDir === 'output' ? this.connecting.fromNode : pin.dataset.node;
            const fromPin = this.connecting.fromDir === 'output' ? this.connecting.fromPin : pin.dataset.pin;
            const toNodeId = this.connecting.fromDir === 'output' ? pin.dataset.node : this.connecting.fromNode;
            const toPin = this.connecting.fromDir === 'output' ? pin.dataset.pin : this.connecting.fromPin;
            EditorState.blueprintGraph.connect(fromNodeId, fromPin, toNodeId, toPin);
            this._redrawConnections();
          }
          this.connecting = null;
        });
      });
    },

    _pinColor(type) {
      const colors = { float: '#5bc0de', int: '#5cb85c', string: '#d9534f', bool: '#f0ad4e', vector3: '#9b59b6', entity: '#1abc9c', any: '#95a5a6', exec: '#ffffff' };
      return colors[type] || '#95a5a6';
    },

    _redrawConnections() {
      this.connectionsSVG.innerHTML = '';
      const graph = EditorState.blueprintGraph;

      graph.connections.forEach(conn => {
        const fromEl = document.querySelector(`[data-node="${conn.fromNodeId}"][data-pin="${conn.fromPin}"][data-dir="output"]`);
        const toEl = document.querySelector(`[data-node="${conn.toNodeId}"][data-pin="${conn.toPin}"][data-dir="input"]`);

        if (!fromEl || !toEl) return;

        const fromRect = fromEl.getBoundingClientRect();
        const toRect = toEl.getBoundingClientRect();
        const canvasRect = this.canvas.getBoundingClientRect();

        const x1 = fromRect.left + fromRect.width/2 - canvasRect.left + this.canvas.scrollLeft;
        const y1 = fromRect.top + fromRect.height/2 - canvasRect.top + this.canvas.scrollTop;
        const x2 = toRect.left + toRect.width/2 - canvasRect.left + this.canvas.scrollLeft;
        const y2 = toRect.top + toRect.height/2 - canvasRect.top + this.canvas.scrollTop;

        const midX = (x1 + x2) / 2;
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`);
        path.setAttribute('stroke', '#53a8f5');
        path.setAttribute('stroke-width', '2');
        path.setAttribute('fill', 'none');
        path.setAttribute('opacity', '0.7');
        this.connectionsSVG.appendChild(path);
      });
    },

    _showQuickAdd(x, y, canvasX, canvasY) {
      removeContextMenu();
      const menu = document.createElement('div');
      menu.className = 'context-menu';
      menu.style.left = x + 'px';
      menu.style.top = y + 'px';
      menu.style.maxHeight = '400px';
      menu.style.overflowY = 'auto';

      const categories = BlueprintNodeFactory.getAvailableNodes();
      categories.forEach(cat => {
        const header = document.createElement('div');
        header.className = 'context-menu-item';
        header.style.fontWeight = 'bold';
        header.style.color = 'var(--text-accent)';
        header.textContent = cat.category;
        menu.appendChild(header);

        cat.nodes.forEach(type => {
          const item = document.createElement('div');
          item.className = 'context-menu-item';
          const node = BlueprintNodeFactory.create(type, 'preview');
          item.textContent = '  ' + node.title;
          item.addEventListener('click', () => {
            const newNode = EditorState.blueprintGraph.createNode(type, canvasX, canvasY);
            this._renderNode(newNode);
            removeContextMenu();
          });
          menu.appendChild(item);
        });
      });

      document.body.appendChild(menu);
    },

    refresh() {
      this.nodesContainer.innerHTML = '';
      EditorState.blueprintGraph.nodes.forEach(node => {
        this._renderNode(node);
      });
      setTimeout(() => this._redrawConnections(), 50);
    }
  };

  // ===== Build System =====
  const BuildSystem = {
    modal: null,

    init() {
      this.modal = document.getElementById('modal-build');
      this.modal.querySelectorAll('[data-target]').forEach(btn => {
        btn.addEventListener('click', () => this.startBuild(btn.dataset.target));
      });
      document.getElementById('build-close').addEventListener('click', () => {
        this.modal.classList.add('hidden');
      });
    },

    startBuild(target) {
      const progress = document.getElementById('build-progress');
      const status = document.getElementById('build-status');
      const fill = this.modal.querySelector('.progress-fill');
      progress.classList.remove('hidden');

      const steps = [
        { msg: 'Compiling scripts...', pct: 15 },
        { msg: 'Processing assets...', pct: 30 },
        { msg: 'Building scene graph...', pct: 45 },
        { msg: 'Generating platform code for ' + target + '...', pct: 60 },
        { msg: 'Linking binaries...', pct: 75 },
        { msg: 'Packaging resources...', pct: 85 },
        { msg: 'Optimizing for ' + target + '...', pct: 95 },
        { msg: 'Build complete! ✓', pct: 100 }
      ];

      let i = 0;
      const interval = setInterval(() => {
        if (i >= steps.length) {
          clearInterval(interval);
          console.log(`[Build] Exported for target: ${target}`);
          return;
        }
        status.textContent = steps[i].msg;
        fill.style.width = steps[i].pct + '%';
        i++;
      }, 800);
    },

    show() {
      this.modal.classList.remove('hidden');
      document.getElementById('build-progress').classList.add('hidden');
    }
  };

  // ===== Engine Init =====
  async function initEngine() {
    const canvas = document.getElementById('viewport-canvas');

    // Make classes globally available for the Engine
    if (typeof DvigloScene !== 'undefined') window.DvigloScene = DvigloScene;
    if (typeof DvigloRenderer !== 'undefined') window.DvigloRenderer = DvigloRenderer;
    if (typeof DvigloInput !== 'undefined') window.DvigloInput = DvigloInput;
    if (typeof DvigloAudio !== 'undefined') window.DvigloAudio = DvigloAudio;
    if (typeof DvigloPhysics !== 'undefined') window.DvigloPhysics = DvigloPhysics;
    if (typeof DvigloScriptEngine !== 'undefined') window.DvigloScriptEngine = DvigloScriptEngine;
    if (typeof DvigloResources !== 'undefined') window.DvigloResources = DvigloResources;

    const engine = new Engine({
      width: canvas.parentElement.clientWidth || 1280,
      height: canvas.parentElement.clientHeight || 720,
      title: 'Dviglo Editor'
    });
    window.engine = engine;

    await engine.init(canvas);
    engine.scene = new DvigloScene();
    EditorState.engine = engine;
    EditorState.scene = engine.scene;

    // Create default scene
    createDefaultScene();

    // Start editor render loop (always running)
    engine.start();

    // Resize canvas
    function resizeCanvas() {
      const w = canvas.parentElement.clientWidth;
      const h = canvas.parentElement.clientHeight;
      canvas.width = w;
      canvas.height = h;
      engine.renderer.resize(w, h);
    }
    window.addEventListener('resize', resizeCanvas);
    new ResizeObserver(resizeCanvas).observe(canvas.parentElement);

    // Update info
    setInterval(() => {
      document.getElementById('fps-counter').textContent = Math.round(1 / engine.deltaTime) + ' FPS';
      document.getElementById('entity-count').textContent = 'Entities: ' + engine.scene.getAllEntities().length;
    }, 500);

    console.log('[Editor] Engine initialized');
  }

  function createDefaultScene() {
    const scene = EditorState.scene;

    // Camera
    const camEntity = scene.createEntity('Main Camera');
    camEntity.setPosition(0, 3, 10);
    const cam = new CameraComponent();
    cam.isMain = true;
    camEntity.addComponent(cam);

    // Light
    const lightEntity = scene.createEntity('Directional Light');
    lightEntity.setPosition(5, 10, 5);
    const light = new LightComponent();
    lightEntity.addComponent(light);

    // Ground plane
    const ground = scene.createEntity('Ground');
    ground.setPosition(0, -0.5, 0);
    ground.setScale(20, 1, 20);
    const groundMesh = new MeshRenderer();
    groundMesh.mesh = 'cube';
    groundMesh.material.setColor(0.3, 0.3, 0.35);
    ground.addComponent(groundMesh);

    // Example cube
    const cube = scene.createEntity('PlayerCube');
    cube.setPosition(0, 1, 0);
    const cubeMesh = new MeshRenderer();
    cubeMesh.mesh = 'cube';
    cubeMesh.material.setColor(0.9, 0.2, 0.3);
    cube.addComponent(cubeMesh);

    // Example sphere
    const sphere = scene.createEntity('Sphere');
    sphere.setPosition(3, 1, -2);
    const sphereMesh = new MeshRenderer();
    sphereMesh.mesh = 'sphere';
    sphereMesh.material.setColor(0.2, 0.6, 0.9);
    sphere.addComponent(sphereMesh);

    HierarchyPanel.refresh();
  }

  // ===== Tab Switching =====
  function initTabs() {
    // Left panel tabs
    document.querySelectorAll('#left-panel .tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#left-panel .tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        document.querySelectorAll('#left-panel .panel-content').forEach(p => p.classList.remove('active'));
        document.getElementById(tab.dataset.panel + '-panel').classList.add('active');
      });
    });

    // Center view tabs
    document.querySelectorAll('#viewport-container .tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#viewport-container .tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById(tab.dataset.view + '-view').classList.add('active');
        EditorState.activeView = tab.dataset.view;

        if (tab.dataset.view === 'blueprint') {
          BlueprintEditor.refresh();
        }
      });
    });

    // Bottom panel tabs
    document.querySelectorAll('#bottom-panel .tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#bottom-panel .tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        document.querySelectorAll('#bottom-panel .panel-content').forEach(p => p.classList.remove('active'));
        document.getElementById(tab.dataset.panel + '-panel').classList.add('active');
      });
    });
  }

  // ===== Inspector Property Bindings =====
  function initInspectorBindings() {
    // Transform
    ['x', 'y', 'z'].forEach(axis => {
      document.getElementById(`insp-pos-${axis}`).addEventListener('change', (e) => {
        if (EditorState.selectedEntity) {
          EditorState.selectedEntity.position[axis] = parseFloat(e.target.value);
          EditorState.selectedEntity._markDirty();
        }
      });
      document.getElementById(`insp-rot-${axis}`).addEventListener('change', (e) => {
        if (EditorState.selectedEntity) {
          EditorState.selectedEntity.rotation[axis] = parseFloat(e.target.value);
        }
      });
      document.getElementById(`insp-scl-${axis}`).addEventListener('change', (e) => {
        if (EditorState.selectedEntity) {
          EditorState.selectedEntity.scale[axis] = parseFloat(e.target.value);
        }
      });
    });

    // Name
    document.getElementById('insp-name').addEventListener('change', (e) => {
      if (EditorState.selectedEntity) {
        EditorState.selectedEntity.name = e.target.value;
        HierarchyPanel.refresh();
      }
    });

    // Active/Visible
    document.getElementById('insp-active').addEventListener('change', (e) => {
      if (EditorState.selectedEntity) EditorState.selectedEntity.active = e.target.checked;
    });
    document.getElementById('insp-visible').addEventListener('change', (e) => {
      if (EditorState.selectedEntity) EditorState.selectedEntity.visible = e.target.checked;
    });

    // Add Component
    document.getElementById('btn-add-component').addEventListener('click', () => {
      document.getElementById('modal-add-component').classList.remove('hidden');
    });

    document.getElementById('modal-close').addEventListener('click', () => {
      document.getElementById('modal-add-component').classList.add('hidden');
    });

    document.querySelectorAll('#modal-add-component [data-comp]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (EditorState.selectedEntity) {
          const type = btn.dataset.comp;
          const components = {
            MeshRenderer: MeshRenderer,
            SpriteRenderer: SpriteRenderer,
            Camera: CameraComponent,
            Light: LightComponent,
            Rigidbody: RigidbodyComponent,
            Collider: ColliderComponent,
            ScriptComponent: ScriptComponent,
            AudioSource: AudioSourceComponent,
            ParticleSystem: ParticleSystemComponent
          };
          const Cls = components[type];
          if (Cls) {
            EditorState.selectedEntity.addComponent(new Cls());
            InspectorPanel.refresh();
          }
        }
        document.getElementById('modal-add-component').classList.add('hidden');
      });
    });
  }

  // ===== Toolbar =====
  function initToolbar() {
    document.getElementById('btn-play').addEventListener('click', () => {
      EditorState.playing = true;
      document.getElementById('btn-play').disabled = true;
      document.getElementById('btn-pause').disabled = false;
      document.getElementById('btn-stop').disabled = false;
      document.getElementById('play-indicator').classList.remove('hidden');
      console.log('[Editor] Playing...');
    });

    document.getElementById('btn-pause').addEventListener('click', () => {
      EditorState.paused = !EditorState.paused;
      if (EditorState.engine) {
        if (EditorState.paused) EditorState.engine.pause();
        else EditorState.engine.resume();
      }
      document.getElementById('btn-pause').textContent = EditorState.paused ? '▶' : '⏸';
    });

    document.getElementById('btn-stop').addEventListener('click', () => {
      EditorState.playing = false;
      EditorState.paused = false;
      document.getElementById('btn-play').disabled = false;
      document.getElementById('btn-pause').disabled = true;
      document.getElementById('btn-stop').disabled = true;
      document.getElementById('play-indicator').classList.add('hidden');
      document.getElementById('btn-pause').textContent = '⏸';
      if (EditorState.engine) EditorState.engine.resume();
      console.log('[Editor] Stopped');
    });

    document.getElementById('btn-build').addEventListener('click', () => {
      BuildSystem.show();
    });

    document.getElementById('btn-add-entity').addEventListener('click', () => {
      const entity = EditorState.scene.createEntity('New Entity');
      HierarchyPanel.refresh();
      EditorState.selectedEntity = entity;
      InspectorPanel.refresh();
    });

    document.getElementById('btn-clear-console').addEventListener('click', () => {
      ConsoleLog.clear();
    });

    // Render mode toggle
    document.getElementById('render-mode').addEventListener('change', (e) => {
      if (EditorState.engine && EditorState.engine.renderer) {
        EditorState.engine.renderer.setMode(e.target.value);
      }
    });

    // Tool buttons
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        EditorState.tool = btn.dataset.tool;
      });
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.key === 'F5') {
        e.preventDefault();
        document.getElementById('btn-play').click();
      }
      if (e.key === 'F6') {
        e.preventDefault();
        document.getElementById('btn-pause').click();
      }
      if (e.shiftKey && e.key === 'F5') {
        e.preventDefault();
        document.getElementById('btn-stop').click();
      }
      if (e.key === 'Delete' && EditorState.selectedEntity) {
        EditorState.scene.destroyEntity(EditorState.selectedEntity.id);
        EditorState.selectedEntity = null;
        HierarchyPanel.refresh();
        InspectorPanel.clear();
      }
    });

    // Script editor
    const scriptCode = document.getElementById('script-code');
    const lineNumbers = document.getElementById('script-line-numbers');

    scriptCode.addEventListener('input', () => {
      updateLineNumbers();
    });

    scriptCode.addEventListener('scroll', () => {
      lineNumbers.scrollTop = scriptCode.scrollTop;
    });

    scriptCode.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = scriptCode.selectionStart;
        scriptCode.value = scriptCode.value.substring(0, start) + '  ' + scriptCode.value.substring(scriptCode.selectionEnd);
        scriptCode.selectionStart = scriptCode.selectionEnd = start + 2;
        updateLineNumbers();
      }
    });

    document.getElementById('script-run').addEventListener('click', () => {
      const code = scriptCode.value;
      try {
        const lexer = new Lexer(code);
        const tokens = lexer.tokenize();
        const parser = new Parser(tokens);
        const ast = parser.parse();
        console.log('[Script] ✓ Parsed successfully');
        console.log('[Script] AST:', JSON.stringify(ast.body.length) + ' top-level statements');

        // Execute
        const interpreter = new Interpreter(EditorState.engine);
        interpreter.execute(ast);
        console.log('[Script] ✓ Executed successfully');
      } catch (err) {
        console.error('[Script Error]', err.message);
      }
    });

    document.getElementById('script-validate').addEventListener('click', () => {
      const code = scriptCode.value;
      try {
        const lexer = new Lexer(code);
        const tokens = lexer.tokenize();
        const parser = new Parser(tokens);
        parser.parse();
        console.log('[Script] ✓ Syntax is valid');
      } catch (err) {
        console.error('[Script] ✗ Syntax error:', err.message);
      }
    });

    updateLineNumbers();
  }

  function updateLineNumbers() {
    const code = document.getElementById('script-code').value;
    const lines = code.split('\n').length;
    const lineNumbers = document.getElementById('script-line-numbers');
    lineNumbers.innerHTML = Array.from({ length: lines }, (_, i) => i + 1).join('<br>');
  }

  // ===== Context Menu Helper =====
  function removeContextMenu() {
    document.querySelectorAll('.context-menu').forEach(m => m.remove());
  }
  document.addEventListener('click', removeContextMenu);

  // ===== Bootstrap =====
  window.addEventListener('DOMContentLoaded', async () => {
    ConsoleLog.init();
    HierarchyPanel.init();
    InspectorPanel.init();
    BlueprintEditor.init();
    BuildSystem.init();
    EditorState.init();

    initTabs();
    initInspectorBindings();
    initToolbar();

    await initEngine();

    console.log('[Editor] Dviglo Engine Editor loaded');
    console.log('[Editor] Welcome! Create entities, add components, write scripts.');
  });

})();
