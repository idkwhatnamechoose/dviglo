import { Box, Circle, GitBranch, RefreshCw } from 'lucide-react'
import { useEditor } from '../state/editorStore'

export function StatusBar() {
  const editor = useEditor()
  return (
    <footer className="statusbar">
      <div className="status-left">
        <button className="runtime-status" onClick={() => void editor.refreshRuntimeInfo()} title="Обновить состояние runtime"><i className={editor.runtimeInfo.dotnet ? 'csharp' : ''} />{editor.runtimeInfo.dotnet ? 'C# runtime активен' : 'Web compatibility runtime'}<RefreshCw size={10} /></button>
        <span><GitBranch size={11} />arena/11e08d22</span>
        <span><Box size={11} />{editor.scene.name}</span>
      </div>
      <div className="status-center">{editor.playState === 'playing' ? 'Симуляция выполняется…' : editor.dirty ? 'Есть несохранённые изменения' : 'Всё готово к работе'}</div>
      <div className="status-right"><span>Строка 1, Стлб 1</span><span>UTF-8</span><span>C# 12</span><span className="status-version">v0.1.0</span></div>
    </footer>
  )
}
