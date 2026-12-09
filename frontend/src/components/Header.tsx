import {AccountPanel} from './AccountPanel';
import {formatTimestamp} from '../utils/time';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  Bell,
  GraduationCap,
  Building,
  Briefcase,
  Terminal,
  HelpCircle,
  LogOut,
  ChevronDown,
  Calendar,
  Layers,
} from 'lucide-react';
import { NotificationDrawer } from './NotificationDrawer';
import { AboutModal } from './modals/AboutModal';

interface HeaderProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ currentTab, setCurrentTab }) => {
  const { currentUser, unreadNotificationCount, logout, serverTimeOffset } = useApp();
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isAccountOpen,setIsAccountOpen]=useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const [now,setNow]=useState(()=>new Date(Date.now()+serverTimeOffset).toISOString());
  useEffect(()=>{const timer=window.setInterval(()=>setNow(new Date(Date.now()+serverTimeOffset).toISOString()),1000);return()=>window.clearInterval(timer);},[serverTimeOffset]);

  if (!currentUser) return null;

  const getRoleBadge = () => {
    switch (currentUser.role) {
      case 'STUDENT':
        return {
          label: 'Student',
          icon: GraduationCap,
          bg: 'bg-blue-50 text-blue-700 border-blue-200',
        };
      case 'INSTRUCTOR':
        return {
          label: 'Lab Instructor',
          icon: Briefcase,
          bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        };
      case 'HALL_ADMIN':
        return {
          label: 'Hall Administrator',
          icon: Building,
          bg: 'bg-amber-50 text-amber-700 border-amber-200',
        };
      case 'DEV_TEAM':
        return {
          label: 'System Admin',
          icon: Terminal,
          bg: 'bg-purple-50 text-purple-700 border-purple-200',
        };
    }
  };

  const badge = getRoleBadge();
  const RoleIcon = badge.icon;

  return (
    <>
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Campus & Application Branding */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-700 via-blue-700 to-indigo-900 flex items-center justify-center text-white font-bold shadow-md shadow-indigo-200">
                <span className="text-sm tracking-tighter">FR</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight leading-tight">
                    Faculty Resource Portal
                  </h1>
                  <span className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-800 uppercase tracking-wider">
                    USJ Engineering
                  </span>
                </div>
                <p className="text-xs text-slate-500 hidden sm:block">
                  Smart Space & Computer Lab Reservation System
                </p>
              </div>
            </div>

            {/* Right Side: Role Badge, Notifications & Profile */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* About / Help Button */}
              <button
                onClick={() => setIsAboutOpen(true)}
                className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition"
                title="About the Faculty Resource Portal"
              >
                <HelpCircle className="w-5 h-5" />
              </button>

              {/* In-App Notification Bell */}
              <div className="relative">
                <button
                  onClick={() => setIsNotifOpen(!isNotifOpen)}
                  className="relative p-2 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                  title="Notifications"
                >
                  <Bell className="w-5 h-5" />
                  {unreadNotificationCount > 0 && (
                    <span className="absolute top-1 right-1 flex items-center justify-center min-w-4.5 h-4.5 px-1 text-[10px] font-bold text-white bg-rose-500 rounded-full ring-2 ring-white animate-pulse">
                      {unreadNotificationCount}
                    </span>
                  )}
                </button>
              </div>

              {/* User Profile Pill */}
              <div className="relative">
                <button
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="flex items-center gap-2.5 p-1.5 sm:px-3 sm:py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-900 flex items-center justify-center font-bold text-xs" aria-hidden="true">{currentUser.name.split(' ').map(n=>n[0]).slice(0,2).join('')}</span>
                  <div className="text-left hidden md:block">
                    <div className="text-xs font-semibold text-slate-800 leading-tight">
                      {currentUser.name}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                      {currentUser.indexNumber ? (
                        <span className="font-mono text-indigo-600 font-medium">{currentUser.indexNumber}</span>
                      ) : (
                        <span>{currentUser.title}</span>
                      )}
                    </div>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
                </button>

                {/* Dropdown Menu */}
                {isProfileOpen && (
                  <div
                    className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-lg border border-slate-200 py-2 z-50 animate-in fade-in zoom-in-95 duration-100"
                    onClick={() => setIsProfileOpen(false)}
                  >
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Signed in as</p>
                      <p className="text-sm font-bold text-slate-900 truncate">{currentUser.name}</p>
                      <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>
                      <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium border bg-slate-50 text-slate-700">
                        <RoleIcon className="w-3 h-3 text-slate-500" />
                        <span>{badge.label}</span>
                      </div>
                    </div>

                    <div className="p-2 border-t border-slate-100">
                      <button onClick={()=>setIsAccountOpen(true)} className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 text-sm">My account / Change password</button>
                      <button
                        onClick={() => logout()}
                        className="w-full text-left px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-2 cursor-pointer transition"
                      >
                        <LogOut className="w-4 h-4 text-rose-600" />
                        <span>Log Out / Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Direct Logout Button */}
              <button
                onClick={() => logout()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:border-rose-300 hover:bg-rose-50 text-slate-700 hover:text-rose-600 text-xs font-semibold transition cursor-pointer"
                title="Log out and switch account"
              >
                <LogOut className="w-3.5 h-3.5 text-rose-500" />
                <span className="hidden sm:inline">Log Out</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="bg-white border-b border-slate-200 text-xs text-slate-600 px-4 py-2 text-center"><time dateTime={now}>{formatTimestamp(now)}</time></div>

      {/* Notification Drawer Component */}
      <NotificationDrawer isOpen={isNotifOpen} onClose={() => setIsNotifOpen(false)} />

      {isAccountOpen&&<AccountPanel onClose={()=>setIsAccountOpen(false)}/>}
      {/* About Modal */}
      <AboutModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />
    </>
  );
};
