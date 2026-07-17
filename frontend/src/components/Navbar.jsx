import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Search,
  Settings,
  Factory,
  Calendar,
  Menu,
} from 'lucide-react';
import { useLiveAlerts } from '../hooks/useLiveData';

const Navbar = ({ onMenuClick }) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const { alerts } = useLiveAlerts(200);

  const unacknowledged = alerts.filter((a) => !a.acknowledged).length;

  const submitSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/machines?q=${encodeURIComponent(q)}` : '/machines');
  };

  return (
    <nav className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm">
      <div className="px-4 sm:px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          {/* Left Section */}
          <div className="flex items-center gap-3 sm:gap-6 min-w-0">
            <button
              onClick={onMenuClick}
              className="lg:hidden p-2 -ml-2 hover:bg-gray-100 rounded-lg"
              aria-label="Open menu"
            >
              <Menu size={22} className="text-gray-700" />
            </button>

            <Link to="/dashboard" className="flex items-center gap-2 min-w-0">
              <Factory className="text-blue-600 shrink-0" size={28} />
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-gray-900 truncate">
                  PredictiveMaintenance
                </h1>
                <p className="text-xs text-gray-500 hidden sm:block">
                  Industrial AI Monitoring System
                </p>
              </div>
            </Link>

            {/* Search */}
            <form onSubmit={submitSearch} className="hidden md:flex items-center">
              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
                  size={18}
                />
                <input
                  type="text"
                  placeholder="Search machines…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-2 w-56 lg:w-64 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
            </form>
          </div>

          {/* Right Section */}
          <div className="flex items-center gap-2 sm:gap-4">
            <button
              onClick={() => navigate('/alerts')}
              className="relative p-2 hover:bg-gray-100 rounded-lg transition-colors"
              aria-label="Alerts"
            >
              <Bell size={20} className="text-gray-600" />
              {unacknowledged > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-red-500 text-xs text-white">
                  {unacknowledged > 99 ? '99+' : unacknowledged}
                </span>
              )}
            </button>

            <button
              onClick={() => navigate('/maintenance-history')}
              className="hidden md:flex items-center gap-2 px-3 py-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Calendar size={18} className="text-gray-600" />
              <span className="text-sm font-medium text-gray-700">Maintenance</span>
            </button>

            <button
              onClick={() => navigate('/settings')}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              aria-label="Settings"
            >
              <Settings size={20} className="text-gray-600" />
            </button>

            <div className="flex items-center gap-3">
              <div className="hidden md:block text-right">
                <p className="text-sm font-medium text-gray-900">Operations</p>
                <p className="text-xs text-gray-500">Control Center</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white font-medium">
                OP
              </div>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
