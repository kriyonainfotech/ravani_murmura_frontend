import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';

const StatusDropdown = ({ status, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getBackgroundColor = (val) => {
    return val === 'Completed' ? 'var(--color-success)' : 'var(--color-warning)';
  };
  const getSoftBackground = (val) => (val === 'Completed' ? 'var(--color-success-bg)' : 'var(--color-warning-bg)');
  const getTextColor = (val) => (val === 'Completed' ? 'var(--color-success-text)' : 'var(--color-warning-text)');

  const handleSelect = (newStatus) => {
    onChange(newStatus);
    setIsOpen(false);
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative', display: 'inline-block' }}>
      <div 
        onClick={() => setIsOpen(!isOpen)}
        style={{
          padding: '4px 10px',
          borderRadius: '999px',
          fontSize: '12px',
          fontWeight: '600',
          backgroundColor: getSoftBackground(status),
          color: getTextColor(status),
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          userSelect: 'none'
        }}
      >
        {status}
        <ChevronDown size={14} style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }} />
      </div>

      {isOpen && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          marginTop: '4px',
          backgroundColor: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: '8px',
          boxShadow: '0 10px 24px rgba(16, 24, 40, 0.12)',
          padding: '4px',
          zIndex: 100,
          overflow: 'hidden',
          minWidth: '120px'
        }}>
          {['Pending', 'Completed'].map((opt) => (
            <div
              key={opt}
              onClick={() => handleSelect(opt)}
              style={{
                padding: '8px 10px',
                borderRadius: '6px',
                fontSize: '13px',
                fontWeight: '500',
                cursor: 'pointer',
                color: 'var(--color-text)',
                backgroundColor: status === opt ? 'rgba(0,0,0,0.05)' : 'transparent',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
              onMouseEnter={(e) => e.target.style.backgroundColor = 'rgba(0,0,0,0.05)'}
              onMouseLeave={(e) => {
                if (status !== opt) {
                  e.target.style.backgroundColor = 'transparent';
                }
              }}
            >
              <div style={{
                width: '8px',
                height: '8px',
                borderRadius: '4px',
                backgroundColor: getBackgroundColor(opt)
              }} />
              {opt}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default StatusDropdown;
