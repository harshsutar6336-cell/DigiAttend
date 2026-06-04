import React, { useState, useEffect } from "react";
import { 
  Wifi, 
  WifiOff, 
  ShieldCheck, 
  ShieldAlert, 
  Clock, 
  CheckCircle, 
  Fingerprint, 
  User, 
  History, 
  Calendar, 
  LogOut, 
  MapPin, 
  Monitor, 
  RotateCw,
  Sliders,
  AlertTriangle,
  GraduationCap
} from "lucide-react";
import { getBrowserFingerprint } from "../utils/helpers";
import { motion } from "motion/react";
import { CrazyButton } from "./CrazyButton";

interface StudentDashboardProps {
  student: any;
  onLogout: () => void;
}

export default function StudentDashboard({ student, onLogout }: StudentDashboardProps) {
  // Session States
  const [activeSession, setActiveSession] = useState<any>(null);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [hasMarkedToday, setHasMarkedToday] = useState(false);
  const [markedRecord, setMarkedRecord] = useState<any>(null);
  
  // Roster metric states
  const [history, setHistory] = useState<any[]>([]);
  const [allSessions, setAllSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Real dynamic public IP checks and state
  const [isSchoolNetwork, setIsSchoolNetwork] = useState<boolean>(false);
  const [networkIp, setNetworkIp] = useState<string>("");
  const [isVerifyingNetwork, setIsVerifyingNetwork] = useState<boolean>(false);
  
  // Custom generated browser tracking details
  const [fingerprint, setFingerprint] = useState("");
  const [submitLoading, setSubmitLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusType, setStatusType] = useState<"success" | "error" | null>(null);

  // Configured school values (fetched from server settings)
  const [schoolSettings, setSchoolSettings] = useState<any>({
    schoolWifiSSID: "DigiAttend_School_WiFi",
    schoolWifiBSSID: "D8:32:14:79:BD:08",
    schoolGatewayIP: "192.168.1.1"
  });

  // Calculate browser fingerprint on mount
  useEffect(() => {
    setFingerprint(getBrowserFingerprint());
    fetchSettings();
    pollActiveSession();
    fetchStudentHistory();
    fetchSessions();
    checkNetworkStatus();

    // Register SSE Real-time updater to listen for teacher starting sessions or manual closings
    const rawToken = localStorage.getItem("digi_token");
    const token = (rawToken && rawToken !== "null" && rawToken !== "undefined") ? rawToken : "";
    const eventSource = new EventSource(`/api/realtime?token=${encodeURIComponent(token)}`);
    
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "SESSION_STARTED" && data.session.class === student.class && data.session.division === student.division) {
          setActiveSession(data.session);
          setHasMarkedToday(false);
          setMarkedRecord(null);
          setStatusMessage("⚠️ New attendance session started for " + data.session.subject + "!");
          setStatusType("success");
        } else if (data.type === "SESSION_CLOSED" && activeSession && data.sessionId === activeSession.sessionId) {
          setActiveSession(null);
          setTimeRemaining(null);
          setStatusMessage("This attendance session has been finalized by the coordinator.");
          setStatusType("error");
        }
      } catch (err) {
        console.error("Error parsing real-time frame event:", err);
      }
    };

    // Heartbeat poll for updates every 10 seconds as secondary recovery
    const pollInterval = setInterval(() => {
      pollActiveSession();
    }, 10000);

    return () => {
      eventSource.close();
      clearInterval(pollInterval);
    };
  }, []);

  const secureFetch = async (url: string, options: any = {}) => {
    const rawToken = localStorage.getItem("digi_token");
    const token = (rawToken && rawToken !== "null" && rawToken !== "undefined") ? rawToken : "";
    const headers = {
      ...options.headers,
      "Authorization": `Bearer ${token}`
    };
    try {
      const res = await fetch(url, { ...options, headers });
      if (res.status === 401) {
        onLogout();
      }
      return res;
    } catch (e) {
      console.error("fetch error:", e);
      throw e;
    }
  };

  const checkNetworkStatus = async () => {
    setIsVerifyingNetwork(true);
    try {
      const res = await secureFetch("/api/network-status");
      const data = await res.json();
      if (data.success) {
        setIsSchoolNetwork(data.isSchoolNetwork);
        setNetworkIp(data.clientIp);
      }
    } catch (err) {
      console.error("Network verification error:", err);
    } finally {
      setIsVerifyingNetwork(false);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await secureFetch("/api/settings");
      const data = await res.json();
      if (data && !data.success && data.message) {
        console.warn("Settings fetch failed or unauthorized:", data.message);
      } else if (data) {
        setSchoolSettings(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const pollActiveSession = async () => {
    try {
      const res = await secureFetch(`/api/sessions/active?className=${encodeURIComponent(student.class)}&division=${encodeURIComponent(student.division)}`);
      const data = await res.json();
      if (data.success && data.activeSession) {
        setActiveSession(data.activeSession);
        
        // Check if student already marked for this session
        const recRes = await secureFetch("/api/attendance");
        const records = await recRes.json();
        if (Array.isArray(records)) {
          const existing = records.find((r: any) => r.studentId === student.studentId && r.sessionId === data.activeSession.sessionId);
          if (existing) {
            setHasMarkedToday(true);
            setMarkedRecord(existing);
          }
        }
      } else {
        setActiveSession(null);
        setTimeRemaining(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchStudentHistory = async () => {
    setLoading(true);
    try {
      const res = await secureFetch("/api/attendance");
      const data = await res.json();
      if (Array.isArray(data)) {
        const studentRecords = data.filter((r: any) => r.studentId === student.studentId);
        setHistory([...studentRecords].reverse());
      } else {
        setHistory([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSessions = async () => {
    try {
      const res = await secureFetch("/api/sessions");
      const data = await res.json();
      if (Array.isArray(data)) {
        const relevant = data.filter((s: any) => s.class === student.class && s.division === student.division);
        setAllSessions(relevant);
      }
    } catch (e) {
      console.error("fetch sessions error:", e);
    }
  };

  // Live timer interval calculation
  useEffect(() => {
    if (!activeSession) return;

    const timer = setInterval(() => {
      const diffMs = new Date(activeSession.endTime).getTime() - Date.now();
      if (diffMs <= 0) {
        setActiveSession(null);
        setTimeRemaining(null);
        setStatusMessage("Attendance period expired. Timer elapsed.");
        setStatusType("error");
        clearInterval(timer);
      } else {
        setTimeRemaining(Math.max(0, Math.floor(diffMs / 1000)));
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [activeSession]);



  // Format countdown clock
  const getFormattedTimer = () => {
    if (timeRemaining === null) return "00:00";
    const minutes = Math.floor(timeRemaining / 60);
    const seconds = timeRemaining % 60;
    return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  };

  // Secure mark attendance handler
  const handleMarkAttendance = async () => {
    if (!activeSession) return;
    setSubmitLoading(true);
    setStatusMessage(null);
    setStatusType(null);

    try {
      const payload = {
        studentId: student.studentId,
        sessionId: activeSession.sessionId,
        deviceFingerprint: fingerprint,
        deviceInfo: window.navigator.userAgent.includes("Chrome") ? "Chrome ChromeOS Desktop" : "Standard Android Browser"
      };

      const res = await secureFetch("/api/attendance/mark", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (data.success) {
        setHasMarkedToday(true);
        setMarkedRecord(data.record);
        setStatusMessage("🎉 Attendance verified and successfully stored!");
        setStatusType("success");
        // refresh records
        fetchStudentHistory();
        fetchSessions();
        checkNetworkStatus();
      } else {
        setStatusMessage(data.message || "Failed to mark attendance.");
        setStatusType("error");
      }
    } catch (err) {
      setStatusMessage("Verification query failed. Check connection.");
      setStatusType("error");
    } finally {
      setSubmitLoading(false);
    }
  };

  // Metrics
  const conductedSessionsForClass = allSessions.filter((s: any) => {
    // A class session counts towards conducted sessions if it is closed, OR if the student has marked attendance for it (even if active)
    const isStudentPresent = history.some((h: any) => h.sessionId === s.sessionId);
    return !s.isActive || isStudentPresent;
  });

  const totalConducted = conductedSessionsForClass.length;
  const attendedCount = history.length;
  const absentCount = Math.max(0, totalConducted - attendedCount);

  // Calculate percentage based on attended / total conducted
  const attendancePercent = totalConducted > 0 ? Math.round((attendedCount / totalConducted) * 100) : 100;
  const attendancePercentCapped = Math.min(100, attendancePercent);

  return (
    <div className="space-y-8 animate-fade-in">
      
      {/* Top Welcome Card */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-[#3B82F6] dark:bg-[#1a1c1e] border border-transparent dark:border-[#2e3032] rounded-2xl p-6 md:p-8 text-white shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <GraduationCap className="w-5 h-5 bg-white/20 p-0.5 rounded" />
            <span className="text-xs bg-white/20 px-2.5 py-0.5 rounded-full font-medium">Class division {student.class} - {student.division}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Welcome back, {student.name}</h1>
          <p className="text-blue-100 dark:text-gray-400 text-xs mt-1">Student Roll No: <strong className="text-white dark:text-gray-200 font-semibold">#{student.rollNo}</strong> • Account: {student.studentId}</p>
        </div>
        
        <CrazyButton
          type="button"
          colorPalette="danger"
          onClick={onLogout}
          className="flex items-center gap-2 py-2.5 px-4.5 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700/80 text-gray-950 dark:text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer border border-gray-200 dark:border-gray-700 h-10"
        >
          <LogOut className="w-4 h-4 text-red-500" />
          Secure Exit
        </CrazyButton>
      </div>

      {/* Global alert messages */}
      {statusMessage && (
        <div className={`p-4 rounded-2xl flex items-start gap-3 border shadow-sm animate-pulse ${
          statusType === "success" 
            ? "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800 text-green-800 dark:text-green-300"
            : "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900 text-red-800 dark:text-red-300"
        }`}>
          {statusType === "success" ? (
            <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          )}
          <span className="text-xs font-medium leading-relaxed">{statusMessage}</span>
        </div>
      )}

      {/* Active Session & Attendance timer component */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Core Verification Action (Grows with timer active!) */}
        <div className="lg:col-span-8 space-y-6">
          
          <div className="glass-panel rounded-2xl p-6 md:p-8 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-48 h-48 bg-blue-500/5 rounded-full blur-2xl pointer-events-none"></div>

            {activeSession ? (
              <div className="space-y-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-xs font-semibold rounded-full indicator-pulse">
                      <span className="w-2 h-2 rounded-full bg-red-600"></span>
                      Broadcast Active (5 Min Limit)
                    </span>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white mt-2 mb-1">
                      {activeSession.subject}
                    </h2>
                    <p className="text-gray-500 dark:text-gray-400 text-xs">
                      Instructor ID: {activeSession.teacherId.toUpperCase()} • Lesson Unit: Lecture #{activeSession.lecture}
                    </p>
                  </div>

                  {/* Dynamic Timer Radial */}
                  <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-800/60 p-3 rounded-2xl border border-gray-100 dark:border-gray-800">
                    <Clock className="w-5 h-5 text-blue-500" />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-gray-500 dark:text-gray-400">Lock Countdown</div>
                      <div className="text-lg font-mono font-bold text-blue-600 dark:text-blue-400">
                        {getFormattedTimer()}
                      </div>
                    </div>
                  </div>
                </div>

                {hasMarkedToday ? (
                  <div className="p-8 text-center bg-green-50/60 dark:bg-green-950/20 border border-green-200/50 dark:border-green-900/40 rounded-2xl space-y-3">
                    <div className="inline-flex items-center justify-center p-4 bg-green-100 dark:bg-green-800/30 rounded-full mb-1">
                      <CheckCircle className="w-12 h-12 text-green-600" />
                    </div>
                    <h3 className="text-xl font-bold text-green-950 dark:text-green-300">Attendance Already Locked</h3>
                    <p className="text-xs text-green-700/80 dark:text-green-400 max-w-sm mx-auto">
                      Confirmed at <strong className="font-mono">{new Date(markedRecord?.timestamp).toLocaleTimeString()}</strong>. Connected successfully on <strong className="font-semibold">{markedRecord?.ssid || "School Network"}</strong>. Please attend the lecture peacefully.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Real Auto-Verification Connection Indicator */}
                    <div className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-4 transition-all duration-300 ${
                      isSchoolNetwork 
                        ? "bg-emerald-950/20 border-emerald-800 text-emerald-400" 
                        : "bg-red-950/20 border-red-900 text-red-400"
                    }`}>
                      <div className="flex items-center gap-3 w-full sm:w-auto text-left">
                        {isSchoolNetwork ? (
                          <div className="p-2 bg-emerald-500/10 rounded-xl">
                            <Wifi className="w-5 h-5 text-emerald-400" />
                          </div>
                        ) : (
                          <div className="p-2 bg-red-500/10 rounded-xl animate-pulse">
                            <WifiOff className="w-5 h-5 text-red-400" />
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-bold leading-normal text-white">
                            {isSchoolNetwork ? "Connected to school network ✅" : "Not connected to school network ❌"}
                          </p>
                          <p className="text-[10px] opacity-75 font-mono mt-0.5 text-gray-400">
                            Client Public IP: {networkIp || "Detecting..."}
                          </p>
                        </div>
                      </div>
                      
                      <CrazyButton
                        type="button"
                        colorPalette="accent"
                        onClick={checkNetworkStatus}
                        disabled={isVerifyingNetwork}
                        className="px-3 py-1.5 rounded-lg text-[10px] font-bold bg-white/10 hover:bg-white/20 text-white border border-transparent flex items-center gap-1.5 transition-colors cursor-pointer self-stretch sm:self-auto justify-center h-8"
                      >
                        <RotateCw className={`w-3.5 h-3.5 ${isVerifyingNetwork ? "animate-spin" : ""}`} />
                        {isVerifyingNetwork ? "Verifying..." : "Refresh Check"}
                      </CrazyButton>
                    </div>

                    {/* Live hardware security check parameters */}
                    <div className="p-4 bg-blue-950/10 border border-blue-900/30 rounded-2xl grid grid-cols-1 md:grid-cols-2 gap-4 text-xs shadow-inner">
                      <div className="flex items-center gap-2.5 text-left">
                        <ShieldCheck className="w-4 h-4 text-green-600 shrink-0" />
                        <div>
                          <span className="font-semibold text-[#E8EAED]">Automatic Public IP Check</span>
                          <p className="text-[10px] text-gray-400">Real-time gateway match protocol active</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 text-left">
                        <ShieldCheck className="w-4 h-4 text-green-600 shrink-0" />
                        <div>
                          <span className="font-semibold text-[#E8EAED]">Device Signature</span>
                          <p className="text-[10px] text-gray-400 font-semibold text-indigo-600">Hardware Bound: {student.class}</p>
                        </div>
                      </div>
                    </div>

                    {/* Massive beautiful trigger button */}
                    <CrazyButton
                      type="button"
                      disabled={submitLoading || !isSchoolNetwork}
                      onClick={handleMarkAttendance}
                      colorPalette="student"
                      className={`w-full py-4 rounded-2xl font-bold text-sm tracking-wide text-white transition-all duration-350 shadow-md h-12 flex items-center justify-center ${
                        isSchoolNetwork
                          ? "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/20 cursor-pointer"
                          : "bg-gray-800 border border-gray-700 text-gray-500 cursor-not-allowed"
                      }`}
                    >
                      {submitLoading ? (
                        <span className="flex items-center justify-center gap-2">
                          <RotateCw className="w-4 h-4 animate-spin" />
                          Handshaking Secure Live Verification...
                        </span>
                      ) : isSchoolNetwork ? (
                        "🔒 CERTIFY & SECURE MY ATTENDANCE"
                      ) : (
                        "❌ ATTENDANCE RESTRICTED - USE SCHOOL WIFI"
                      )}
                    </CrazyButton>
                    
                    {!isSchoolNetwork && (
                      <p className="text-center text-[11px] text-amber-500 font-medium flex items-center justify-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        Attendance allowed only on school WiFi. Please turn off VPN / Cellular data.
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12 space-y-4">
                <div className="inline-flex justify-center items-center p-4 bg-[#1A1C1E] rounded-full">
                  <Clock className="w-12 h-12 text-gray-400" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">Continuous Listening Stream Active</h3>
                  <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                    There are currently no active classroom attendance windows open. Once the coordinator starts a session, your screen will automatically animate into check-in status.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-1.5 text-[10px] text-blue-400 font-bold uppercase tracking-wider bg-blue-950/10 w-fit mx-auto px-3 py-1 rounded-full border border-blue-900/30">
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-ping"></span>
                  Listening for school gateway signals
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Sidebar widgets (Stats & summary) */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Quick Attendance score widget */}
          <div className="glass-panel rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 space-y-6 bg-white dark:bg-gray-900">
            <h3 className="font-bold text-gray-900 dark:text-white text-md flex items-center gap-2">
              <History className="w-5 h-5 text-indigo-500" />
              Roster Attendance Performance
            </h3>
            
            {/* Circle Loader */}
            <div className="flex flex-col items-center py-4">
              <div className="relative w-32 h-32 flex items-center justify-center">
                {/* SVG Radial Progress */}
                <svg className="absolute w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    stroke={document.documentElement.classList.contains("dark") ? "#374151" : "#e5e7eb"}
                    strokeWidth="8"
                    fill="transparent"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    stroke="url(#blueGradient)"
                    strokeWidth="8"
                    fill="transparent"
                    strokeDasharray={`${2 * Math.PI * 40}`}
                    strokeDashoffset={`${2 * Math.PI * 40 * (1 - attendancePercentCapped / 100)}`}
                    strokeLinecap="round"
                    className="transition-all duration-1000"
                  />
                  <defs>
                    <linearGradient id="blueGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#2563eb" />
                      <stop offset="100%" stopColor="#6366f1" />
                    </linearGradient>
                  </defs>
                </svg>
                {/* Visual Percent */}
                <div className="text-center">
                  <span className="text-2xl font-extrabold text-gray-900 dark:text-white">{attendancePercentCapped}%</span>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wider">Overall Rate</p>
                </div>
              </div>

              {attendancePercentCapped < 75 ? (
                <div className="mt-4 flex items-center gap-1.5 p-2 px-3 rounded-xl bg-red-50 dark:bg-red-950/20 text-red-750 dark:text-red-400 text-[10px] font-semibold border border-red-100 dark:border-red-900/40">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>Warning: Under mandatory 75% threshold!</span>
                </div>
              ) : (
                <div className="mt-4 flex items-center gap-1.5 p-2 px-3 rounded-xl bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400 text-[10px] font-semibold border border-green-100 dark:border-green-900/40">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-green-600" />
                  <span>Roster complies with academic standards.</span>
                </div>
              )}
            </div>

            {/* Attendance & Absence count */}
            <div className="space-y-3 pt-2">
              <div className="flex justify-between items-center p-3 bg-green-50/50 dark:bg-green-950/10 rounded-xl border border-green-100/30">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 bg-green-500 rounded-full"></div>
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Attended Lectures</span>
                </div>
                <span className="text-sm font-bold text-green-700 dark:text-green-400 font-mono">{attendedCount} times</span>
              </div>

              <div className="flex justify-between items-center p-3 bg-red-50/50 dark:bg-red-950/10 rounded-xl border border-red-100/30">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 bg-red-500 rounded-full"></div>
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Absent Lectures</span>
                </div>
                <span className="text-sm font-bold text-red-650 dark:text-red-400 font-mono">{absentCount} times</span>
              </div>

              <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800/40 rounded-xl border border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 bg-gray-400 rounded-full"></div>
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">Total Classes Conducted</span>
                </div>
                <span className="text-sm font-bold text-gray-900 dark:text-white font-mono">{totalConducted} classes</span>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
