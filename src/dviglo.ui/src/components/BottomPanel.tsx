import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, CircleAlert, CircleCheck, CircleX, Code2, Download, Info, Play, Save, Terminal, Trash2, TriangleAlert } from 'lucide-react'
import { useEditor } from '../state/editorStore'
import { PLAYER_SCRIPT } from '../engine/sampleScene'
import { IconButton } from './ui'

const ORBITER_SCRIPT = `using Dviglo.Engine;

public sealed class Orbiter : Behaviour2D
{
    [Export] public float Amplitude = 8f;
    [Export] public float Frequency = 1.5f;

    private Vector2 _origin;
    private float _time;

    public override void Ready() => _origin = Node.Position;

    public override void Update(float delta)
    {
        _time += delta;
        Node.Position = new Vector2(
            _origin.X,
            _origin.Y + MathF.Sin(_time * Frequency * MathF.Tau) * Amplitude
        );
    }
}`

export function BottomPanel() {
  const editor = useEditor()
  const [filter, setFilter] = useState<'all' | 'info' | 'success' | 'warning' | 'error'>('all')
  const [scriptFile, setScriptFile] = useState<'PlayerController.cs' | 'Orbiter.cs'>('PlayerController.cs')
  const [code, setCode] = useState(PLAYER_SCRIPT)
  const consoleRef = useRef<HTMLDivElement>(null)
  const entries = editor.consoleEntries.filter((entry) => filter === 'all' || entry.type === filter)

  useEffect(() => { consoleRef.current?.scrollTo({ top: consoleRef.current.scrollHeight }) }, [editor.consoleEntries.length, filter])
  useEffect(() => { setCode(scriptFile === 'PlayerController.cs' ? PLAYER_SCRIPT : ORBITER_SCRIPT) }, [scriptFile])

  const apply = () => {
    if (!editor.selectedNode) {
      editor.log('Сначала выберите узел для применения скрипта.', 'warning')
      return
    }
    const type = scriptFile === 'PlayerController.cs' ? 'PlayerController' : 'Orbiter'
    const speed = Number(code.match(/Speed\s*=\s*([\d.]+)f/)?.[1] || 260)
    const jump = Number(code.match(/JumpForce\s*=\s*([\d.]+)f/)?.[1] || 520)
    const amplitude = Number(code.match(/Amplitude\s*=\s*([\d.]+)f/)?.[1] || 8)
    const frequency = Number(code.match(/Frequency\s*=\s*([\d.]+)f/)?.[1] || 1.5)
    editor.updateNode(editor.selectedNode.id, { script: { type, speed, jumpForce: jump, amplitude, frequency } })
    editor.log(`Параметры ${scriptFile} применены к ${editor.selectedNode.name}. Исходник C# сохранён отдельно.`, 'success')
  }

  const download = () => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url; link.download = scriptFile; link.click(); URL.revokeObjectURL(url)
    editor.log(`${scriptFile} экспортирован.`)
  }

  return (
    <section className="panel bottom-panel">
      <div className="bottom-tabs">
        <button className={editor.bottomTab === 'console' ? 'active' : ''} onClick={() => editor.setBottomTab('console')}><Terminal size={13} />Консоль<span>{editor.consoleEntries.length}</span></button>
        <button className={editor.bottomTab === 'script' ? 'active' : ''} onClick={() => editor.setBottomTab('script')}><Code2 size={13} />Скрипты</button>
        <button className={editor.bottomTab === 'output' ? 'active' : ''} onClick={() => editor.setBottomTab('output')}><Info size={13} />Вывод</button>
        <div className="bottom-tabs-right">
          {editor.bottomTab === 'console' && <><select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="all">Все сообщения</option><option value="info">Информация</option><option value="success">Успех</option><option value="warning">Предупреждения</option><option value="error">Ошибки</option></select><IconButton label="Очистить консоль" onClick={editor.clearConsole}><Trash2 size={13} /></IconButton></>}
          {editor.bottomTab === 'script' && <><span className="script-runtime-note"><i />{editor.runtimeInfo.dotnet ? '.NET runtime подключён' : 'Web runtime · C# исходники'}</span><IconButton label="Скачать скрипт" onClick={download}><Download size={13} /></IconButton><button className="small-primary" onClick={apply}><Check size={12} />Применить</button></>}
          {editor.bottomTab === 'output' && <button className="small-button" onClick={editor.exportScene}><Download size={12} />Экспорт JSON</button>}
        </div>
      </div>
      {editor.bottomTab === 'console' && <div className="console-output" ref={consoleRef}>
        {entries.map((entry) => <div key={entry.id} className={`console-line ${entry.type}`}><span className="console-time">{entry.time}</span>{entry.type === 'success' ? <CircleCheck size={13} /> : entry.type === 'warning' ? <TriangleAlert size={13} /> : entry.type === 'error' ? <CircleX size={13} /> : <Info size={13} />}<span>{entry.message}</span></div>)}
        {!entries.length && <div className="console-empty">Сообщений нет</div>}
      </div>}
      {editor.bottomTab === 'script' && <div className="script-workspace">
        <div className="script-files"><div className="script-files-title">res://scripts <ChevronDown size={11} /></div>{(['PlayerController.cs', 'Orbiter.cs'] as const).map((file) => <button key={file} className={scriptFile === file ? 'active' : ''} onClick={() => setScriptFile(file)}><span className="csharp-file">C#</span>{file}</button>)}</div>
        <div className="code-editor"><div className="line-numbers">{code.split('\n').map((_, index) => <span key={index}>{index + 1}</span>)}</div><textarea spellCheck={false} value={code} onChange={(event) => setCode(event.target.value)} aria-label="Редактор C#" /></div>
        <div className="script-help"><Code2 size={15} /><strong>Настоящий C# исходник</strong><p>Редактор синхронизирует Export-параметры со сценой. Для изменения логики отредактируйте файл в <code>src/Dviglo.Engine/Scripts</code> и пересоберите решение.</p><span><Save size={11} />Ctrl+S сохраняет сцену</span></div>
      </div>}
      {editor.bottomTab === 'output' && <div className="output-grid">
        <div><span className="output-label">ПРОЕКТ</span><strong>Neon Meadow</strong><p>Dviglo Studio · 0.1.0</p></div>
        <div><span className="output-label">СЦЕНА</span><strong>{editor.scene.name}.dviglo.json</strong><p>{editor.scene.width} × {editor.scene.height} · JSON</p></div>
        <div><span className="output-label">RUNTIME</span><strong>{editor.runtimeInfo.engine}</strong><p>{editor.runtimeInfo.note}</p></div>
        <div><span className="output-label">РЕШЕНИЕ</span><strong>Dviglo.Engine + Runner</strong><p>.NET 8 · C# 12</p></div>
      </div>}
    </section>
  )
}
