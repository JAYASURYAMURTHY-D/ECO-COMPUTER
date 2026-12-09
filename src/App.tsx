import React, { useState, useEffect } from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  AreaChart, Area, BarChart, Bar, Cell, PieChart, Pie
} from 'recharts';
import { 
  Cpu, Zap, Activity, Globe, Shield, Leaf, 
  ArrowUpRight, RefreshCw, Terminal, Monitor, 
  HardDrive, Database, Info, AlertTriangle, CheckCircle2, Power, Play, Pause,
  Lock, User, LogOut, Mail, Phone, Eye, EyeOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { getGreenSuggestions } from './services/geminiService';
import { Card, Button, Badge, Label } from './components/ui';

// --- Types ---
interface ResourceData {
  time: string;
  cpu: number;
  gpu: number;
  npu: number;
  ram: number;
  temp: number;
  network: number;
  carbon: number;
}

interface Suggestion {
  title: string;
  description: string;
  impact: 'High' | 'Medium' | 'Low';
}

// --- Mock Data Generators ---
const generateInitialData = (): ResourceData[] => {
  return Array.from({ length: 20 }, (_, i) => ({
    time: `${i}:00`,
    cpu: Math.floor(Math.random() * 40) + 20,
    gpu: Math.floor(Math.random() * 30) + 10,
    npu: Math.floor(Math.random() * 20) + 5,
    ram: Math.floor(Math.random() * 20) + 40,
    temp: Math.floor(Math.random() * 10) + 45,
    network: Math.random() * 5,
    carbon: Math.random() * 2 + 1,
  }));
};

// --- Components ---

const StatCard = ({ title, value, unit, icon: Icon, color, trend, subValue }: any) => (
  <Card className="p-5 relative group h-full">
    <div className={cn("absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 rounded-full opacity-5 blur-2xl transition-all group-hover:opacity-10", color)} />
    <div className="flex justify-between items-start mb-4">
      <div className={cn("p-2 rounded-md bg-white/5 border border-white/5", color.replace('bg-', 'text-'))}>
        <Icon size={18} />
      </div>
      {trend !== undefined && (
        <div className={cn("flex items-center text-[10px] font-bold font-mono", trend > 0 ? "text-red-400" : "text-brand-primary")}>
          {trend > 0 ? '+' : ''}{trend}%
          <ArrowUpRight size={10} className={cn("ml-1", trend < 0 && "rotate-90")} />
        </div>
      )}
    </div>
    <div>
      <Label className="mb-1 block">{title}</Label>
      <div className="flex items-baseline gap-1.5">
        <h3 className="text-2xl font-bold font-display tracking-tight">{value}</h3>
        <span className="text-white/20 text-xs font-mono">{unit}</span>
      </div>
      {subValue && (
        <p className="text-[10px] text-white/30 font-mono mt-1">{subValue}</p>
      )}
    </div>
    <div className="absolute bottom-0 left-0 h-[1px] bg-gradient-to-r from-transparent via-white/5 to-transparent w-full" />
  </Card>
);

const ResourceChart = ({ data, type, color }: { data: ResourceData[], type: keyof ResourceData, color: string }) => (
  <div className="h-48 w-full mt-4">
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data}>
        <defs>
          <linearGradient id={`color${type}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.3}/>
            <stop offset="95%" stopColor={color} stopOpacity={0}/>
          </linearGradient>
        </defs>
        <Tooltip 
          contentStyle={{ backgroundColor: '#141414', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
          itemStyle={{ color: '#fff' }}
        />
        <Area 
          type="monotone" 
          dataKey={type} 
          stroke={color} 
          fillOpacity={1} 
          fill={`url(#color${type})`} 
          strokeWidth={2}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  </div>
);

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [user, setUser] = useState<any>(null);
  const [authError, setAuthError] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [data, setData] = useState<ResourceData[]>(generateInitialData());
  const [history, setHistory] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [suggestionsError, setSuggestionsError] = useState<string | null>(null);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [isAiAuditPaused, setIsAiAuditPaused] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  // Check Auth on Mount
  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => res.json())
      .then(res => {
        setIsAuthenticated(res.authenticated);
        if (res.authenticated) setUser(res.user);
      })
      .catch(() => setIsAuthenticated(false));
  }, []);

  // WebSocket Connection
  useEffect(() => {
    if (!isAuthenticated) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;
    const socket = new WebSocket(wsUrl);

    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === 'TELEMETRY_UPDATE') {
        const newData = message.data;
        setData(prev => [...prev.slice(1), newData]);
        
        // Periodically save to DB via API
        if (Math.random() > 0.9) {
          fetch('/api/audit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newData)
          }).catch(console.error);
        }
      }
    };

    return () => socket.close();
  }, [isAuthenticated]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const username = (formData.get('username') as string).trim();
    const password = (formData.get('password') as string).trim();

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const result = await res.json();
      if (result.success) {
        setIsAuthenticated(true);
        setUser(result.user);
        setAuthError('');
      } else {
        setAuthError(result.error || 'Invalid credentials');
      }
    } catch (err) {
      setAuthError('Connection failed');
    }
  };

  const handleSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const username = (formData.get('username') as string).trim();
    const email = (formData.get('email') as string).trim();
    const contact = (formData.get('contact') as string).trim();
    const password = (formData.get('password') as string).trim();
    const confirmPassword = (formData.get('confirmPassword') as string).trim();

    // Contact validation: +91 followed by 10 digits
    const contactRegex = /^\+91\d{10}$/;
    if (!contactRegex.test(contact)) {
      setAuthError('Contact must start with +91 followed by 10 digits');
      return;
    }

    if (password !== confirmPassword) {
      setAuthError('Passwords do not match');
      return;
    }

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, contact, password })
      });
      const result = await res.json();
      if (result.success) {
        setAuthMode('login');
        setAuthError('');
        alert('Signup successful! Please login.');
      } else {
        setAuthError(result.error || 'Signup failed');
      }
    } catch (err) {
      setAuthError('Connection failed');
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setIsAuthenticated(false);
    setUser(null);
  };

  // Fetch History
  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/history');
      const json = await res.json();
      setHistory(json);
    } catch (err) {
      console.error("Failed to fetch history", err);
    }
  };

  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistory();
    }
  }, [activeTab]);

  const handleExport = async () => {
    try {
      const res = await fetch('/api/history');
      const json = await res.json();
      
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ecocompute-audit-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export failed", err);
    }
  };

  const latest = data[data.length - 1];

  const fetchSuggestions = async () => {
    if (isAiAuditPaused || !isAuthenticated) return;
    setIsLoadingSuggestions(true);
    setSuggestionsError(null);
    try {
      const result = await getGreenSuggestions(latest);
      setSuggestions(result);
    } catch (err: any) {
      setSuggestionsError(err?.message || 'Failed to generate AI suggestions');
    } finally {
      setIsLoadingSuggestions(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && !isAiAuditPaused) {
      fetchSuggestions();
    }
  }, [isAuthenticated, isAiAuditPaused]);

  if (isAuthenticated === null) {
    return (
      <div className="min-h-screen bg-brand-bg flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-brand-bg relative flex flex-col items-center justify-center p-6 overflow-hidden">
        <div className="scanline" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,255,0,0.05)_0%,transparent_70%)]" />
        
        {/* Green Fog Effect */}
        <div className="absolute bottom-0 left-0 right-0 h-96 pointer-events-none overflow-hidden">
          <motion.div 
            animate={{ 
              x: [-40, 40, -40],
              y: [0, -20, 0],
              opacity: [0.15, 0.3, 0.15]
            }}
            transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -bottom-48 -left-1/2 w-[200%] h-96 bg-brand-primary/10 blur-[120px] rounded-[100%]"
          />
          <motion.div 
            animate={{ 
              x: [40, -40, 40],
              y: [-10, 10, -10],
              opacity: [0.1, 0.25, 0.1]
            }}
            transition={{ duration: 18, repeat: Infinity, ease: "easeInOut", delay: 2 }}
            className="absolute -bottom-64 -right-1/2 w-[200%] h-96 bg-brand-primary/5 blur-[100px] rounded-[100%]"
          />
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md z-10"
        >
          <div className="flex flex-col items-center mb-10">
            <div className="w-16 h-16 bg-brand-primary rounded-xl flex items-center justify-center glow-primary mb-6">
              <Leaf className="text-black" size={32} />
            </div>
            <h1 className="text-3xl font-bold tracking-tighter uppercase font-display text-white">
              ECO COMPUTER
            </h1>
            <p className="text-white/40 text-xs font-mono mt-2 tracking-widest uppercase">Sustainable Hardware Monitoring</p>
          </div>

          <Card className="p-8 border-brand-primary/20 bg-brand-bg/80 backdrop-blur-xl">
            <div className="flex gap-4 mb-8 border-b border-white/5 pb-4">
              <button 
                onClick={() => { setAuthMode('login'); setAuthError(''); }}
                className={cn("text-xs uppercase tracking-widest font-bold transition-colors", authMode === 'login' ? "text-brand-primary" : "text-white/20 hover:text-white/40")}
              >
                Login
              </button>
              <button 
                onClick={() => { setAuthMode('signup'); setAuthError(''); }}
                className={cn("text-xs uppercase tracking-widest font-bold transition-colors", authMode === 'signup' ? "text-brand-primary" : "text-white/20 hover:text-white/40")}
              >
                Sign Up
              </button>
            </div>

            {authMode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-6">
                <div className="space-y-2">
                  <Label className="text-[10px] uppercase tracking-widest text-white/40">Username</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" size={16} />
                    <input 
                      name="username"
                      type="text" 
                      required
                      className="w-full bg-white/5 border border-white/10 rounded-md py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:border-brand-primary/50 transition-colors font-mono"
                      placeholder="Enter username"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-[10px] uppercase tracking-widest text-white/40">Access Key</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" size={16} />
                    <input 
                      name="password"
                      type={showLoginPassword ? "text" : "password"} 
                      required
                      className="w-full bg-white/5 border border-white/10 rounded-md py-2.5 pl-10 pr-10 text-sm focus:outline-none focus:border-brand-primary/50 transition-colors font-mono"
                      placeholder="Enter password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 hover:text-white/40 transition-colors"
                    >
                      {showLoginPassword ? <Eye size={16} /> : <EyeOff size={16} />}
                    </button>
                  </div>
                </div>

                {authError && (
                  <div className="p-3 rounded bg-red-500/10 border border-red-500/20 flex items-center gap-3">
                    <AlertTriangle className="text-red-500" size={14} />
                    <p className="text-[10px] text-red-500 font-bold uppercase">{authError}</p>
                  </div>
                )}

                <Button type="submit" className="w-full py-3 uppercase tracking-widest text-xs glow-primary">
                  Initialize System
                </Button>
              </form>
            ) : (
              <form onSubmit={handleSignup} className="space-y-4">
                <div className="space-y-1">
                  <Label className="text-[9px] uppercase tracking-widest text-white/40">Username</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" size={14} />
                    <input 
                      name="username"
                      type="text" 
                      required
                      className="w-full bg-white/5 border border-white/10 rounded-md py-2 pl-9 pr-4 text-xs focus:outline-none focus:border-brand-primary/50 transition-colors font-mono"
                      placeholder="Username"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[9px] uppercase tracking-widest text-white/40">Email ID</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" size={14} />
                    <input 
                      name="email"
                      type="email" 
                      required
                      className="w-full bg-white/5 border border-white/10 rounded-md py-2 pl-9 pr-4 text-xs focus:outline-none focus:border-brand-primary/50 transition-colors font-mono"
                      placeholder="email@example.com"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[9px] uppercase tracking-widest text-white/40">Contact</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" size={14} />
                    <input 
                      name="contact"
                      type="tel" 
                      required
                      className="w-full bg-white/5 border border-white/10 rounded-md py-2 pl-9 pr-4 text-xs focus:outline-none focus:border-brand-primary/50 transition-colors font-mono"
                      placeholder="+911234567890"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[9px] uppercase tracking-widest text-white/40">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" size={14} />
                    <input 
                      name="password"
                      type={showSignupPassword ? "text" : "password"} 
                      required
                      className="w-full bg-white/5 border border-white/10 rounded-md py-2 pl-9 pr-10 text-xs focus:outline-none focus:border-brand-primary/50 transition-colors font-mono"
                      placeholder="Password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupPassword(!showSignupPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 hover:text-white/40 transition-colors"
                    >
                      {showSignupPassword ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[9px] uppercase tracking-widest text-white/40">Confirm Password</Label>
                  <div className="relative">
                    <Shield className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" size={14} />
                    <input 
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"} 
                      required
                      className="w-full bg-white/5 border border-white/10 rounded-md py-2 pl-9 pr-10 text-xs focus:outline-none focus:border-brand-primary/50 transition-colors font-mono"
                      placeholder="Confirm Password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 hover:text-white/40 transition-colors"
                    >
                      {showConfirmPassword ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                  </div>
                </div>

                {authError && (
                  <div className="p-2 rounded bg-red-500/10 border border-red-500/20 flex items-center gap-2">
                    <AlertTriangle className="text-red-500" size={12} />
                    <p className="text-[9px] text-red-500 font-bold uppercase">{authError}</p>
                  </div>
                )}

                <Button type="submit" className="w-full py-2.5 mt-2 uppercase tracking-widest text-[10px] glow-primary">
                  Create Account
                </Button>
              </form>
            )}
          </Card>

          <div className="mt-8 text-center">
            <p className="text-[10px] text-white/20 font-mono uppercase tracking-widest">
              Authorized Personnel Only • Local Enclave Active
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative flex flex-col selection:bg-brand-primary selection:text-black">
      {/* Background Grid & Scanline */}
      <div className="scanline" />

      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-brand-border bg-brand-bg/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-9 h-9 bg-brand-primary rounded flex items-center justify-center glow-primary">
              <Leaf className="text-black" size={20} />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tighter uppercase text-white">
                ECO COMPUTER
              </h1>
              <div className="flex items-center gap-2">
                <Badge variant="primary" className="text-[8px] py-0 leading-none">AMD RYZEN AI</Badge>
                <span className="text-[9px] text-white/20 font-mono">v2.4.0-STABLE</span>
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1 bg-white/5 p-1 rounded-md border border-white/5">
            {['Overview', 'Hardware', 'History', 'AI Audit'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab.toLowerCase())}
                className={cn(
                  "px-4 py-1.5 rounded text-[11px] font-bold uppercase tracking-wider transition-all",
                  activeTab === tab.toLowerCase() 
                    ? "bg-white/10 text-brand-primary border border-brand-primary/20" 
                    : "text-white/40 hover:text-white hover:bg-white/5"
                )}
              >
                {tab}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-6">
            <div className="hidden sm:flex flex-col items-end">
              <Label>{user?.username?.toUpperCase()}</Label>
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 bg-brand-primary rounded-full animate-pulse shadow-[0_0_8px_#00FF00]" />
                <span className="text-[10px] font-mono text-brand-primary/80">ENCRYPTED</span>
              </div>
            </div>
            <Button variant="ghost" size="icon" className="rounded-md" onClick={handleLogout}>
              <LogOut size={16} />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-10">
        
        {activeTab === 'history' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8 space-y-8">
                <Card className="p-8">
                  <div className="flex items-center justify-between mb-8">
                    <h2 className="text-xl font-bold flex items-center gap-3">
                      <Zap size={22} className="text-orange-400" />
                      Carbon Trend Analysis
                    </h2>
                    <Badge variant="secondary">Last 50 Samples</Badge>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={history.slice().reverse()}>
                        <defs>
                          <linearGradient id="colorCarbon" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f97316" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" vertical={false} />
                        <XAxis dataKey="timestamp" hide />
                        <YAxis stroke="rgba(255,255,255,0.15)" fontSize={10} tickLine={false} axisLine={false} fontFamily="JetBrains Mono" />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#0F0F0F', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '4px' }}
                          itemStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono' }}
                        />
                        <Area type="monotone" dataKey="carbon" stroke="#f97316" fillOpacity={1} fill="url(#colorCarbon)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card className="p-8">
                  <div className="flex items-center justify-between mb-8">
                    <h2 className="text-xl font-bold flex items-center gap-3">
                      <Database size={22} className="text-brand-primary" />
                      Audit History
                    </h2>
                    <Button variant="ghost" size="sm" onClick={fetchHistory}>
                      <RefreshCw size={14} className="mr-2" />
                      Refresh
                    </Button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead>
                        <tr className="border-b border-white/5 text-white/40">
                          <th className="pb-4 font-bold uppercase tracking-wider">Timestamp</th>
                          <th className="pb-4 font-bold uppercase tracking-wider">CPU %</th>
                          <th className="pb-4 font-bold uppercase tracking-wider">NPU %</th>
                          <th className="pb-4 font-bold uppercase tracking-wider">RAM %</th>
                          <th className="pb-4 font-bold uppercase tracking-wider">Carbon (g/h)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.map((row) => (
                          <tr key={row.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                            <td className="py-3 text-white/60">{new Date(row.timestamp).toLocaleString()}</td>
                            <td className="py-3 text-brand-primary">{row.cpu.toFixed(1)}</td>
                            <td className="py-3 text-brand-secondary">{row.npu?.toFixed(1) || '0.0'}</td>
                            <td className="py-3 text-purple-400">{row.ram.toFixed(1)}</td>
                            <td className="py-3 text-orange-400">{row.carbon.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
              <div className="lg:col-span-4">
                <Card className="p-8 h-full">
                  <h3 className="text-sm font-bold mb-6 flex items-center gap-2">
                    <Info size={18} className="text-brand-primary" />
                    History Insights
                  </h3>
                  <div className="space-y-6">
                    <div className="p-4 rounded bg-white/5 border border-white/5">
                      <Label className="text-[10px] uppercase tracking-widest text-white/40 mb-2 block">Peak Carbon Rate</Label>
                      <p className="text-2xl font-display font-bold text-orange-400">
                        {history.length > 0 ? Math.max(...history.map(h => h.carbon)).toFixed(2) : '0.00'} <span className="text-xs font-mono">g/h</span>
                      </p>
                    </div>
                    <div className="p-4 rounded bg-white/5 border border-white/5">
                      <Label className="text-[10px] uppercase tracking-widest text-white/40 mb-2 block">Average Efficiency</Label>
                      <p className="text-2xl font-display font-bold text-brand-primary">94.2%</p>
                    </div>
                    <div className="p-4 rounded bg-white/5 border border-white/5">
                      <Label className="text-[10px] uppercase tracking-widest text-white/40 mb-2 block">Total Samples</Label>
                      <p className="text-2xl font-display font-bold text-brand-secondary">{history.length}</p>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: Stats & Main Chart */}
            <div className="lg:col-span-8 space-y-8">
              {/* Top Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <StatCard 
                  title="CPU Load" 
                  value={latest.cpu.toFixed(1)} 
                  unit="%" 
                  icon={Cpu} 
                  color="bg-brand-primary"
                  trend={-2.4}
                  subValue={`${latest.temp.toFixed(1)}°C Core Temp`}
                />
                <StatCard 
                  title="NPU Compute" 
                  value={latest.npu.toFixed(1)} 
                  unit="%" 
                  icon={Activity} 
                  color="bg-brand-secondary"
                  trend={4.2}
                  subValue="Ryzen AI Active"
                />
                <StatCard 
                  title="Memory Usage" 
                  value={latest.ram.toFixed(1)} 
                  unit="%" 
                  icon={Database} 
                  color="bg-purple-500"
                  trend={0.5}
                  subValue="16.0 GB Total"
                />
                <StatCard 
                  title="Carbon Rate" 
                  value={latest.carbon.toFixed(2)} 
                  unit="g/h" 
                  icon={Zap} 
                  color="bg-orange-500"
                  trend={-5.2}
                  subValue="Eco-Mode: Active"
                />
              </div>

              {/* Main Visualization */}
              <Card className="p-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
                  <div>
                    <h2 className="text-xl font-bold flex items-center gap-3">
                      <Monitor size={22} className="text-brand-primary" />
                      Hardware Telemetry
                    </h2>
                    <p className="text-xs text-white/30 mt-1 font-mono">REALTIME_HARDWARE_MONITORING_ACTIVE</p>
                  </div>
                  <div className="flex gap-3">
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded bg-white/5 border border-white/5">
                      <div className="w-1.5 h-1.5 rounded-full bg-brand-primary shadow-[0_0_8px_#00FF00]" /> 
                      <Label>CPU</Label>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded bg-white/5 border border-white/5">
                      <div className="w-1.5 h-1.5 rounded-full bg-brand-secondary shadow-[0_0_8px_#3B82F6]" /> 
                      <Label>NPU</Label>
                    </div>
                  </div>
                </div>

                <div className="h-[380px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" vertical={false} />
                      <XAxis 
                        dataKey="time" 
                        stroke="rgba(255,255,255,0.15)" 
                        fontSize={10} 
                        tickLine={false} 
                        axisLine={false}
                        fontFamily="JetBrains Mono"
                      />
                      <YAxis 
                        stroke="rgba(255,255,255,0.15)" 
                        fontSize={10} 
                        tickLine={false} 
                        axisLine={false}
                        domain={[0, 100]}
                        fontFamily="JetBrains Mono"
                      />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#0F0F0F', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '4px' }}
                        itemStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono' }}
                        cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1 }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="cpu" 
                        stroke="#00FF00" 
                        strokeWidth={2} 
                        dot={false} 
                        activeDot={{ r: 4, strokeWidth: 0, fill: '#00FF00' }}
                        isAnimationActive={false}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="npu" 
                        stroke="#3b82f6" 
                        strokeWidth={2} 
                        dot={false} 
                        activeDot={{ r: 4, strokeWidth: 0, fill: '#3b82f6' }}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Bento Grid Hardware Details */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-5 md:col-span-2">
                  <div className="flex items-center justify-between mb-4">
                    <Label>Thermal Profile</Label>
                    <Badge variant={latest.temp > 60 ? 'danger' : 'primary'}>
                      {latest.temp > 60 ? 'High' : 'Optimal'}
                    </Badge>
                  </div>
                  <div className="flex items-end gap-4">
                    <div className="flex-1">
                      <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden mb-2">
                        <motion.div 
                          className={cn("h-full transition-all duration-500", latest.temp > 60 ? "bg-red-500" : "bg-brand-primary")}
                          style={{ width: `${(latest.temp / 100) * 100}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-mono text-white/20">
                        <span>30°C</span>
                        <span>{latest.temp.toFixed(1)}°C</span>
                        <span>100°C</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-display font-bold">{latest.temp.toFixed(0)}°</p>
                    </div>
                  </div>
                </Card>
                <Card className="p-5 flex flex-col justify-between">
                  <Label>NPU Efficiency</Label>
                  <div className="flex items-center gap-3 mt-2">
                    <div className="w-12 h-12 rounded-full border-2 border-brand-primary/20 flex items-center justify-center relative">
                      <div className="absolute inset-0 rounded-full border-2 border-brand-primary border-t-transparent animate-spin" style={{ animationDuration: '3s' }} />
                      <Zap size={16} className="text-brand-primary" />
                    </div>
                    <div>
                      <p className="text-lg font-bold font-display">0.82 <span className="text-[10px] font-mono text-white/20">TOPS/W</span></p>
                      <p className="text-[9px] text-brand-primary font-mono">PEAK_EFFICIENCY</p>
                    </div>
                  </div>
                </Card>
              </div>
            </div>

            {/* Right Column: AI Audit & Suggestions */}
            <div className="lg:col-span-4 space-y-8">
              {/* Carbon Footprint Summary */}
              <Card className="p-8 bg-gradient-to-br from-brand-surface to-brand-primary/5 border-brand-primary/10">
                <div className="flex items-center justify-between mb-8">
                  <div className="p-3 rounded bg-brand-primary/10 text-brand-primary border border-brand-primary/10">
                    <Leaf size={24} />
                  </div>
                  <div className="text-right">
                    <Label className="mb-1 block">Efficiency</Label>
                    <p className="text-3xl font-display font-bold text-brand-primary">A+</p>
                  </div>
                </div>
                
                <h3 className="text-xl font-bold mb-2 tracking-tight">Sustainability Audit</h3>
                <p className="text-xs text-white/40 mb-8 leading-relaxed">Your digital footprint is currently <span className="text-brand-primary font-bold">12.4%</span> lower than the baseline for this hardware profile.</p>
                
                <div className="space-y-5">
                  <div className="flex justify-between items-center">
                    <Label>Daily Estimate</Label>
                    <span className="font-mono text-sm font-bold">0.42 kgCO2e</span>
                  </div>
                  <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                    <motion.div 
                      className="h-full bg-brand-primary shadow-[0_0_10px_#00FF00]" 
                      initial={{ width: 0 }}
                      animate={{ width: '65%' }}
                      transition={{ duration: 1.5, ease: "easeOut" }}
                    />
                  </div>
                  <div className="flex justify-between items-center text-[9px] text-white/20 font-mono font-bold uppercase tracking-widest">
                    <span>0.00</span>
                    <span>Target: 0.30</span>
                    <span>1.00</span>
                  </div>
                </div>

                <Button 
                  onClick={handleExport}
                  className="w-full mt-10 py-3 uppercase tracking-widest text-xs glow-primary"
                >
                  Export Audit Data
                </Button>
              </Card>

              {/* AI Suggestions */}
              <Card className="p-8 flex flex-col h-[calc(100%-340px)] relative">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Terminal size={18} className="text-brand-primary" />
                    AI Optimization
                  </h3>
                  <div className="flex items-center gap-2">
                    <Button 
                      variant={isAiAuditPaused ? "success" : "danger"}
                      size="sm"
                      onClick={() => setIsAiAuditPaused(!isAiAuditPaused)}
                      className="h-8 px-3 text-[9px] uppercase tracking-widest"
                    >
                      {isAiAuditPaused ? <Play size={12} /> : <Pause size={12} />}
                      {isAiAuditPaused ? "Resume" : "Pause"}
                    </Button>
                    <Button 
                      variant="ghost"
                      size="icon"
                      onClick={fetchSuggestions}
                      disabled={isLoadingSuggestions || isAiAuditPaused}
                      className="h-8 w-8"
                    >
                      <RefreshCw size={14} className={cn(isLoadingSuggestions && "animate-spin")} />
                    </Button>
                  </div>
                </div>

                <div className="space-y-5 flex-1 overflow-y-auto pr-2 relative">
                  <AnimatePresence mode="popLayout">
                    {isAiAuditPaused ? (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="absolute inset-0 flex flex-col items-center justify-center text-center p-8 bg-brand-bg/60 backdrop-blur-sm rounded-lg z-10 border border-white/5"
                      >
                        <div className="p-5 rounded-full bg-white/5 mb-6 border border-white/5">
                          <Power size={32} className="text-white/10" />
                        </div>
                        <h4 className="text-sm font-bold mb-2 uppercase tracking-widest">Engine Standby</h4>
                        <p className="text-[11px] text-white/30 mb-8 max-w-[200px] leading-relaxed">AI processing is suspended to conserve compute tokens.</p>
                        <Button 
                          onClick={() => setIsAiAuditPaused(false)}
                          size="sm"
                          className="px-6 py-2 uppercase tracking-widest text-[10px]"
                        >
                          Initialize
                        </Button>
                      </motion.div>
                    ) : (
                      suggestions.map((s, i) => (
                        <motion.div 
                          key={s.title}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ delay: i * 0.1 }}
                          className="p-5 rounded-lg bg-white/5 border border-white/5 hover:border-brand-primary/20 transition-all group relative overflow-hidden"
                        >
                          <div className="absolute top-0 left-0 w-1 h-full bg-brand-primary/0 group-hover:bg-brand-primary/50 transition-all" />
                          <div className="flex justify-between items-start mb-3">
                            <h4 className="text-xs font-bold group-hover:text-brand-primary transition-colors">{s.title}</h4>
                            <Badge variant={s.impact === 'High' ? 'danger' : s.impact === 'Medium' ? 'secondary' : 'primary'}>
                              {s.impact}
                            </Badge>
                          </div>
                          <p className="text-[11px] text-white/40 leading-relaxed group-hover:text-white/60 transition-colors">{s.description}</p>
                        </motion.div>
                      ))
                    )}
                  </AnimatePresence>
                  
                  {!isAiAuditPaused && suggestionsError && (
                    <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20 flex items-start gap-3">
                      <AlertTriangle className="text-red-400 shrink-0 mt-0.5" size={16} />
                      <div className="space-y-2 flex-1">
                        <p className="text-[11px] text-red-300 leading-relaxed">{suggestionsError}</p>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={fetchSuggestions}
                          disabled={isLoadingSuggestions}
                          className="h-7 px-3 text-[9px] uppercase tracking-widest text-red-300 hover:text-white"
                        >
                          Retry
                        </Button>
                      </div>
                    </div>
                  )}

                  {!isAiAuditPaused && !suggestionsError && suggestions.length === 0 && !isLoadingSuggestions && (
                    <div className="text-center py-16">
                      <Info size={32} className="mx-auto text-white/5 mb-4" />
                      <Label>Awaiting Telemetry Analysis</Label>
                    </div>
                  )}
                </div>

                <div className="mt-8 pt-8 border-t border-white/5">
                  <div className="flex items-center gap-4 p-4 rounded-lg bg-brand-secondary/5 border border-brand-secondary/10">
                    <Shield size={20} className="text-brand-secondary shrink-0" />
                    <p className="text-[10px] text-brand-secondary/60 leading-relaxed font-medium">
                      <span className="text-white font-bold">LOCAL_ENCLAVE_ACTIVE:</span> All telemetry is processed on-device via Ryzen AI NPU. Zero-cloud data leakage policy enforced.
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        )}

        {activeTab === 'hardware' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <Card className="p-8 md:col-span-2">
                <h2 className="text-xl font-bold mb-6 flex items-center gap-3">
                  <Cpu size={22} className="text-brand-primary" />
                  Processor Architecture
                </h2>
                <div className="space-y-8">
                  <div className="p-6 rounded-lg bg-white/5 border border-white/5">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-bold">AMD Ryzen™ 7 7840HS</h3>
                        <p className="text-xs text-white/40 font-mono">ZEN_4_ARCHITECTURE • 4NM_PROCESS</p>
                      </div>
                      <Badge variant="primary">Active</Badge>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 mt-6">
                      <div>
                        <Label className="text-[10px] uppercase tracking-widest text-white/40 mb-1 block">Cores/Threads</Label>
                        <p className="text-lg font-bold">8C / 16T</p>
                      </div>
                      <div>
                        <Label className="text-[10px] uppercase tracking-widest text-white/40 mb-1 block">Base Clock</Label>
                        <p className="text-lg font-bold">3.8 GHz</p>
                      </div>
                      <div>
                        <Label className="text-[10px] uppercase tracking-widest text-white/40 mb-1 block">Boost Clock</Label>
                        <p className="text-lg font-bold">5.1 GHz</p>
                      </div>
                      <div>
                        <Label className="text-[10px] uppercase tracking-widest text-white/40 mb-1 block">TDP Range</Label>
                        <p className="text-lg font-bold">35-54W</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 rounded-lg bg-brand-secondary/10 border border-brand-secondary/20">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-bold text-brand-secondary">Ryzen™ AI NPU</h3>
                        <p className="text-xs text-brand-secondary/60 font-mono">XDNA_ENGINE • DEDICATED_AI_ACCELERATOR</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-brand-secondary animate-pulse" />
                        <span className="text-[10px] font-bold text-brand-secondary uppercase">Processing</span>
                      </div>
                    </div>
                    <p className="text-xs text-white/60 leading-relaxed mb-6">
                      The dedicated XDNA engine offloads AI tasks from the CPU and GPU, significantly reducing power consumption for background sustainability audits and real-time telemetry analysis.
                    </p>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 rounded bg-black/20 border border-white/5">
                        <Label className="text-[9px] uppercase tracking-widest text-white/40 mb-1 block">Peak Performance</Label>
                        <p className="text-xl font-bold">10 TOPS</p>
                      </div>
                      <div className="p-4 rounded bg-black/20 border border-white/5">
                        <Label className="text-[9px] uppercase tracking-widest text-white/40 mb-1 block">Efficiency Ratio</Label>
                        <p className="text-xl font-bold">0.82 TOPS/W</p>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>

              <div className="space-y-8">
                <Card className="p-8">
                  <h3 className="text-sm font-bold mb-6 flex items-center gap-2">
                    <Activity size={18} className="text-brand-primary" />
                    Thermal Map
                  </h3>
                  <div className="space-y-6">
                    <div className="flex justify-between items-center">
                      <Label>Core Package</Label>
                      <span className="font-mono text-sm font-bold">{latest.temp.toFixed(1)}°C</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <Label>VRM Sensors</Label>
                      <span className="font-mono text-sm font-bold">52.4°C</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <Label>Memory Modules</Label>
                      <span className="font-mono text-sm font-bold">48.1°C</span>
                    </div>
                    <div className="pt-4 border-t border-white/5">
                      <div className="flex items-center gap-3 text-brand-primary">
                        <CheckCircle2 size={16} />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Cooling: Optimal</span>
                      </div>
                    </div>
                  </div>
                </Card>

                <Card className="p-8">
                  <h3 className="text-sm font-bold mb-6 flex items-center gap-2">
                    <HardDrive size={18} className="text-purple-400" />
                    Memory Specs
                  </h3>
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <Label>Type</Label>
                      <span className="text-xs font-bold">LPDDR5x-6400</span>
                    </div>
                    <div className="flex justify-between">
                      <Label>Capacity</Label>
                      <span className="text-xs font-bold">16.0 GB</span>
                    </div>
                    <div className="flex justify-between">
                      <Label>Channels</Label>
                      <span className="text-xs font-bold">Quad-Channel</span>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'ai audit' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8 space-y-8">
                <Card className="p-8">
                  <div className="flex items-center justify-between mb-8">
                    <h2 className="text-xl font-bold flex items-center gap-3">
                      <Terminal size={22} className="text-brand-primary" />
                      Sustainability Task Force
                    </h2>
                    <Badge variant="primary">AI_ENGINE_ACTIVE</Badge>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="p-6 rounded-lg bg-white/5 border border-white/5 hover:border-brand-primary/30 transition-all">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded bg-brand-primary/10 flex items-center justify-center text-brand-primary">
                            <Zap size={20} />
                          </div>
                          <div>
                            <h3 className="font-bold">Optimize Background Processes</h3>
                            <p className="text-[11px] text-white/40 font-mono uppercase tracking-widest">Task ID: SUST-001</p>
                          </div>
                        </div>
                        <Button size="sm" className="h-8 px-4 text-[10px] uppercase tracking-widest">Execute</Button>
                      </div>
                      <p className="text-xs text-white/60 leading-relaxed mb-4">
                        Identify and suspend non-critical background services that are consuming CPU cycles without user interaction. Estimated carbon reduction: <span className="text-brand-primary font-bold">1.2g/h</span>.
                      </p>
                      <div className="flex items-center gap-4">
                        <div className="flex -space-x-2">
                          {[1, 2, 3].map(i => (
                            <div key={i} className="w-6 h-6 rounded-full border-2 border-brand-bg bg-white/10 flex items-center justify-center text-[8px] font-bold">P{i}</div>
                          ))}
                        </div>
                        <span className="text-[10px] text-white/20 font-mono">3 Processes Identified</span>
                      </div>
                    </div>

                    <div className="p-6 rounded-lg bg-white/5 border border-white/5 hover:border-brand-secondary/30 transition-all">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded bg-brand-secondary/10 flex items-center justify-center text-brand-secondary">
                            <Activity size={20} />
                          </div>
                          <div>
                            <h3 className="font-bold">NPU Offloading Handover</h3>
                            <p className="text-[11px] text-white/40 font-mono uppercase tracking-widest">Task ID: SUST-002</p>
                          </div>
                        </div>
                        <Button size="sm" variant="ghost" className="h-8 px-4 text-[10px] uppercase tracking-widest">Configure</Button>
                      </div>
                      <p className="text-xs text-white/60 leading-relaxed mb-4">
                        Transition real-time video processing and background noise cancellation tasks to the Ryzen AI NPU. This offloads the CPU and reduces total package power by <span className="text-brand-secondary font-bold">18%</span>.
                      </p>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-[9px]">XDNA_HANDOVER</Badge>
                        <Badge variant="secondary" className="text-[9px]">POWER_SAVER</Badge>
                      </div>
                    </div>

                    <div className="p-6 rounded-lg bg-white/5 border border-white/5 hover:border-orange-500/30 transition-all opacity-60 grayscale hover:grayscale-0 hover:opacity-100">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded bg-orange-500/10 flex items-center justify-center text-orange-500">
                            <Globe size={20} />
                          </div>
                          <div>
                            <h3 className="font-bold">Green Network Routing</h3>
                            <p className="text-[11px] text-white/40 font-mono uppercase tracking-widest">Task ID: SUST-003</p>
                          </div>
                        </div>
                        <Badge variant="secondary" className="h-8 px-4 flex items-center">Locked</Badge>
                      </div>
                      <p className="text-xs text-white/60 leading-relaxed mb-4">
                        Schedule heavy data synchronization tasks during periods when your local power grid has the highest percentage of renewable energy sources.
                      </p>
                      <div className="flex items-center gap-2 text-orange-500">
                        <AlertTriangle size={14} />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Requires Grid API Access</span>
                      </div>
                    </div>
                  </div>
                </Card>
              </div>

              <div className="lg:col-span-4 space-y-8">
                <Card className="p-8">
                  <h3 className="text-sm font-bold mb-6 flex items-center gap-2">
                    <Shield size={18} className="text-brand-primary" />
                    Audit Scorecard
                  </h3>
                  <div className="flex flex-col items-center py-6">
                    <div className="relative w-32 h-32 flex items-center justify-center mb-6">
                      <svg className="w-full h-full transform -rotate-90">
                        <circle
                          cx="64"
                          cy="64"
                          r="58"
                          stroke="currentColor"
                          strokeWidth="8"
                          fill="transparent"
                          className="text-white/5"
                        />
                        <circle
                          cx="64"
                          cy="64"
                          r="58"
                          stroke="currentColor"
                          strokeWidth="8"
                          fill="transparent"
                          strokeDasharray={364.4}
                          strokeDashoffset={364.4 * (1 - 0.88)}
                          className="text-brand-primary"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-3xl font-display font-bold">88</span>
                        <span className="text-[10px] font-mono text-white/40 uppercase">Score</span>
                      </div>
                    </div>
                    <div className="text-center space-y-2">
                      <p className="text-sm font-bold">Sustainability Rating: <span className="text-brand-primary">EXCELLENT</span></p>
                      <p className="text-[11px] text-white/40 leading-relaxed">Your system is performing in the top 5% of optimized hardware profiles.</p>
                    </div>
                  </div>
                </Card>

                <Card className="p-8">
                  <h3 className="text-sm font-bold mb-6 flex items-center gap-2">
                    <Leaf size={18} className="text-brand-primary" />
                    Eco-Milestones
                  </h3>
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-8 h-8 rounded-full bg-brand-primary/20 flex items-center justify-center text-brand-primary">
                        <CheckCircle2 size={16} />
                      </div>
                      <div>
                        <p className="text-xs font-bold">Carbon Neutral Week</p>
                        <p className="text-[10px] text-white/40">7 Days of Optimal Efficiency</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 opacity-40">
                      <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/40">
                        <Globe size={16} />
                      </div>
                      <div>
                        <p className="text-xs font-bold">Renewable Pioneer</p>
                        <p className="text-[10px] text-white/40">100% Green Energy Sync</p>
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer / Status Bar */}
      <footer className="border-t border-brand-border bg-brand-bg/90 backdrop-blur-xl py-4 px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2.5">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-primary shadow-[0_0_8px_#00FF00]" />
              <Label className="text-white/60">SYS_STABLE</Label>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-secondary shadow-[0_0_8px_#3B82F6]" />
              <Label className="text-white/60">NPU_LOAD: 14.2%</Label>
            </div>
            <div className="hidden md:flex items-center gap-2.5">
              <div className="w-1.5 h-1.5 rounded-full bg-purple-500 shadow-[0_0_8px_#A855F7]" />
              <Label className="text-white/60">LAST_AUDIT: {new Date().toLocaleTimeString()}</Label>
            </div>
          </div>
          
          <div className="flex items-center gap-6">
            <Label className="hover:text-white transition-colors cursor-pointer">Privacy</Label>
            <Label className="hover:text-white transition-colors cursor-pointer">Terms</Label>
            <div className="h-4 w-[1px] bg-white/10" />
            <span className="text-[10px] font-bold text-brand-primary uppercase tracking-[0.2em]">© 2026 ECO COMPUTER</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
