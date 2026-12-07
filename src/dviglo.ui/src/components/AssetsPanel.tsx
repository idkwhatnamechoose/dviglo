import { useRef, useState } from 'react'
import { Box, FileImage, FolderOpen, Grid2X2, List, Search, Upload } from 'lucide-react'
import { useEditor } from '../state/editorStore'
import { makeId } from '../engine/sampleScene'
import { AssetIcon, IconButton } from './ui'

export function AssetsPanel() {
  const editor = useEditor()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [layout, setLayout] = useState<'grid' | 'list'>('grid')
  const assets = editor.assets.filter((asset) => asset.name.toLowerCase().includes(query.toLowerCase()))

  const addAssetToScene = (assetId: string) => {
    const asset = editor.assets.find((item) => item.id === assetId)
    if (!asset) return
    if (asset.kind === 'script') {
      editor.setBottomTab('script')
      editor.log(`Открыт скрипт ${asset.name}.`)
      return
    }
    const nodeId = editor.addNode('Sprite2D')
    editor.updateNode(nodeId, { sprite: { assetId, color: asset.color, width: asset.id === 'background' ? 1280 : 160, height: asset.id === 'background' ? 720 : asset.id === 'player' ? 56 : asset.id === 'crystal' ? 52 : 40 } }, false)
  }

  const handleImport = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      editor.log('Поддерживаются только изображения.', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      editor.importAsset({ id: makeId('asset'), name: file.name, kind: 'sprite', color: '#8b9dc3', description: 'Импортированное изображение', src: String(reader.result) })
    }
    reader.readAsDataURL(file)
  }

  return (
    <aside className="panel assets-panel">
      <div className="panel-header">
        <span>Файлы</span>
        <div className="panel-header-actions">
          <IconButton label="Импортировать ассет" onClick={() => inputRef.current?.click()}><Upload size={14} /></IconButton>
          <IconButton label="Открыть папку" onClick={() => editor.log('Папка ассетов: res://assets/', 'info')}><FolderOpen size={14} /></IconButton>
          <span className="toolbar-divider" />
          <IconButton label="Сетка" active={layout === 'grid'} onClick={() => setLayout('grid')}><Grid2X2 size={13} /></IconButton>
          <IconButton label="Список" active={layout === 'list'} onClick={() => setLayout('list')}><List size={14} /></IconButton>
        </div>
      </div>
      <div className="assets-path"><Box size={12} /><span>res://assets</span><small>{editor.assets.length}</small></div>
      <div className="asset-search"><Search size={12} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Фильтр…" /></div>
      <div className={`asset-grid ${layout}`}>
        {assets.map((asset) => (
          <button key={asset.id} className="asset-card" title={asset.description} draggable onDragStart={(event) => event.dataTransfer.setData('application/dviglo-asset', asset.id)} onClick={() => addAssetToScene(asset.id)} onDoubleClick={() => addAssetToScene(asset.id)}>
            <span className="asset-thumb">{asset.src ? <img src={asset.src} alt="" /> : <AssetIcon id={asset.id} size={asset.kind === 'script' ? 22 : 24} />}</span>
            <span className="asset-name">{asset.name}</span>
          </button>
        ))}
        {!assets.length && <div className="asset-empty">Ничего не найдено</div>}
      </div>
      <button className="import-dropzone" onClick={() => inputRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); handleImport(event.dataTransfer.files[0]) }}>
        <FileImage size={15} /><span>Перетащите изображение</span>
      </button>
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={(event) => handleImport(event.target.files?.[0])} />
    </aside>
  )
}
