"use client";

import { useState, useEffect, useCallback, useRef } from 'react';

interface SwipeGestureOptions {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  threshold?: number;
  preventDefaultTouchmove?: boolean;
}

interface TouchPosition {
  x: number;
  y: number;
}

export function useSwipeGesture(options: SwipeGestureOptions = {}) {
  const {
    onSwipeLeft,
    onSwipeRight,
    onSwipeUp,
    onSwipeDown,
    threshold = 50,
    preventDefaultTouchmove = false,
  } = options;

  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const touchStart = useRef<TouchPosition>({ x: 0, y: 0 });
  const elementRef = useRef<HTMLElement | null>(null);

  const handleTouchStart = useCallback((e: TouchEvent) => {
    const touch = e.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
    setIsDragging(true);
    setDragOffset({ x: 0, y: 0 });
  }, []);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (!isDragging) return;

    const touch = e.touches[0];
    const deltaX = touch.clientX - touchStart.current.x;
    const deltaY = touch.clientY - touchStart.current.y;

    if (preventDefaultTouchmove) {
      e.preventDefault();
    }

    setDragOffset({ x: deltaX, y: deltaY });
  }, [isDragging, preventDefaultTouchmove]);

  const handleTouchEnd = useCallback(() => {
    if (!isDragging) return;

    const { x, y } = dragOffset;
    const absX = Math.abs(x);
    const absY = Math.abs(y);

    // Determine if it's a horizontal or vertical swipe
    if (absX > absY && absX > threshold) {
      // Horizontal swipe
      if (x > 0 && onSwipeRight) {
        onSwipeRight();
      } else if (x < 0 && onSwipeLeft) {
        onSwipeLeft();
      }
    } else if (absY > absX && absY > threshold) {
      // Vertical swipe
      if (y > 0 && onSwipeDown) {
        onSwipeDown();
      } else if (y < 0 && onSwipeUp) {
        onSwipeUp();
      }
    }

    setIsDragging(false);
    setDragOffset({ x: 0, y: 0 });
  }, [dragOffset, threshold, onSwipeLeft, onSwipeRight, onSwipeUp, onSwipeDown]);

  // Attach to element
  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    element.addEventListener('touchstart', handleTouchStart, { passive: !preventDefaultTouchmove });
    element.addEventListener('touchmove', handleTouchMove, { passive: !preventDefaultTouchmove });
    element.addEventListener('touchend', handleTouchEnd);
    element.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      element.removeEventListener('touchstart', handleTouchStart);
      element.removeEventListener('touchmove', handleTouchMove);
      element.removeEventListener('touchend', handleTouchEnd);
      element.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [handleTouchStart, handleTouchMove, handleTouchEnd, preventDefaultTouchmove]);

  return {
    ref: elementRef,
    isDragging,
    dragOffset,
  };
}

// Hook for sidebar swipe gesture
export function useSidebarSwipe(isOpen: boolean, onClose?: () => void, position: 'left' | 'right' = 'left') {
  const threshold = 80;

  const { ref, isDragging, dragOffset } = useSwipeGesture({
    onSwipeLeft: position === 'left' ? onClose : undefined,
    onSwipeRight: position === 'right' ? onClose : undefined,
    threshold,
    preventDefaultTouchmove: true,
  });

  // Calculate transform for animation
  const transform = isDragging
    ? position === 'left'
      ? `translateX(${Math.max(0, dragOffset.x)}px)`
      : `translateX(${Math.min(0, dragOffset.x)}px)`
    : isOpen
      ? 'translateX(0)'
      : position === 'left'
        ? 'translateX(-100%)'
        : 'translateX(100%)';

  return { ref, isDragging, dragOffset, transform };
}