import React, { useState, useEffect } from "react";
import LoginScreen from "./components/LoginScreen";
import StudentDashboard from "./components/StudentDashboard";
import TeacherDashboard from "./components/TeacherDashboard";
import { School, Sparkles, MonitorSmartphone } from "lucide-react";

export default function App() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userRole, setUserRole] = useState<"student" | "teacher" | "admin" | null>(null);
  const [currentDate, setCurrentDate] = useState("");
  
  // Choose ultra-modern obsidian-style dark mode as standard default permanently!
  const darkMode = true;

  // Sync saved credentials on cold-start
  useEffect(() => {
    const savedUser = localStorage.getItem("digi_user");
    const savedRole = localStorage.getItem("digi_role");
    
    if (savedUser && savedRole) {
      setCurrentUser(JSON.parse(savedUser));
      setUserRole(savedRole as "student" | "teacher" | "admin");
    }

    document.documentElement.classList.add("dark");
  }, []);

  // Update dynamic current date daily or on tick
  useEffect(() => {
    const formatDate = () => {
      const d = new Date();
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    setCurrentDate(formatDate());

    const interval = setInterval(() => {
      setCurrentDate(formatDate());
    }, 60000); // refresh every minute

    return () => clearInterval(interval);
  }, []);

  const handleLoginSuccess = (user: any, role: "student" | "teacher" | "admin") => {
    setCurrentUser(user);
    setUserRole(role);
    localStorage.setItem("digi_user", JSON.stringify(user));
    localStorage.setItem("digi_role", role);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setUserRole(null);
    localStorage.removeItem("digi_user");
    localStorage.removeItem("digi_role");
    localStorage.removeItem("digi_token");
  };

  return (
    <div className="min-h-screen bg-[#0F1012] text-[#E8EAED] transition-colors duration-300">
      
      {/* Visual Header Branding Bar */}
      <header className="border-b border-[#2e3032] sticky top-0 bg-[#1A1C1E] z-50 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          
          {/* Logo & title */}
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-xl shadow-md flex items-center justify-center">
              <School className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold tracking-tight text-lg font-display text-white">
                  Digi<span className="text-blue-400">Attend</span>
                </span>
                <span className="text-[9px] font-extrabold tracking-widest bg-blue-900/40 text-blue-300 px-1.5 py-0.5 rounded uppercase">v1.0</span>
              </div>
              <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider hidden sm:block">WiFi MAC & HW-bound Sec-System</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3">
            
            {/* Live UTC indicator */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-[#151618] rounded-full border border-gray-800 text-[11px] font-mono text-gray-400">
              <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
              <span>Date: {currentDate || "..."}</span>
            </div>
            
          </div>

        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 relative z-10 min-h-[80vh]">
        {!currentUser ? (
          <LoginScreen 
            onLoginSuccess={handleLoginSuccess}
          />
        ) : userRole === "student" ? (
          <StudentDashboard 
            student={currentUser}
            onLogout={handleLogout}
          />
        ) : (
          <TeacherDashboard 
            teacher={currentUser}
            onLogout={handleLogout}
          />
        )}
      </main>

      {/* Humble Footer */}
      <footer className="border-t border-gray-100 dark:border-gray-900 py-6 mt-12 text-xs text-gray-450">
        <div className="max-w-7xl mx-auto px-4 flex flex-row justify-between items-center gap-3 w-full">
          <div className="flex items-center gap-1.5 justify-start text-left">
            <MonitorSmartphone className="w-4 h-4 text-blue-500" />
            <span>DigiAttend Enterprise V1.0</span>
          </div>
          <div className="flex items-center gap-4 text-[11px] justify-end text-right">
            <span className="hover:underline cursor-pointer">Made By Harsh Sutar</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
