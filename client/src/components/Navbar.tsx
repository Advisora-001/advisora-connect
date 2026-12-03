"use client";

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useNotifications, useMarkNotificationsRead } from '@/hooks/useNotifications';
import { GlobalSearch, useGlobalSearch } from '@/components/GlobalSearch';
import type { Notification } from '@/types/api';

export default function Navbar() {
  const router = useRouter();
  const { user, profile, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const { isOpen: searchOpen, open: openSearch, close: closeSearch } = useGlobalSearch();

  const { data: notificationsData } = useNotifications({ limit: 10 });
  const notifications = notificationsData?.notifications || [];
  const unreadCount = notificationsData?.unreadCount || 0;

  const { mutate: markAsRead } = useMarkNotificationsRead();

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setDropdownOpen(false);
      }
      if (notificationRef.current && !notificationRef.current.contains(target)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNotificationClick = (notification: Notification, closeMobileMenu = false) => {
    const navigate = () => {
      setNotifOpen(false);
      if (closeMobileMenu) setIsMenuOpen(false);
      if (notification.actionUrl?.startsWith('/') && !notification.actionUrl.startsWith('//')) {
        router.push(notification.actionUrl);
      }
    };

    if (notification.read) {
      navigate();
      return;
    }

    markAsRead([notification._id], { onSuccess: navigate });
  };

  const dashboardPath =
    (user?.role === 'lawyer' || user?.role === 'professional')
      ? '/dashboard/professional'
      : user?.role === 'admin'
      ? '/admin'
      : '/dashboard/client';

  const userPhoto = profile?.photo || user?.avatar;

  return (
    <nav className="bg-white border-b border-[#E5EAF0] sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center flex-shrink-0">
            <Image
              src="/advisora.png"
              alt="Advisora Connect"
              width={140}
              height={35}
              className="object-contain"
            />
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-1">
            <Link href="/professionals" className="px-4 py-2 text-[#475569] hover:text-[#1B2A4A] font-medium text-sm transition-colors rounded-lg hover:bg-[#EEF2F7]">
              Find Professionals
            </Link>
            <Link href="/pro-bono" className="px-4 py-2 text-[#475569] hover:text-[#1B2A4A] font-medium text-sm transition-colors rounded-lg hover:bg-[#EEF2F7]">
              Advisora Impact
            </Link>
            <Link href="/blog" className="px-4 py-2 text-[#475569] hover:text-[#1B2A4A] font-medium text-sm transition-colors rounded-lg hover:bg-[#EEF2F7]">
              Blog
            </Link>
            <Link href="/about" className="px-4 py-2 text-[#475569] hover:text-[#1B2A4A] font-medium text-sm transition-colors rounded-lg hover:bg-[#EEF2F7]">
              About Us
            </Link>
            {/* Global Search Trigger */}
            <button
              onClick={openSearch}
              className="relative px-4 py-2 text-[#475569] hover:text-[#1B2A4A] font-medium text-sm transition-colors rounded-lg hover:bg-[#EEF2F7] flex items-center gap-2"
              aria-label="Open search (⌘K)"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 7v.01" />
              </svg>
              <span className="hidden sm:inline">Search</span>
              <kbd className="px-1.5 py-0.5 bg-[#E5EAF0] text-[#94A3B8] text-[10px] rounded font-mono hidden sm:inline">⌘K</kbd>
            </button>

            {user ? (
              <div className="flex items-center space-x-1 ml-2">
                {/* Notification Bell */}
                <div className="relative" ref={notificationRef}>
                  <button
                    onClick={() => { setNotifOpen(!notifOpen); setDropdownOpen(false); }}
                    className="relative p-2 text-[#667085] hover:text-[#1B2A4A] hover:bg-[#EEF2F7] rounded-lg transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
                    </svg>
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 bg-[#EF4444] text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full font-bold">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-lg border border-[#E5EAF0] z-50 max-h-96 overflow-y-auto animate-fadeIn">
                      <div className="p-4 border-b border-[#E5EAF0] flex justify-between items-center">
                        <p className="font-semibold text-[#1B2A4A] text-sm">Notifications</p>
                        {notifications.length > 0 && (
                          <button onClick={(e) => { e.stopPropagation(); markAsRead(); }}
                            className="text-xs text-[#00A6A6] hover:underline font-medium">Mark all read</button>
                        )}
                      </div>
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-[#667085] text-sm">No notifications yet</div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n._id}
                            type="button"
                            onClick={() => handleNotificationClick(n)}
                            className={`block w-full text-left px-4 py-3 border-b border-[#F0F2F5] hover:bg-[#F5F7FA] ${!n.read ? 'bg-[#EFF6FF]' : ''}`}
                          >
                            <p className="text-sm font-medium text-[#1B2A4A]">{n.title}</p>
                            <p className="text-xs text-[#667085] mt-0.5">{n.message}</p>
                            <p className="text-xs text-[#94A3B8] mt-1">{new Date(n.createdAt).toLocaleDateString()}</p>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* User Menu */}
                <div className="relative" ref={dropdownRef}>
                  <button
                    onClick={() => { setDropdownOpen(!dropdownOpen); setNotifOpen(false); }}
                    className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-[#EEF2F7] transition-colors"
                  >
                    <div className="w-8 h-8 rounded-full overflow-hidden bg-[#1B2A4A] flex items-center justify-center text-white text-xs font-semibold">
                      {userPhoto ? (
                        <img src={userPhoto} alt={`${user.firstName} ${user.lastName}`} className="w-full h-full object-cover" />
                      ) : (
                        <span>{user.firstName[0]}{user.lastName[0]}</span>
                      )}
                    </div>
                    <svg className="w-4 h-4 text-[#667085]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {dropdownOpen && (
                    <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-lg border border-[#E5EAF0] py-2 z-50 animate-fadeIn">
                      <div className="px-4 py-3 border-b border-[#E5EAF0]">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full overflow-hidden bg-[#1B2A4A] flex items-center justify-center text-white text-sm font-semibold flex-shrink-0">
                            {userPhoto ? (
                              <img src={userPhoto} alt={`${user.firstName} ${user.lastName}`} className="w-full h-full object-cover" />
                            ) : (
                              <span>{user.firstName[0]}{user.lastName[0]}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#1B2A4A] text-sm truncate">{user.firstName} {user.lastName}</p>
                            <p className="text-xs text-[#667085] truncate">{user.email}</p>
                            <p className="text-xs text-[#00A6A6] capitalize mt-0.5 font-medium">{user.role}</p>
                          </div>
                        </div>
                      </div>
                      <Link href={dashboardPath} onClick={() => setDropdownOpen(false)}
                        className="flex items-center px-4 py-2.5 text-[#475569] hover:bg-[#EEF2F7] hover:text-[#1B2A4A] transition-colors text-sm">
                        <svg className="w-4 h-4 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                        </svg>
                        Dashboard
                      </Link>
                      {(user?.role === 'lawyer' || user?.role === 'professional') && (
                        <Link href="/subscription/manage" onClick={() => setDropdownOpen(false)}
                          className="flex items-center px-4 py-2.5 text-[#475569] hover:bg-[#EEF2F7] hover:text-[#1B2A4A] transition-colors text-sm">
                          <svg className="w-4 h-4 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                          </svg>
                          Subscription
                        </Link>
                      )}
                      <button onClick={() => { setDropdownOpen(false); logout(); }}
                        className="flex items-center w-full px-4 py-2.5 text-[#475569] hover:bg-[#FEF2F2] hover:text-[#EF4444] transition-colors text-sm">
                        <svg className="w-4 h-4 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
                        </svg>
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center space-x-3 ml-2">
                <Link href="/login" className="px-4 py-2 text-[#475569] hover:text-[#1B2A4A] font-medium text-sm transition-colors rounded-lg hover:bg-[#EEF2F7]">
                  Login
                </Link>
                <Link href="/register" className="bg-[#1B2A4A] text-white px-5 py-2.5 rounded-lg hover:bg-[#16213A] transition-colors font-semibold text-sm shadow-sm">
                  Sign Up
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="md:hidden p-2 text-[#475569] hover:text-[#1B2A4A] rounded-lg hover:bg-[#EEF2F7]"
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-navigation"
          >
            {isMenuOpen ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen && (
          <div id="mobile-navigation" className="md:hidden pb-4 space-y-1 animate-fadeIn">
            <Link href="/professionals" onClick={() => setIsMenuOpen(false)} className="flex items-center gap-2 px-4 py-2.5 rounded-lg hover:bg-[#EEF2F7]">
              <svg className="w-4 h-4 text-[#475569] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path strokeLinecap="round" strokeLinejoin="round" d="m15.5 15.5 5 5" />
              </svg>
              <span className="text-sm font-medium">Find Professionals</span>
            </Link>
            <Link href="/pro-bono" onClick={() => setIsMenuOpen(false)} className="flex items-center gap-2 px-4 py-2.5 rounded-lg hover:bg-[#EEF2F7]">
              <svg className="w-4 h-4 text-[#475569] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 21s-7.5-4.5-9.5-9.1C.7 6.7 5.1 3.9 9 6.1l3 2 3-2c3.9-2.2 8.3.6 6.5 5.8C19.5 16.5 12 21 12 21Z" />
              </svg>
              <span className="text-sm font-medium">Advisora Impact</span>
            </Link>
            <Link href="/blog" onClick={() => setIsMenuOpen(false)} className="flex items-center gap-2 px-4 py-2.5 rounded-lg hover:bg-[#EEF2F7]">
              <svg className="w-4 h-4 text-[#475569] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v14m0-14C10 5 7 5 3 6v13c4-1 7-1 9 2m0-14c2-2 5-2 9-1v13c-4-1-7-1-9 2" />
              </svg>
              <span className="text-sm font-medium">Blog</span>
            </Link>
            <Link href="/about" onClick={() => setIsMenuOpen(false)} className="flex items-center gap-2 px-4 py-2.5 rounded-lg hover:bg-[#EEF2F7]">
              <svg className="w-4 h-4 text-[#475569] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 11v5m0-8h.01" />
              </svg>
              <span className="text-sm font-medium">About Us</span>
            </Link>
            {user && (
              <div className="pt-3 mt-3 border-t border-[#E5EAF0]">
                <div className="flex items-center justify-between px-4 py-2">
                  <p className="text-xs font-semibold text-[#667085] uppercase tracking-wide">Notifications</p>
                  {unreadCount > 0 && (
                    <span className="bg-[#EF4444] text-white text-[10px] w-5 h-5 flex items-center justify-center rounded-full font-bold">{unreadCount > 9 ? '9+' : unreadCount}</span>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="px-4 pb-2 text-xs text-[#94A3B8]">No notifications</p>
                ) : (
                  <>
                    {notifications.slice(0, 5).map((n) => (
                      <button
                        key={n._id}
                        type="button"
                        onClick={() => handleNotificationClick(n, true)}
                        className={`block w-full text-left px-4 py-2.5 border-b border-[#F0F2F5] ${!n.read ? 'bg-[#EFF6FF]' : ''}`}
                      >
                        <p className="text-sm font-medium text-[#1B2A4A]">{n.title}</p>
                        <p className="text-xs text-[#667085] mt-0.5">{n.message}</p>
                        <p className="text-xs text-[#94A3B8] mt-1">{new Date(n.createdAt).toLocaleDateString()}</p>
                      </button>
                    ))}
                    {notifications.length > 0 && (
                      <button onClick={(e) => { e.stopPropagation(); markAsRead(); }}
                        className="block w-full text-left px-4 py-2.5 text-xs text-[#00A6A6] font-medium hover:underline">
                        Mark all as read
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
            {user ? (
              <div className="flex flex-col space-y-1">
                <Link href={dashboardPath} onClick={() => setIsMenuOpen(false)} className="flex items-center gap-2 px-4 py-2.5 rounded-lg hover:bg-[#EEF2F7]">
                  <svg className="w-4 h-4 text-[#475569] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                    <rect x="3" y="3" width="8" height="8" rx="1" />
                    <rect x="13" y="3" width="8" height="8" rx="1" />
                    <rect x="3" y="13" width="8" height="8" rx="1" />
                    <rect x="13" y="13" width="8" height="8" rx="1" />
                  </svg>
                  <span className="text-sm font-medium">Dashboard</span>
                </Link>
                {(user?.role === 'lawyer' || user?.role === 'professional') && (
                  <Link href="/subscription/manage" onClick={() => setIsMenuOpen(false)} className="flex items-center gap-2 px-4 py-2.5 rounded-lg hover:bg-[#EEF2F7]">
                    <svg className="w-4 h-4 text-[#475569] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18" />
                    </svg>
                    <span className="text-sm font-medium">Subscription</span>
                  </Link>
                )}
                <button onClick={() => { logout(); setIsMenuOpen(false); }} className="w-full text-left px-4 py-2.5 text-[#EF4444] hover:bg-[#FEF2F2] rounded-lg text-sm font-medium">
                  ← Logout
                </button>
              </div>
            ) : (
              <div className="space-y-2 pt-2">
                <Link href="/login" onClick={() => setIsMenuOpen(false)} className="flex items-center gap-2 px-4 py-2.5 rounded-lg hover:bg-[#EEF2F7]">
                  <svg className="w-4 h-4 text-[#475569] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10 17l5-5-5-5m5 5H3" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 3h6a2 2 0 012 2v14a2 2 0 01-2 2h-6" />
                  </svg>
                  <span className="text-sm font-medium">Login</span>
                </Link>
                <Link href="/register" onClick={() => setIsMenuOpen(false)} className="flex items-center gap-2 px-4 py-2.5 rounded-lg hover:bg-[#EEF2F7]">
                  <svg className="w-4 h-4 text-[#1B2A4A] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5} aria-hidden="true">
                    <circle cx="9" cy="8" r="4" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 21v-2a6 6 0 0112 0v2m4-10v6m-3-3h6" />
                  </svg>
                  <span className="text-sm font-medium text-[#1B2A4A]">Sign Up</span>
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Global Search Modal */}
      <GlobalSearch
        isOpen={searchOpen}
        onClose={closeSearch}
        onResultClick={(result) => {
          window.location.href = result.actionUrl;
        }}
      />
    </nav>
  );
}