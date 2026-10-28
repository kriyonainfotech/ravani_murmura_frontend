import React, { useEffect } from 'react';
import { X } from 'lucide-react';

/**
 * Shared modal shell so every popup has the same title, close (X) button,
 * spacing and footer.
 *
 * size: 'sm' | 'md' (default) | 'lg' | 'xl'
 * footer: optional node rendered in the bottom action bar
 * as: render the body+footer inside a <form> by passing onSubmit
 */
const Modal = ({ isOpen = true, title, subtitle, onClose, size = 'md', footer, onSubmit, children, bodyStyle }) => {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sizeClass = size === 'md' ? '' : `modal-${size}`;
  const Wrapper = onSubmit ? 'form' : 'div';
  const wrapperProps = onSubmit
    ? { onSubmit, style: { display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 } }
    : { style: { display: 'contents' } };

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div className={`modal ${sizeClass}`} role="dialog" aria-modal="true">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">{title}</h2>
            {subtitle && <p className="page-subtitle" style={{ marginTop: 2 }}>{subtitle}</p>}
          </div>
          {onClose && (
            <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          )}
        </div>
        <Wrapper {...wrapperProps}>
          <div className="modal-body" style={bodyStyle}>{children}</div>
          {footer && <div className="modal-footer">{footer}</div>}
        </Wrapper>
      </div>
    </div>
  );
};

export default Modal;
