/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';
import {
  GraduationCap,
  Briefcase,
  Building2,
  Terminal,
  Lock,
  Eye,
  EyeOff,
  User,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Building,
} from 'lucide-react';

export const LoginScreen: React.FC = () => {
  const { login } = useApp();

  const [selectedRole, setSelectedRole] = useState<UserRole>('STUDENT');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const roleConfigs: {
    role: UserRole;
    label: string;
    icon: any;
    usernameLabel: string;
    placeholder: string;
    hint: string;
  }[] = [
    {
      role: 'STUDENT',
      label: 'Student',
      icon: GraduationCap,
      usernameLabel: 'Student Index Number',
      placeholder: 'e.g. 24/ENG/143',
      hint: '',
    },
    {
      role: 'INSTRUCTOR',
      label: 'Lab Instructor',
      icon: Briefcase,
      usernameLabel: 'Staff Username / ID',
      placeholder: 'e.g. staff.username',
      hint: '',
    },
    {
      role: 'HALL_ADMIN',
      label: 'Hall Administrator',
      icon: Building2,
      usernameLabel: 'Hall Custodian Username',
      placeholder: 'e.g. hall_admin',
      hint: '',
    },
    {
      role: 'DEV_TEAM',
      label: 'System Admin',
      icon: Terminal,
      usernameLabel: 'System Administrator Username',
      placeholder: 'e.g. sysadmin',
      hint: '',
    },
  ];

  const currentConfig = roleConfigs.find((c) => c.role === selectedRole) || roleConfigs[0];

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    setErrorMessage(null);
    setUsername('');
    setPassword('');
    setShowPassword(false);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!username.trim()) {
      setErrorMessage(
        selectedRole === 'STUDENT'
          ? 'Please enter your student index number.'
          : 'Please enter your username.'
      );
      return;
    }

    if (!password) {
      setErrorMessage('Please enter your account password.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await login(selectedRole, username.trim(), password);
      setIsLoading(false);
      if (!res.success) {
        setErrorMessage(res.message);
      }
    } finally {setIsLoading(false);}
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden font-sans">
      {/* Background Decorative Gradient Rings */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-to-b from-blue-600/15 via-indigo-600/10 to-transparent blur-3xl pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4">
        {/* University Branding */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-indigo-800 text-white font-black text-xl shadow-xl shadow-indigo-500/20 ring-1 ring-white/20">
            FR
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Faculty Resource Portal
            </h1>
            <p className="text-xs font-semibold text-blue-400 tracking-wider uppercase mt-0.5">
              Faculty of Engineering • University of Sri Jayewardenepura
            </p>
          </div>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Resource Discovery & Facility Reservation Portal
          </p>
        </div>

        {/* Login Container */}
        <div className="mt-6 bg-slate-900 border border-slate-800 shadow-2xl rounded-2xl p-6 sm:p-8 backdrop-blur-md">
          {/* Step 1: Select Role */}
          <div className="mb-5">
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
              Account Role
            </label>
            <div className="grid grid-cols-2 gap-2">
              {roleConfigs.map((config) => {
                const Icon = config.icon;
                const isSelected = selectedRole === config.role;
                return (
                  <button
                    key={config.role}
                    type="button"
                    onClick={() => handleRoleSelect(config.role)}
                    className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600/20 border-blue-500 text-white shadow-xs'
                        : 'bg-slate-800/60 border-slate-700/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isSelected ? 'text-blue-400' : 'text-slate-500'}`} />
                    <span className="text-xs font-semibold">{config.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-200 text-xs flex items-start gap-2.5 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="username" className="block text-xs font-semibold text-slate-300">
                  {currentConfig.usernameLabel}
                </label>

              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <User className="w-4 h-4" />
                </div>
                <input
                  id="username"
                  autoComplete="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={currentConfig.placeholder}
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                  required
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1 leading-normal">
                {currentConfig.hint}
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="password" className="block text-xs font-semibold text-slate-300">
                  Password
                </label>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="password"
                  autoComplete="current-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-9 pr-11 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-hidden"
                  required
                />
                <button type="button" aria-pressed={showPassword} aria-controls="password" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 text-slate-400">{showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}</button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-indigo-600/30 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{isLoading ? 'Authenticating...' : `Log In to ${currentConfig.label} Portal`}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

        </div>

      </div>
    </div>
  );
};
