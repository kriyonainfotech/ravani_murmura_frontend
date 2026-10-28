import React, { useState, useRef, useEffect } from 'react';
import { Clock } from 'lucide-react';
import './CustomTimePicker.css';

const CustomTimePicker = ({ value, onChange, placeholder = "Select time", disabled = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const timePickerRef = useRef(null);

  // Default states for the picker
  const [hour, setHour] = useState('12');
  const [minute, setMinute] = useState('00');
  const [period, setPeriod] = useState('AM');

  // Parse external value if provided (e.g. "10:30 AM")
  useEffect(() => {
    if (value) {
      const match = value.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
      if (match) {
        setHour(match[1].padStart(2, '0'));
        setMinute(match[2]);
        setPeriod(match[3].toUpperCase());
      }
    }
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (timePickerRef.current && !timePickerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const triggerChange = (newHour, newMinute, newPeriod) => {
    const formattedTime = `${parseInt(newHour, 10)}:${newMinute.padStart(2, '0')} ${newPeriod}`;
    if (onChange) {
      onChange(formattedTime);
    }
  };

  const handleHourChange = (e) => {
    let val = parseInt(e.target.value, 10);
    if (isNaN(val)) val = 12;
    if (val > 12) val = 12;
    if (val < 1) val = 1;
    const strVal = val.toString();
    setHour(strVal);
    triggerChange(strVal, minute, period);
  };

  const handleMinuteChange = (e) => {
    let val = parseInt(e.target.value, 10);
    if (isNaN(val)) val = 0;
    if (val > 59) val = 59;
    if (val < 0) val = 0;
    const strVal = val.toString().padStart(2, '0');
    setMinute(strVal);
    triggerChange(hour, strVal, period);
  };

  const handlePeriodChange = (newPeriod) => {
    setPeriod(newPeriod);
    triggerChange(hour, minute, newPeriod);
  };

  return (
    <div className={`custom-timepicker ${disabled ? 'disabled' : ''}`} ref={timePickerRef}>
      <div 
        className={`timepicker-header ${isOpen ? 'open' : ''}`} 
        onClick={() => !disabled && setIsOpen(!isOpen)}
      >
        <span className={value ? 'selected-text' : 'placeholder-text'}>
          {value || placeholder}
        </span>
        <Clock className="timepicker-icon" />
      </div>

      {isOpen && !disabled && (
        <div className="timepicker-popup">
          <div className="time-inputs-container">
            {/* Hour Input */}
            <div className="time-input-group">
              <input 
                type="number" 
                className="time-input" 
                value={hour} 
                onChange={handleHourChange}
                onBlur={() => {
                  const formatted = hour.padStart(2, '0');
                  setHour(formatted);
                  triggerChange(formatted, minute, period);
                }}
                min="1" 
                max="12"
              />
              <span className="time-label">Hour</span>
            </div>
            
            <span className="time-separator">:</span>
            
            {/* Minute Input */}
            <div className="time-input-group">
              <input 
                type="number" 
                className="time-input" 
                value={minute} 
                onChange={handleMinuteChange}
                onBlur={() => {
                  const formatted = minute.padStart(2, '0');
                  setMinute(formatted);
                  triggerChange(hour, formatted, period);
                }}
                min="0" 
                max="59"
              />
              <span className="time-label">Min</span>
            </div>

            {/* AM/PM Toggle */}
            <div className="period-toggle">
              <button 
                type="button" 
                className={`period-btn ${period === 'AM' ? 'active' : ''}`}
                onClick={() => handlePeriodChange('AM')}
              >
                AM
              </button>
              <button 
                type="button" 
                className={`period-btn ${period === 'PM' ? 'active' : ''}`}
                onClick={() => handlePeriodChange('PM')}
              >
                PM
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomTimePicker;
