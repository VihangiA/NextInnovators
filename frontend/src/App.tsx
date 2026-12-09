import {BookingDetailsModal} from './components/modals/BookingDetailsModal';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LoginScreen } from './components/auth/LoginScreen';
import { Header } from './components/Header';
import { StudentDashboard } from './components/student/StudentDashboard';
import { InstructorDashboard } from './components/instructor/InstructorDashboard';
import { HallAdminDashboard } from './components/halladmin/HallAdminDashboard';
import {ManagementDashboard} from './components/devteam/ManagementDashboard';
import {AccountPanel} from './components/AccountPanel';

const MainAppContent: React.FC = () => {
  const {currentUser,loading,connectionError}=useApp();
  const [currentTab, setCurrentTab] = useState('DASHBOARD');

  if(loading)return <div className="min-h-screen flex items-center justify-center" role="status">Connecting to Faculty Resource Portal…</div>;
  if(currentUser?.mustChangePassword)return <AccountPanel required/>;

  // If not authenticated, display the unified campus login gateway
  if (!currentUser) {
    return <>{connectionError&&<div role="alert" className="bg-amber-100 text-center p-3 text-sm">{connectionError}</div>}<LoginScreen /></>;
  }

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 flex flex-col font-sans antialiased selection:bg-indigo-500 selection:text-white">
      {connectionError&&<div role="status" className="bg-amber-50 text-amber-900 text-center p-2 text-sm">{connectionError}</div>}
      {/* Main Navigation Header with Verified Identity and Logout */}
      <Header currentTab={currentTab} setCurrentTab={setCurrentTab} />

      {/* Main Role-Specific Viewport: Strictly isolated by authenticated role */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {currentUser.role === 'STUDENT' && <StudentDashboard />}
        {currentUser.role === 'INSTRUCTOR' && <InstructorDashboard />}
        {currentUser.role === 'HALL_ADMIN' && <HallAdminDashboard />}
        {currentUser.role === 'DEV_TEAM' && <ManagementDashboard />}
      </main>

      <BookingDetailsModal />

      {/* Unified Campus Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-2">
          <p className="font-semibold text-slate-700">
            Faculty Resource Portal • Unified Digital Resource Discovery & Management Platform
          </p>
          <p>
            Department of Computer Engineering • Faculty of Engineering, University of Sri Jayewardenepura
          </p>
          <p className="text-[11px] text-slate-400">
            Facility discovery, booking requests and schedule management
          </p>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}
