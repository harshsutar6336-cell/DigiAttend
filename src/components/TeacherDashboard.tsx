import React, { useState, useEffect } from "react";
import { 
  Users, 
  Layers, 
  Calendar, 
  ShieldAlert, 
  Plus, 
  Check, 
  Settings, 
  FileSpreadsheet, 
  Printer, 
  Trash2, 
  UserX, 
  Lock, 
  KeyRound, 
  Play, 
  Square, 
  RefreshCw, 
  Search, 
  Wifi, 
  MapPin, 
  Filter, 
  AlertOctagon, 
  UserCheck,
  Edit,
  X
} from "lucide-react";
import { exportToCSV, exportToPrintLayout, exportGroupedHistoryToPDF } from "../utils/helpers";
import { motion } from "motion/react";
import { CrazyButton } from "./CrazyButton";

interface TeacherDashboardProps {
  teacher: any;
  onLogout: () => void;
}

type TabType = "overview" | "sessions" | "students" | "history" | "config";

export default function TeacherDashboard({ teacher, onLogout }: TeacherDashboardProps) {
  const [activeTab, setActiveTab] = useState<TabType>("sessions");

  // Roster lists
  const [students, setStudents] = useState<any[]>([]);
  const [historyRecords, setHistoryRecords] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  
  // Settings
  const [settings, setSettings] = useState<any>({
    schoolWifiSSID: "DigiAttend_School_WiFi",
    schoolWifiBSSID: "D8:32:14:79:BD:08",
    schoolGatewayIP: "192.168.1.1",
    ipSubnetRegex: "^192\\.168\\.",
    schoolPublicIP: "127.0.0.1",
    enforceWifi: true,
    enforceDeviceBinding: true,
    enforceVpnCheck: true
  });

  // Start session forms
  const [selClass, setSelClass] = useState("");
  const [selDiv, setSelDiv] = useState("A");
  const [selSubject, setSelSubject] = useState("General Attendance");
  const [selLecture, setSelLecture] = useState("1");
  const [activeSession, setActiveSession] = useState<any>(null);
  const [sessionTimeLeft, setSessionTimeLeft] = useState<number | null>(null);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [deleteConfirmUid, setDeleteConfirmUid] = useState<string | null>(null);

  // Student CRUD states
  const [newStudFirstName, setNewStudFirstName] = useState("");
  const [newStudLastName, setNewStudLastName] = useState("");
  const [newStudGender, setNewStudGender] = useState("Male");
  const [newStudRoll, setNewStudRoll] = useState("");
  const [newStudClass, setNewStudClass] = useState("");
  const [newStudDiv, setNewStudDiv] = useState("A");
  const [studLoad, setStudLoad] = useState(false);
  const [studSuccessMsg, setStudSuccessMsg] = useState<any>(null);

  // Student inline editing states
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRollNo, setEditRollNo] = useState("");
  const [editClass, setEditClass] = useState("");
  const [editDivision, setEditDivision] = useState("");
  const [editGender, setEditGender] = useState("");
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});

  // Filters state
  const [searchQuery, setSearchQuery] = useState("");
  const [filterClass, setFilterClass] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>(""); // format: YYYY-MM-DD
  const [reportFilterType, setReportFilterType] = useState<"all" | "single_day" | "week" | "month" | "custom_range">("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  // Live monitor record listing
  const [sessionLiveRecords, setSessionLiveRecords] = useState<any[]>([]);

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

  // Configure initial data
  useEffect(() => {
    fetchCoreStats();
    fetchStudents();
    fetchSettings();
    pollActiveSession();
    fetchPastSessions();

    // SSE Stream for real-time live attendance marking monitoring
    const rawToken = localStorage.getItem("digi_token");
    const token = (rawToken && rawToken !== "null" && rawToken !== "undefined") ? rawToken : "";
    const es = new EventSource(`/api/realtime?token=${encodeURIComponent(token)}`);
    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === "ATTENDANCE_MARKED") {
          // If marked for current active session, append instantly
          if (activeSession && payload.sessionId === activeSession.sessionId) {
            setSessionLiveRecords(prev => {
              const duplicates = prev.some(r => r.recordId === payload.record.recordId);
              if (duplicates) return prev;
              return [payload.record, ...prev];
            });
            fetchCoreStats(); // update dashboard count stats
          }
        } else if (payload.type === "SESSION_STARTED") {
          setActiveSession(payload.session);
          setSessionLiveRecords([]);
        } else if (payload.type === "SESSION_CLOSED") {
          setActiveSession(null);
          setSessionTimeLeft(null);
        }
      } catch (err) {
        console.error("SSE parsing error:", err);
      }
    };

    return () => {
      es.close();
    };
  }, [activeSession?.sessionId]);

  const pollActiveSession = async () => {
    try {
      // Find any session active for this teacher or from list
      const res = await secureFetch("/api/sessions");
      const data = await res.json();
      if (Array.isArray(data)) {
        const active = data.find((s: any) => s.isActive && new Date(s.endTime) > new Date());
        if (active) {
          setActiveSession(active);
          // fetch current records for this session
          const recRes = await secureFetch("/api/attendance");
          const recs = await recRes.json();
          if (Array.isArray(recs)) {
            setSessionLiveRecords(recs.filter((r: any) => r.sessionId === active.sessionId));
          } else {
            setSessionLiveRecords([]);
          }
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchCoreStats = async () => {
    setLoading(true);
    try {
      const statsRes = await secureFetch("/api/stats");
      const data = await statsRes.json();
      setAlerts(data && data.alerts ? data.alerts : []);
      
      const recordsRes = await secureFetch("/api/attendance");
      const recordsData = await recordsRes.json();
      if (Array.isArray(recordsData)) {
        setHistoryRecords([...recordsData].reverse());
      } else {
        setHistoryRecords([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      const res = await secureFetch("/api/students");
      const data = await res.json();
      if (Array.isArray(data)) {
        setStudents(data);
      } else {
        setStudents([]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await secureFetch("/api/settings");
      const data = await res.json();
      if (data && !data.success && data.message) {
        // Handle potential error response gracefully
        console.warn("Settings error response:", data.message);
      } else if (data) {
        setSettings(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchPastSessions = async () => {
    try {
      const res = await secureFetch("/api/sessions");
      const data = await res.json();
      if (Array.isArray(data)) {
        setSessions([...data].reverse());
      } else {
        setSessions([]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Live Timer Count Down calculation
  useEffect(() => {
    if (!activeSession) return;

    const interval = setInterval(() => {
      const diff = new Date(activeSession.endTime).getTime() - Date.now();
      if (diff <= 0) {
        setActiveSession(null);
        setSessionTimeLeft(null);
        fetchPastSessions();
        clearInterval(interval);
      } else {
        setSessionTimeLeft(Math.max(0, Math.floor(diff / 1000)));
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeSession]);

  // Session Control Events
  const handleStartSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await secureFetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacherId: teacher.uid,
          class: selClass,
          division: selDiv,
          subject: selSubject,
          lecture: selLecture
        })
      });
      const data = await res.json();
      if (data.success) {
        setActiveSession(data.session);
        setSessionLiveRecords([]);
        fetchPastSessions();
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleEndSessionEarly = async () => {
    if (!activeSession) return;
    try {
      const res = await secureFetch(`/api/sessions/${activeSession.sessionId}/close`, {
        method: "POST"
      });
      const data = await res.json();
      if (data.success) {
        setActiveSession(null);
        setSessionTimeLeft(null);
        fetchPastSessions();
        fetchCoreStats();
      }
    } catch (error) {
      console.error(error);
    }
  };

  // Student creation handshakes
  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudFirstName || !newStudLastName || !newStudRoll) return;

    setStudLoad(true);
    setStudSuccessMsg(null);

    try {
      const res = await secureFetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: newStudFirstName,
          lastName: newStudLastName,
          gender: newStudGender,
          rollNo: newStudRoll,
          className: newStudClass,
          division: newStudDiv
        })
      });

      const data = await res.json();
      if (data.success) {
        setStudSuccessMsg(data.student);
        setNewStudFirstName("");
        setNewStudLastName("");
        setNewStudGender("Male");
        setNewStudRoll("");
        fetchStudents();
      } else {
        alert(data.message || "Failed to create student");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setStudLoad(false);
    }
  };

  const handleDisableStudentToggle = async (studentToUpdate: any) => {
    try {
      const res = await secureFetch(`/api/students/${studentToUpdate.uid}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isDisabled: !studentToUpdate.isDisabled })
      });
      if (res.ok) {
        fetchStudents();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteStudent = async (uid: string) => {
    try {
      const res = await secureFetch(`/api/students/${uid}`, { method: "DELETE" });
      if (res.ok) {
        fetchStudents();
        setDeleteConfirmUid(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleResetPassword = async (studentToUpdate: any) => {
    const firstName = studentToUpdate.name.split(" ")[0] || "Student";
    const sanFirstName = firstName.toLowerCase().replace(/\s+/g, "");
    const capFirstLetter = sanFirstName.charAt(0).toUpperCase() + sanFirstName.slice(1);
    const pin = `${capFirstLetter}@${studentToUpdate.rollNo}`;
    
    try {
      const res = await secureFetch(`/api/students/${studentToUpdate.uid}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passwordHash: pin, plainPassword: pin })
      });
      if (res.ok) {
        alert(`Password reset successfully!\nNew credentials:\nID: ${studentToUpdate.studentId}\nPassword: ${pin}`);
        fetchStudents();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleStartEdit = (s: any) => {
    setEditingUid(s.uid);
    setEditName(s.name);
    setEditRollNo(s.rollNo);
    setEditClass(s.class);
    setEditDivision(s.division);
    setEditGender(s.gender || "Male");
  };

  const handleSaveEdit = async (uid: string) => {
    try {
      const res = await secureFetch(`/api/students/${uid}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          rollNo: editRollNo,
          class: editClass,
          division: editDivision,
          gender: editGender
        })
      });
      if (res.ok) {
        setEditingUid(null);
        fetchStudents();
      } else {
        const d = await res.json();
        alert(d.message || "Failed to update student");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // WiFi setting form updates
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingConfig(true);
    setSaveSuccess(false);
    try {
      const res = await secureFetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings)
      });
      if (res.ok) {
        setSaveSuccess(true);
        // Automatically hide the success alert/animation after 5 seconds
        setTimeout(() => {
          setSaveSuccess(false);
        }, 5000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingConfig(false);
    }
  };

  // Clear Alerts
  const handleClearAlerts = async () => {
    try {
      await secureFetch("/api/alerts/clear", { method: "POST" });
      fetchCoreStats();
    } catch (e) {
      console.error(e);
    }
  };

  // Format active countdown minutes:seconds
  const getFormattedSessionTimer = () => {
    if (sessionTimeLeft === null) return "00:00";
    const min = Math.floor(sessionTimeLeft / 60);
    const sec = sessionTimeLeft % 60;
    return `${min.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  // Calendar and history helper functions
  const getFilteredHistoryRecords = () => {
    return historyRecords.filter(r => {
      if (!r.timestamp) return false;
      try {
        const d = new Date(r.timestamp);
        if (isNaN(d.getTime())) return false;
        
        const timestampMs = d.getTime();
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const recordDateStr = `${year}-${month}-${day}`;
        
        if (reportFilterType === "all") {
          return true;
        } else if (reportFilterType === "single_day") {
          if (!selectedDate) return true;
          return recordDateStr === selectedDate;
        } else if (reportFilterType === "week") {
          // past 7 days (7 * 24 hours) from now
          const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
          return timestampMs >= sevenDaysAgo;
        } else if (reportFilterType === "month") {
          // past 30 days (30 * 24 hours) from now
          const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
          return timestampMs >= thirtyDaysAgo;
        } else if (reportFilterType === "custom_range") {
          if (startDate && endDate) {
            const startMs = new Date(startDate + "T00:00:00").getTime();
            const endMs = new Date(endDate + "T23:59:59").getTime();
            return timestampMs >= startMs && timestampMs <= endMs;
          } else if (startDate) {
            const startMs = new Date(startDate + "T00:00:00").getTime();
            return timestampMs >= startMs;
          } else if (endDate) {
            const endMs = new Date(endDate + "T23:59:59").getTime();
            return timestampMs <= endMs;
          }
          return true;
        }
        
        return true;
      } catch (e) {
        return false;
      }
    });
  };

  const getPast10Days = () => {
    const list = [];
    const baseDate = new Date();
    for (let i = 0; i < 10; i++) {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() - i);
      list.push(d);
    }
    return list;
  };

  const getLocalDateString = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const hasRecordsOnDate = (dateStr: string) => {
    return historyRecords.some(r => {
      if (!r.timestamp) return false;
      try {
        const d = new Date(r.timestamp);
        if (isNaN(d.getTime())) return false;
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const recDateStr = `${year}-${month}-${day}`;
        return recDateStr === dateStr;
      } catch (e) {
        return false;
      }
    });
  };

  // CSV Sheet building of final checked-in records
  const exportHistoryToCSV = () => {
    const records = getFilteredHistoryRecords();
    const targetData = records.map(r => ({
      Timestamp: new Date(r.timestamp).toLocaleString(),
      "Student ID": r.studentId,
      "Name": r.studentName,
      "Roll No": r.rollNo,
      "Session ID": r.sessionId,
      "Security Status": r.isSuspicious ? "⚠️ Suspicious" : "✅ Secured Checkin"
    }));
    const dateSuffix = selectedDate ? `_${selectedDate}` : "";
    exportToCSV(targetData, `DigiAttend_RosterReport${dateSuffix}_${Date.now()}.csv`);
  };

  // Printable layout window (simulated PDF export)
  const exportHistoryToPDF = () => {
    const columns = ["Time", "Class & Division", "Student ID", "Student Name", "Gender", "Roll No", "Security Status"];
    const records = getFilteredHistoryRecords();

    // Group records by Date
    const grouped: { [dateStr: string]: any[] } = {};
    records.forEach(r => {
      const d = new Date(r.timestamp);
      const dateStr = d.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      if (!grouped[dateStr]) {
        grouped[dateStr] = [];
      }

      const session = sessions.find(s => s.sessionId === r.sessionId);
      const student = students.find(s => s.studentId === r.studentId);

      const classVal = session ? session.class : (student ? student.class : "TY-CS");
      const divVal = session ? session.division : (student ? student.division : "A");
      const classAndDiv = `${classVal} (Div ${divVal})`;

      grouped[dateStr].push({
        ...r,
        classAndDiv
      });
    });

    const uniqueClasses = Array.from(new Set(records.map(r => {
      const session = sessions.find(s => s.sessionId === r.sessionId);
      const student = students.find(s => s.studentId === r.studentId);
      const classVal = session ? session.class : (student ? student.class : "");
      return classVal;
    }).filter(Boolean)));

    const className = uniqueClasses.length > 0 ? uniqueClasses.join(", ") : "TY-CS";
    const professorName = teacher?.name || "Academic Professor";

    exportGroupedHistoryToPDF(professorName, className, grouped, columns, students);
  };

  // Filter students / history for screen displays
  const getAvailableClasses = () => {
    // Extract unique classes from the students enrolled under THIS teacher
    return Array.from(new Set(students.map(s => s.class).filter(Boolean)));
  };

  const getFilteredStudents = () => {
    return students.filter(s => {
      const mathName = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                      s.studentId.toLowerCase().includes(searchQuery.toLowerCase());
      const mathClass = filterClass === "ALL" ? true : s.class === filterClass;
      return mathName && mathClass;
    });
  };

  return (
    <div className="space-y-8">
      
      {/* Visual Welcome Board */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#1a1c1e] border border-gray-800 rounded-2xl p-6 md:p-8 text-white shadow-sm relative overflow-hidden">
        <div className="relative">
          <span className="text-xs bg-indigo-500/30 border border-indigo-500/20 px-3 py-1 rounded-full font-semibold uppercase tracking-wider text-indigo-300">School Faculty Console</span>
          <h1 className="text-2xl font-bold tracking-tight mt-2">{teacher.name}</h1>
          <p className="text-gray-400 text-xs mt-1">Authorized Academic Administrator ID: <strong className="text-white font-semibold">{teacher.role === "admin" ? "Director-Coordinator" : "Teacher"}</strong> • {teacher.email}</p>
        </div>
        
        <CrazyButton
          type="button"
          colorPalette="danger"
          onClick={onLogout}
          className="relative z-10 font-bold bg-white/10 hover:bg-white/20 border border-white/15 px-4.5 py-2.5 rounded-xl text-xs flex items-center gap-2 cursor-pointer transition-colors"
        >
          Logout Session
        </CrazyButton>
      </div>

      {/* Tabs navigation */}
      <div className="flex bg-gray-100 dark:bg-gray-800/80 p-1 rounded-2xl w-full flex-wrap gap-1">
        {[
          { id: "overview", label: "Overview Metrics", icon: Users },
          { id: "sessions", label: "Attendance Control", icon: Layers },
          { id: "students", label: "Student Management", icon: Users },
          { id: "history", label: "Student History Sheet", icon: Calendar },
          { id: "config", label: "WiFi Security Config", icon: Settings }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={`flex-1 min-w-[120px] flex items-center justify-center gap-2 py-3 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeTab === tab.id
                  ? "bg-white dark:bg-gray-700 text-blue-600 dark:text-white shadow-sm"
                  : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </motion.button>
          );
        })}
      </div>

      {/* Roster Live Warning alerts panel if any */}
      {alerts.length > 0 && activeTab === "overview" && (
        <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <AlertOctagon className="w-5 h-5 text-red-600 animate-bounce" />
              <h3 className="font-bold text-red-900 dark:text-red-400 text-sm">Security Anomalies Detected ({alerts.length})</h3>
            </div>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleClearAlerts}
              className="text-xs text-red-600 hover:underline cursor-pointer font-bold"
            >
              Dismiss feeds
            </motion.button>
          </div>
          <div className="max-h-36 overflow-y-auto space-y-1.5 scrollbar">
            {alerts.map((al) => (
              <div key={al.alertId} className="p-2 border border-red-100 dark:border-red-900/40 bg-white/70 dark:bg-gray-900/40 rounded-xl text-[11px] text-red-850 dark:text-red-300 flex justify-between items-center">
                <span>
                  <strong>{al.studentName}</strong> ({al.studentId}): {al.details}
                  <span className="text-gray-400 dark:text-gray-500 italic ml-2">{new Date(al.timestamp).toLocaleTimeString()}</span>
                </span>
                <span className="text-[10px] font-bold bg-red-100 dark:bg-red-900/50 text-red-700 rounded px-1.5 py-0.5 ml-2">
                  {al.type}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs View */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="glass-panel p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800">
              <span className="text-xs text-gray-500 font-bold uppercase tracking-wider">Total Students Enrolled</span>
              <p className="text-3xl font-extrabold text-blue-600 mt-2">{students.length}</p>
            </div>
            <div className="glass-panel p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800">
              <span className="text-xs text-gray-500 font-bold uppercase tracking-wider">Completed Sessions</span>
              <p className="text-3xl font-extrabold text-indigo-600 mt-2">{sessions.length}</p>
            </div>
            <div className="glass-panel p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800">
              <span className="text-xs text-gray-500 font-bold uppercase tracking-wider">Attendance logs</span>
              <p className="text-3xl font-extrabold text-green-600 mt-2">{historyRecords.length}</p>
            </div>
            <div className="glass-panel p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800">
              <span className="text-xs text-gray-500 font-bold uppercase tracking-wider">Unresolved VPN Mismatch</span>
              <p className="text-3xl font-extrabold text-red-600 mt-2">{alerts.length}</p>
            </div>
          </div>

          {/* Quick Roster Activity Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Quick stats list */}
            <div className="lg:col-span-8 glass-panel p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-4">
              <h3 className="font-bold text-gray-900 dark:text-white text-md">Daily Attendance Analytics Chart</h3>
              <p className="text-xs text-gray-500">Continuous check-in registration success versus warnings:</p>

              {/* Modular Chart */}
              <div className="space-y-4 pt-4">
                {[
                  { label: "TY-CS (Computer Networks)", val: 92, count: 24, okCount: 22 },
                  { label: "SY-CS (Database Systems)", val: 78, count: 18, okCount: 14 },
                  { label: "CY-CS (Cryptography Security)", val: 88, count: 16, okCount: 14 }
                ].map((c) => (
                  <div key={c.label} className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-gray-800 dark:text-gray-200">{c.label}</span>
                      <span className="font-mono text-gray-500 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded">
                        <strong>{c.okCount}/{c.count} Present</strong> ({c.val}%)
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 dark:bg-gray-800 h-3 rounded-full overflow-hidden flex">
                      <div 
                        style={{ width: `${c.val}%` }}
                        className="bg-indigo-600 h-full rounded-full"
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Registered WiFi status card */}
            <div className="lg:col-span-4 glass-panel p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-4">
              <h3 className="font-bold text-gray-900 dark:text-white text-md">Active Gateway Coordinates</h3>

              <div className="space-y-3.5 pt-2 text-xs">
                <div className="flex items-center gap-2.5 p-3 bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100/30 dark:border-blue-900/20 rounded-xl">
                  <Wifi className="w-4.5 h-4.5 text-blue-600 shrink-0" />
                  <div>
                    <span className="font-semibold text-gray-800 dark:text-gray-200">Registered Campus Network (SSID)</span>
                    <p className="font-mono text-gray-500 dark:text-gray-400 mt-0.5 font-bold">"{settings.schoolWifiSSID}"</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 p-3 bg-gray-50 dark:bg-gray-800/40 border border-gray-200/50 dark:border-gray-800/10 rounded-xl">
                  <MapPin className="w-4.5 h-4.5 text-indigo-500 shrink-0" />
                  <div>
                    <span className="font-semibold text-gray-800 dark:text-gray-200">Official Server Router MAC (BSSID)</span>
                    <p className="font-mono text-gray-500 dark:text-gray-400 mt-0.5">{settings.schoolWifiBSSID}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 p-3 bg-gray-50 dark:bg-gray-800/40 border border-gray-200/50 dark:border-gray-800/10 rounded-xl">
                  <Lock className="w-4.5 h-4.5 text-teal-600 shrink-0" />
                  <div>
                    <span className="font-semibold text-gray-800 dark:text-gray-200">Official School Public IP Address</span>
                    <p className="font-mono text-gray-500 dark:text-gray-400 mt-0.5">{settings.schoolPublicIP || "127.0.0.1"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 p-3 bg-gray-50 dark:bg-gray-800/40 border border-gray-200/50 dark:border-gray-800/10 rounded-xl">
                  <Lock className="w-4.5 h-4.5 text-teal-600 shrink-0" />
                  <div>
                    <span className="font-semibold text-gray-800 dark:text-gray-200">Campus Gateway Network IP range</span>
                    <p className="font-mono text-gray-500 dark:text-gray-400 mt-0.5">{settings.schoolGatewayIP} (Subnet: {settings.ipSubnetRegex})</p>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

      {activeTab === "sessions" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in">
          
          {/* Create classroom attendance trigger panel */}
          <div className="lg:col-span-4 h-fit glass-panel p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-5">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white pb-2 border-b border-gray-100 dark:border-gray-800">
              Start Classroom Attendance Session
            </h2>

            {activeSession ? (
              <div className="space-y-4">
                <div className="p-4 bg-teal-50 dark:bg-teal-950/20 border border-teal-200 text-teal-800 dark:text-teal-400 rounded-2xl flex items-start gap-3">
                  <UserCheck className="w-5 h-5 shrink-0 animate-bounce" />
                  <div className="text-xs">
                    <span className="font-bold">Active Attendance Window Open!</span>
                    <p className="mt-1">Students of <strong>{activeSession.class} - {activeSession.division}</strong> can now lock their presence on school WiFi.</p>
                  </div>
                </div>

                <div className="p-4 bg-gray-50 dark:bg-gray-900/60 rounded-2xl border text-center font-mono text-2xl font-bold text-red-650 tracking-widest">
                  {getFormattedSessionTimer()}
                </div>

                <CrazyButton
                  type="button"
                  colorPalette="danger"
                  onClick={handleEndSessionEarly}
                  className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors h-11"
                >
                  <Square className="w-4 h-4 shrink-0" />
                  Finalize and Lock Early
                </CrazyButton>
              </div>
            ) : (
              <form onSubmit={handleStartSession} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5 ms-1">Class</label>
                    <input
                      type="text"
                      list="classes"
                      value={selClass}
                      onChange={(e) => setSelClass(e.target.value)}
                      placeholder="e.g. TY-CS"
                      className="block w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-xs focus:outline-none"
                      required
                    />
                    <datalist id="classes">
                      {getAvailableClasses().map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5 ms-1">Division</label>
                    <input
                      type="text"
                      list="divisions"
                      value={selDiv}
                      onChange={(e) => setSelDiv(e.target.value)}
                      placeholder="e.g. A"
                      className="block w-full px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-xs focus:outline-none"
                      required
                    />
                    <datalist id="divisions">
                      <option value="A" />
                      <option value="B" />
                      <option value="C" />
                    </datalist>
                  </div>
                </div>

                <CrazyButton
                  type="submit"
                  colorPalette="teacher"
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md shadow-indigo-500/10 h-11"
                >
                  <Play className="w-3.5 h-3.5 shrink-0 fill-current" />
                  Start Attendance
                </CrazyButton>
              </form>
            )}
          </div>

          {/* Live Student monitoring feed */}
          <div className="lg:col-span-8 glass-panel p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 dark:border-gray-800 pb-3">
              <div>
                <h3 className="font-bold text-gray-900 dark:text-white text-lg">Live Attendance Monitor Stream</h3>
                <p className="text-xs text-gray-400">Stream tracks client network logs handshaked dynamically</p>
              </div>
              
              <span className="text-xs font-bold text-teal-600 bg-teal-50 dark:bg-teal-900/35 px-3 py-1 rounded-full indicator-pulse flex items-center gap-1.5 border border-teal-100/40">
                <span className="w-2 h-2 rounded-full bg-teal-500"></span>
                SSE Streaming active
              </span>
            </div>

            {activeSession ? (
              sessionLiveRecords.length === 0 ? (
                <div className="text-center py-16 text-gray-400">
                  <div className="w-12 h-12 border-3 border-dashed border-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
                  <p className="text-sm font-semibold text-gray-500">Awaiting classroom check-ins... Students are connection handshaking</p>
                  <p className="text-[11px] text-gray-400 mt-1">Class active: {activeSession.class} Div {activeSession.division} for {activeSession.subject}</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-gray-600 dark:text-gray-400">
                    <thead className="text-[10px] uppercase font-bold tracking-wider text-gray-400 bg-gray-50 dark:bg-gray-800/20">
                      <tr>
                        <th className="p-3">Time</th>
                        <th className="p-3">Student Name / ID</th>
                        <th className="p-3">Sec-Assessment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {sessionLiveRecords.map((r) => (
                        <tr key={r.recordId} className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
                          <td className="p-3 font-mono font-semibold text-gray-500 whitespace-nowrap">
                            {new Date(r.timestamp).toLocaleTimeString()}
                          </td>
                          <td className="p-3">
                            <span className="font-bold text-gray-800 dark:text-gray-250 block">{r.studentName}</span>
                            <span className="text-[10px] text-gray-400">Roll: {r.rollNo} • ID: {r.studentId}</span>
                          </td>
                          <td className="p-3">
                            {r.isSuspicious ? (
                              <div className="space-y-1">
                                <span className="inline-block px-1.5 py-0.5 bg-red-100 dark:bg-red-950/40 text-red-650 rounded text-[9px] font-bold">
                                  🚨 ANOMALY ALERT
                                </span>
                                {r.suspiciousReasons?.map((re: string, idx: number) => (
                                  <p key={idx} className="text-[9px] text-red-500 leading-tight max-w-[140px]">{re}</p>
                                ))}
                              </div>
                            ) : (
                              <span className="inline-block px-2 py-0.5 bg-green-100 dark:bg-green-950/35 text-green-700 dark:text-green-300 rounded text-[9px] font-bold">
                                ✅ SECURED
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="text-center py-16 text-gray-500 dark:text-gray-400">
                <Square className="w-12 h-12 opacity-30 mx-auto mb-4 text-gray-400 dark:text-gray-600" />
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">Attendance Monitoring stream idle</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Please start a five-minute classroom attendance session using the sidebar dashboard controls.</p>
              </div>
            )}
          </div>

        </div>
      )}

      {activeTab === "students" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in">
          
          {/* Create classroom student auto register panel */}
          <div className="lg:col-span-4 h-fit glass-panel p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm space-y-4">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white pb-1.5 border-b border-gray-100 dark:border-gray-800">
              Register Student Account
            </h3>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-normal">
              Students are strictly forbidden from manual signup. Adding a student profile here auto generates structured login IDs and secured cryptographic keys.
            </p>

            <form onSubmit={handleAddStudent} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1 ms-1">First Name</label>
                  <input
                    type="text"
                    required
                    value={newStudFirstName}
                    onChange={(e) => setNewStudFirstName(e.target.value)}
                    placeholder="e.g. Rahul"
                    className="block w-full px-4 py-2 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-xl text-gray-950 dark:text-white text-xs focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1 ms-1">Last Name</label>
                  <input
                    type="text"
                    required
                    value={newStudLastName}
                    onChange={(e) => setNewStudLastName(e.target.value)}
                    placeholder="e.g. Sharma"
                    className="block w-full px-4 py-2 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-xl text-gray-950 dark:text-white text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1 ms-1">Gender</label>
                <select
                  value={newStudGender}
                  onChange={(e) => setNewStudGender(e.target.value)}
                  className="block w-full px-4 py-2 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-xl text-gray-950 dark:text-white text-xs focus:outline-none font-semibold"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1 ms-1">Roll No</label>
                  <input
                    type="number"
                    required
                    value={newStudRoll}
                    onChange={(e) => setNewStudRoll(e.target.value)}
                    placeholder="e.g. 12"
                    className="block w-full px-4 py-2 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-xl text-gray-950 dark:text-white text-xs focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1 ms-1">Division</label>
                  <select
                    value={newStudDiv}
                    onChange={(e) => setNewStudDiv(e.target.value)}
                    className="block w-full px-4 py-2 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-xl text-gray-950 dark:text-white text-xs focus:outline-none font-semibold"
                  >
                    <option value="A">Division A</option>
                    <option value="B">Division B</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1 ms-1">Registered Class</label>
                <input
                  type="text"
                  required
                  value={newStudClass}
                  onChange={(e) => setNewStudClass(e.target.value)}
                  list="student-register-classes"
                  placeholder="Enter or select class name (e.g. TY-CS)"
                  className="block w-full px-4 py-2 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-xl text-gray-950 dark:text-white text-xs focus:outline-none focus:border-indigo-500 font-semibold"
                />
                <datalist id="student-register-classes">
                  {getAvailableClasses().map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <CrazyButton
                type="submit"
                disabled={studLoad}
                colorPalette="teacher"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all h-11"
              >
                <Plus className="w-4 h-4" />
                {studLoad ? "Handshaking secure key..." : "Register Profile & Generate ID"}
              </CrazyButton>
            </form>

            {/* Display newly generated students creds for teacher print/copying */}
            {studSuccessMsg && (
              <div className="p-4 bg-green-50 dark:bg-green-950/25 border border-green-200 rounded-2xl space-y-2 text-xs text-green-800 dark:text-green-300">
                <span className="font-bold flex items-center gap-1.5">
                  <Check className="w-4 h-4" /> Account Provisions Complete!
                </span>
                <div className="font-mono text-[10px] space-y-1 bg-white dark:bg-gray-900 border border-green-150 p-2.5 rounded-xl">
                  <div>Name: <strong className="text-gray-800 dark:text-white">{studSuccessMsg.name}</strong></div>
                  <div>ID Login: <span className="text-blue-600 dark:text-blue-400 font-bold">{studSuccessMsg.studentId}</span></div>
                  <div>Generated Password: <span className="text-teal-600 dark:text-teal-400 font-bold">{studSuccessMsg.plainPassword}</span></div>
                </div>
                <div className="text-[9px] text-gray-400 pt-0.5 leading-normal">
                  Provide these credentials directly to the student. They will be bound to their first logged machine automatically.
                </div>
              </div>
            )}
          </div>

          {/* Student list view pane */}
          <div className="lg:col-span-8 glass-panel p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-2 border-b border-gray-105">
              <div>
                <h3 className="font-bold text-gray-900 dark:text-white text-lg">Enrolled Students Roster ({students.length})</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">View roster credentials and lock accounts as necessary</p>
              </div>

              {/* Filtering Controls */}
              <div className="flex gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search students..."
                    className="pl-9 pr-3 py-1.5 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-xl text-xs w-full focus:outline-none"
                  />
                </div>
                <select
                  value={filterClass}
                  onChange={(e) => setFilterClass(e.target.value)}
                  className="px-2 py-1.5 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-xl text-xs focus:outline-none font-semibold text-gray-550"
                >
                  <option value="ALL">All Classes</option>
                  {getAvailableClasses().map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {getFilteredStudents().length === 0 ? (
              <div className="text-center py-12 text-gray-550 dark:text-gray-400">No students matching credentials found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-gray-650 dark:text-gray-400">
                  <thead className="text-[10px] uppercase font-bold tracking-wider text-gray-500 dark:text-gray-400 bg-gray-100/60 dark:bg-gray-800/20">
                    <tr>
                      <th className="p-3">Roll No</th>
                      <th className="p-3">Full Name</th>
                      <th className="p-3">Unique Login ID</th>
                      <th className="p-3">Access Keys</th>
                      <th className="p-3">Class/Div</th>
                      <th className="p-3">Gender</th>
                      <th className="p-3">Device Bind Status</th>
                      <th className="p-3 text-right">Administrative</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {getFilteredStudents().map((s) => (
                      <tr key={s.uid} className={`hover:bg-gray-50 dark:hover:bg-gray-800/30 ${s.isDisabled ? "opacity-50" : ""}`}>
                        <td className="p-3 font-mono font-bold text-gray-500 dark:text-gray-400">
                          {editingUid === s.uid ? (
                            <input
                              type="number"
                              value={editRollNo}
                              onChange={(e) => setEditRollNo(e.target.value)}
                              className="w-16 px-1.5 py-1 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-850 rounded-lg text-xs"
                            />
                          ) : (
                            <span>#{s.rollNo}</span>
                          )}
                        </td>
                        <td className="p-3 font-bold text-gray-900 dark:text-white">
                          {editingUid === s.uid ? (
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-40 px-1.5 py-1 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-850 rounded-lg text-xs"
                            />
                          ) : (
                            <>
                              {s.name}
                              {s.isDisabled && <span className="ml-2 text-[9px] bg-red-150 text-red-700 px-1.5 rounded-full font-bold text-[8px]">DISABLED</span>}
                            </>
                          )}
                        </td>
                        <td className="p-3 text-blue-600 dark:text-blue-400 font-semibold font-mono">
                          {s.studentId}
                        </td>
                        <td className="p-3 font-mono text-[10px]">
                          <div className="flex items-center gap-1.5">
                            <span className="text-teal-600 dark:text-teal-400 font-bold bg-teal-50/50 dark:bg-teal-900/10 px-1.5 py-0.5 rounded-sm">
                              {revealedPasswords[s.uid] ? (s.plainPassword || "RS12#8472") : "••••••••"}
                            </span>
                            <button
                              type="button"
                              onClick={() => setRevealedPasswords(prev => ({ ...prev, [s.uid]: !prev[s.uid] }))}
                              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-[10px] font-semibold cursor-pointer underline hover:no-underline"
                            >
                              {revealedPasswords[s.uid] ? "Hide" : "Show"}
                            </button>
                          </div>
                        </td>
                        <td className="p-3 font-semibold">
                          {editingUid === s.uid ? (
                            <div className="flex gap-1">
                              <select
                                value={editClass}
                                onChange={(e) => setEditClass(e.target.value)}
                                className="px-1 py-1 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-850 rounded-lg text-xs font-semibold"
                              >
                                {getAvailableClasses().map((c) => (
                                  <option key={c} value={c}>{c}</option>
                                ))}
                              </select>
                              <select
                                value={editDivision}
                                onChange={(e) => setEditDivision(e.target.value)}
                                className="px-1 py-1 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-850 rounded-lg text-xs font-semibold"
                              >
                                <option value="A">A</option>
                                <option value="B">B</option>
                                <option value="C">C</option>
                              </select>
                            </div>
                          ) : (
                            <span>{s.class} - {s.division}</span>
                          )}
                        </td>
                        <td className="p-3 font-semibold text-gray-700 dark:text-gray-300">
                          {editingUid === s.uid ? (
                            <select
                              value={editGender}
                              onChange={(e) => setEditGender(e.target.value)}
                              className="px-1.5 py-1 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-850 rounded-lg text-xs font-semibold"
                            >
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                            </select>
                          ) : (
                            <span>{s.gender || "Male"}</span>
                          )}
                        </td>
                        <td className="p-3 font-mono text-[10px] text-gray-500 dark:text-gray-400">
                          {s.deviceFingerprint ? (
                            <div className="text-green-600 flex items-center gap-1">
                               <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                               Binded: {s.deviceFingerprint.slice(0, 10)}
                            </div>
                          ) : (
                            <span className="text-gray-500 dark:text-gray-400 italic">No device bound yet</span>
                          )}
                        </td>
                        <td className="p-3 text-right space-x-1 whitespace-nowrap">
                          {editingUid === s.uid ? (
                            <div className="flex gap-1 justify-end">
                              <motion.button
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => handleSaveEdit(s.uid)}
                                className="px-2 py-1 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg cursor-pointer flex items-center gap-0.5 transition-colors"
                              >
                                <Check className="w-3 h-3" /> Save
                              </motion.button>
                              <motion.button
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => setEditingUid(null)}
                                className="px-2 py-1 text-xs font-semibold text-gray-700 dark:text-gray-250 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg cursor-pointer flex items-center gap-0.5 transition-colors"
                              >
                                <X className="w-3 h-3" /> Cancel
                              </motion.button>
                            </div>
                          ) : (
                            <>
                              {/* Edit Button */}
                              <motion.button
                                whileHover={{ scale: 1.15 }}
                                whileTap={{ scale: 0.85 }}
                                onClick={() => handleStartEdit(s)}
                                title="Edit student info"
                                className="p-1.5 text-blue-550 hover:bg-blue-50 dark:hover:bg-blue-950/20 rounded-lg cursor-pointer transition-colors inline-block"
                              >
                                <Edit className="w-4 h-4" />
                              </motion.button>

                              {/* Disable / Enable toggle */}
                              <motion.button
                                whileHover={{ scale: 1.15 }}
                                whileTap={{ scale: 0.85 }}
                                onClick={() => handleDisableStudentToggle(s)}
                                title={s.isDisabled ? "Enable Account Access" : "Disable Account"}
                                className="p-1.5 text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/20 rounded-lg cursor-pointer transition-colors inline-block"
                              >
                                <UserX className="w-4 h-4" />
                              </motion.button>
                              
                              {/* Reset keys */}
                              <motion.button
                                whileHover={{ scale: 1.15 }}
                                whileTap={{ scale: 0.85 }}
                                onClick={() => handleResetPassword(s)}
                                title="Reset Password Code"
                                className="p-1.5 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/20 rounded-lg cursor-pointer transition-colors inline-block"
                              >
                                <KeyRound className="w-4 h-4" />
                              </motion.button>

                              {/* Delete profile */}
                              <motion.button
                                whileHover={{ scale: 1.15 }}
                                whileTap={{ scale: 0.85 }}
                                onClick={() => setDeleteConfirmUid(s.uid)}
                                title="Delete Student completely"
                                className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg cursor-pointer transition-colors inline-block"
                              >
                                <Trash2 className="w-4 h-4" />
                              </motion.button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      )}

      {activeTab === "history" && (
        <div className="glass-panel p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm space-y-5 animate-fade-in" id="history-panel-sheet">
          
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-1 border-b">
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white text-lg">Academic Attendance History Ledger</h3>
              <p className="text-xs text-gray-500">Historical database logs filtered by educational constraints</p>
            </div>

            {/* Print and Export commands */}
            <div className="flex gap-2.5">
              <CrazyButton
                type="button"
                colorPalette="success"
                onClick={exportHistoryToCSV}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors h-10"
                title="Export as Microsoft Excel document"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                Export CSV SpreadSheet
              </CrazyButton>
              
              <CrazyButton
                type="button"
                colorPalette="teacher"
                onClick={exportHistoryToPDF}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors h-10"
                title="Print full logs with columns"
              >
                <Printer className="w-4 h-4 shrink-0" />
                Print PDF Logs
              </CrazyButton>
            </div>
          </div>

          {/* Report Preference & Date-Range Controls */}
          <div className="bg-gray-50/50 dark:bg-gray-900/15 p-5 rounded-2xl border border-gray-150/70 dark:border-gray-800/80 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-gray-100 dark:border-gray-800">
              <FileSpreadsheet className="w-4 h-4 text-indigo-500" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">Custom Attendance Report Criteria</h4>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 uppercase mb-1.5">Report Filter Scope</label>
                <select
                  value={reportFilterType}
                  onChange={(e) => {
                    const val = e.target.value as any;
                    setReportFilterType(val);
                    if (val !== "single_day") {
                      setSelectedDate("");
                    }
                  }}
                  className="block w-full px-3 py-2 border border-gray-200 dark:border-gray-750 bg-white dark:bg-gray-800 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="all">Complete History (All Days)</option>
                  <option value="single_day">Filter by Single Date</option>
                  <option value="week">Past 7 Days (One Week)</option>
                  <option value="month">Past 30 Days (One Month)</option>
                  <option value="custom_range">Custom Date Range...</option>
                </select>
              </div>

              {reportFilterType === "single_day" && (
                <div>
                  <label className="block text-[11px] font-semibold text-gray-400 uppercase mb-1.5">Choose Date</label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-3 pointer-events-none" />
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => {
                        setReportFilterType("single_day");
                        setSelectedDate(e.target.value);
                      }}
                      className="pl-9 pr-3 py-2 border border-gray-200 dark:border-gray-750 bg-white dark:bg-gray-800 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer w-full"
                    />
                  </div>
                </div>
              )}

              {reportFilterType === "custom_range" && (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-400 uppercase mb-1.5">Start Date</label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="px-3 py-2 border border-gray-200 dark:border-gray-750 bg-white dark:bg-gray-800 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-400 uppercase mb-1.5">End Date</label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="px-3 py-2 border border-gray-200 dark:border-gray-750 bg-white dark:bg-gray-800 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer w-full"
                    />
                  </div>
                </>
              )}

              <div className="flex items-end justify-start md:col-start-4">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={exportHistoryToPDF}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors flex items-center justify-center gap-2 shadow-sm"
                  title="Generate custom PDF report based on current preferences"
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  Generate PDF Report
                </motion.button>
              </div>
            </div>
          </div>

          {/* Selected day status/summary indicators */}
          {reportFilterType !== "all" && (
            <div className="flex flex-wrap items-center justify-between p-3.5 bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-100/30 dark:border-indigo-900/30 rounded-2xl text-xs gap-3" id="date-summary-banner">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-500" />
                <span className="font-semibold text-indigo-900 dark:text-indigo-300">
                  {reportFilterType === "single_day" && selectedDate && `Day Filter Active: ${new Date(selectedDate).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`}
                  {reportFilterType === "single_day" && !selectedDate && "Daily Log (Please select a day)"}
                  {reportFilterType === "week" && "Filter Active: Past 7 Days (One Week)"}
                  {reportFilterType === "month" && "Filter Active: Past 30 Days (One Month)"}
                  {reportFilterType === "custom_range" && `Filter Active: Custom Range (${startDate || 'Earliest'} to ${endDate || 'Latest'})`}
                </span>
              </div>
              <div className="flex items-center gap-4 text-gray-500 dark:text-gray-400 font-mono text-[11px]">
                <span>Log Count: <strong className="text-gray-900 dark:text-white font-extrabold">{getFilteredHistoryRecords().length}</strong></span>
                <span>Anomalies: <strong className="text-red-500 dark:text-red-400 font-extrabold">{getFilteredHistoryRecords().filter(r => r.isSuspicious).length}</strong></span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate("");
                    setReportFilterType("all");
                    setStartDate("");
                    setEndDate("");
                  }}
                  className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline cursor-pointer"
                  id="btn-banner-clear-date"
                >
                  Reset all filters
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="text-center py-12 text-gray-500" id="ledger-loading">Querying database sheets...</div>
          ) : historyRecords.length === 0 ? (
            <div className="text-center py-12 text-gray-500" id="ledger-empty-db">No attendance history records saved.</div>
          ) : getFilteredHistoryRecords().length === 0 ? (
            <div className="text-center py-12 text-gray-500 space-y-1.5" id="ledger-empty-date">
              <p className="font-semibold text-gray-750 dark:text-gray-300">No checked-in attendance records found for current filters.</p>
              <p className="text-gray-400 text-xs">Please try choosing another day, date-range, or select "Complete History" to reset the filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto" id="ledger-table-box">
              <table className="w-full text-left text-xs text-gray-700 dark:text-gray-300">
                <thead className="text-[10px] uppercase font-bold tracking-wider text-gray-500 dark:text-gray-400 bg-gray-100/60 dark:bg-gray-800/20">
                  <tr>
                    <th className="p-3">Time Marked</th>
                    <th className="p-3">Class/Subject Session</th>
                    <th className="p-3">Student Name / ID</th>
                    <th className="p-3">Security Metric</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800" id="ledger-table-body">
                  {getFilteredHistoryRecords().map((r) => (
                    <tr key={r.recordId} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/20" id={`ledger-row-${r.recordId}`}>
                      <td className="p-3 whitespace-nowrap font-medium text-gray-500 dark:text-gray-400">
                        {new Date(r.timestamp).toLocaleString()}
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-gray-800 dark:text-white">Computer Science Session</div>
                        <p className="text-[9px] font-mono text-gray-500 dark:text-gray-400">SESSION: {r.sessionId.slice(0, 10)}</p>
                      </td>
                      <td className="p-3">
                        <span className="font-bold text-gray-950 dark:text-white block">{r.studentName}</span>
                        <span className="text-[10px] text-gray-500 dark:text-gray-400">Roll: {r.rollNo} • ID: {r.studentId}</span>
                      </td>
                      <td className="p-3 font-semibold">
                        {r.isSuspicious ? (
                          <div className="space-y-1">
                            <span className="inline-block px-1.5 py-0.5 bg-red-100 dark:bg-red-950/40 text-red-655 rounded text-[9px] font-bold">
                              🚨 ANOMALY ALERT
                            </span>
                            {r.suspiciousReasons?.map((re: string, idx: number) => (
                              <p key={idx} className="text-[9px] text-red-500 leading-tight max-w-[140px]">{re}</p>
                            ))}
                          </div>
                        ) : (
                          <span className="inline-block px-2 py-0.5 bg-green-100 dark:bg-green-950/35 text-green-700 dark:text-green-300 rounded text-[9px]">
                            ✅ SECURED
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "config" && (
        <div className="glass-panel p-6 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm max-w-2xl mx-auto space-y-6 animate-fade-in relative">
          
          {/* Animated top notification alert */}
          {saveSuccess && (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-400 flex items-start justify-between gap-3 animate-bounce shadow-md">
              <div className="flex items-center gap-2.5">
                <Check className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="text-xs">
                  <span className="font-bold">Configuration Successfully Saved!</span>
                  <p className="text-emerald-600/90 dark:text-emerald-400/90 mt-1">Your administrative school coordinates have been saved and applied dynamically.</p>
                </div>
              </div>
              <motion.button 
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                type="button" 
                onClick={() => setSaveSuccess(false)}
                className="text-emerald-600 hover:text-emerald-800 dark:text-emerald-400 font-bold text-xs shrink-0 cursor-pointer"
              >
                Dismiss
              </motion.button>
            </div>
          )}

          <div>
            <h3 className="font-bold text-gray-900 dark:text-white text-lg">WiFi Network Security configuration</h3>
            <p className="text-xs text-gray-400 mt-1">Configure registered WiFi coordinates that students must matches to pass anti-proxy validation checks.</p>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5 ms-1">School Campus SSID</label>
                <input
                  type="text"
                  required
                  value={settings.schoolWifiSSID}
                  onChange={(e) => setSettings({ ...settings, schoolWifiSSID: e.target.value })}
                  className="block w-full px-4 py-2 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-xl text-gray-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5 ms-1">Router BSSID (MAC Address)</label>
                <input
                  type="text"
                  required
                  value={settings.schoolWifiBSSID}
                  onChange={(e) => setSettings({ ...settings, schoolWifiBSSID: e.target.value })}
                  className="block w-full px-4 py-2 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-xl text-gray-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5 ms-1">Official School Public IP Address</label>
                <input
                  type="text"
                  required
                  value={settings.schoolPublicIP || ""}
                  onChange={(e) => setSettings({ ...settings, schoolPublicIP: e.target.value })}
                  className="block w-full px-4 py-2 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-xl text-gray-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  placeholder="e.g. 127.0.0.1"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5 ms-1">Gateway IP IP Check</label>
                <input
                  type="text"
                  required
                  value={settings.schoolGatewayIP}
                  onChange={(e) => setSettings({ ...settings, schoolGatewayIP: e.target.value })}
                  className="block w-full px-4 py-2 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 rounded-xl text-gray-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="space-y-3.5 pt-2">
              <div className="flex items-center justify-between pb-3.5 border-b">
                <div>
                  <span className="text-xs font-bold text-gray-800 dark:text-gray-200 block">Enforce campus SSID validation</span>
                  <p className="text-[10px] text-gray-400">Strictly blocks students off-site or on cellular hotspots</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.enforceWifi}
                  onChange={(e) => setSettings({ ...settings, enforceWifi: e.target.checked })}
                  className="w-4 h-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between font-normal">
                <div>
                  <span className="text-xs font-bold text-gray-800 dark:text-gray-200 block">Enforce corporate VPN blockades</span>
                  <p className="text-[10px] text-gray-400">Identifies and restricts tunneling encryption packets</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.enforceVpnCheck}
                  onChange={(e) => setSettings({ ...settings, enforceVpnCheck: e.target.checked })}
                  className="w-4 h-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
                />
              </div>
            </div>

            <CrazyButton
              type="submit"
              colorPalette="teacher"
              disabled={isSavingConfig}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl cursor-pointer transition-all flex items-center justify-center gap-2 h-11"
            >
              {isSavingConfig ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Saving Security Coordinates...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Committed Security Matrix Coordinates
                </>
              )}
            </CrazyButton>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmUid && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setDeleteConfirmUid(null)}
          />
          
          {/* Modal box */}
          <div className="relative bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl animate-scale-up z-10 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-red-100 dark:bg-red-950/40 text-red-655 dark:text-red-400 rounded-xl shrink-0">
                <Trash2 className="w-5 h-5 col-span-1 shrink-0" />
              </div>
              <div className="space-y-1.5 flex-1">
                <h3 className="font-bold text-gray-950 dark:text-white text-sm">Delete Student Account?</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Are you sure you want to completely delete student <strong className="text-gray-950 dark:text-white">{(students.find(s => s.uid === deleteConfirmUid))?.name || "this account"}</strong>?
                </p>
                <div className="text-[10px] bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/40 p-2 rounded-xl text-red-700 dark:text-red-300 mt-2">
                  <strong>Warning:</strong> All bound device fingerprints and login access credentials will be lost.
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1.5">
              <CrazyButton
                type="button"
                colorPalette="gray"
                onClick={() => setDeleteConfirmUid(null)}
                className="px-3.5 py-2 bg-gray-150 hover:bg-gray-255 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg font-semibold text-xs transition-colors cursor-pointer h-9 shrink-0 flex items-center justify-center"
              >
                Cancel, Keep
              </CrazyButton>
              <CrazyButton
                type="button"
                colorPalette="danger"
                onClick={() => {
                  if (deleteConfirmUid) {
                    handleDeleteStudent(deleteConfirmUid);
                  }
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold text-xs transition-colors shadow-sm cursor-pointer h-9 shrink-0 flex items-center justify-center"
              >
                Confirm Delete
              </CrazyButton>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
