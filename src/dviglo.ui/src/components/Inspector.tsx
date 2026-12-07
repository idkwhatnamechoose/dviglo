import { Box, ChevronRight, Code2, Eye, EyeOff, FileCode2, Image, Lock, Move3D, Settings2, Sparkles, Square, Type, Unlock } from 'lucide-react'
import { useEditor } from '../state/editorStore'
import { ColorField, EmptyState, NodeIcon, NumberField, Section, TextField, Toggle, VectorField } from './ui'

export function Inspector() {
  const editor = useEditor()
  const node = editor.selectedNode

  if (!node) {
    return <aside className="panel inspector-panel"><div className="panel-header"><span>Инспектор</span><Settings2 size={14} /></div><EmptyState icon={<Box size={30} />} title="Узел не выбран" text="Выберите объект в сцене или на холсте" /></aside>
  }

  const update = (patch: Parameters<typeof editor.updateNode>[1]) => editor.updateNode(node.id, patch, false)
  const assetOptions = editor.assets.filter((asset) => asset.kind === 'sprite')

  return (
    <aside className="panel inspector-panel">
      <div className="panel-header"><span>Инспектор</span><div className="panel-header-actions"><button title={node.visible ? 'Скрыть узел' : 'Показать узел'} onClick={() => update({ visible: !node.visible })}>{node.visible ? <Eye size={14} /> : <EyeOff size={14} />}</button><button title={node.locked ? 'Разблокировать' : 'Заблокировать'} onClick={() => update({ locked: !node.locked })}>{node.locked ? <Lock size={13} /> : <Unlock size={13} />}</button></div></div>
      <div className="inspector-scroll">
        <div className="inspector-node-head">
          <span className={`node-type-icon ${node.type.toLowerCase()}`}><NodeIcon type={node.type} size={19} /></span>
          <div><input value={node.name} onChange={(event) => update({ name: event.target.value })} onBlur={() => { if (!node.name.trim()) update({ name: 'Node2D' }) }} /><span>{node.type}</span></div>
          <span className="enabled-check"><input type="checkbox" checked readOnly /><span>✓</span></span>
        </div>

        <Section title="Transform" icon={<Move3D size={13} />}>
          <div onFocus={editor.pushHistory}>
          <VectorField label="Position" value={node.position} step={1} onChange={(position) => update({ position })} />
          <NumberField label="Rotation" value={node.rotation * 180 / Math.PI} step={5} suffix="°" onChange={(value) => update({ rotation: value * Math.PI / 180 })} />
          <VectorField label="Scale" value={node.scale} step={0.1} onChange={(scale) => update({ scale: { x: scale.x || 0.01, y: scale.y || 0.01 } })} />
          <NumberField label="Z Index" value={node.zIndex} step={1} onChange={(zIndex) => update({ zIndex })} />
          </div>
        </Section>

        {node.sprite && <Section title="Sprite2D" icon={<Image size={13} />}>
          <label className="select-field"><span className="field-label">Texture</span><select value={node.sprite.assetId} onChange={(event) => { const asset = assetOptions.find((item) => item.id === event.target.value); update({ sprite: { ...node.sprite!, assetId: event.target.value, color: asset?.color || node.sprite!.color } }) }}>{assetOptions.map((asset) => <option key={asset.id} value={asset.id}>{asset.name}</option>)}</select></label>
          <div className="two-fields"><NumberField label="Width" value={node.sprite.width} min={1} onChange={(width) => update({ sprite: { ...node.sprite!, width } })} /><NumberField label="Height" value={node.sprite.height} min={1} onChange={(height) => update({ sprite: { ...node.sprite!, height } })} /></div>
          <ColorField label="Tint" value={node.sprite.color} onChange={(color) => update({ sprite: { ...node.sprite!, color } })} />
          <Toggle label="Visible" checked={node.visible} onChange={(visible) => update({ visible })} />
        </Section>}

        {node.body && <Section title={node.type === 'StaticBody2D' ? 'StaticBody2D' : 'CharacterBody2D'} icon={<Square size={13} />}>
          <VectorField label="Velocity" value={node.body.velocity} step={10} onChange={(velocity) => update({ body: { ...node.body!, velocity } })} />
          <NumberField label="Gravity" value={node.body.gravity} step={50} suffix="px/s²" onChange={(gravity) => update({ body: { ...node.body!, gravity } })} />
          <Toggle label="Static body" checked={node.body.isStatic} onChange={(isStatic) => update({ body: { ...node.body!, isStatic }, type: isStatic ? 'StaticBody2D' : 'CharacterBody2D' })} />
        </Section>}

        {node.type === 'Label2D' && <Section title="Label2D" icon={<Type size={13} />}>
          <TextField label="Text" value={node.text || ''} onChange={(text) => update({ text })} />
          <NumberField label="Font Size" value={node.fontSize || 24} min={6} onChange={(fontSize) => update({ fontSize })} />
          <ColorField label="Color" value={node.color || '#ffffff'} onChange={(color) => update({ color })} />
        </Section>}

        {node.type === 'Camera2D' && <Section title="Camera2D" icon={<Sparkles size={13} />}>
          <div className="info-callout"><Sparkles size={14} /><span>Камера следует за активным объектом сцены.</span></div>
          <NumberField label="Zoom" value={1} min={0.1} step={0.1} onChange={() => editor.log('Масштаб камеры применяется в игровом режиме.')} />
        </Section>}

        <Section title="Script" icon={<FileCode2 size={13} />} actions={<button className="section-action" title="Открыть редактор скрипта" onClick={() => editor.setBottomTab('script')}><Code2 size={13} /></button>}>
          {node.script ? <>
            <label className="select-field"><span className="field-label">Behaviour</span><select value={node.script.type} onChange={(event) => update({ script: { ...node.script!, type: event.target.value as 'None' | 'PlayerController' | 'Orbiter' } })}><option value="None">None</option><option value="PlayerController">PlayerController.cs</option><option value="Orbiter">Orbiter.cs</option></select></label>
            <div className="script-file-card"><span className="csharp-file">C#</span><div><strong>{node.script.type === 'None' ? 'Нет скрипта' : `${node.script.type}.cs`}</strong><span>{node.script.type === 'None' ? 'Выберите поведение' : 'Dviglo.Engine.Scripts'}</span></div><ChevronRight size={13} /></div>
            {node.script.type === 'PlayerController' && <><NumberField label="Speed" value={node.script.speed} step={10} suffix="px/s" onChange={(speed) => update({ script: { ...node.script!, speed } })} /><NumberField label="Jump Force" value={node.script.jumpForce} step={20} onChange={(jumpForce) => update({ script: { ...node.script!, jumpForce } })} /></>}
            {node.script.type === 'Orbiter' && <><NumberField label="Amplitude" value={node.script.amplitude} step={1} suffix="px" onChange={(amplitude) => update({ script: { ...node.script!, amplitude } })} /><NumberField label="Frequency" value={node.script.frequency} step={0.1} suffix="Hz" onChange={(frequency) => update({ script: { ...node.script!, frequency } })} /></>}
          </> : <button className="attach-script" onClick={() => update({ script: { type: 'PlayerController', speed: 260, jumpForce: 520, amplitude: 0, frequency: 1 } })}><FileCode2 size={16} />Прикрепить C# скрипт</button>}
        </Section>

        <Section title="Node" icon={<Box size={13} />} defaultOpen={false}>
          <TextField label="Unique ID" value={node.id} onChange={() => {}} />
          <Toggle label="Locked" checked={node.locked} onChange={(locked) => update({ locked })} />
        </Section>
      </div>
      <div className="inspector-footer"><span className="status-dot" /> C# компоненты доступны</div>
    </aside>
  )
}
