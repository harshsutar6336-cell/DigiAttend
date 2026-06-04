import React, { useState } from "react";
import { KeyRound, ShieldAlert, GraduationCap, School, Fingerprint, Eye, EyeOff } from "lucide-react";
import { getBrowserFingerprint } from "../utils/helpers";
import { motion, AnimatePresence } from "motion/react";
import { CrazyButton } from "./CrazyButton";

interface LoginScreenProps {
  onLoginSuccess: (user: any, role: "student" | "teacher" | "admin") => void;
}

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [activeTab, setActiveTab] = useState<"student" | "teacher">("student");

  // Student login form
  const [studentId, setStudentId] = useState("");
  const [studentPassword, setStudentPassword] = useState("");
  const [showStudentPassword, setShowStudentPassword] = useState(false);
  const [studentError, setStudentError] = useState("");
  const [studentLoading, setStudentLoading] = useState(false);

  // Teacher login, signup, and Google Auth selection
  const [teacherAuthMode, setTeacherAuthMode] = useState<"login" | "signup" | "forgot">("login");
  const [teacherName, setTeacherName] = useState("");
  const [teacherEmail, setTeacherEmail] = useState("");
  const [teacherPassword, setTeacherPassword] = useState("");
  const [showTeacherPassword, setShowTeacherPassword] = useState(false);
  const [teacherError, setTeacherError] = useState("");
  const [teacherLoading, setTeacherLoading] = useState(false);

  // Google Simulated Sign-in state
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [customGoogleEmail, setCustomGoogleEmail] = useState("");

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentError("");
    if (!studentId || !studentPassword) {
      setStudentError("Please enter your Student ID and Password");
      return;
    }

    setStudentLoading(true);

    try {
      // Fingerprint Generation (consistent)
      const fingerprint = getBrowserFingerprint();
      const res = await fetch("/api/auth/student-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          password: studentPassword,
          clientFingerprint: fingerprint,
          deviceInfo: window.navigator.userAgent.includes("Chrome") ? "Chrome ChromeOS Desktop" : "Standard Android Browser"
        })
      });

      const data = await res.json();
      if (data.success) {
        if (data.token) {
          localStorage.setItem("digi_token", data.token);
        }
        onLoginSuccess(data.user, "student");
      } else {
        setStudentError(data.message || "Invalid student credentials.");
      }
    } catch (err) {
      setStudentError("Server network verification failed. Check server logs.");
    } finally {
      setStudentLoading(false);
    }
  };

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherError("");
    if (!teacherEmail || !teacherPassword) {
      setTeacherError("Please enter registered email and password.");
      return;
    }

    setTeacherLoading(true);

    try {
      const res = await fetch("/api/auth/teacher-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: teacherEmail, password: teacherPassword })
      });

      const data = await res.json();
      if (data.success) {
        if (data.token) {
          localStorage.setItem("digi_token", data.token);
        }
        onLoginSuccess(data.user, data.user.role || "teacher");
      } else {
        setTeacherError(data.message || "Invalid teacher/admin credentials.");
      }
    } catch (err) {
      setTeacherError("Server network verification failed.");
    } finally {
      setTeacherLoading(false);
    }
  };

  const handleTeacherSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherError("");
    if (!teacherName || !teacherEmail || !teacherPassword) {
      setTeacherError("Please fill out all required fields.");
      return;
    }

    setTeacherLoading(true);

    try {
      const res = await fetch("/api/auth/teacher-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: teacherName,
          email: teacherEmail,
          password: teacherPassword
        })
      });

      const data = await res.json();
      if (data.success) {
        if (data.token) {
          localStorage.setItem("digi_token", data.token);
        }
        onLoginSuccess(data.user, data.user.role || "teacher");
      } else {
        setTeacherError(data.message || "Teacher signup failed.");
      }
    } catch (err) {
      setTeacherError("Server network verification failed.");
    } finally {
      setTeacherLoading(false);
    }
  };

  const handleGoogleSignIn = async (emailToSimulate: string) => {
    setTeacherError("");
    setTeacherLoading(true);

    try {
      // Simulate OAuth Firebase authentication popup interaction
      const res = await fetch("/api/auth/teacher-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          email: emailToSimulate, 
          isGoogle: true 
        })
      });

      const data = await res.json();
      if (data.success) {
        if (data.token) {
          localStorage.setItem("digi_token", data.token);
        }
        onLoginSuccess(data.user, data.user.role);
        setShowGoogleModal(false);
      } else {
        setTeacherError(data.message || "Authentication Blocked.");
      }
    } catch (err) {
      setTeacherError("Google verification handshake failed.");
    } finally {
      setTeacherLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      
      {/* Glowing Ambient Frosted-Glass Background Orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <motion.div
          animate={{
            x: [0, 80, -42, 0],
            y: [0, -60, 42, 0],
            scale: [1, 1.2, 0.85, 1],
          }}
          transition={{
            duration: 16,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          style={{ filter: "blur(90px)" }}
          className={`absolute top-1/4 left-1/4 w-80 h-80 rounded-full opacity-35 dark:opacity-20 transition-colors duration-500 ${
            activeTab === "student" ? "bg-blue-500" : "bg-indigo-500"
          }`}
        />
        <motion.div
          animate={{
            x: [0, -90, 50, 0],
            y: [0, 90, -50, 0],
            scale: [1, 0.85, 1.15, 1],
          }}
          transition={{
            duration: 19,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          style={{ filter: "blur(110px)" }}
          className={`absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full opacity-30 dark:opacity-15 transition-colors duration-500 ${
            activeTab === "student" ? "bg-cyan-500" : "bg-pink-500"
          }`}
        />
        <motion.div
          animate={{
            x: [0, 60, -70, 0],
            y: [0, 70, -90, 0],
            scale: [1, 1.1, 0.8, 1],
          }}
          transition={{
            duration: 23,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          style={{ filter: "blur(90px)" }}
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full opacity-20 dark:opacity-10 transition-colors duration-500 ${
            activeTab === "student" ? "bg-purple-500" : "bg-fuchsia-500"
          }`}
        />
      </div>

      <div className={`max-w-md w-full space-y-8 glass-panel rounded-2xl p-8 shadow-md relative overflow-hidden transition-all duration-500 border z-10 ${
        activeTab === "student" 
          ? "border-blue-500/20 dark:border-blue-500/10 shadow-blue-500/5" 
          : "border-indigo-500/20 dark:border-indigo-500/10 shadow-indigo-500/5"
      }`}>

        {/* Brand Header */}
        <div className="text-center relative">
          <div className={`inline-flex items-center justify-center p-3.5 text-white rounded-xl shadow-xs mb-3 transition-colors duration-500 ${
            activeTab === "student" ? "bg-blue-600 shadow-blue-500/10" : "bg-indigo-600 shadow-indigo-500/10"
          }`}>
            <School className="w-7 h-7 text-white animate-pulse" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-950 dark:text-white transition-all duration-500">
            Digi<span className={`transition-colors duration-500 ${
              activeTab === "student" ? "text-blue-600 dark:text-blue-400" : "text-indigo-600 dark:text-indigo-400"
            }`}>Attend</span>
          </h2>
          <p className="mt-1 text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider font-semibold">
            Secure WiFi-Synced Dynamic attendance framework
          </p>
        </div>

        {/* Tab Selector with Smooth Physical Sliding Accent */}
        <div className="relative flex p-1 bg-gray-100 dark:bg-gray-800/80 rounded-xl z-10 border border-gray-200 dark:border-gray-800/50">
          <button
            type="button"
            onClick={() => {
              setActiveTab("student");
              setStudentError("");
            }}
            className={`relative flex-1 flex items-center justify-center py-2.5 text-xs font-bold transition-colors duration-300 cursor-pointer select-none focus:outline-none ${
              activeTab === "student"
                ? "text-blue-600 dark:text-white"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-705 dark:hover:text-gray-250"
            }`}
          >
            {activeTab === "student" && (
              <motion.div
                layoutId="activeTabIndicator"
                className="absolute inset-0 bg-white dark:bg-gray-700 rounded-lg shadow-xs"
                transition={{ type: "spring", stiffness: 350, damping: 28 }}
              />
            )}
            <span className="relative z-10 flex items-center justify-center">
              <GraduationCap className="w-4 h-4 mr-1.5 transition-transform duration-300" />
              Student Login
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("teacher");
              setTeacherError("");
            }}
            className={`relative flex-1 flex items-center justify-center py-2.5 text-xs font-bold transition-colors duration-300 cursor-pointer select-none focus:outline-none ${
              activeTab === "teacher"
                ? "text-indigo-600 dark:text-white"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-705 dark:hover:text-gray-250"
            }`}
          >
            {activeTab === "teacher" && (
              <motion.div
                layoutId="activeTabIndicator"
                className="absolute inset-0 bg-white dark:bg-gray-700 rounded-lg shadow-xs"
                transition={{ type: "spring", stiffness: 350, damping: 28 }}
              />
            )}
            <span className="relative z-10 flex items-center justify-center">
              <KeyRound className="w-4 h-4 mr-1.5 transition-transform duration-300" />
              Teacher Login
            </span>
          </button>
        </div>

        {/* Tab Contents wrapped in AnimatePresence for smooth transitions */}
        <div className="relative overflow-hidden min-h-[300px]">
          <AnimatePresence mode="wait">
            {activeTab === "student" ? (
              <motion.form
                key="student-form"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.25, ease: "easeInOut" }}
                className="space-y-6 relative z-10"
                onSubmit={handleStudentSubmit}
              >
                {studentError && (
                  <div className="flex items-center p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs gap-2 border border-red-200 dark:border-red-900/50">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{studentError}</span>
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5 ms-1">
                      Student Login ID
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <GraduationCap className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        type="text"
                        required
                        value={studentId}
                        onChange={(e) => setStudentId(e.target.value)}
                        placeholder="studentname@rollno"
                        className="block w-full pl-11 pr-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm transition-all shadow-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5 ms-1">
                      Access Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <KeyRound className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        type={showStudentPassword ? "text" : "password"}
                        required
                        value={studentPassword}
                        onChange={(e) => setStudentPassword(e.target.value)}
                        placeholder="Auto-generated secure password"
                        className="block w-full pl-11 pr-10 py-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm transition-all shadow-sm"
                      />
                      <motion.button
                        whileTap={{ scale: 0.9 }}
                        type="button"
                        onClick={() => setShowStudentPassword(!showStudentPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer"
                      >
                        {showStudentPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </motion.button>
                    </div>
                  </div>
                </div>

                <CrazyButton
                  type="submit"
                  disabled={studentLoading}
                  colorPalette="student"
                  className="w-full h-11 flex items-center justify-center border border-transparent rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 font-semibold shadow-md shadow-blue-500/20"
                >
                  {studentLoading ? "Verifying Fingerprint & Network..." : "Mark Attendance Login"}
                </CrazyButton>
              </motion.form>
            ) : (
              <motion.div
                key="teacher-form-wrapper"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.25, ease: "easeInOut" }}
                className="space-y-5"
              >
                {/* Beautiful Mode Switcher for teacher accounts */}
                <div className="relative flex bg-gray-50 dark:bg-gray-800/45 p-1 rounded-xl border border-gray-100 dark:border-gray-800/50">
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherAuthMode("login");
                      setTeacherError("");
                    }}
                    className={`relative flex-1 py-1.5 text-xs font-bold transition-colors duration-350 cursor-pointer z-10 ${
                      teacherAuthMode === "login"
                        ? "text-white"
                        : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
                    }`}
                  >
                    {teacherAuthMode === "login" && (
                      <motion.div
                        layoutId="teacherModeIndicator"
                        className="absolute inset-0 bg-indigo-600 rounded-lg shadow-xs"
                        transition={{ type: "spring", stiffness: 350, damping: 28 }}
                      />
                    )}
                    <span className="relative z-10">Sign In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherAuthMode("signup");
                      setTeacherError("");
                    }}
                    className={`relative flex-1 py-1.5 text-xs font-bold transition-colors duration-350 cursor-pointer z-10 ${
                      teacherAuthMode === "signup"
                        ? "text-white"
                        : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
                    }`}
                  >
                    {teacherAuthMode === "signup" && (
                      <motion.div
                        layoutId="teacherModeIndicator"
                        className="absolute inset-0 bg-indigo-600 rounded-lg shadow-xs"
                        transition={{ type: "spring", stiffness: 350, damping: 28 }}
                      />
                    )}
                    <span className="relative z-10">Register</span>
                  </button>
                </div>

                {/* 3D Physics Card Flipping Container */}
                <div 
                  className="relative w-full transition-all duration-500"
                  style={{ 
                    perspective: 1200,
                  }}
                >
                  <motion.div
                    animate={{ rotateY: teacherAuthMode === "login" ? 0 : teacherAuthMode === "signup" ? 180 : -180 }}
                    transition={{ type: "spring", stiffness: 160, damping: 22 }}
                    style={{ transformStyle: "preserve-3d" }}
                    className="w-full relative"
                  >
                    {/* FRONT SIDE CARD (Administrative Login) */}
                    <div
                      style={{ 
                        backfaceVisibility: "hidden", 
                        WebkitBackfaceVisibility: "hidden",
                        position: teacherAuthMode === "login" ? "relative" : "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        zIndex: teacherAuthMode === "login" ? 10 : 0,
                      }}
                      className="space-y-4"
                    >
                      <form 
                        className="space-y-4 relative z-10" 
                        onSubmit={handleTeacherSubmit}
                      >
                        {teacherError && (
                          <div className="flex items-center p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs gap-2 border border-red-200 dark:border-red-900/50">
                            <ShieldAlert className="w-4 h-4 shrink-0" />
                            <span>{teacherError}</span>
                          </div>
                        )}

                        <div className="space-y-3.5">
                          <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5 ms-1">
                              Email Address
                            </label>
                            <input
                              type="email"
                              required
                              value={teacherEmail}
                              onChange={(e) => setTeacherEmail(e.target.value)}
                              placeholder="teacher@schoolname.edu.in"
                              className="block w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm transition-all"
                            />
                          </div>

                          <div>
                            <div className="flex justify-between items-center mb-1.5 ms-1">
                              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                Password
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setTeacherAuthMode("forgot");
                                  setTeacherError("");
                                }}
                                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-bold cursor-pointer select-none"
                              >
                                Forgot Password?
                              </button>
                            </div>
                            <div className="relative">
                              <input
                                type={showTeacherPassword ? "text" : "password"}
                                required
                                value={teacherPassword}
                                onChange={(e) => setTeacherPassword(e.target.value)}
                                placeholder="Enter administrative password"
                                className="block w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm transition-all"
                              />
                              <motion.button
                                whileTap={{ scale: 0.9 }}
                                type="button"
                                onClick={() => setShowTeacherPassword(!showTeacherPassword)}
                                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer"
                              >
                                {showTeacherPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                              </motion.button>
                            </div>
                          </div>
                        </div>

                        <CrazyButton
                          type="submit"
                          disabled={teacherLoading}
                          colorPalette="teacher"
                          className="w-full h-11 flex items-center justify-center rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 transition-colors shadow-md shadow-indigo-500/10 cursor-pointer text-center"
                        >
                          {teacherLoading ? (
                            <span>Verifying Credentials...</span>
                          ) : (
                            <span>Authorized Administrative Sign In</span>
                          )}
                        </CrazyButton>

                        <div className="text-center pt-1">
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            Need an administrator workspace?{" "}
                            <button
                              type="button"
                              onClick={() => {
                                setTeacherAuthMode("signup");
                                setTeacherError("");
                              }}
                              className="text-indigo-600 dark:text-indigo-400 hover:underline font-bold cursor-pointer"
                            >
                              Sign Up
                            </button>
                          </span>
                        </div>

                        <div className="relative py-2">
                          <div className="absolute inset-y-0 flex items-center w-full">
                            <div className="w-full border-t border-gray-200 dark:border-gray-850"></div>
                          </div>
                          <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-white dark:bg-gray-900 px-3 text-gray-400 font-bold text-[9px] tracking-wider">
                              Social Access Verification
                            </span>
                          </div>
                        </div>

                        <CrazyButton
                          type="button"
                          onClick={() => setShowGoogleModal(true)}
                          colorPalette="google"
                          className="w-full h-11 flex items-center justify-center rounded-xl border border-gray-200 dark:border-gray-700 text-sm font-semibold text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all shadow-xs cursor-pointer"
                        >
                          <svg className="h-4 w-4 mr-2.5 shrink-0" viewBox="0 0 24 24">
                            <path
                              fill="#4285F4"
                              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z"
                            />
                          </svg>
                          Continue with Google
                        </CrazyButton>
                      </form>
                    </div>

                    {/* REAR SIDE CARD (Signup Form or Password Recovery) */}
                    <div
                      style={{ 
                        backfaceVisibility: "hidden", 
                        WebkitBackfaceVisibility: "hidden",
                        transform: "rotateY(180deg)",
                        position: teacherAuthMode !== "login" ? "relative" : "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        zIndex: teacherAuthMode !== "login" ? 10 : 0,
                      }}
                      className="space-y-4"
                    >
                      {teacherAuthMode === "signup" ? (
                        <form 
                          className="space-y-4" 
                          onSubmit={handleTeacherSignup}
                        >
                          {teacherError && (
                            <div className="flex items-center p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs gap-2 border border-red-200 dark:border-red-900/50">
                              <ShieldAlert className="w-4 h-4 shrink-0" />
                              <span>{teacherError}</span>
                            </div>
                          )}

                          <div className="space-y-3.5">
                            <div>
                              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5 ms-1">
                                Full Academic Name
                              </label>
                              <input
                                type="text"
                                required
                                value={teacherName}
                                onChange={(e) => setTeacherName(e.target.value)}
                                placeholder="e.g. Prof. Harsh Sutar"
                                className="block w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm transition-all"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5 ms-1">
                                Email Address
                              </label>
                              <input
                                type="email"
                                required
                                value={teacherEmail}
                                onChange={(e) => setTeacherEmail(e.target.value)}
                                placeholder="teacher@schoolname.edu.in"
                                className="block w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm transition-all"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5 ms-1">
                                Password
                              </label>
                              <div className="relative">
                                <input
                                  type={showTeacherPassword ? "text" : "password"}
                                  required
                                  value={teacherPassword}
                                  onChange={(e) => setTeacherPassword(e.target.value)}
                                  placeholder="Min 6 character credentials"
                                  className="block w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm transition-all"
                                />
                                <motion.button
                                  whileTap={{ scale: 0.9 }}
                                  type="button"
                                  onClick={() => setShowTeacherPassword(!showTeacherPassword)}
                                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-650 dark:hover:text-gray-300 cursor-pointer"
                                >
                                  {showTeacherPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                </motion.button>
                              </div>
                            </div>
                          </div>

                          <CrazyButton
                            type="submit"
                            disabled={teacherLoading}
                            colorPalette="teacher"
                            className="w-full h-11 flex items-center justify-center rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 transition-colors shadow-md shadow-indigo-500/10 cursor-pointer text-center"
                          >
                            {teacherLoading ? (
                              <span>Registering coordinator profile...</span>
                            ) : (
                              <span>Complete Registration & Set Up Classrooms</span>
                            )}
                          </CrazyButton>

                          <div className="text-center pt-1">
                            <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                              Already have an administrator account?{" "}
                              <button
                                type="button"
                                onClick={() => {
                                  setTeacherAuthMode("login");
                                  setTeacherError("");
                                }}
                                className="text-indigo-600 dark:text-indigo-400 hover:underline font-bold cursor-pointer"
                              >
                                Sign In
                              </button>
                            </span>
                          </div>
                        </form>
                      ) : (
                        /* PASSWORD RECOVERY FORM (Flipped left) */
                        <form 
                          className="space-y-4" 
                          onSubmit={(e) => {
                            e.preventDefault();
                            setTeacherLoading(true);
                            setTimeout(() => {
                              setTeacherLoading(false);
                              alert(`Simulated: Secure reset token dispatched successfully to ${teacherEmail || "your email"}. Please check your administrator clearance inbox.`);
                              setTeacherAuthMode("login");
                            }, 1250);
                          }}
                        >
                          <div className="p-3.5 bg-indigo-50/50 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-300 text-xs rounded-xl border border-indigo-100 dark:border-indigo-900/40">
                            <strong>Academic Key Recovery:</strong> Enter your registered administrator email below to synchronize credentials.
                          </div>

                          <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5 ms-1">
                              Registered School Email
                            </label>
                            <input
                              type="email"
                              required
                              value={teacherEmail}
                              onChange={(e) => setTeacherEmail(e.target.value)}
                              placeholder="coordinator@schoolname.edu.in"
                              className="block w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm transition-all"
                            />
                          </div>

                          <CrazyButton
                            type="submit"
                            disabled={teacherLoading}
                            colorPalette="teacher"
                            className="w-full h-11 flex items-center justify-center rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 transition-colors shadow-md shadow-indigo-500/10 cursor-pointer text-center"
                          >
                            {teacherLoading ? "Broadcasting securely..." : "Reset Passphrase Key"}
                          </CrazyButton>

                          <div className="text-center pt-1 animate-pulse">
                            <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                              Remembered your academic key?{" "}
                              <button
                                type="button"
                                onClick={() => {
                                  setTeacherAuthMode("login");
                                  setTeacherError("");
                                }}
                                className="text-indigo-600 dark:text-indigo-400 hover:underline font-bold cursor-pointer"
                              >
                                Sign In
                              </button>
                            </span>
                          </div>
                        </form>
                      )}
                    </div>
                  </motion.div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Authentic-looking Google Sign-in dialog modal */}
        {showGoogleModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white dark:bg-gray-900 rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-gray-100 dark:border-gray-800 space-y-4"
            >
              <div className="text-center">
                <svg className="h-9 w-9 mx-auto mb-2" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">Sign in with Google</h3>
                <p className="text-xs text-gray-500 mt-1">to continue to DigiAttend platform</p>
              </div>

              <div className="space-y-2">
                {/* Active developer email */}
                <button
                  type="button"
                  onClick={() => handleGoogleSignIn("harshsutar390@gmail.com")}
                  className="w-full text-left p-3 rounded-2xl border border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-3 transition-all cursor-pointer bg-slate-50 dark:bg-gray-850"
                >
                  <div className="w-8 h-8 rounded-full bg-blue-500 text-white font-black text-xs flex items-center justify-center">
                    HS
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="block text-xs font-semibold text-gray-800 dark:text-gray-200 truncate">Harsh Sutar</span>
                    <span className="block text-[10px] text-gray-400 truncate">harshsutar390@gmail.com</span>
                  </div>
                  <span className="text-[9px] bg-blue-50 dark:bg-blue-900/60 text-blue-600 dark:text-blue-400 font-bold px-2 py-0.5 rounded-full select-none shrink-0 border border-blue-100 dark:border-blue-900/40">
                    Coordinator
                  </span>
                </button>

                <div className="relative py-2">
                  <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-100 dark:border-gray-800"></div></div>
                  <div className="relative flex justify-center text-[9px] uppercase text-gray-400 font-bold"><span className="bg-white dark:bg-gray-900 px-2.5">or enter another google email</span></div>
                </div>

                <div className="space-y-2">
                  <input
                    type="email"
                    value={customGoogleEmail}
                    onChange={(e) => setCustomGoogleEmail(e.target.value)}
                    placeholder="name@schoolname.edu.in"
                    className="block w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs transition-colors"
                  />
                  <button
                    type="button"
                    disabled={!customGoogleEmail || !customGoogleEmail.includes("@")}
                    onClick={() => handleGoogleSignIn(customGoogleEmail)}
                    className="w-full h-9 flex items-center justify-center rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 transition-all cursor-pointer"
                  >
                    Authenticate with Google
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100 dark:border-gray-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGoogleModal(false)}
                  className="text-xs text-gray-400 dark:text-gray-500 hover:text-gray-650 dark:hover:text-gray-150 cursor-pointer font-bold"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </div>
  );
}
