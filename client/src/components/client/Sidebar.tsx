"use client";

import React from "react";
import { useAuth } from "@/context/AuthContext";

interface SidebarProps {
  activeSection: "dashboard" | "jobs" | "enquiries" | "appointments" | "profile";
  onSectionChange: (section: "dashboard" | "jobs" | "enquiries" | "appointments" | "profile") => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

const menuItems = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></svg>,
  },
  {
    id: "jobs",
    label: "My Jobs",
    icon: <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5.5H7a2 2 0 00-2 2v11a2 2 0 002 2h10a2 2 0 002-2v-11a2 2 0 00-2-2h-2" /><rect x="9" y="3.5" width="6" height="4" rx="1.5" /><path strokeLinecap="round" strokeLinejoin="round" d="m9 14 2 2 4-4" /></svg>,
  },
  {
    id: "enquiries",
    label: "Enquiries",
    icon: <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path strokeLinecap="round" strokeLinejoin="round" d="m4 7 8 6 8-6" /></svg>,
  },
  {
    id: "appointments",
    label: "Appointments",
    icon: <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path strokeLinecap="round" d="M7 3v4m10-4v4M3 10h18" /><path strokeLinecap="round" strokeLinejoin="round" d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" /></svg>,
  },
  {
    id: "profile",
    label: "Profile",
    icon: <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path strokeLinecap="round" strokeLinejoin="round" d="M5 20a7 7 0 0114 0" /></svg>,
  },
];

export default function ClientSidebar({ activeSection, onSectionChange, mobileOpen, onMobileClose }: SidebarProps) {
  const { user, logout } = useAuth();

  const handleClick = (id: string) => {
    onSectionChange(id as any);
    if (onMobileClose) onMobileClose();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={onMobileClose} />
      )}

      {/* Sidebar */}
      <div className={`w-64 bg-[#1B2A4A] min-h-screen border-r border-[#2D3E5F] flex flex-col flex-shrink-0
        fixed md:relative z-50 transition-transform duration-200
        ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}>
        {/* Logo/Header */}
        <div className="p-6 border-b border-[#2D3E5F]">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 bg-[#00A6A6] rounded-lg flex items-center justify-center text-white font-bold text-sm">A</div>
            <h1 className="text-xl font-bold text-white">AdvisoryConnect</h1>
          </div>
          <p className="text-xs text-[#94A3B8]">Client Panel</p>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          {menuItems.map((item) => (
            <button key={item.id} type="button" onClick={() => handleClick(item.id)} aria-current={activeSection === item.id ? "page" : undefined}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all text-left text-sm font-medium ${
                activeSection === item.id ? "bg-[#00A6A6] text-white shadow-lg" : "text-[#94A3B8] hover:bg-[#2D3E5F] hover:text-white"
              }`}>
              <span className="flex h-5 w-5 items-center justify-center">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-[#2D3E5F]">
          <div className="mb-3 px-2"><p className="text-xs text-[#94A3B8] truncate">{user?.email}</p></div>
          <button onClick={() => logout()} className="w-full text-left text-xs text-[#94A3B8] hover:text-white transition-colors py-2">← Logout</button>
        </div>
      </div>
    </>
  );
}
