import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

// const DEFAULT_API_URL = 'http://localhost:5000';
// import.meta.env.VITE_API_URL ||
const DEFAULT_API_URL =  'https://voice-api-production-703d.up.railway.app';
const STORAGE_KEY = 'glix-official-session';

const navItems = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'homeBanners', label: 'Home Banners' },
  { key: 'roomLinks', label: 'Room Links' },
  { key: 'liveVoiceRooms', label: 'Live Voice Rooms' },
  { key: 'users', label: 'Users' },
  { key: 'hosts', label: 'Host Requests' },
  { key: 'agencies', label: 'Agencies' },
  { key: 'agencyHosts', label: 'Agency Hosts' },
  { key: 'agencyRequests', label: 'Agency Requests' },
  { key: 'withdrawals', label: 'Withdrawals' },
  { key: 'store', label: 'Store' },
  { key: 'gifts', label: 'Gift Upload' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'adminRequests', label: 'Admin Requests' },
  { key: 'managerRequests', label: 'Manager Requests' },
  { key: 'accessRequests', label: 'All Access Requests' },
  { key: 'officialUsers', label: 'Official Accounts' },
  { key: 'roomThemes', label: 'Room Theme Requests' },
  { key: 'coinSellers', label: 'Coin Seller Requests' },
  { key: 'sellerBalances', label: 'Seller Balances' },
  { key: 'monthlyCommissions', label: 'Monthly Commissions' },
];

const money = (value) => new Intl.NumberFormat('en-US').format(Number(value || 0));
const shortId = (value) => value ? `${String(value).slice(0, 6)}...${String(value).slice(-4)}` : '-';
const niceDate = (value) => value ? new Date(value).toLocaleString() : '-';
const getRoomIdFromPortalPath = () => {
  if (typeof window === 'undefined') return '';
  const match = window.location.pathname.match(/^\/rooms\/([^/?#]+)/i);
  return match?.[1] ? decodeURIComponent(match[1]) : '';
};

async function parseApiResponse(response) {
  const text = await response.text();
  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch {
    const preview = text.trim().slice(0, 80);
    const htmlHint = preview.startsWith('<')
      ? 'API returned HTML instead of JSON. Check the API URL and backend route.'
      : 'API returned a non-JSON response.';
    throw new Error(`${htmlHint} URL: ${response.url}`);
  }
}

function useAdminApi(session, setSession) {
  const apiBase = session?.apiBase || DEFAULT_API_URL;

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${apiBase}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        ...(options.headers || {}),
      },
    });
    const data = await parseApiResponse(response);
    if (!response.ok || data?.success === false) {
      if (response.status === 401) {
        localStorage.removeItem(STORAGE_KEY);
        setSession(null);
      }
      throw new Error(data?.message || data?.errorMsg || `Request failed (${response.status})`);
    }
    return data;
  }, [apiBase, session?.token, setSession]);

  return { apiBase, request };
}

function StatusBadge({ value }) {
  const clean = value || 'none';
  return <span className={`badge badge-${clean}`}>{clean}</span>;
}

function EmptyState({ children = 'No data found.' }) {
  return <div className="empty">{children}</div>;
}

function Login({ onLogin }) {
  const [apiBase, setApiBase] = useState(DEFAULT_API_URL);
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [name, setName] = useState('');
  const [requestedRole, setRequestedRole] = useState('super_admin');
  const [requestNote, setRequestNote] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const submitLogin = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const response = await fetch(`${apiBase}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await parseApiResponse(response);
      if (!response.ok) throw new Error(data?.message || 'Login failed');
      const role = data?.user?.role || 'user';
      const accountStatus = data?.user?.accountStatus || data?.user?.status;
      if (role !== 'super_admin') {
        throw new Error('Only the Super Admin can access the Official Portal.');
      }
      if (accountStatus && accountStatus !== 'active') {
        throw new Error(`Your Official Portal account is ${accountStatus}. Please wait for approval.`);
      }
      const nextSession = { apiBase, token: data.token, user: data.user };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSession));
      onLogin(nextSession);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitForgotPassword = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const response = await fetch(`${apiBase}/admin/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await parseApiResponse(response);
      if (!response.ok || data?.success === false) throw new Error(data?.message || 'Unable to send OTP');
      setNotice(data?.devOtp ? `${data.message} Dev OTP: ${data.devOtp}` : data?.message || 'OTP sent to your email.');
      setMode('reset');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitResetPassword = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const response = await fetch(`${apiBase}/admin/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp, newPassword }),
      });
      const data = await parseApiResponse(response);
      if (!response.ok || data?.success === false) throw new Error(data?.message || 'Unable to reset password');
      setPassword('');
      setOtp('');
      setNewPassword('');
      setMode('login');
      setNotice(data?.message || 'Password reset successful. You can sign in now.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitAccessRequest = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const response = await fetch(`${apiBase}/admin/access/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, requestedRole, note: requestNote }),
      });
      const data = await parseApiResponse(response);
      if (!response.ok || data?.success === false) throw new Error(data?.message || 'Unable to request access');
      setNotice(data?.message || 'Official access request submitted. Wait for Super Admin approval.');
      setRequestNote('');
      setMode('login');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const isLogin = mode === 'login';
  const isForgot = mode === 'forgot';
  const isReset = mode === 'reset';
  const isRegister = mode === 'register';

  return (
    <main className="loginPage">
      <form className="loginPanel" onSubmit={isLogin ? submitLogin : isForgot ? submitForgotPassword : isRegister ? submitAccessRequest : submitResetPassword}>
        <div>
          <p className="eyebrow">Glix Live</p>
          <h1>{isLogin ? 'Official Portal' : isForgot ? 'Reset Password' : isRegister ? 'Request Official Access' : 'Enter OTP'}</h1>
          <p className="muted">
            {isLogin
              ? 'Super Admin access only. Official accounts are separate from app users.'
              : isRegister
                ? 'Request access to the separate Official Portal account system.'
                : isForgot
                  ? 'Enter your Super Admin email and we will send a six digit OTP.'
                  : 'Enter the OTP from your email and choose a new password.'}
          </p>
        </div>
        {error && <div className="errorBox">{error}</div>}
        {notice && <div className="noticeBox">{notice}</div>}
        <label>
          API Base URL
          <input value={apiBase} onChange={(e) => setApiBase(e.target.value)} />
        </label>
        {isRegister && (
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
        )}
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        {isRegister && (
          <label>
            Requested Role
            <select value={requestedRole} onChange={(e) => setRequestedRole(e.target.value)}>
              <option value="super_admin">Super Admin</option>
              <option value="admin">Admin</option>
              <option value="manager">Manager</option>
            </select>
          </label>
        )}
        {(isLogin || isRegister) && (
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={isRegister ? 6 : undefined} required />
          </label>
        )}
        {isRegister && (
          <label>
            Request Note
            <textarea value={requestNote} onChange={(e) => setRequestNote(e.target.value)} placeholder="Why do you need official portal access?" />
          </label>
        )}
        {isReset && (
          <>
            <label>
              OTP Code
              <input inputMode="numeric" maxLength="6" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} required />
            </label>
            <label>
              New Password
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength="6" required />
            </label>
          </>
        )}
        <button className="primary" disabled={busy}>
          {busy ? 'Please wait...' : isLogin ? 'Sign In' : isForgot ? 'Send OTP' : isRegister ? 'Submit Request' : 'Reset Password'}
        </button>
        <div className="loginLinks">
          {isLogin ? (
            <>
              <button type="button" className="linkButton" onClick={() => { setError(''); setNotice(''); setMode('forgot'); }}>
                Forgot password?
              </button>
              <button type="button" className="linkButton" onClick={() => { setError(''); setNotice(''); setMode('register'); }}>
                Request access
              </button>
</>
          ) : (
            <button type="button" className="linkButton" onClick={() => { setError(''); setMode('login'); }}>
              Back to sign in
            </button>
          )}
          {isForgot && (
            <button type="button" className="linkButton" onClick={() => { setError(''); setNotice(''); setMode('reset'); }}>
              I already have an OTP
            </button>
          )}
        </div>
      </form>
    </main>
  );
}function Shell({ session, setSession, children, active, setActive }) {
  const role = session?.user?.role || 'user';
  const availableItems = role === 'super_admin' ? navItems : [];
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandMark">G</div>
          <div>
            <strong>Glix Official</strong>
            <span>{role}</span>
          </div>
        </div>
        <nav>
          {availableItems.map(item => (
            <button
              key={item.key}
              className={active === item.key ? 'active' : ''}
              onClick={() => setActive(item.key)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <button
          className="logout"
          onClick={() => {
            localStorage.removeItem(STORAGE_KEY);
            setSession(null);
          }}
        >
          Logout
        </button>
      </aside>
      <section className="content">
        <header className="topbar">
          <div>
            <p className="eyebrow">Official Control Center</p>
            <h2>{availableItems.find(item => item.key === active)?.label || 'Dashboard'}</h2>
          </div>
          <div className="userPill">
            <span>{session?.user?.name || 'Super Admin'}</span>
            <small>{session?.user?.email}</small>
          </div>
        </header>
        {children}
      </section>
    </div>
  );
}

function Dashboard({ request }) {
  const [stats, setStats] = useState(null);
  const [roomGamesEnabled, setRoomGamesEnabled] = useState(false);
  const [updatingRoomGames, setUpdatingRoomGames] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [dashboardData, configData] = await Promise.all([
        request('/admin/dashboard'),
        request('/admin/app-config'),
      ]);
      setStats(dashboardData.stats);
      setRoomGamesEnabled(configData.roomGamesEnabled === true);
    } catch (err) {
      setError(err.message);
    }
  }, [request]);

  useEffect(() => { load(); }, [load]);

  const toggleRoomGames = async () => {
    setUpdatingRoomGames(true);
    setError('');
    try {
      const data = await request('/admin/app-config/room-games', {
        method: 'PATCH',
        body: JSON.stringify({ enabled: !roomGamesEnabled }),
      });
      setRoomGamesEnabled(data.roomGamesEnabled === true);
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingRoomGames(false);
    }
  };

  const cards = [
    ['Total Users', stats?.totalUsers],
    ['Active Users', stats?.activeUsers],
    ['Suspended/Banned', stats?.suspendedUsers],
    ['Pending Hosts', stats?.pendingHosts],
    ['Pending Agencies', stats?.pendingAgencies],
    ['Pending Withdrawals', stats?.pendingWithdrawals],
    ['Live Rooms', stats?.liveRooms],
    ['Weekly Gift Coins', stats?.weeklyGiftCoins],
  ];

  return (
    <Panel error={error} onRefresh={load}>
      <div className="statGrid">
        {cards.map(([label, value]) => (
          <div className="statCard" key={label}>
            <span>{label}</span>
            <strong>{money(value)}</strong>
          </div>
        ))}
      </div>
      <div className="infoStrip">
        <span>Audio rooms live: {money(stats?.liveAudioRooms)}</span>
        <span>Video rooms live: {money(stats?.liveVideoRooms)}</span>
        <span>Weekly gift transactions: {money(stats?.weeklyGiftTransactions)}</span>
      </div>
      <div className="infoStrip">
        <span>Room games: {roomGamesEnabled ? 'Enabled' : 'Disabled'}</span>
        <button className="primary" onClick={toggleRoomGames} disabled={updatingRoomGames}>
          {updatingRoomGames ? 'Saving...' : roomGamesEnabled ? 'Disable Games' : 'Enable Games'}
        </button>
      </div>
    </Panel>
  );
}

function RoomLinks({ request, apiBase }) {
  const [roomId, setRoomId] = useState(getRoomIdFromPortalPath);
  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);

  const safeRoomId = roomId.trim();
  const encodedRoomId = encodeURIComponent(room?.canonicalRoomId || safeRoomId);
  const publicRoomUrl = encodedRoomId ? `${apiBase}/room/${encodedRoomId}` : '';
  const appRoomUrl = encodedRoomId ? `glix://room/${encodedRoomId}` : '';

  const load = useCallback(async () => {
    if (!safeRoomId) {
      setError('Enter a room id first.');
      setRoom(null);
      return;
    }

    setBusy(true);
    setError('');
    try {
      const data = await request(`/admin/rooms/resolve/${encodeURIComponent(safeRoomId)}`);
      setRoom(data);
    } catch (err) {
      setRoom(null);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }, [request, safeRoomId]);

  const togglePin = async () => {
    if (!room?.canonicalRoomId) return;
    setPinBusy(true);
    setError('');
    try {
      const data = await request(`/admin/rooms/${encodeURIComponent(room.canonicalRoomId)}/pin`, {
        method: 'PATCH',
        body: JSON.stringify({ pinned: room.isPinned !== true }),
      });
      setRoom(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setPinBusy(false);
    }
  };

  useEffect(() => {
    if (safeRoomId) load();
  }, [load, safeRoomId]);

  return (
    <Panel error={error} actions={<button className="primary" onClick={load} disabled={busy}>{busy ? 'Checking...' : 'Resolve'}</button>}>
      <div className="formPanel">
        <label>
          Room ID
          <input value={roomId} onChange={(e) => setRoomId(e.target.value)} placeholder="Audio ObjectId or video channel name" />
        </label>
      </div>

      {room ? (
        <div className="roomLinkCard">
          <div>
            <p className="eyebrow">{room.roomMode === 'video' ? 'Video Live Room' : 'Voice Live Room'}</p>
            <h3>{room.title || 'Glix Live Room'}</h3>
            <div className="requestMeta">
              <span>Status: <StatusBadge value={room.isLive ? 'active' : 'ended'} /></span>
              <span>Position: {room.isPinned ? 'Pinned to top' : 'Normal'}</span>
              <span>Host ID: {room.hostId || '-'}</span>
              <span>Room ID: {room.roomId || '-'}</span>
              <span>Database ID: {room.dbRoomId || '-'}</span>
            </div>
          </div>
          <div className="roomLinkActions">
            <button className="primary" disabled={!room.isLive} onClick={() => window.open(appRoomUrl, '_self')}>Open App</button>
            <button onClick={togglePin} disabled={pinBusy}>
              {pinBusy ? 'Saving...' : room.isPinned ? 'Remove Pin' : 'Pin to Top'}
            </button>
            <button onClick={() => window.open(publicRoomUrl, '_blank', 'noopener,noreferrer')}>Public Link</button>
            <button onClick={() => navigator.clipboard?.writeText(publicRoomUrl)}>Copy Link</button>
          </div>
        </div>
      ) : (
        <EmptyState>Enter a live room id to resolve its app link and portal details.</EmptyState>
      )}
    </Panel>
  );
}

function LiveVoiceRooms({ request }) {
  const loadSequence = React.useRef(0);
  const [rooms, setRooms] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    const sequence = ++loadSequence.current;
    try {
      const data = await request('/admin/voice-rooms');
      if (sequence !== loadSequence.current) return;
      setRooms(data.rooms || []);
      setError('');
    } catch (err) { if (sequence === loadSequence.current) setError(err.message); }
  }, [request]);
  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => { clearInterval(timer); loadSequence.current += 1; };
  }, [load]);
  const selected = rooms.find(room => String(room.id) === selectedId);
  const act = async (speaker, action) => {
    if (!selected || busy) return;
    if (action === 'remove' && !window.confirm(`Remove ${speaker.name} from the mic?`)) return;
    setBusy(true);
    loadSequence.current += 1;
    setError('');
    setNotice('');
    try {
      await request(`/admin/voice-rooms/${encodeURIComponent(selected.id)}/mic-action`, {
        method: 'POST',
        body: JSON.stringify({ action, userId: speaker.userId, slotIndex: speaker.slotIndex, numericUid: speaker.numericUid, liveSessionId: selected.liveSessionId }),
      });
      setNotice(action === 'mute' ? 'Mute requested. The user can unmute themselves.' : 'User removed from the mic.');
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <Panel error={error} onRefresh={load}>
      {notice && <div className="noticeBox">{notice}</div>}
      <table>
        <thead><tr><th>Room</th><th>Host</th><th>Room ID</th><th>On mic</th><th /></tr></thead>
        <tbody>{rooms.map(room => <tr key={room.id}>
          <td>{room.title || 'Voice Room'}</td><td>{room.host?.name || 'Host'}</td><td>{room.id}</td><td>{room.speakers.length}</td>
          <td><button type="button" onClick={() => { setSelectedId(String(room.id)); setNotice(''); }}>View mics</button></td>
        </tr>)}</tbody>
      </table>
      {!rooms.length && <EmptyState>No live voice rooms.</EmptyState>}
      {selectedId && !selected && <p className="muted">This room is no longer live.</p>}
      {selected && <section>
        <h3>{selected.title || 'Voice Room'} mic seats</h3>
        <p className="muted">Mute requests stop current audio; users can unmute themselves.</p>
        <table>
          <thead><tr><th>Seat</th><th>User</th><th>Mic</th><th>Actions</th></tr></thead>
          <tbody>{selected.speakers.map(speaker => {
            const isHost = String(speaker.userId) === String(selected.host?._id);
            return <tr key={`${speaker.slotIndex}-${speaker.userId}`}>
              <td>{Number(speaker.slotIndex) + 1}</td>
              <td>{speaker.avatar && <img src={speaker.avatar} alt="" width="32" height="32" style={{ borderRadius: '50%', objectFit: 'cover', verticalAlign: 'middle', marginRight: 8 }} />}{speaker.name}<small>ID: {speaker.glixId || '-'}</small></td>
              <td>{speaker.isMuted ? 'Muted' : 'On'}</td>
              <td><div className="rowActions"><button type="button" disabled={busy || isHost || speaker.isMuted || !Number.isSafeInteger(speaker.numericUid) || speaker.numericUid <= 0} onClick={() => act(speaker, 'mute')}>Mute</button><button type="button" disabled={busy || isHost || !Number.isSafeInteger(speaker.numericUid) || speaker.numericUid <= 0} onClick={() => act(speaker, 'remove')}>Remove from mic</button></div></td>
            </tr>;
          })}</tbody>
        </table>
        {!selected.speakers.length && <EmptyState>No users on mic.</EmptyState>}
      </section>}
    </Panel>
  );
}

function Panel({ error, onRefresh, children, actions = null }) {
  return (
    <div className="panel">
      <div className="panelActions">
        <div>{error && <span className="errorText">{error}</span>}</div>
        <div className="rowActions">
          {actions}
          {onRefresh && <button onClick={onRefresh}>Refresh</button>}
        </div>
      </div>
      {children}
    </div>
  );
}

function Users({ request }) {
  const [users, setUsers] = useState([]);
  const [storeFrames, setStoreFrames] = useState([]);
  const [storeEntries, setStoreEntries] = useState([]);
  const [storeBadges, setStoreBadges] = useState([]);
  const [badgeSaving, setBadgeSaving] = useState(false);
  const [entrySaving, setEntrySaving] = useState(false);
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [filters, setFilters] = useState({ search: '', role: 'all', accountStatus: 'all' });
  const [editing, setEditing] = useState(null);
  const [frameSaving, setFrameSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (page = 1) => {
    setError('');
    try {
      const params = new URLSearchParams({ page, limit: 25, ...filters });
      const data = await request(`/admin/users?${params}`);
      setUsers(data.users || []);
      setMeta({ page: data.page, pages: data.pages, total: data.total });
    } catch (err) {
      setError(err.message);
    }
  }, [filters, request]);

  useEffect(() => { load(1); }, [load]);

  useEffect(() => {
    let active = true;
    request('/admin/store/items')
      .then(data => {
        if (!active) return;
        setStoreFrames((data.items || []).filter(item => item.type === 'frame' && item.isActive !== false));
        setStoreEntries((data.items || []).filter(item => item.type === 'entryVideo' && item.isActive !== false));
        setStoreBadges((data.items || []).filter(item => item.type === 'vip' && item.isActive !== false && (item.badgeUrl || item.imageUrl)));
      })
      .catch(err => {
        if (active) setError(err.message);
      });
    return () => { active = false; };
  }, [request]);

  const saveUser = async (payload) => {
    await request(`/admin/users/${editing._id}`, { method: 'PATCH', body: JSON.stringify(payload) });
    setEditing(null);
    load(meta.page);
  };

  const assignUserFrame = async (frameItemId) => {
    setFrameSaving(true);
    setError('');
    try {
      const data = await request(`/admin/users/${editing._id}/equipped-frame`, {
        method: 'PATCH',
        body: JSON.stringify({ frameItemId: frameItemId || null }),
      });
      const nextFrameUrl = data.user?.frameUrl || '';
      setUsers(prev => prev.map(user => (
        user._id === editing._id ? { ...user, frameUrl: nextFrameUrl } : user
      )));
      setEditing(prev => prev ? { ...prev, frameUrl: nextFrameUrl } : prev);
      return data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setFrameSaving(false);
    }
  };

  const assignUserEntry = async (entryItemId) => {
    const userId = editing._id;
    setEntrySaving(true);
    setError('');
    try {
      const data = await request(`/admin/users/${userId}/equipped-entry`, {
        method: 'PATCH',
        body: JSON.stringify({ entryItemId: entryItemId || null }),
      });
      const entryVideoUrl = data.user?.entryVideoUrl || '';
      setUsers(prev => prev.map(user => user._id === userId ? { ...user, entryVideoUrl } : user));
      setEditing(prev => prev?._id === userId ? { ...prev, entryVideoUrl } : prev);
      return data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setEntrySaving(false);
    }
  };

  const assignUserBadge = async (badgeItemId, durationDays) => {
    const userId = editing._id;
    setBadgeSaving(true);
    setError('');
    try {
      const data = await request(`/admin/users/${userId}/official-badge`, {
        method: 'PATCH', body: JSON.stringify({ badgeItemId: badgeItemId || null, durationDays }),
      });
      setUsers(prev => prev.map(user => user._id === userId ? { ...user, officialBadge: data.officialBadge } : user));
      setEditing(prev => prev?._id === userId ? { ...prev, officialBadge: data.officialBadge } : prev);
      return data;
    } catch (err) { setError(err.message); throw err; }
    finally { setBadgeSaving(false); }
  };

  return (
    <Panel error={error} onRefresh={() => load(meta.page)}>
      <div className="filters">
        <input placeholder="Search name, email, Glix ID" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        <select value={filters.role} onChange={(e) => setFilters({ ...filters, role: e.target.value })}>
          {['all', 'user', 'host', 'agency', 'manager', 'admin', 'coin_seller', 'super_admin'].map(item => <option key={item}>{item}</option>)}
        </select>
        <select value={filters.accountStatus} onChange={(e) => setFilters({ ...filters, accountStatus: e.target.value })}>
          {['all', 'active', 'suspended', 'banned'].map(item => <option key={item}>{item}</option>)}
        </select>
      </div>
      <table>
        <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Wallet</th><th>Joined</th><th /></tr></thead>
        <tbody>
          {users.map(user => (
            <tr key={user._id}>
              <td><strong>{user.name}</strong><small>{user.email}<br />{user.glixId || shortId(user._id)}</small></td>
              <td><StatusBadge value={user.role} /></td>
              <td><StatusBadge value={user.accountStatus || 'active'} /></td>
              <td>{money(user.chang)} coins<br /><small>{money(user.daimon)} diamonds</small></td>
              <td>{niceDate(user.createdAt)}</td>
              <td><button onClick={() => setEditing(user)}>Edit</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!users.length && <EmptyState />}
      <div className="pager">
        <button disabled={meta.page <= 1} onClick={() => load(meta.page - 1)}>Previous</button>
        <span>Page {meta.page} / {meta.pages || 1} Â· {money(meta.total)} users</span>
        <button disabled={meta.page >= meta.pages} onClick={() => load(meta.page + 1)}>Next</button>
      </div>
      {editing && (
        <UserModal
          user={editing}
          frames={storeFrames}
          frameSaving={frameSaving}
          onAssignFrame={assignUserFrame}
          entries={storeEntries}
          entrySaving={entrySaving}
          onAssignEntry={assignUserEntry}
          badges={storeBadges}
          badgeSaving={badgeSaving}
          onAssignBadge={assignUserBadge}
          onClose={() => setEditing(null)}
          onSave={saveUser}
        />
      )}
    </Panel>
  );
}

const getStoreFramePreview = (item) => (
  item?.frameUrl || item?.equipValue || item?.imageUrl || item?.previewUrl || item?.assetKey || ''
);

function UserModal({ user, frames, frameSaving, onAssignFrame, entries, entrySaving, onAssignEntry, badges, badgeSaving, onAssignBadge, onClose, onSave }) {
  const [selectedBadgeId, setSelectedBadgeId] = useState(() => badges.find(item => item.itemKey === user.officialBadge?.itemKey)?._id || '');
  const [badgeDuration, setBadgeDuration] = useState('30');
  const [badgeMessage, setBadgeMessage] = useState('');
  useEffect(() => {
    setSelectedBadgeId(badges.find(item => item.itemKey === user.officialBadge?.itemKey)?._id || '');
  }, [badges, user.officialBadge]);
  const applySelectedBadge = async () => {
    if (selectedBadgeId && (!Number.isInteger(Number(badgeDuration)) || Number(badgeDuration) < 1 || Number(badgeDuration) > 3650)) {
      setBadgeMessage('Enter a duration between 1 and 3650 days.');
      return;
    }
    setBadgeMessage('');
    try {
      await onAssignBadge(selectedBadgeId || null, Number(badgeDuration));
      setBadgeMessage(selectedBadgeId ? 'Badge applied.' : 'Badge removed.');
    } catch { setBadgeMessage(''); }
  };
  const entryUrl = item => item?.equipValue || item?.previewUrl || item?.imageUrl || '';
  const [selectedEntryId, setSelectedEntryId] = useState(() => entries.find(item => entryUrl(item) === user.entryVideoUrl)?._id || '');
  const [entryMessage, setEntryMessage] = useState('');
  const currentFrameItem = frames.find(item => getStoreFramePreview(item) === user.frameUrl);
  const [selectedFrameId, setSelectedFrameId] = useState(currentFrameItem?._id || '');
  const [frameMessage, setFrameMessage] = useState('');
  const [form, setForm] = useState({
    role: user.role || 'user',
    official: user.official === true,
    accountStatus: user.accountStatus || 'active',
    hostStatus: user.hostStatus || 'none',
    agencyStatus: user.agencyStatus || 'none',
    chang: user.chang || 0,
    daimon: user.daimon || 0,
    adminNote: user.adminNote || '',
  });
  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  useEffect(() => {
    setSelectedEntryId(entries.find(item => entryUrl(item) === user.entryVideoUrl)?._id || '');
  }, [entries, user.entryVideoUrl]);
  const applySelectedEntry = async () => {
    setEntryMessage('');
    try {
      await onAssignEntry(selectedEntryId || null);
      setEntryMessage(selectedEntryId ? 'Entry applied.' : 'Entry removed.');
    } catch {
      setEntryMessage('');
    }
  };
  useEffect(() => {
    const matchedFrame = frames.find(item => getStoreFramePreview(item) === user.frameUrl);
    setSelectedFrameId(matchedFrame?._id || '');
  }, [frames, user.frameUrl]);
  const applySelectedFrame = async () => {
    setFrameMessage('');
    try {
      await onAssignFrame(selectedFrameId || null);
      setFrameMessage(selectedFrameId ? 'Frame applied.' : 'Frame removed.');
    } catch {
      setFrameMessage('');
    }
  };
  return (
    <div className="modalBackdrop">
      <form className="modal wide" onSubmit={(e) => { e.preventDefault(); onSave(form); }}>
        <h3>{user.name}</h3>
        <div className="formGrid">
          <label>Role<select value={form.role} onChange={(e) => set('role', e.target.value)}>{['user', 'host', 'agency', 'manager', 'admin', 'coin_seller', 'super_admin'].map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Account<select value={form.accountStatus} onChange={(e) => set('accountStatus', e.target.value)}>{['active', 'suspended', 'banned'].map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Host<select value={form.hostStatus} onChange={(e) => set('hostStatus', e.target.value)}>{['none', 'pending', 'approved', 'rejected'].map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Agency<select value={form.agencyStatus} onChange={(e) => set('agencyStatus', e.target.value)}>{['none', 'pending', 'approved', 'rejected'].map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Coins<input type="number" value={form.chang} onChange={(e) => set('chang', e.target.value)} /></label>
          <label>Diamonds<input type="number" value={form.daimon} onChange={(e) => set('daimon', e.target.value)} /></label>
          <label className="checkboxField">
            <input type="checkbox" checked={form.official} onChange={(e) => set('official', e.target.checked)} />
            <span>Official colorful profile</span>
          </label>
        </div>
        <section className="userFramePicker">
          <div className="userFramePickerHeader">
            <div>
              <strong>Mic slot frame</strong>
              <small>Select an active frame from the Store.</small>
            </div>
            <div className="rowActions">
              {frameMessage && <span className="frameAppliedMessage">{frameMessage}</span>}
              <button type="button" className="primary" disabled={frameSaving} onClick={applySelectedFrame}>
                {frameSaving ? 'Applying...' : 'Apply frame'}
              </button>
            </div>
          </div>
          <div className="userFrameGrid">
            <button
              type="button"
              className={`userFrameOption userFrameNone ${selectedFrameId === '' ? 'selected' : ''}`}
              onClick={() => setSelectedFrameId('')}
            >
              <span>No frame</span>
            </button>
            {frames.map(frame => {
              const previewUrl = getStoreFramePreview(frame);
              const canPreview = /^https?:\/\//i.test(previewUrl);
              return (
                <button
                  type="button"
                  key={frame._id}
                  className={`userFrameOption ${selectedFrameId === frame._id ? 'selected' : ''}`}
                  onClick={() => setSelectedFrameId(frame._id)}
                  title={frame.name}
                >
                  {canPreview ? <img src={previewUrl} alt="" /> : <span>App frame</span>}
                  <small>{frame.name}</small>
                </button>
              );
            })}
          </div>
          {!frames.length && <span className="muted">No active frame items are available in the Store.</span>}
        </section>
        <section className="userFramePicker">
          <div className="userFramePickerHeader">
            <div><strong>Entry video</strong><small>Select an active entry from the Store.</small></div>
            <div className="rowActions">
              {entryMessage && <span className="frameAppliedMessage">{entryMessage}</span>}
              <button type="button" className="primary" disabled={entrySaving} onClick={applySelectedEntry}>
                {entrySaving ? 'Applying...' : 'Apply entry'}
              </button>
            </div>
          </div>
          <div className="userFrameGrid">
            <button type="button" className={`userFrameOption userFrameNone ${selectedEntryId === '' ? 'selected' : ''}`} onClick={() => setSelectedEntryId('')}><span>No entry</span></button>
            {entries.map(entry => (
              <button type="button" key={entry._id} className={`userFrameOption ${selectedEntryId === entry._id ? 'selected' : ''}`} onClick={() => setSelectedEntryId(entry._id)} title={entry.name}>
                {/^https?:\/\//i.test(entry.imageUrl || '') ? <img src={entry.imageUrl} alt="" /> : <span>Entry</span>}
                <small>{entry.name}</small>
              </button>
            ))}
          </div>
          {!entries.length && <span className="muted">No active entry items are available in the Store.</span>}
        </section>
        <section className="userFramePicker">
          <div className="userFramePickerHeader">
            <div><strong>Official badge</strong><small>Assign a badge independently of VIP membership.</small></div>
            <div className="rowActions">
              {badgeMessage && <span className="frameAppliedMessage">{badgeMessage}</span>}
              <button type="button" className="primary" disabled={badgeSaving} onClick={applySelectedBadge}>{badgeSaving ? 'Applying...' : 'Apply badge'}</button>
            </div>
          </div>
          {user.officialBadge?.imageUrl && <small>Current expiry: {niceDate(user.officialBadge.expiresAt)}</small>}
          <label>Duration in days<input type="number" min="1" max="3650" step="1" value={badgeDuration} onChange={(e) => setBadgeDuration(e.target.value)} /></label>
          <div className="userFrameGrid">
            <button type="button" className={`userFrameOption userFrameNone ${selectedBadgeId === '' ? 'selected' : ''}`} onClick={() => setSelectedBadgeId('')}><span>No badge</span></button>
            {badges.map(badge => <button type="button" key={badge._id} className={`userFrameOption ${selectedBadgeId === badge._id ? 'selected' : ''}`} onClick={() => setSelectedBadgeId(badge._id)} title={badge.name}>
              <img src={badge.badgeUrl || badge.imageUrl} alt="" /><small>{badge.name}</small>
            </button>)}
          </div>
          {!badges.length && <span className="muted">No active VIP badge images are available in the Store.</span>}
        </section>
        <label>Official note<textarea value={form.adminNote} onChange={(e) => set('adminNote', e.target.value)} /></label>
        <div className="modalActions"><button type="button" onClick={onClose}>Cancel</button><button className="primary">Save</button></div>
      </form>
    </div>
  );
}

function Requests({ request, type }) {
  const isHost = type === 'hosts';
  const endpoint = isHost ? '/host/requests' : '/agency/requests';
  const reviewEndpoint = isHost ? '/host/requests' : '/agency/requests';
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await request(endpoint);
      setRows(data.requests || []);
    } catch (err) {
      setError(err.message);
    }
  }, [endpoint, request]);

  useEffect(() => { load(); }, [load]);

  const review = async (userId, status) => {
    const reason = status === 'rejected' ? window.prompt('Reason for rejection?') || '' : '';
    await request(`${reviewEndpoint}/${userId}`, { method: 'PATCH', body: JSON.stringify({ status, reason }) });
    load();
  };

  const getVerificationPhotos = (row) => {
    const registration = isHost ? row.hostRegistration || {} : row.agencyRegistration || {};
    const photos = isHost
      ? [{ label: 'Selfie', url: registration.selfiePhotoUrl }]
      : [
        { label: 'Profile', url: registration.profilePhotoUrl },
        { label: 'ID Front', url: registration.idFrontUrl },
        { label: 'ID Back', url: registration.idBackUrl },
        { label: 'Selfie', url: registration.selfiePhotoUrl },
      ];

    return photos.filter(photo => !!photo.url);
  };

  return (
    <Panel error={error} onRefresh={load}>
      <div className="cardsList">
        {rows.map(row => {
          const photos = getVerificationPhotos(row);

          return (
            <article className="requestCard requestCardWithPhotos" key={row._id}>
              <div><strong>{row.name}</strong><small>{row.email}<br />ID {row.glixId || shortId(row._id)}</small></div>
              <div className="requestMeta">
                {isHost ? (
                  <>
                    <span>{row.hostRegistration?.hostType || 'Host request'}</span>
                    <span>{row.hostRegistration?.phoneCountryCode} {row.hostRegistration?.phoneNumber}</span>
                  </>
                ) : (
                  <>
                    <span>{row.agencyRegistration?.agencyName || row.name}</span>
                    <span>Code: {row.agencyRegistration?.requestedAgencyCode || row.agencyCode || '-'}</span>
                    <span>{row.agencyRegistration?.phoneCountryCode} {row.agencyRegistration?.phoneNumber}</span>
                  </>
                )}
              </div>
              <div className="verificationPhotos">
                {photos.length ? photos.map(photo => (
                  <a key={photo.label} href={photo.url} target="_blank" rel="noreferrer" className="verificationPhoto">
                    <img src={photo.url} alt={photo.label} />
                    <span>{photo.label}</span>
                  </a>
                )) : <span className="muted">No verification photos</span>}
              </div>
              <div className="rowActions">
                <button onClick={() => review(row._id, 'rejected')}>Reject</button>
                <button className="primary" onClick={() => review(row._id, 'approved')}>Approve</button>
              </div>
            </article>
          );
        })}
      </div>
      {!rows.length && <EmptyState>No pending requests.</EmptyState>}
    </Panel>
  );
}

function AccessRequests({ request, roleFilter = '' }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('all');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await request(`/admin/access/requests?status=${status}`);
      setRows(data.requests || []);
    } catch (err) {
      setError(err.message);
    }
  }, [request, status]);

  useEffect(() => { load(); }, [load]);

  const visibleRows = useMemo(() => (
    roleFilter
      ? rows.filter(row => row.adminAccessRequest?.requestedRole === roleFilter)
      : rows
  ), [roleFilter, rows]);

  const review = async (user, nextStatus) => {
    const requestedRole = user.adminAccessRequest?.requestedRole || 'super_admin';
    const reason = nextStatus === 'rejected' ? window.prompt('Reason for rejection?') || '' : '';
    const data = await request(`/admin/access/requests/${user._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus, role: requestedRole, reason, requestKind: user.requestKind }),
    });
    if (data?.tempPassword) {
      window.alert(`Official account created. Temporary password: ${data.tempPassword}`);
    }
    load();
  };

  return (
    <Panel error={error} onRefresh={load} actions={<select value={status} onChange={(e) => setStatus(e.target.value)}>{['pending', 'approved', 'rejected', 'all'].map(item => <option key={item}>{item}</option>)}</select>}>
      <div className="cardsList">
        {visibleRows.map(row => (
          <article className="requestCard" key={row._id}>
            <div>
              <strong>{row.name}</strong>
              <small>{row.email}<br />ID {row.glixId || shortId(row._id)}</small>
            </div>
            <div className="requestMeta">
              <span>Source: {row.requestKind === 'official' ? 'Official Portal' : 'App User'}</span>
              <span>Requested role: {row.adminAccessRequest?.requestedRole || '-'}</span>
              <span>Status: {row.adminAccessRequest?.status || 'none'}</span>
              <span>Requested: {niceDate(row.adminAccessRequest?.requestedAt)}</span>
              {row.adminAccessRequest?.note && <span>Note: {row.adminAccessRequest.note}</span>}
              {row.adminAccessRequest?.rejectionReason && <span>Reason: {row.adminAccessRequest.rejectionReason}</span>}
            </div>
            <div className="rowActions">
              {row.adminAccessRequest?.status === 'pending' ? (
                <>
                  <button onClick={() => review(row, 'rejected')}>Reject</button>
                  <button className="primary" onClick={() => review(row, 'approved')}>Approve</button>
                </>
              ) : (
                <StatusBadge value={row.role} />
              )}
            </div>
          </article>
        ))}
      </div>
      {!visibleRows.length && (
        <EmptyState>
          {roleFilter ? `No ${roleFilter} access requests.` : 'No access requests.'}
        </EmptyState>
      )}
    </Panel>
  );
}

const emptyOfficialAccount = { name: '', email: '', password: '', role: 'manager', status: 'active', permissions: '' };

function OfficialUsers({ request }) {
  const [accounts, setAccounts] = useState([]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await request('/admin/official-users');
      setAccounts(data.accounts || []);
    } catch (err) {
      setError(err.message);
    }
  }, [request]);

  useEffect(() => { load(); }, [load]);

  const save = async (account) => {
    setError('');
    setNotice('');
    const permissions = String(account.permissions || '')
      .split(',')
      .map(item => item.trim())
      .filter(Boolean);
    const payload = { ...account, permissions };
    const isNew = !account._id;
    await request(isNew ? '/admin/official-users' : `/admin/official-users/${account._id}`, {
      method: isNew ? 'POST' : 'PATCH',
      body: JSON.stringify(payload),
    });
    setEditing(null);
    setNotice(isNew ? 'Official account created.' : 'Official account updated.');
    load();
  };

  return (
    <Panel error={error} onRefresh={load} actions={<button className="primary" onClick={() => setEditing(emptyOfficialAccount)}>New Official Account</button>}>
      {notice && <div className="successBox">{notice}</div>}
      <table>
        <thead><tr><th>Account</th><th>Role</th><th>Status</th><th>Source</th><th>Last Login</th><th /></tr></thead>
        <tbody>
          {accounts.map(account => (
            <tr key={account._id}>
              <td><strong>{account.name}</strong><small>{account.email}<br />{shortId(account._id)}</small></td>
              <td><StatusBadge value={account.role} /></td>
              <td><StatusBadge value={account.status} /></td>
              <td>{account.sourceUserId ? 'App request' : 'Official'}</td>
              <td>{niceDate(account.lastLogin)}</td>
              <td><button onClick={() => setEditing({ ...account, password: '', permissions: (account.permissions || []).join(', ') })}>Edit</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!accounts.length && <EmptyState>No official accounts found.</EmptyState>}
      {editing && <OfficialUserModal account={editing} onClose={() => setEditing(null)} onSave={save} />}
    </Panel>
  );
}

function OfficialUserModal({ account, onClose, onSave }) {
  const [form, setForm] = useState(account);
  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  const isNew = !form._id;
  return (
    <div className="modalBackdrop">
      <form className="modal" onSubmit={(e) => { e.preventDefault(); onSave(form); }}>
        <h3>{isNew ? 'New Official Account' : 'Edit Official Account'}</h3>
        <label>Name<input value={form.name || ''} onChange={(e) => set('name', e.target.value)} required /></label>
        <label>Email<input type="email" value={form.email || ''} onChange={(e) => set('email', e.target.value)} required /></label>
        <label>Role<select value={form.role || 'manager'} onChange={(e) => set('role', e.target.value)}><option value="super_admin">Super Admin</option><option value="admin">Admin</option><option value="manager">Manager</option></select></label>
        <label>Status<select value={form.status || 'active'} onChange={(e) => set('status', e.target.value)}><option value="active">active</option><option value="pending">pending</option><option value="blocked">blocked</option><option value="rejected">rejected</option></select></label>
        <label>{isNew ? 'Password' : 'New Password'}<input type="password" value={form.password || ''} onChange={(e) => set('password', e.target.value)} minLength={isNew ? 6 : undefined} required={isNew} placeholder={isNew ? '' : 'Leave blank to keep current password'} /></label>
        <label>Permissions<input value={form.permissions || ''} onChange={(e) => set('permissions', e.target.value)} placeholder="comma,separated,optional" /></label>
        <div className="modalActions"><button type="button" onClick={onClose}>Cancel</button><button className="primary">Save</button></div>
      </form>
    </div>
  );
}

const emptyGift = {
  name: '',
  category: 'Popular',
  price: 500,
  mediaType: 'mp4',
  animationUrl: '',
  thumbnailUrl: '',
  animationData: '',
  thumbnailData: '',
  isLuckyGift: false,
  luckyReturnChance: 0,
  isActive: true,
  sortOrder: 0,
};

function Gifts({ request }) {
  const [gifts, setGifts] = useState([]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await request('/admin/gifts?includeInactive=true');
      setGifts(data.gifts || []);
    } catch (err) {
      setError(err.message);
    }
  }, [request]);

  useEffect(() => { load(); }, [load]);

  const save = async (gift) => {
    setError('');
    setNotice('');
    const isNew = !gift._id;
    const payload = {
      ...gift,
      price: Number(gift.price || 0),
      luckyReturnChance: Number(gift.luckyReturnChance || 0),
      sortOrder: Number(gift.sortOrder || 0),
    };
    delete payload.id;
    delete payload._id;
    delete payload.createdAt;
    delete payload.updatedAt;
    delete payload.icon;
    delete payload.thumbnail;
    delete payload.tab;

    await request(isNew ? '/admin/gifts' : `/admin/gifts/${gift._id}`, {
      method: isNew ? 'POST' : 'PATCH',
      body: JSON.stringify(payload),
    });
    setEditing(null);
    setNotice(isNew ? 'Gift uploaded.' : 'Gift updated.');
    load();
  };

  return (
    <Panel error={error} onRefresh={load} actions={<button className="primary" onClick={() => setEditing(emptyGift)}>Upload Gift</button>}>
      {notice && <div className="successBox">{notice}</div>}
      <table>
        <thead><tr><th>Gift</th><th>Preview</th><th>Price</th><th>Media</th><th>Status</th><th /></tr></thead>
        <tbody>
          {gifts.map(gift => (
            <tr key={gift._id}>
              <td><strong>{gift.name}</strong><small>{gift.category}<br />Sort {gift.sortOrder || 0}</small></td>
              <td>
                <div className="giftPreviewCell">
                  {gift.thumbnailUrl ? <img src={gift.thumbnailUrl} alt={gift.name} /> : <span>No thumbnail</span>}
                  <a href={gift.animationUrl} target="_blank" rel="noreferrer">Open animation</a>
                </div>
              </td>
              <td>{money(gift.price)} coins</td>
              <td><StatusBadge value={gift.mediaType} /></td>
              <td><StatusBadge value={gift.isActive ? 'active' : 'suspended'} /></td>
              <td><button onClick={() => setEditing({ ...gift, animationData: '', thumbnailData: '' })}>Edit</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!gifts.length && <EmptyState>No gifts uploaded yet.</EmptyState>}
      {editing && <GiftModal gift={editing} onClose={() => setEditing(null)} onSave={save} />}
    </Panel>
  );
}

function GiftModal({ gift, onClose, onSave }) {
  const [form, setForm] = useState(gift);
  const [reading, setReading] = useState(false);
  const isNew = !form._id;
  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }));

  const pickFile = async (key, file) => {
    if (!file) return;
    setReading(true);
    try {
      const dataUri = await fileToDataUri(file);
      set(key, dataUri);
      if (key === 'animationData') {
        set('mediaType', file.type?.includes('video') || file.name?.toLowerCase().endsWith('.mp4') ? 'mp4' : 'gif');
      }
    } finally {
      setReading(false);
    }
  };

  return (
    <div className="modalBackdrop">
      <form className="modal wide" onSubmit={(e) => { e.preventDefault(); onSave(form); }}>
        <h3>{isNew ? 'Upload Gift' : 'Edit Gift'}</h3>
        <div className="formGrid">
          <label>Name<input value={form.name || ''} onChange={(e) => set('name', e.target.value)} required /></label>
          <label>Category<select value={form.category || 'Popular'} onChange={(e) => set('category', e.target.value)}><option>Popular</option><option>Lucky</option><option>Activities</option><option>Privilege</option></select></label>
          <label>Price<input type="number" min="1" value={form.price || 0} onChange={(e) => set('price', e.target.value)} required /></label>
          <label>Media Type<select value={form.mediaType || 'mp4'} onChange={(e) => set('mediaType', e.target.value)}><option value="mp4">mp4</option><option value="gif">gif</option></select></label>
          <label>Sort Order<input type="number" value={form.sortOrder || 0} onChange={(e) => set('sortOrder', e.target.value)} /></label>
          <label>Active<select value={String(form.isActive !== false)} onChange={(e) => set('isActive', e.target.value === 'true')}><option value="true">true</option><option value="false">false</option></select></label>
          <label>Lucky Gift<select value={String(!!form.isLuckyGift)} onChange={(e) => set('isLuckyGift', e.target.value === 'true')}><option value="false">false</option><option value="true">true</option></select></label>
          <label>Lucky Chance %<input type="number" min="0" max="100" value={form.luckyReturnChance || 0} onChange={(e) => set('luckyReturnChance', e.target.value)} /></label>
        </div>

        <div className="uploadGrid">
          <label>Animation MP4/GIF<input type="file" accept="video/mp4,image/gif" onChange={(e) => pickFile('animationData', e.target.files?.[0])} required={isNew && !form.animationUrl} /></label>
          <label>Thumbnail Image<input type="file" accept="image/*" onChange={(e) => pickFile('thumbnailData', e.target.files?.[0])} /></label>
          <label>Animation URL<input value={form.animationUrl || ''} onChange={(e) => set('animationUrl', e.target.value)} placeholder="Optional if uploading file" /></label>
          <label>Thumbnail URL<input value={form.thumbnailUrl || ''} onChange={(e) => set('thumbnailUrl', e.target.value)} placeholder="Optional" /></label>
        </div>

        <div className="giftPreviewPanel">
          {form.thumbnailData || form.thumbnailUrl ? <img src={form.thumbnailData || form.thumbnailUrl} alt="Gift thumbnail preview" /> : <span>No thumbnail selected</span>}
          <div>
            <strong>{form.name || 'Gift preview'}</strong>
            <small>{form.mediaType || 'mp4'} | {money(form.price)} coins</small>
            {form.animationUrl && <a href={form.animationUrl} target="_blank" rel="noreferrer">Open current animation</a>}
            {form.animationData && <span className="muted">New animation selected</span>}
          </div>
        </div>

        <div className="modalActions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={reading}>{reading ? 'Reading file...' : 'Save Gift'}</button>
        </div>
      </form>
    </div>
  );
}

function Withdrawals({ request }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('all');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await request(`/admin/withdrawals?status=${status}`);
      setRows(data.withdrawals || []);
    } catch (err) {
      setError(err.message);
    }
  }, [request, status]);

  useEffect(() => { load(); }, [load]);

  const review = async (id, nextStatus) => {
    const reason = nextStatus === 'rejected' ? window.prompt('Reason?') || '' : '';
    await request(`/admin/withdrawals/${id}`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus, reason }) });
    load();
  };

  const renderDetails = (details = {}) => Object.entries(details || {})
    .filter(([, value]) => value !== null && value !== undefined && String(value).trim())
    .map(([key, value]) => `${key}: ${value}`)
    .join('\n');

  return (
    <Panel error={error} onRefresh={load} actions={<select value={status} onChange={(e) => setStatus(e.target.value)}>{['all', 'pending', 'approved', 'rejected'].map(item => <option key={item}>{item}</option>)}</select>}>
      <table>
        <thead><tr><th>User</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th><th /></tr></thead>
        <tbody>
          {rows.map(item => (
            <tr key={item._id}>
              <td><strong>{item.userId?.name || 'User'}</strong><small>{item.userId?.glixId}</small></td>
              <td>{money(item.amount)}<small>{item.source}</small></td>
              <td>{item.method}<small>{item.accountTitle}<br />{item.accountNumber}{renderDetails(item.details) ? <><br />{renderDetails(item.details)}</> : null}</small></td>
              <td><StatusBadge value={item.status} /></td>
              <td>{niceDate(item.createdAt)}</td>
              <td>{item.status === 'pending' && <div className="rowActions"><button onClick={() => review(item._id, 'rejected')}>Reject</button><button className="primary" onClick={() => review(item._id, 'approved')}>Approve</button></div>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <EmptyState />}
    </Panel>
  );
}

function Agencies({ request }) {
  const [agencies, setAgencies] = useState([]);
  const [agencyHosts, setAgencyHosts] = useState({});
  const [expandedAgencyId, setExpandedAgencyId] = useState('');
  const [loadingHostsId, setLoadingHostsId] = useState('');
  const [error, setError] = useState('');
  const [assign, setAssign] = useState({ identifier: '', agencyCode: '' });

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await request('/admin/agencies');
      setAgencies(data.agencies || []);
      setAgencyHosts({});
      setExpandedAgencyId('');
    } catch (err) {
      setError(err.message);
    }
  }, [request]);

  useEffect(() => { load(); }, [load]);

  const submit = async (event) => {
    event.preventDefault();
    await request('/admin/agencies', { method: 'POST', body: JSON.stringify(assign) });
    setAssign({ identifier: '', agencyCode: '' });
    load();
  };

  const toggleHosts = async (agencyId) => {
    if (expandedAgencyId === agencyId) {
      setExpandedAgencyId('');
      return;
    }

    setExpandedAgencyId(agencyId);
    if (agencyHosts[agencyId]) return;

    setLoadingHostsId(agencyId);
    setError('');
    try {
      const data = await request(`/admin/agencies/${agencyId}/hosts`);
      setAgencyHosts(prev => ({ ...prev, [agencyId]: data.hosts || [] }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingHostsId('');
    }
  };

  return (
    <Panel error={error} onRefresh={load}>
      <form className="inlineForm" onSubmit={submit}>
        <input placeholder="Email or Glix ID" value={assign.identifier} onChange={(e) => setAssign({ ...assign, identifier: e.target.value })} />
        <input placeholder="Agency code" value={assign.agencyCode} onChange={(e) => setAssign({ ...assign, agencyCode: e.target.value })} />
        <button className="primary">Assign Agency</button>
      </form>
      <table>
        <thead><tr><th>Agency</th><th>Code</th><th>Hosts</th><th>Coins</th><th>Commission</th><th /></tr></thead>
        <tbody>
          {agencies.map(item => {
            const hosts = agencyHosts[item._id] || [];
            const expanded = expandedAgencyId === item._id;
            return (
              <React.Fragment key={item._id}>
                <tr>
                  <td><strong>{item.name}</strong><small>{item.email}</small></td>
                  <td>{item.agencyCode}</td>
                  <td>{item.hostsCount}</td>
                  <td>{money(item.totalHostCoins)}</td>
                  <td>{money(item.commissionBalance)}</td>
                  <td><button onClick={() => toggleHosts(item._id)}>{expanded ? 'Hide Hosts' : 'View Hosts'}</button></td>
                </tr>
                {expanded && (
                  <tr>
                    <td colSpan="6">
                      {loadingHostsId === item._id ? (
                        <small>Loading hosts...</small>
                      ) : hosts.length ? (
                        <table>
                          <thead><tr><th>Host</th><th>Glix ID</th><th>Agency Code</th><th>Diamonds</th><th>Coins</th><th>Status</th></tr></thead>
                          <tbody>
                            {hosts.map(host => (
                              <tr key={host._id}>
                                <td><strong>{host.name || 'Host'}</strong><small>{host.email}</small></td>
                                <td>{host.glixId || '-'}</td>
                                <td>{host.hostRegistration?.agencyCode || host.agencyCode || '-'}</td>
                                <td>{money(host.daimon)}</td>
                                <td>{money(host.totalHostCoins)}</td>
                                <td><StatusBadge value={host.hostStatus} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : (
                        <EmptyState>No approved hosts linked with this agency.</EmptyState>
                      )}
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
      {!agencies.length && <EmptyState />}
    </Panel>
  );
}

function AgencyHosts({ request }) {
  const [agencies, setAgencies] = useState([]);
  const [selectedAgencyId, setSelectedAgencyId] = useState('');
  const [hosts, setHosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadAgencies = useCallback(async () => {
    setError('');
    try {
      const data = await request('/admin/agencies');
      const nextAgencies = data.agencies || [];
      setAgencies(nextAgencies);
      setSelectedAgencyId(prev => prev || nextAgencies[0]?._id || '');
    } catch (err) {
      setError(err.message);
    }
  }, [request]);

  const loadHosts = useCallback(async (agencyId = selectedAgencyId) => {
    if (!agencyId) {
      setHosts([]);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const data = await request(`/admin/agencies/${agencyId}/hosts`);
      setHosts(data.hosts || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [request, selectedAgencyId]);

  useEffect(() => { loadAgencies(); }, [loadAgencies]);
  useEffect(() => { loadHosts(selectedAgencyId); }, [loadHosts, selectedAgencyId]);

  const selectedAgency = agencies.find(item => item._id === selectedAgencyId);

  const actions = (
    <>
      <select value={selectedAgencyId} onChange={(e) => setSelectedAgencyId(e.target.value)}>
        {agencies.map(agency => (
          <option key={agency._id} value={agency._id}>
            {agency.name || 'Agency'} - {agency.agencyCode || agency.glixId || shortId(agency._id)}
          </option>
        ))}
      </select>
      <button onClick={() => loadHosts(selectedAgencyId)} disabled={!selectedAgencyId || loading}>
        {loading ? 'Loading...' : 'Refresh Hosts'}
      </button>
    </>
  );

  return (
    <Panel error={error} onRefresh={loadAgencies} actions={actions}>
      {selectedAgency && (
        <div className="successBox">
          Agency: {selectedAgency.name || 'Agency'} | Code: {selectedAgency.agencyCode || '-'} | Hosts: {money(hosts.length)}
        </div>
      )}
      <table>
        <thead><tr><th>Host</th><th>Glix ID</th><th>Agency Code</th><th>Diamonds</th><th>Host Coins</th><th>Commission Source</th><th>Status</th></tr></thead>
        <tbody>
          {hosts.map(host => (
            <tr key={host._id}>
              <td><strong>{host.name || 'Host'}</strong><small>{host.email}</small></td>
              <td>{host.glixId || '-'}</td>
              <td>{host.hostRegistration?.agencyCode || host.agencyCode || '-'}</td>
              <td>{money(host.daimon)}</td>
              <td>{money(host.totalHostCoins)}</td>
              <td>{host.agencyId ? 'Linked ID' : 'Agency Code'}</td>
              <td><StatusBadge value={host.hostStatus} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!hosts.length && <EmptyState>{loading ? 'Loading hosts...' : 'No approved hosts linked with this agency.'}</EmptyState>}
    </Panel>
  );
}

const emptyStoreItem = {
  itemKey: '', name: '', category: 'Popular', section: 'New This Month', type: 'frame', price: 0,
  currency: 'chang', durationDays: 30, imageUrl: '', previewUrl: '', assetKey: '', equipValue: '', isActive: true, sortOrder: 0,
};

function Store({ request }) {
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await request('/admin/store/items');
      setItems(data.items || []);
    } catch (err) {
      setError(err.message);
    }
  }, [request]);

  useEffect(() => { load(); }, [load]);

  const save = async (item) => {
    const isNew = !item._id;
    await request(isNew ? '/admin/store/items' : `/admin/store/items/${item._id}`, {
      method: isNew ? 'POST' : 'PATCH',
      body: JSON.stringify(item),
    });
    setEditing(null);
    load();
  };

  return (
    <Panel error={error} onRefresh={load} actions={<button className="primary" onClick={() => setEditing(emptyStoreItem)}>New Item</button>}>
      <table>
        <thead><tr><th>Item</th><th>Category</th><th>Type</th><th>Price</th><th>Status</th><th /></tr></thead>
        <tbody>
          {items.map(item => <tr key={item._id}><td><strong>{item.name}</strong><small>{item.itemKey}</small></td><td>{item.category}<small>{item.section}</small></td><td>{item.type}</td><td>{money(item.price)} {item.currency}</td><td><StatusBadge value={item.isActive ? 'active' : 'suspended'} /></td><td><button onClick={() => setEditing(item)}>Edit</button></td></tr>)}
        </tbody>
      </table>
      {!items.length && <EmptyState />}
      {editing && <StoreModal item={editing} onClose={() => setEditing(null)} onSave={save} />}
    </Panel>
  );
}

function StoreModal({ item, onClose, onSave }) {
  const [form, setForm] = useState(item);
  const set = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  return (
    <div className="modalBackdrop">
      <form className="modal wide" onSubmit={(e) => { e.preventDefault(); onSave(form); }}>
        <h3>{form._id ? 'Edit Store Item' : 'New Store Item'}</h3>
        <div className="formGrid">
          {['itemKey', 'name', 'category', 'section', 'type', 'assetKey', 'equipValue', 'imageUrl', 'previewUrl'].map(key => <label key={key}>{key}<input value={form[key] || ''} onChange={(e) => set(key, e.target.value)} /></label>)}
          <label>price<input type="number" value={form.price} onChange={(e) => set('price', e.target.value)} /></label>
          <label>durationDays<input type="number" value={form.durationDays} onChange={(e) => set('durationDays', e.target.value)} /></label>
          <label>sortOrder<input type="number" value={form.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} /></label>
          <label>currency<select value={form.currency} onChange={(e) => set('currency', e.target.value)}><option>chang</option><option>daimon</option></select></label>
          <label>active<select value={String(form.isActive)} onChange={(e) => set('isActive', e.target.value === 'true')}><option value="true">true</option><option value="false">false</option></select></label>
        </div>
        <div className="modalActions"><button type="button" onClick={onClose}>Cancel</button><button className="primary">Save</button></div>
      </form>
    </div>
  );
}

const fileToDataUri = (file) => new Promise((resolve, reject) => {
  if (!file) {
    resolve('');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || ''));
  reader.onerror = () => reject(reader.error || new Error('Unable to read file'));
  reader.readAsDataURL(file);
});

const createHomeBannerDraft = (index = 0) => ({
  id: `home-banner-${Date.now()}-${index + 1}`,
  url: '',
  imageData: '',
  active: true,
  sortOrder: index,
});

function HomeBanners({ request }) {
  const [banners, setBanners] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await request('/admin/app-config');
      setBanners(Array.isArray(data.homePromoBanners) ? data.homePromoBanners : []);
    } catch (err) {
      setError(err.message);
    }
  }, [request]);

  useEffect(() => { load(); }, [load]);

  const updateBanner = (index, updates) => {
    setBanners(current => current.map((banner, bannerIndex) => (
      bannerIndex === index ? { ...banner, ...updates } : banner
    )));
    setNotice('');
  };

  const selectBannerImage = async (index, file) => {
    if (!file) return;
    try {
      const imageData = await fileToDataUri(file);
      updateBanner(index, { imageData });
    } catch (err) {
      setError(err.message || 'Unable to read banner image.');
    }
  };

  const addBanner = () => {
    if (banners.length >= 10) {
      setError('A maximum of 10 home banners is allowed.');
      return;
    }
    setError('');
    setBanners(current => [...current, createHomeBannerDraft(current.length)]);
    setNotice('');
  };

  const save = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const data = await request('/admin/app-config/home-banners', {
        method: 'PATCH',
        body: JSON.stringify({ banners }),
      });
      setBanners(data.homePromoBanners || []);
      setNotice('Home banners updated successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const actions = (
    <>
      <button onClick={addBanner} disabled={saving || banners.length >= 10}>Add Banner</button>
      <button className="primary" onClick={save} disabled={saving}>
        {saving ? 'Saving...' : 'Save Changes'}
      </button>
    </>
  );

  return (
    <Panel error={error} onRefresh={load} actions={actions}>
      {notice && <div className="successBox">{notice}</div>}
      <div className="homeBannerGrid">
        {banners.map((banner, index) => {
          const previewUrl = banner.imageData || banner.url;
          return (
            <div className="homeBannerCard" key={banner.id || index}>
              <div className="homeBannerPreview">
                {previewUrl
                  ? <img src={previewUrl} alt={`Home banner ${index + 1}`} />
                  : <span>Select an image or enter an image URL</span>}
              </div>
              <div className="homeBannerBody">
                <strong>Banner {index + 1}</strong>
                <label>Image file<input type="file" accept="image/*" onChange={(event) => selectBannerImage(index, event.target.files?.[0])} /></label>
                <label>Image URL<input value={banner.url || ''} onChange={(event) => updateBanner(index, { url: event.target.value, imageData: '' })} placeholder="https://..." /></label>
                <div className="formGrid">
                  <label>Display order<input type="number" value={banner.sortOrder ?? index} onChange={(event) => updateBanner(index, { sortOrder: Number(event.target.value) })} /></label>
                  <label className="checkboxField">
                    <input type="checkbox" checked={banner.active !== false} onChange={(event) => updateBanner(index, { active: event.target.checked })} />
                    <span>Show in app</span>
                  </label>
                </div>
                <div className="rowActions">
                  <button type="button" onClick={() => { setBanners(current => current.filter((_, bannerIndex) => bannerIndex !== index)); setNotice(''); }}>Remove</button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {!banners.length && <EmptyState>No home banners configured. Add a banner and save your changes.</EmptyState>}
    </Panel>
  );
}

function RoomThemeRequests({ request }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('pending');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await request(`/admin/room-themes/requests?status=${status}`);
      setRows(data.requests || []);
    } catch (err) {
      setError(err.message);
    }
  }, [request, status]);

  useEffect(() => { load(); }, [load]);

  const review = async (themeId, nextStatus) => {
    const reason = nextStatus === 'rejected' ? window.prompt('Reason for rejection?') || '' : '';
    await request(`/admin/room-themes/requests/${themeId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus, reason }),
    });
    load();
  };

  return (
    <Panel
      error={error}
      onRefresh={load}
      actions={(
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          {['pending', 'approved', 'rejected', 'expired', 'all'].map(item => <option key={item}>{item}</option>)}
        </select>
      )}
    >
      <div className="themeRequestGrid">
        {rows.map(row => (
          <article className="themeRequestCard" key={row._id}>
            <a href={row.imageUrl} target="_blank" rel="noreferrer" className="themeRequestPreview">
              <img src={row.thumbnailUrl || row.imageUrl} alt="Room theme preview" />
            </a>
            <div className="themeRequestBody">
              <strong>{row.user?.name || 'User'}</strong>
              <small>{row.user?.email || '-'}<br />ID {row.user?.glixId || shortId(row.user?._id)}</small>
              <div className="requestMeta">
                <span>Status: {row.status}</span>
                <span>Price: {money(row.priceCoins)} coins</span>
                <span>Requested: {niceDate(row.createdAt)}</span>
                {row.expiresAt && <span>Expires: {niceDate(row.expiresAt)}</span>}
                {row.rejectionReason && <span>Reason: {row.rejectionReason}</span>}
              </div>
              <div className="rowActions">
                {row.status === 'pending' ? (
                  <>
                    <button onClick={() => review(row._id, 'rejected')}>Reject</button>
                    <button className="primary" onClick={() => review(row._id, 'approved')}>Approve 30 Days</button>
                  </>
                ) : (
                  <StatusBadge value={row.status} />
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      {!rows.length && <EmptyState>No room theme requests.</EmptyState>}
    </Panel>
  );
}

function CoinSellers({ request }) {
  const [requests, setRequests] = useState([]);
  const [status, setStatus] = useState('all');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await request(`/admin/coin-seller/requests?status=${status}`);
      setRequests(data.requests || []);
    } catch (err) {
      setError(err.message);
    }
  }, [request, status]);

  useEffect(() => { load(); }, [load]);

  const review = async (userId, nextStatus) => {
    const reason = nextStatus === 'rejected' ? window.prompt('Reason for rejection?') || '' : '';
    await request(`/admin/coin-seller/requests/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus, reason }),
    });
    load();
  };

  const actions = (
    <select value={status} onChange={(e) => setStatus(e.target.value)}>
      {['all', 'pending', 'approved', 'rejected', 'suspended'].map(item => <option key={item}>{item}</option>)}
    </select>
  );

  return (
    <Panel error={error} onRefresh={load} actions={actions}>
      <div className="cardsList">
        {requests.map(row => {
          const rowStatus = row.coinSellerStatus && row.coinSellerStatus !== 'none'
            ? row.coinSellerStatus
            : row.coinSellerRegistration?.status || 'none';
          return (
            <article className="requestCard" key={row._id}>
              <div>
                <strong>{row.name}</strong>
                <small>{row.email}<br />ID {row.glixId || shortId(row._id)}</small>
              </div>
              <div className="requestMeta">
                <span>Status: {rowStatus}</span>
                <span>Phone: {row.coinSellerRegistration?.phoneNumber || '-'}</span>
                <span>City: {row.coinSellerRegistration?.city || '-'}</span>
                <span>Method: {row.coinSellerRegistration?.paymentMethod || '-'}</span>
                {row.coinSellerRegistration?.note && <span>Note: {row.coinSellerRegistration.note}</span>}
                {row.coinSellerRejectionReason && <span>Reason: {row.coinSellerRejectionReason}</span>}
              </div>
              <div className="rowActions">
                {rowStatus === 'pending' ? (
                  <>
                    <button onClick={() => review(row._id, 'rejected')}>Reject</button>
                    <button className="primary" onClick={() => review(row._id, 'approved')}>Approve</button>
                  </>
                ) : rowStatus === 'approved' ? (
                  <button onClick={() => review(row._id, 'suspended')}>Suspend</button>
                ) : rowStatus === 'suspended' ? (
                  <button className="primary" onClick={() => review(row._id, 'approved')}>Reactivate</button>
                ) : (
                  <StatusBadge value={rowStatus} />
                )}
              </div>
            </article>
          );
        })}
      </div>
      {!requests.length && <EmptyState>No coin seller requests.</EmptyState>}
    </Panel>
  );
}

function SellerBalances({ request }) {
  const [sellers, setSellers] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await request('/admin/coin-sellers');
      setSellers(data.sellers || []);
    } catch (err) {
      setError(err.message);
    }
  }, [request]);

  useEffect(() => { load(); }, [load]);

  const updateBalance = async (sellerId, type) => {
    const rawAmount = window.prompt(type === 'deduct' ? 'Coins to deduct from seller?' : 'Coins to assign to seller?');
    const amount = Math.floor(Number(rawAmount));
    if (!Number.isFinite(amount) || amount <= 0) return;

    setError('');
    setNotice('');
    try {
      await request(`/admin/coin-sellers/${sellerId}/balance`, {
        method: 'PATCH',
        body: JSON.stringify({ amount, type }),
      });
      setNotice(type === 'deduct' ? 'Seller coins deducted.' : 'Seller coins assigned.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Panel error={error} onRefresh={load}>
      {notice && <div className="successBox">{notice}</div>}
      <p className="muted">Sales periods use Pakistan time; weeks start on Monday.</p>
      <table>
        <thead><tr><th>Seller</th><th>Status</th><th>Available Balance</th><th>This Week</th><th>This Month</th><th>Total Sold</th><th>Contact</th><th /></tr></thead>
        <tbody>
          {sellers.map(seller => (
            <tr key={seller._id}>
              <td><strong>{seller.name}</strong><small>{seller.email}<br />{seller.glixId || shortId(seller._id)}</small></td>
              <td><StatusBadge value={seller.coinSellerStatus} /></td>
              <td>{money(seller.sellerBalance)}</td>
              <td>{seller.soldThisWeek == null ? '-' : money(seller.soldThisWeek)}</td>
              <td>{seller.soldThisMonth == null ? '-' : money(seller.soldThisMonth)}</td>
              <td>{money(seller.sellerTotalSold)}</td>
              <td>{seller.coinSellerRegistration?.phoneNumber || '-'}<small>{seller.coinSellerRegistration?.paymentMethod || ''}</small></td>
              <td>
                <div className="rowActions">
                  <button onClick={() => updateBalance(seller._id, 'deduct')}>Deduct</button>
                  <button className="primary" onClick={() => updateBalance(seller._id, 'add')}>Assign Coins</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!sellers.length && <EmptyState>No approved or suspended coin sellers.</EmptyState>}
    </Panel>
  );
}

function MonthlyCommissions({ request }) {
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState({ sourceCoins: 0, commissionAmount: 0 });
  const [targets, setTargets] = useState([]);
  const [targetTotals, setTargetTotals] = useState({ targetCoins: 0, achievedCoins: 0 });
  const [agencies, setAgencies] = useState([]);
  const [status, setStatus] = useState('all');
  const [reportMode, setReportMode] = useState('monthly');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [day, setDay] = useState(new Date().toISOString().slice(0, 10));
  const [targetForm, setTargetForm] = useState({
    agencyId: '',
    targetCoins: '',
    commissionRatePercent: '10',
    note: '',
  });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const query = new URLSearchParams({ status });
      if (reportMode === 'daily') {
        if (day.trim()) query.set('day', day.trim());
      } else if (month.trim()) {
        query.set('month', month.trim());
      }
      const path = reportMode === 'daily' ? '/admin/daily-commissions' : '/admin/monthly-commissions';
      const [data, targetData, agencyData] = await Promise.all([
        request(`${path}?${query.toString()}`),
        request(`/admin/agency-targets?month=${encodeURIComponent(month.trim() || new Date().toISOString().slice(0, 7))}`),
        request('/admin/agencies'),
      ]);
      setRows(data.commissions || []);
      setTotals(data.totals || { sourceCoins: 0, commissionAmount: 0 });
      setTargets(targetData.targets || []);
      setTargetTotals(targetData.totals || { targetCoins: 0, achievedCoins: 0 });
      setAgencies(agencyData.agencies || []);
    } catch (err) {
      setError(err.message);
    }
  }, [day, month, reportMode, request, status]);

  useEffect(() => { load(); }, [load]);

  const submitTarget = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await request('/admin/agency-targets', {
        method: 'POST',
        body: JSON.stringify({
          ...targetForm,
          month,
          targetCoins: Number(targetForm.targetCoins || 0),
          commissionRatePercent: Number(targetForm.commissionRatePercent || 10),
        }),
      });
      setTargetForm({ agencyId: '', targetCoins: '', commissionRatePercent: '10', note: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const actions = (
    <>
      <select value={reportMode} onChange={(e) => setReportMode(e.target.value)}>
        <option value="monthly">Monthly</option>
        <option value="daily">Daily</option>
      </select>
      <select value={status} onChange={(e) => setStatus(e.target.value)}>
        {['all', 'pending', 'settled'].map(item => <option key={item}>{item}</option>)}
      </select>
      {reportMode === 'daily'
        ? <input placeholder="YYYY-MM-DD" value={day} onChange={(e) => setDay(e.target.value)} />
        : <input placeholder="YYYY-MM" value={month} onChange={(e) => setMonth(e.target.value)} />}
    </>
  );

  return (
    <Panel error={error} onRefresh={load} actions={actions}>
      <div className="successBox">Coins: {money(totals.sourceCoins)} | Commission: {money(totals.commissionAmount)}</div>
      <table>
        <thead><tr><th>{reportMode === 'daily' ? 'Day' : 'Month'}</th><th>Agency</th><th>Host</th><th>Coins</th><th>Rate</th><th>Commission</th><th>Status</th></tr></thead>
        <tbody>
          {rows.map(row => (
            <tr key={row._id}>
              <td>{reportMode === 'daily' ? row.day : row.month}</td>
              <td><strong>{row.beneficiaryId?.name || 'Agency'}</strong><small>{row.beneficiaryId?.agencyCode || row.beneficiaryId?.glixId || shortId(row.beneficiaryId?._id)}</small></td>
              <td><strong>{row.hostId?.name || 'Host'}</strong><small>{row.hostId?.glixId || shortId(row.hostId?._id)}</small></td>
              <td>{money(row.sourceCoins)}</td>
              <td>{row.ratePercent || 0}%</td>
              <td>{money(row.commissionAmount)}</td>
              <td><StatusBadge value={row.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <EmptyState>No {reportMode} commission records.</EmptyState>}

      <hr />
      <h3>Monthly Agency Targets</h3>
      <form className="inlineForm" onSubmit={submitTarget}>
        <select value={targetForm.agencyId} onChange={(e) => setTargetForm({ ...targetForm, agencyId: e.target.value })} required>
          <option value="">Select agency</option>
          {agencies.map(agency => (
            <option key={agency._id} value={agency._id}>{agency.name} - {agency.agencyCode || agency.glixId || shortId(agency._id)}</option>
          ))}
        </select>
        <input placeholder="Target coins" type="number" min="0" value={targetForm.targetCoins} onChange={(e) => setTargetForm({ ...targetForm, targetCoins: e.target.value })} required />
        <input placeholder="Rate %" type="number" min="0" step="0.01" value={targetForm.commissionRatePercent} onChange={(e) => setTargetForm({ ...targetForm, commissionRatePercent: e.target.value })} />
        <input placeholder="Note" value={targetForm.note} onChange={(e) => setTargetForm({ ...targetForm, note: e.target.value })} />
        <button className="primary">Save Target</button>
      </form>
      <div className="successBox">Target: {money(targetTotals.targetCoins)} | Achieved: {money(targetTotals.achievedCoins)}</div>
      <table>
        <thead><tr><th>Month</th><th>Agency</th><th>Target</th><th>Achieved</th><th>Progress</th><th>Rate</th><th>Status</th></tr></thead>
        <tbody>
          {targets.map(target => {
            const progress = target.targetCoins > 0 ? Math.min(100, Math.round(((target.achievedCoins || 0) / target.targetCoins) * 100)) : 0;
            return (
              <tr key={target._id}>
                <td>{target.month}</td>
                <td><strong>{target.agencyId?.name || 'Agency'}</strong><small>{target.agencyId?.agencyCode || target.agencyId?.glixId || shortId(target.agencyId?._id)}</small></td>
                <td>{money(target.targetCoins)}</td>
                <td>{money(target.achievedCoins)}</td>
                <td>{progress}%</td>
                <td>{target.commissionRatePercent || 0}%</td>
                <td><StatusBadge value={target.status} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!targets.length && <EmptyState>No monthly targets for this month.</EmptyState>}
    </Panel>
  );
}
function Notifications({ request }) {
  const [form, setForm] = useState({ target: 'all', title: 'Glix Live', body: '', userIds: '' });
  const [result, setResult] = useState('');
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setResult('');
    try {
      const payload = { ...form, userIds: form.userIds.split(',').map(item => item.trim()).filter(Boolean) };
      const data = await request('/admin/notifications/send', { method: 'POST', body: JSON.stringify(payload) });
      const skippedReasons = Object.entries(data.skippedReasons || {})
        .map(([reason, count]) => `${reason}: ${count}`)
        .join(', ');
      setResult([
        `Matched users: ${data.matchedUsers ?? 0}`,
        `FCM tokens: ${data.tokenCount ?? 0}`,
        `Delivered: ${data.successCount ?? data.sentTo ?? 0}`,
        `Failed: ${data.failureCount ?? 0}`,
        `Skipped users: ${data.skippedUsers ?? 0}`,
        skippedReasons ? `Reasons: ${skippedReasons}` : '',
      ].filter(Boolean).join(' | '));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Panel error={error}>
      {result && <div className="successBox">{result}</div>}
      <form className="formPanel" onSubmit={submit}>
        <label>Target<select value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })}><option value="all">All users</option><option value="hosts">Approved hosts</option><option value="selected">Selected user IDs</option></select></label>
        {form.target === 'selected' && <label>User IDs, comma separated<textarea value={form.userIds} onChange={(e) => setForm({ ...form, userIds: e.target.value })} /></label>}
        <label>Title<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
        <label>Body<textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required /></label>
        <button className="primary">Send Notification</button>
      </form>
    </Panel>
  );
}


function OfficialOnly({ setSession }) {
  return (
    <Panel>
      <div className="empty">
        Official Portal is restricted to the Super Admin only.
        <br />
        <button
          className="primary"
          onClick={() => {
            localStorage.removeItem(STORAGE_KEY);
            setSession(null);
          }}
          style={{ marginTop: 16 }}
        >
          Sign out
        </button>
      </div>
    </Panel>
  );
}

function App() {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch { return null; }
  });
  const [active, setActive] = useState(() => getRoomIdFromPortalPath() ? 'roomLinks' : 'dashboard');
  const { apiBase, request } = useAdminApi(session, setSession);

  const current = useMemo(() => {
    if (!session) return null;
    const role = session.user?.role;
    if (role !== 'super_admin') return <OfficialOnly setSession={setSession} />;
    if (active === 'homeBanners') return <HomeBanners request={request} />;
    if (active === 'roomLinks') return <RoomLinks request={request} apiBase={apiBase} />;
    if (active === 'liveVoiceRooms') return <LiveVoiceRooms request={request} />;
    if (active === 'users') return <Users request={request} />;
    if (active === 'hosts') return <Requests request={request} type="hosts" />;
    if (active === 'agencies') return <Agencies request={request} />;
    if (active === 'agencyHosts') return <AgencyHosts request={request} />;
    if (active === 'agencyRequests') return <Requests request={request} type="agencies" />;
    if (active === 'withdrawals') return <Withdrawals request={request} />;
    if (active === 'store') return <Store request={request} />;
    if (active === 'gifts') return <Gifts request={request} />;
    if (active === 'notifications') return <Notifications request={request} />;
    if (active === 'adminRequests') return <AccessRequests request={request} roleFilter="admin" />;
    if (active === 'managerRequests') return <AccessRequests request={request} roleFilter="manager" />;
    if (active === 'accessRequests') return <AccessRequests request={request} />;
    if (active === 'officialUsers') return <OfficialUsers request={request} />;
    if (active === 'roomThemes') return <RoomThemeRequests request={request} />;
    if (active === 'coinSellers') return <CoinSellers request={request} />;
    if (active === 'sellerBalances') return <SellerBalances request={request} />;
    if (active === 'monthlyCommissions') return <MonthlyCommissions request={request} />;
    return <Dashboard request={request} />;
  }, [active, apiBase, request, session]);

  if (!session) return <Login onLogin={setSession} />;

  return (
    <Shell session={session} setSession={setSession} active={active} setActive={setActive}>
      {current}
    </Shell>
  );
}

createRoot(document.getElementById('root')).render(<App />);












