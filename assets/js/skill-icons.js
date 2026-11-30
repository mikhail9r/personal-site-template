

const SKILL_ICONS = (() => {
  
  const S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const icons = {
    
    'sql':          { color: '#e38c00', svg: `<svg viewBox="0 0 24 24" ${S}><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg>` },
    'базы данных':  { color: '#e38c00', svg: `<svg viewBox="0 0 24 24" ${S}><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg>` },
    
    'frontend': { color: '#61dafb', svg: `<svg viewBox="0 0 24 24" ${S}><rect x="2" y="3" width="20" height="18" rx="2"/><path d="M2 8h20M6 5.5h.01M9.5 5.5h.01"/></svg>` },
    
    'backend': { color: '#7c6cf0', svg: `<svg viewBox="0 0 24 24" ${S}><rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><path d="M6 6.5h.01M6 17.5h.01"/></svg>` },
    'серверная логика': { color: '#7c6cf0', svg: `<svg viewBox="0 0 24 24" ${S}><rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><path d="M6 6.5h.01M6 17.5h.01"/></svg>` },
    
    'адаптивная вёрстка': { color: '#06b6d4', svg: `<svg viewBox="0 0 24 24" ${S}><rect x="2" y="4" width="13" height="10" rx="2"/><path d="M6 18h5"/><rect x="17" y="9" width="5" height="11" rx="1.5"/></svg>` },
    
    'telegram-боты': { color: '#26a5e4', svg: `<svg viewBox="0 0 24 24" ${S}><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>` },
    
    'скрипты': { color: '#4eaa25', svg: `<svg viewBox="0 0 24 24" ${S}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M10 13l-2 2 2 2M14 13l2 2-2 2"/></svg>` },
    
    'интеграция api': { color: '#ff6c37', svg: `<svg viewBox="0 0 24 24" ${S}><circle cx="5" cy="12" r="3"/><circle cx="19" cy="5" r="3"/><circle cx="19" cy="19" r="3"/><path d="M7.8 10.6l8.4-4.2M7.8 13.4l8.4 4.2"/></svg>` },
    
    'cli': { color: '#4eaa25', svg: `<svg viewBox="0 0 24 24" ${S}><rect x="2" y="3" width="20" height="18" rx="2"/><path d="M6 9l3 3-3 3M12 15h6"/></svg>` },
    
    'кибербезопасность': { color: '#3fb950', svg: `<svg viewBox="0 0 24 24" ${S}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>` },
    
    'безопасная разработка': { color: '#3fb950', svg: `<svg viewBox="0 0 24 24" ${S}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 11.5l2 2 4-4"/></svg>` },
  };

  
  const fallback = { color: 'var(--accent)', svg: `<svg viewBox="0 0 24 24" ${S}><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/></svg>` };

  return {
    get(name) {
      const key = (name || '').toLowerCase().trim();
      return icons[key] || fallback;
    },
    
    has(name) {
      const key = (name || '').toLowerCase().trim();
      return !!icons[key];
    }
  };
})();
