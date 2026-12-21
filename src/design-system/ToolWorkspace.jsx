import { Children, cloneElement, isValidElement, useEffect, useRef, useState } from 'react'
import PublicationPreview from './PublicationPreview'
import { ActionTarget } from './actionTarget'

// Panels stay mounted when changing views: drafts and selected instruments persist.
// Desktop shows both columns; mobile shows one focused view at a time.
export default function ToolWorkspace({ children, className = '', reserveActionSpace = false, actions, renderImage, imageContent, imageAlt, imageFilename, validUntil, imageDisabled, view: controlledView, onViewChange, publicationTab, onPublicationTabChange }) {
  const [localView, setLocalView] = useState('settings')
  const view = controlledView ?? localView
  function setView(next) { setLocalView(next); onViewChange?.(next) }
  const container = useRef(null)
  const [actionTarget, setActionTarget] = useState(null)
  useEffect(() => {
    if (!actionTarget) return
    const viewRoot = container.current
    const workspace = reserveActionSpace && viewRoot.closest('.workspace')
    const observer = new ResizeObserver(() => {
      const height = actionTarget.getBoundingClientRect().height
      viewRoot.style.setProperty('--action-height', `${height + 24}px`)
      if (workspace) workspace.style.setProperty('--reserved-actions', `${height}px`)
    })
    observer.observe(actionTarget)
    return () => {
      observer.disconnect()
      if (workspace) workspace.style.removeProperty('--reserved-actions')
    }
  }, [actionTarget, reserveActionSpace])
  function show(next) {
    setView(next)
    if (container.current?.getBoundingClientRect().top < 0) container.current.scrollIntoView({ block: 'start' })
  }
  return <div ref={container} className="workspace-tool-view" data-view={view} data-reserve-actions={reserveActionSpace || undefined}>
    <div className="workspace-view-switch" role="group" aria-label="Afficher une partie de l’outil">
      <button type="button" aria-pressed={view === 'settings'} onClick={() => show('settings')}>Réglages</button>
      <button type="button" aria-pressed={view === 'preview'} onClick={() => show('preview')}>Aperçu</button>
    </div>
    <ActionTarget.Provider value={actionTarget}>
      <div className={`workspace-tool-columns ${className}`}>{Children.map(children, child => {
        if (!isValidElement(child) || !child.props.className?.split(' ').includes('tool-preview') || (!renderImage && !imageContent)) return child
        return <div className="tool-preview studio-preview"><PublicationPreview {...{ renderImage, imageContent, imageAlt, imageFilename, validUntil, imageDisabled }} tab={publicationTab} onTabChange={onPublicationTabChange}>{cloneElement(child, { className: child.props.className.replace(/\btool-preview\b/g, '') })}</PublicationPreview></div>
      })}</div>
      <div ref={setActionTarget} className="workspace-actions" role="group" aria-label="Actions de publication">{actions}</div>
    </ActionTarget.Provider>
  </div>
}

