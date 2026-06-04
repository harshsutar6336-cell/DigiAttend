/**
 * DigiAttend Shared Type Definitions
 */

export interface Student {
  uid: string;
  name: string;
  rollNo: string;
  studentId: string; // studentname@rollno
  passwordHash: string;
  plainPassword?: string; // stored for credentials sharing/printing
  class: string;
  division: string;
  gender?: string;
  deviceFingerprint?: string; // Device Binding
  deviceInfo?: string;
  ipAddress?: string;
  bssid?: string;
  ssid?: string;
  isDisabled?: boolean;
  teacherId?: string; // Associated teacher
}

export interface Teacher {
  uid: string;
  name: string;
  email: string; // official school email, e.g., teacher@schoolname.edu.in
  role: 'teacher' | 'admin';
  assignedClasses?: string[];
}

export interface AttendanceSession {
  sessionId: string;
  teacherId: string;
  class: string;
  division: string;
  subject: string;
  lecture: string;
  startTime: string; // ISO string
  endTime: string; // ISO string (startTime + 5 minutes)
  isActive: boolean;
  manualClosed?: boolean;
}

export interface AttendanceRecord {
  recordId: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  sessionId: string;
  timestamp: string;
  networkVerified: boolean;
  deviceFingerprint: string;
  deviceInfo: string;
  ipAddress: string;
  ssid: string;
  bssid: string;
  isSuspicious: boolean;
  suspiciousReasons?: string[];
}

export interface SchoolSettings {
  schoolWifiSSID: string;
  schoolWifiBSSID: string;
  schoolGatewayIP: string;
  ipSubnetRegex: string; // for checking IP range matching
  schoolPublicIP: string; // Real static/public IP(s) verification
  enforceWifi: boolean;
  enforceDeviceBinding: boolean;
  enforceVpnCheck: boolean;
}

export interface SecurityAlert {
  alertId: string;
  timestamp: string;
  studentId: string;
  studentName: string;
  type: 'DEVICE_MISMATCH' | 'DUPLICATE_IP' | 'VPN_DETECTED' | 'WIFI_MISMATCH' | 'BSSID_MISMATCH';
  details: string;
  sessionId: string;
  class: string;
  subject: string;
}
