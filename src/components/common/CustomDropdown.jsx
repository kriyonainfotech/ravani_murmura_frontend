import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Plus } from 'lucide-react';
import './CustomDropdown.css';

const LIST_MAX_H = 240; // same as .dropdown-list max-height
const OPTION_H = 40;

// Fixed screen position for a floating list: below the field when it fits on screen, otherwise above
const floatingListStyle = (field, optionCount) => {
  const r = field.getBoundingClientRect();
  const listH = Math.min(LIST_MAX_H, Math.max(1, optionCount) * OPTION_H + 10);
  const below = window.innerHeight - r.bottom;
  const up = below < listH + 8 && r.top > below;
  const base = { position: 'fixed', left: r.left, width: r.width, right: 'auto', margin: 0 };
  return up
    ? { ...base, top: 'auto', bottom: window.innerHeight - r.top + 4 }
    : { ...base, top: r.bottom + 4 };
};

/**
 * placement: 'down' (default) opens under the field inside its container.
 * 'auto' floats above everything (never cut off inside a popup, so no scrolling) and opens
 * upward when there is no room below on the screen.
 */
const CustomDropdown = ({ options = [], value, onChange, placeholder = "Select...", disabled = false, onAddNew, placement = 'down' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [floatPos, setFloatPos] = useState(null);
  const floating = placement === 'auto';
  const dropdownRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // Place the floating list each time it opens
  useLayoutEffect(() => {
    if (floating && isOpen && dropdownRef.current) setFloatPos(floatingListStyle(dropdownRef.current, options.length + (onAddNew ? 1 : 0)));
  }, [floating, isOpen, options.length, onAddNew]);

  // A floating list would drift away from its field on scroll / resize, so close it
  useEffect(() => {
    if (!floating || !isOpen) return undefined;
    const close = (e) => { if (!listRef.current || !listRef.current.contains(e.target)) setIsOpen(false); };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [floating, isOpen]);

  // Click outside detection
  useEffect(() => {
    const handleClickOutside = (event) => {
      const inList = listRef.current && listRef.current.contains(event.target);
      if (dropdownRef.current && !dropdownRef.current.contains(event.target) && !inList) {
        if (searchTerm.trim() !== '') {
          const exactMatch = options.find(opt => opt.label.toLowerCase() === searchTerm.trim().toLowerCase());
          if (exactMatch) {
            onChange(exactMatch);
          } else if (onAddNew) {
            onAddNew(searchTerm.trim());
          }
        }
        setIsOpen(false);
        setSearchTerm(''); // Reset search on close
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [searchTerm, options, onAddNew, onChange]);

  const handleSelect = (option) => {
    if (!disabled) {
      onChange(option);
      setIsOpen(false);
      setSearchTerm('');
    }
  };

  const handleAddNewFromSearch = () => {
    if (searchTerm.trim() && onAddNew) {
      onAddNew(searchTerm.trim());
      setIsOpen(false);
      setSearchTerm('');
    }
  };

  const selectedOption = options.find((opt) => opt.value === value);
  const displayValue = isOpen ? searchTerm : (selectedOption ? selectedOption.label : (value || ''));

  const filteredOptions = options.filter(opt => 
    opt.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const exactMatchExists = options.some(
    opt => opt.label.toLowerCase() === searchTerm.trim().toLowerCase()
  );

  return (
    <div className={`custom-dropdown ${disabled ? 'disabled' : ''}`} ref={dropdownRef}>
      <div 
        className={`dropdown-header ${isOpen ? 'open' : ''}`} 
        onClick={() => {
          if (!disabled) {
            setIsOpen(true);
            inputRef.current?.focus();
          }
        }}
        style={{ cursor: disabled ? 'not-allowed' : 'text' }}
      >
        <input
          ref={inputRef}
          type="text"
          className="dropdown-search-input"
          value={displayValue}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => {
            if (!isOpen) setIsOpen(true);
            setSearchTerm(e.target.value);
            // If they clear the input, clear the selection
            if (e.target.value === '' && !isOpen) {
               onChange({ value: '', label: '' });
            }
          }}
          onBlur={(e) => {
            // Allow time for option click to register
            setTimeout(() => {
              if (isOpen) {
                if (searchTerm.trim() !== '') {
                  const exactMatch = options.find(opt => opt.label.toLowerCase() === searchTerm.trim().toLowerCase());
                  if (exactMatch) {
                    onChange(exactMatch);
                  } else if (onAddNew) {
                    onAddNew(searchTerm.trim());
                  }
                }
                setIsOpen(false);
                setSearchTerm('');
              }
            }, 150);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (searchTerm.trim() && !exactMatchExists && onAddNew) {
                handleAddNewFromSearch();
              } else if (filteredOptions.length > 0) {
                handleSelect(filteredOptions[0]);
              }
            }
          }}
          style={{
            border: 'none',
            outline: 'none',
            background: 'transparent',
            width: '100%',
            color: 'inherit',
            fontFamily: 'inherit',
            fontSize: 'inherit'
          }}
        />
        <ChevronDown 
          className={`dropdown-icon ${isOpen ? 'rotated' : ''}`} 
          style={{ cursor: 'pointer' }}
          onClick={(e) => {
            e.stopPropagation();
            if (!disabled) setIsOpen(!isOpen);
          }}
        />
      </div>

      {isOpen && !disabled && (() => {
        const list = (
        <div
          ref={listRef}
          className={`dropdown-list ${floating ? 'floating' : ''}`}
          style={floating ? floatPos || { visibility: 'hidden' } : undefined}
        >
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => (
              <div
                key={option.value}
                className={`dropdown-option ${option.value === value ? 'selected' : ''}`}
                onClick={() => handleSelect(option)}
              >
                {option.label}
              </div>
            ))
          ) : (
            !onAddNew && <div className="dropdown-empty">No options found</div>
          )}
          
          {/* Inline Add New Option based on search term */}
          {onAddNew && searchTerm.trim() !== '' && !exactMatchExists && (
            <div 
              className="dropdown-option add-new-option"
              onClick={handleAddNewFromSearch}
              style={{
                borderTop: filteredOptions.length > 0 ? '1px solid var(--color-border)' : 'none',
                color: 'var(--color-primary)',
                fontWeight: '600',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <Plus size={16} />
              Add "{searchTerm.trim()}"
            </div>
          )}
        </div>
        );
        return floating ? createPortal(list, document.body) : list;
      })()}
    </div>
  );
};

export default CustomDropdown;
