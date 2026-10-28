import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import './CustomDatePicker.css';

const POPUP_W = 280;
const POPUP_H = 340; // tallest month incl. padding

// Fixed screen position next to the field: above it when it fits on screen, otherwise below
const floatingStyle = (field, alignRight) => {
  const r = field.getBoundingClientRect();
  const below = window.innerHeight - r.bottom;
  const up = r.top >= POPUP_H + 8 || r.top > below;
  const left = Math.min(Math.max(8, alignRight ? r.right - POPUP_W : r.left), window.innerWidth - POPUP_W - 8);
  return up
    ? { position: 'fixed', left, bottom: window.innerHeight - r.top + 4, top: 'auto', margin: 0 }
    : { position: 'fixed', left, top: r.bottom + 4, margin: 0 };
};

/**
 * placement: 'down' (default) opens under the field inside its container.
 * 'auto' floats above everything (never cut off by a popup's scroll area) and opens upward
 * whenever there is room above on the screen, otherwise downward.
 */
const CustomDatePicker = ({ value, onChange, placeholder = "Select date", disabled = false, alignRight = false, placement = 'down' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [floatPos, setFloatPos] = useState(null);
  const floating = placement === 'auto';

  // currentMonth holds the month currently being viewed in the calendar
  const [currentMonth, setCurrentMonth] = useState(value ? new Date(value) : new Date());
  const datePickerRef = useRef(null);
  const popupRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      const inField = datePickerRef.current && datePickerRef.current.contains(event.target);
      const inPopup = popupRef.current && popupRef.current.contains(event.target);
      if (!inField && !inPopup) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // A floating calendar would drift away from its field on scroll / resize, so close it
  useEffect(() => {
    if (!floating || !isOpen) return undefined;
    const close = (e) => { if (!popupRef.current || !popupRef.current.contains(e.target)) setIsOpen(false); };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [floating, isOpen]);

  // When value changes externally, update current viewed month
  useEffect(() => {
    if (value) {
      setCurrentMonth(new Date(value));
    }
  }, [value]);

  const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay();

  const handlePrevMonth = (e) => {
    e.stopPropagation();
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = (e) => {
    e.stopPropagation();
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const handleDateSelect = (day) => {
    const selectedDate = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
    onChange(selectedDate);
    setIsOpen(false);
  };

  const formatDate = (date) => {
    if (!date) return '';
    const d = date.getDate().toString().padStart(2, '0');
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
  };

  const weekDays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  return (
    <div className={`custom-datepicker ${disabled ? 'disabled' : ''}`} ref={datePickerRef}>
      <div 
        className={`datepicker-header ${isOpen ? 'open' : ''}`} 
        onClick={() => {
          if (disabled) return;
          if (!isOpen && floating && datePickerRef.current) setFloatPos(floatingStyle(datePickerRef.current, alignRight));
          setIsOpen(!isOpen);
        }}
      >
        <span className={value ? 'selected-text' : 'placeholder-text'}>
          {value ? formatDate(value) : placeholder}
        </span>
        {value ? (
          <X 
            className="datepicker-icon" 
            style={{ cursor: 'pointer', zIndex: 10 }}
            onClick={(e) => {
              e.stopPropagation();
              onChange(null);
            }} 
          />
        ) : (
          <CalendarIcon className="datepicker-icon" />
        )}
      </div>

      {isOpen && !disabled && (() => {
        const popup = (
        <div
          ref={popupRef}
          className={`datepicker-popup ${floating ? 'floating' : ''}`}
          style={floating ? floatPos || {} : (alignRight ? { left: 'auto', right: 0 } : {})}
        >
          <div className="calendar-header">
            <button type="button" className="calendar-nav-btn" onClick={handlePrevMonth}>
              <ChevronLeft size={18} />
            </button>
            <div className="calendar-title">
              {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </div>
            <button type="button" className="calendar-nav-btn" onClick={handleNextMonth}>
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="calendar-grid">
            {weekDays.map(day => (
              <div key={day} className="calendar-weekday">{day}</div>
            ))}
            
            {/* Empty slots for days before the 1st of the month */}
            {Array.from({ length: firstDayOfMonth }).map((_, i) => (
              <div key={`empty-${i}`} className="calendar-day empty"></div>
            ))}
            
            {/* Actual days */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const isSelected = value && 
                                 value.getDate() === day && 
                                 value.getMonth() === currentMonth.getMonth() && 
                                 value.getFullYear() === currentMonth.getFullYear();
                                 
              const isToday = new Date().getDate() === day && 
                              new Date().getMonth() === currentMonth.getMonth() && 
                              new Date().getFullYear() === currentMonth.getFullYear();

              return (
                <div 
                  key={day} 
                  className={`calendar-day ${isSelected ? 'selected' : ''} ${isToday && !isSelected ? 'today' : ''}`}
                  onClick={() => handleDateSelect(day)}
                >
                  {day}
                </div>
              );
            })}
          </div>
        </div>
        );
        return floating ? createPortal(popup, document.body) : popup;
      })()}
    </div>
  );
};

export default CustomDatePicker;
