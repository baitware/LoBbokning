'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Calendar, X } from 'lucide-react';
import { formatDateHuman } from '@/lib/date-format';

interface DateRangePickerProps {
  pickupDate: string;
  returnDate: string;
  onPickupChange: (date: string) => void;
  onReturnChange: (date: string) => void;
  className?: string;
}

export default function DateRangePicker({ 
  pickupDate, 
  returnDate, 
  onPickupChange, 
  onReturnChange,
  className = ""
}: DateRangePickerProps) {
  const [showPicker, setShowPicker] = useState(false);
  const [settingMode, setSettingMode] = useState<'pickup' | 'return'>('pickup'); // Track which date we're setting
  const [currentMonth, setCurrentMonth] = useState(() => {
    if (pickupDate) {
      const date = new Date(pickupDate);
      return new Date(date.getFullYear(), date.getMonth(), 1);
    }
    return new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  });

  const isSunday = (date: Date) => date.getDay() === 0;
  
  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    return formatDateHuman(dateStr);
  };

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDate = new Date(firstDay);
    
    // Start from Monday of the week containing the first day
    const dayOfWeek = (firstDay.getDay() + 6) % 7; // Convert Sunday=0 to Monday=0
    startDate.setDate(firstDay.getDate() - dayOfWeek);
    
    const days = [];
    const current = new Date(startDate);
    
    // Generate 6 weeks worth of days
    for (let i = 0; i < 42; i++) {
      days.push(new Date(current));
      current.setDate(current.getDate() + 1);
    }
    
    return days;
  };

  const isInBookingRange = (date: Date) => {
    if (!pickupDate || !returnDate) return false;
    const pickup = new Date(pickupDate);
    const returnD = new Date(returnDate);
    const current = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const pickupDay = new Date(pickup.getFullYear(), pickup.getMonth(), pickup.getDate());
    const returnDay = new Date(returnD.getFullYear(), returnD.getMonth(), returnD.getDate());
    
    return current >= pickupDay && current <= returnDay;
  };

  const isPickupDay = (date: Date) => {
    if (!pickupDate) return false;
    const pickup = new Date(pickupDate);
    return date.getFullYear() === pickup.getFullYear() &&
           date.getMonth() === pickup.getMonth() &&
           date.getDate() === pickup.getDate();
  };

  const isReturnDay = (date: Date) => {
    if (!returnDate) return false;
    const returnD = new Date(returnDate);
    return date.getFullYear() === returnD.getFullYear() &&
           date.getMonth() === returnD.getMonth() &&
           date.getDate() === returnD.getDate();
  };

  const handleDateClick = (date: Date) => {
    if (isSunday(date)) return; // Don't allow Sunday selection
    
    // Format date properly to avoid timezone issues
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    
    if (settingMode === 'pickup') {
      // Setting pickup date
      onPickupChange(dateStr);
      
      // Auto-set return date if not set or if current return is not after new pickup
      if (!returnDate || new Date(returnDate) <= date) {
        const nextDay = new Date(date);
        nextDay.setDate(nextDay.getDate() + 1);
        // Skip Sundays
        if (nextDay.getDay() === 0) {
          nextDay.setDate(nextDay.getDate() + 1);
        }
        const nextYear = nextDay.getFullYear();
        const nextMonth = String(nextDay.getMonth() + 1).padStart(2, '0');
        const nextDayStr = String(nextDay.getDate()).padStart(2, '0');
        const nextDateStr = `${nextYear}-${nextMonth}-${nextDayStr}`;
        onReturnChange(nextDateStr);
      }
    } else {
      // Setting return date
      if (pickupDate && date > new Date(pickupDate)) {
        // Only set return if it's after pickup date
        onReturnChange(dateStr);
      }
      // If trying to set return before pickup, do nothing (as requested)
    }
  };

  const days = getDaysInMonth(currentMonth);
  const isCurrentMonth = (date: Date) => date.getMonth() === currentMonth.getMonth();

  const prevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  // Close picker when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      if (!target.closest('.date-range-picker')) {
        setShowPicker(false);
      }
    };

    if (showPicker) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showPicker]);

  return (
    <div className={`date-range-picker relative ${className}`}>
      {/* Input Display */}
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="block text-xs text-gray-500 mb-1">Pickup date</label>
          <div 
            className={`border rounded px-2 py-1 cursor-pointer transition-colors ${
              showPicker && settingMode === 'pickup'
                ? 'border-blue-500 bg-blue-50'
                : 'bg-white hover:bg-gray-50'
            }`}
            onClick={() => {
              setSettingMode('pickup');
              setShowPicker(true);
            }}
          >
            {pickupDate ? formatDate(pickupDate) : 'Select pickup date'}
          </div>
        </div>
        <div className="flex-1">
          <label className="block text-xs text-gray-500 mb-1">Return date</label>
          <div 
            className={`border rounded px-2 py-1 cursor-pointer transition-colors ${
              showPicker && settingMode === 'return'
                ? 'border-blue-500 bg-blue-50'
                : 'bg-white hover:bg-gray-50'
            }`}
            onClick={() => {
              setSettingMode('return');
              setShowPicker(true);
            }}
          >
            {returnDate ? formatDate(returnDate) : 'Select return date'}
          </div>
        </div>
      </div>

      {/* Calendar Picker */}
      {showPicker && (
        <div className="absolute top-full left-0 z-50 mt-1 bg-white border rounded-lg shadow-lg p-4 min-w-[300px]">
          {/* Setting Mode Header */}
          <div className="text-center mb-3 p-2 bg-gray-50 rounded">
            <div className="text-sm font-medium">
              Setting {settingMode === 'pickup' ? 'pickup' : 'return'} date
            </div>
            <div className="text-xs text-gray-500">
              {settingMode === 'pickup' 
                ? 'Click a date to set pickup' 
                : 'Click a date after pickup to set return'
              }
            </div>
          </div>
          
          {/* Month Navigation */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={prevMonth}
              className="p-1 hover:bg-gray-100 rounded"
            >
              ‹
            </button>
            <h3 className="font-medium">
              {currentMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </h3>
            <button
              type="button"
              onClick={nextMonth}
              className="p-1 hover:bg-gray-100 rounded"
            >
              ›
            </button>
          </div>

          {/* Day Headers */}
          <div className="grid grid-cols-7 gap-1 mb-2">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
              <div key={day} className="text-xs text-gray-500 text-center py-1">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Days */}
          <div className="grid grid-cols-7 gap-1">
            {days.map((date, index) => {
              const inMonth = isCurrentMonth(date);
              const isDisabled = isSunday(date);
              const inRange = isInBookingRange(date);
              const isPickup = isPickupDay(date);
              const isReturn = isReturnDay(date);
              
              let dayClass = "w-8 h-8 text-xs rounded cursor-pointer flex items-center justify-center ";
              
              if (isDisabled) {
                dayClass += "text-gray-300 cursor-not-allowed ";
              } else if (isPickup) {
                dayClass += "bg-blue-600 text-white font-medium ";
              } else if (isReturn) {
                dayClass += "bg-green-600 text-white font-medium ";
              } else if (inRange) {
                dayClass += "bg-blue-100 text-blue-800 ";
              } else if (!inMonth) {
                dayClass += "text-gray-300 ";
              } else {
                dayClass += "text-gray-700 hover:bg-gray-100 ";
              }

              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => !isDisabled && handleDateClick(date)}
                  className={dayClass}
                  disabled={isDisabled}
                  title={
                    isDisabled ? 'Closed on Sundays' :
                    isPickup ? 'Pickup day' :
                    isReturn ? 'Return day' :
                    inRange ? 'Booking period' : ''
                  }
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-3 pt-3 border-t text-xs">
            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 bg-blue-600 rounded"></div>
                <span>Pickup</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 bg-green-600 rounded"></div>
                <span>Return</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 bg-blue-100 border border-blue-200 rounded"></div>
                <span>Booking period</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 bg-gray-300 rounded"></div>
                <span>Closed (Sundays)</span>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="mt-3 pt-3 border-t text-xs">
            <div className="text-gray-600">
              Click a date to set pickup, then click another for return. Sundays are closed.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}