import { useState, useMemo, useEffect } from 'react'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'
import { registerActionHandlers } from '../services/ai/actionBus'
import {
  LineChart, Line, AreaChart, Area,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts'
// ─────────────────────────────────────────────────────────────
//  CONSTANTS
// ─────────────────────────────────────────────────────────────
const EMPTY_LOG = {
  date: '', weight: '', bodyFat: '', bmi: '', muscle: '',
  bench: '', squat: '', deadlift: '', cardio: '',
  memberId: '', memberName: '',
}

// ─────────────────────────────────────────────────────────────
//  CUSTOM TOOLTIP
// ─────────────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'var(--bg2)', border: '1px solid var(--card-border)',
      borderRadius: 8, padding: '10px 14px', fontSize: 12,
      boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
    }}>
      <p style={{ color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600 }}>{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color, fontWeight: 600, marginBottom: 2 }}>
          {p.name}: <span style={{ color: 'var(--text)' }}>{p.value}{p.unit || ''}</span>
        </p>
      ))}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
//  METRIC DELTA CARD
// ─────────────────────────────────────────────────────────────
function MetricCard({ icon, label, current, start, unit, lowerIsBetter = false, color }) {
  const diff   = (Number(current) - Number(start)).toFixed(1)
  const isGood = lowerIsBetter ? Number(diff) < 0 : Number(diff) > 0
  const arrow  = Number(diff) > 0 ? '↑' : '↓'

  return (
    <div className="stat-card" style={{ '--accent': color, position: 'relative', overflow: 'hidden' }}>
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 2,
        background: color,
      }} />
      <span style={{ fontSize: 24, marginBottom: 4 }}>{icon}</span>
      <span className="stat-label">{label}</span>
      <span className="stat-value" style={{ fontFamily: "'Barlow Condensed',sans-serif" }}>
        {current}<span style={{ fontSize: 16, fontWeight: 500, color: 'var(--text-muted)' }}>{unit}</span>
      </span>
      <span style={{ fontSize: 12, fontWeight: 600, color: isGood ? 'var(--green)' : 'var(--red)', marginTop: 4 }}>
        {arrow} {Math.abs(diff)}{unit} since start
      </span>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
//  PROGRESS BAR ROW
// ─────────────────────────────────────────────────────────────
function ProgressRow({ label, value, max, color, unit }) {
  const pct = Math.min((value / max) * 100, 100)
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>{label}</span>
        <span style={{ fontSize: 13, fontWeight: 700, color }}>{value} {unit}</span>
      </div>
      <div className="progress-bar-wrap" style={{ height: 8 }}>
        <div className="progress-bar" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
//  LOG ENTRY MODAL
// ─────────────────────────────────────────────────────────────
function ModalFormRow({ children }) {
  return <div className="form-row" style={{ marginBottom: 14 }}>{children}</div>
}

function ProgressField({ label, k, type = 'number', placeholder, error, form, set }) {
  return (
    <div className="form-group" style={{ margin: 0 }}>
      <label className="form-label">{label}</label>
      <input className="form-input" type={type} placeholder={placeholder}
        value={form[k]} onChange={e => set(k, e.target.value)} />
      {error && <p style={{ fontSize: 11, color: 'var(--red)', marginTop: 4 }}>⚠ {error}</p>}
    </div>
  )
}

function LogModal({ onSave, onClose, members, currentUser, initialData }) {
  const { effectiveRole } = useAuth()
  const isAdmin = effectiveRole === 'super_admin' || effectiveRole === 'gym_admin'
  const isTrainer = effectiveRole === 'trainer'
  const isMember = effectiveRole === 'member'
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  // Get active members for dropdown
  const activeMembers = useMemo(() => 
    members?.filter(m => m.status === 'Active') || [], [members])

  // Default member for member role (own profile)
  const defaultMember = useMemo(() => {
    if (isMember && currentUser) {
      return activeMembers.find(m => m.authUid === currentUser.uid) || activeMembers[0]
    }
    return activeMembers[0]
  }, [activeMembers, currentUser, isMember])

  const [form, setForm] = useState(() => initialData ? { ...EMPTY_LOG, ...initialData } : {
    ...EMPTY_LOG,
    date: new Date().toISOString().split('T')[0],
    memberId: defaultMember?.id || '',
    memberName: defaultMember?.name || '',
  })
  const [errors, setErrors] = useState({})

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const handleSave = async () => {
    if (!form.date)   { setErrors({ date: 'Date is required' }); return }
    if (!form.weight) { setErrors({ weight: 'Weight is required' }); return }
    if (isAdmin || isTrainer) {
      if (!form.memberId) { setErrors({ memberId: 'Member is required' }); return }
    }
    setSaving(true)
    setSaveError('')
    const data = { ...form }
    delete data.id
    try {
      await onSave(initialData?.id ? { ...data, id: initialData.id } : data)
      onClose()
    } catch (e) {
      setSaveError(e?.message || 'Save failed. Check your connection.')
    } finally {
      setSaving(false)
    }
  }


  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <div><h3>{initialData ? 'Edit Progress Entry' : 'Log Progress Entry'}</h3><p>{initialData ? 'Update measurements' : "Record today's measurements"}</p></div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        {/* Member Selection for Admin/Trainer */}
        {(isAdmin || isTrainer) && activeMembers.length > 0 && (
          <div className="form-group" style={{ marginBottom: 14 }}>
            <label className="form-label">Member *</label>
            <select className="form-select" value={form.memberId} onChange={e => {
              const selected = activeMembers.find(m => m.id === e.target.value)
              set('memberId', e.target.value)
              set('memberName', selected?.name || '')
            }}>
              <option value="">— Select Member —</option>
              {activeMembers.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            {errors.memberId && <p style={{ fontSize: 11, color: 'var(--red)', marginTop: 4 }}>⚠ {errors.memberId}</p>}
          </div>
        )}

        {/* Hidden member fields for member role */}
        {isMember && (
          <>
            <input type="hidden" value={form.memberId} readOnly />
            <input type="hidden" value={form.memberName} readOnly />
          </>
        )}

        <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--teal)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 12 }}>
          📏 Body Measurements
        </p>
        <ModalFormRow>
          <ProgressField label="Date *"       k="date"    type="date" error={errors.date}  form={form} set={set} />
          <ProgressField label="Weight (kg) *" k="weight" placeholder="82.5" error={errors.weight}  form={form} set={set} />
        </ModalFormRow>
        <ModalFormRow>
          <ProgressField label="Body Fat (%)"  k="bodyFat"  placeholder="19.5"  form={form} set={set} />
          <ProgressField label="BMI"           k="bmi"      placeholder="26.8"  form={form} set={set} />
        </ModalFormRow>
        <ModalFormRow>
          <ProgressField label="Muscle Mass (kg)" k="muscle" placeholder="65.5"  form={form} set={set} />
          <ProgressField label="Cardio Time"      k="cardio" type="text" placeholder="18 min"  form={form} set={set} />
        </ModalFormRow>

        <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--teal)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 12, marginTop: 8 }}>
          🏋️ Strength (kg lifted)
        </p>
        <ModalFormRow>
          <ProgressField label="Bench Press"  k="bench"    placeholder="82"  form={form} set={set} />
          <ProgressField label="Squat"        k="squat"    placeholder="102"  form={form} set={set} />
        </ModalFormRow>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Deadlift</label>
          <input className="form-input" type="number" placeholder="128"
            value={form.deadlift} onChange={e => set('deadlift', e.target.value)} />
        </div>

        {saveError && <p style={{ color:'var(--red)', fontSize:12, margin:0, textAlign:'center' }}>{saveError}</p>}
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : '📊 Save Entry'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
//  MAIN EXPORT
// ─────────────────────────────────────────────────────────────
export default function Progress() {
  const { members, progressLogs, addProgressLog, updateProgressLog, deleteProgressLog } = useApp()
  const { currentUser, effectiveRole, userProfile } = useAuth()
  const isAdmin = effectiveRole === 'super_admin' || effectiveRole === 'gym_admin'
  const isTrainer = effectiveRole === 'trainer'
  const isMember = effectiveRole === 'member'
  const canSelectMember = isAdmin || isTrainer

  // AI Action Engine — Progress page is reachable via the assistant.
  useEffect(() => registerActionHandlers('progress', {
    open() {},
  }), [])

  // Active members for dropdown
  const activeMembers = useMemo(() => 
    members?.filter(m => m.status === 'Active') || [], [members])

  // Default selected member for admin/trainer
  const defaultMember = activeMembers[0]?.name || ''

  const [logOpen,     setLogOpen]     = useState(false)
  const [editEntry,   setEditEntry]   = useState(null)
  const [chartTab,    setChartTab]    = useState('body')
  const [selectedMember, setSelectedMember] = useState(defaultMember)
  const [actionError, setActionError] = useState('')

  const addEntry = async (entry) => {
    try {
      const member = activeMembers.find(m => m.id === entry.memberId)
      await addProgressLog({
        ...entry,
        authUid: member?.authUid || '',
        trainerId: currentUser?.uid || '',
        trainerName: userProfile?.name || '',
      })
    } catch (e) {
      console.error('Failed to save progress entry:', e)
      throw e
    }
  }

  const handleEdit = async (entry) => {
    try {
      await updateProgressLog(entry.id, entry)
      setEditEntry(null)
      setActionError('')
    } catch (e) {
      console.error('Failed to update progress entry:', e)
      setActionError('Failed to update progress entry: ' + (e.message || 'Unknown error'))
    }
  }

  const handleDelete = async (logId) => {
    try {
      await deleteProgressLog(logId)
      setActionError('')
    } catch (e) {
      console.error('Failed to delete progress entry:', e)
      setActionError('Failed to delete progress entry: ' + (e.message || 'Unknown error'))
    }
  }

  const filteredLog = canSelectMember && selectedMember
    ? progressLogs.filter(e => e.memberName === selectedMember)
    : progressLogs

  const latest = filteredLog[filteredLog.length - 1] || {}
  const first  = filteredLog[0] || {}

  // Chart labels — show last 6
  const chartData = filteredLog.slice(-6).map(e => ({
    ...e,
    week: new Date(e.date).toLocaleDateString('en-IN', { day:'numeric', month:'short' }),
  }))

  return (
    <div className="page-container">
      {/* ── Header ── */}
      <div className="page-header">
        <div>
          <h2>Progress Tracking</h2>
          <p>Physical and strength metrics over time</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {canSelectMember && activeMembers.length > 0 && (
            <select className="form-select" style={{ width: 200 }}
              value={selectedMember} onChange={e => setSelectedMember(e.target.value)}>
              {activeMembers.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
            </select>
          )}
          <button className="btn btn-primary" onClick={() => setLogOpen(true)}>
            + Log Entry
          </button>
        </div>
      </div>

      {actionError && (
        <div role="alert" style={{
          background: 'var(--red)15', border: '1px solid var(--red)30',
          borderRadius: 10, padding: '11px 16px', marginBottom: 16,
          color: 'var(--red)', fontSize: 13, fontWeight: 500, display: 'flex', gap: 8, alignItems: 'center',
        }}>
          <span aria-hidden="true">⚠</span> {actionError}
        </div>
      )}

      {/* ── Member info banner (admin/trainer) ── */}
      {canSelectMember && selectedMember && (
        <div style={{
          background: 'linear-gradient(135deg,rgba(232,66,10,0.1),rgba(0,200,180,0.06))',
          border: '1px solid rgba(232,66,10,0.2)', borderRadius: 'var(--radius)',
          padding: '14px 20px', marginBottom: 24,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="avatar av-orange" style={{ width: 40, height: 40, fontSize: 14 }}>
              {selectedMember.split(' ').map(w=>w[0]).join('')}
            </div>
            <div>
              <p style={{ fontWeight: 700, fontSize: 14 }}>{selectedMember}</p>
              <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {filteredLog.length} entries logged
              </p>
            </div>
          </div>
          <span className="badge badge-green">On Track</span>
        </div>
      )}

      {/* ── Member info for member role ── */}
      {isMember && userProfile && (
        <div style={{
          background: 'linear-gradient(135deg,rgba(232,66,10,0.1),rgba(0,200,180,0.06))',
          border: '1px solid rgba(232,66,10,0.2)', borderRadius: 'var(--radius)',
          padding: '14px 20px', marginBottom: 24,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="avatar av-orange" style={{ width: 40, height: 40, fontSize: 14 }}>
              {userProfile.name?.split(' ').map(w=>w[0]).join('') || 'U'}
            </div>
            <div>
              <p style={{ fontWeight: 700, fontSize: 14 }}>{userProfile.name}</p>
              <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {filteredLog.length} entries logged
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Metric Cards ── */}
      <div className="stats-grid" style={{ marginBottom: 24 }}>
        <MetricCard icon="⚖️" label="Current Weight" current={latest.weight} start={first.weight} unit="kg" lowerIsBetter color="var(--orange)" />
        <MetricCard icon="📉" label="Body Fat"       current={latest.bodyFat} start={first.bodyFat} unit="%" lowerIsBetter color="var(--teal)" />
        <MetricCard icon="💪" label="Muscle Mass"    current={latest.muscle}  start={first.muscle}  unit="kg" color="var(--green)" />
        <MetricCard icon="🏋️" label="Bench Press"   current={latest.bench}   start={first.bench}   unit="kg" color="var(--purple)" />
      </div>

      {/* ── Charts Section ── */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <p className="card-title" style={{ margin: 0 }}>Progress Charts</p>
          <div className="tabs" style={{ marginBottom: 0, width: 'auto' }}>
            <button className={`tab-btn ${chartTab==='body'?'active':''}`}     onClick={() => setChartTab('body')}>Body Metrics</button>
            <button className={`tab-btn ${chartTab==='strength'?'active':''}`} onClick={() => setChartTab('strength')}>Strength</button>
          </div>
        </div>

        {chartTab === 'body' && (
          <div className="grid-2">
            {/* Weight trend */}
            <div>
              <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 10 }}>⚖️ Weight (kg)</p>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={chartData} margin={{ top:5,right:10,bottom:0,left:-20 }}>
                  <defs>
                    <linearGradient id="wGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#e8420a" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#e8420a" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="week" tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false}/>
                  <YAxis domain={['dataMin - 1','dataMax + 1']} tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false}/>
                  <Tooltip content={<ChartTooltip />}/>
                  <Area type="monotone" dataKey="weight" name="Weight" stroke="#e8420a" fill="url(#wGrad)" strokeWidth={2} dot={{ r:4, fill:'#e8420a' }}/>
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Body fat trend */}
            <div>
              <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 10 }}>📉 Body Fat (%)</p>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={chartData} margin={{ top:5,right:10,bottom:0,left:-20 }}>
                  <defs>
                    <linearGradient id="bfGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#00c8b4" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#00c8b4" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="week" tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false}/>
                  <YAxis domain={['dataMin - 1','dataMax + 1']} tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false}/>
                  <Tooltip content={<ChartTooltip />}/>
                  <Area type="monotone" dataKey="bodyFat" name="Body Fat" stroke="#00c8b4" fill="url(#bfGrad)" strokeWidth={2} dot={{ r:4, fill:'#00c8b4' }}/>
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {chartTab === 'strength' && (
          <div>
            <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 10 }}>🏋️ Strength Progress (kg lifted)</p>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={chartData} margin={{ top:5,right:10,bottom:0,left:-20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="week" tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false}/>
                <YAxis tick={{ fill:'var(--text-muted)', fontSize:11 }} axisLine={false} tickLine={false}/>
                <Tooltip content={<ChartTooltip />}/>
                <Legend wrapperStyle={{ fontSize:12, color:'var(--text-muted)', paddingTop:8 }}/>
                <Line type="monotone" dataKey="bench"    name="Bench Press" stroke="#e8420a" strokeWidth={2} dot={{ r:4 }}/>
                <Line type="monotone" dataKey="squat"    name="Squat"       stroke="#00c8b4" strokeWidth={2} dot={{ r:4 }}/>
                <Line type="monotone" dataKey="deadlift" name="Deadlift"    stroke="#a855f7" strokeWidth={2} dot={{ r:4 }}/>
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* ── Current Strength Progress Bars ── */}
      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <p className="card-title">Strength Benchmarks</p>
          <ProgressRow label="Bench Press" value={latest.bench}    max={150} color="var(--orange)" unit="kg" />
          <ProgressRow label="Squat"       value={latest.squat}    max={200} color="var(--teal)" unit="kg" />
          <ProgressRow label="Deadlift"    value={latest.deadlift} max={250} color="var(--purple)" unit="kg" />
          <ProgressRow label="Cardio"      value={parseFloat(latest.cardio)||18} max={60} color="#22c55e" unit=" min" />
        </div>

        <div className="card">
          <p className="card-title">Body Composition</p>
          <ProgressRow label="Muscle Mass" value={latest.muscle}  max={80}  color="var(--green)" unit="kg" />
          <ProgressRow label="Body Fat"    value={latest.bodyFat} max={40}  color="var(--amber)" unit="%" />
          <ProgressRow label="BMI"         value={latest.bmi}     max={40}  color="var(--teal)" unit="" />
          <div style={{ marginTop: 16, padding: 12, background: 'var(--bg3)', borderRadius: 8 }}>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>BMI Classification</p>
            <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--amber)' }}>
              {latest.bmi < 18.5 ? 'Underweight' : latest.bmi < 25 ? 'Normal' : latest.bmi < 30 ? 'Overweight' : 'Obese'}
            </p>
          </div>
        </div>
      </div>

      {/* ── Progress Log Timeline ── */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <p className="card-title" style={{ margin: 0 }}>Entry Log ({filteredLog.length} records)</p>
          <button className="btn btn-sm btn-outline" onClick={() => setLogOpen(true)}>+ Add Entry</button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr>
                {[
                    ...(canSelectMember ? ['Member'] : []),
                    'Date','Weight','Body Fat','BMI','Muscle','Bench','Squat','Deadlift','Cardio',''
                  ].map(h => (
                  <th key={h} style={{ padding:'9px 14px', textAlign:'left', fontSize:10, textTransform:'uppercase', letterSpacing:'0.1em', color:'var(--text-muted)', borderBottom:'1px solid var(--border)', fontWeight:600, whiteSpace:'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...filteredLog].reverse().map((e, i) => (
                <tr key={e.id} style={{ background: i === 0 ? 'rgba(0,200,180,0.04)' : 'transparent' }}>
                  {canSelectMember && (
                    <td style={{ padding:'10px 14px', fontWeight:600, color:'var(--text)', whiteSpace:'nowrap' }}>
                      {e.memberName || '—'}
                    </td>
                  )}
                  <td style={{ padding:'10px 14px', fontWeight:600, color:'var(--teal)', whiteSpace:'nowrap' }}>
                    {new Date(e.date).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}
                    {i === 0 && <span className="badge badge-teal" style={{ marginLeft:6, fontSize:9 }}>Latest</span>}
                  </td>
                  <td style={{ padding:'10px 14px', fontWeight:600 }}>{e.weight} kg</td>
                  <td style={{ padding:'10px 14px', color:'var(--text-muted)' }}>{e.bodyFat}%</td>
                  <td style={{ padding:'10px 14px', color:'var(--text-muted)' }}>{e.bmi}</td>
                  <td style={{ padding:'10px 14px', color:'var(--green)', fontWeight:600 }}>{e.muscle} kg</td>
                  <td style={{ padding:'10px 14px', color:'var(--orange)', fontWeight:700 }}>{e.bench} kg</td>
                  <td style={{ padding:'10px 14px', color:'var(--teal)', fontWeight:700 }}>{e.squat} kg</td>
                  <td style={{ padding:'10px 14px', color:'var(--purple)', fontWeight:700 }}>{e.deadlift} kg</td>
                  <td style={{ padding:'10px 14px', color:'var(--text-muted)' }}>{e.cardio}</td>
                  {(isAdmin || isTrainer) && (
                    <td style={{ padding:'10px 14px', whiteSpace:'nowrap' }}>
                      <button className="btn btn-sm btn-ghost" style={{ marginRight:4 }} onClick={() => setEditEntry(e)}>✎</button>
                      <button className="btn btn-sm btn-ghost" style={{ color:'var(--red)' }} onClick={() => handleDelete(e.id)}>✕</button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {logOpen && <LogModal 
    onSave={addEntry} 
    onClose={() => setLogOpen(false)} 
    members={members}
    currentUser={currentUser}
  />}
      {editEntry && <LogModal 
    onSave={handleEdit} 
    onClose={() => setEditEntry(null)} 
    members={members}
    currentUser={currentUser}
    initialData={editEntry}
  />}
    </div>
  )
}