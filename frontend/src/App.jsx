import { useEffect, useState } from 'react'
import { api } from './api.js'

const DEMO_ACCOUNTS = [
  { name: 'Club Officer', role: 'Officer', email: 'officer@talumpaticlub.test', password: 'officer123' },
  { name: 'Alex Rivera', role: 'Member', email: 'member1@talumpaticlub.test', password: 'member123' },
  { name: 'Jamie Santos', role: 'Member', email: 'member2@talumpaticlub.test', password: 'member123' },
  { name: 'Taylor Cruz', role: 'Member', email: 'member3@talumpaticlub.test', password: 'member123' },
]

const today = () => {
  const date = new Date()
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return localDate.toISOString().slice(0, 10)
}

const blankMeeting = () => ({
  meeting_title: '', meeting_date: today(), start_time: '14:00', location: '', agenda: '',
})

const blankRole = () => ({ meeting_id: '', role_name: '' })
const blankProject = () => ({
  member_id: '', project_title: '', project_description: '', status: 'not_started', notes: '',
})

function formatDate(value) {
  if (!value) return 'Date not set'
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-PH', {
    month: 'short', day: 'numeric', year: 'numeric',
  })
}

function formatTime(value) {
  if (!value) return ''
  const [hours, minutes] = value.split(':')
  const date = new Date()
  date.setHours(Number(hours), Number(minutes), 0, 0)
  return date.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })
}

function readable(value) {
  return String(value || '').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function StatusPill({ status }) {
  return <span className={`status-pill status-${status}`}>{readable(status)}</span>
}

function EmptyState({ title, note }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">☁</span>
      <strong>{title}</strong>
      <p>{note}</p>
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')

  const [meetings, setMeetings] = useState([])
  const [assignments, setAssignments] = useState([])
  const [projects, setProjects] = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [loadingData, setLoadingData] = useState(false)

  const [meetingForm, setMeetingForm] = useState(blankMeeting())
  const [editingMeeting, setEditingMeeting] = useState(null)
  const [roleForm, setRoleForm] = useState(blankRole())
  const [editingRole, setEditingRole] = useState(null)
  const [projectForm, setProjectForm] = useState(blankProject())
  const [editingProject, setEditingProject] = useState(null)

  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    async function checkSession() {
      try {
        const result = await api.get('auth.php?action=me')
        setUser(result.user)
      } catch (err) {
        // A 401 simply means that nobody is logged in yet.
        if (!err.message.toLowerCase().includes('log in')) setError(err.message)
      } finally {
        setCheckingSession(false)
      }
    }
    checkSession()
  }, [])

  async function loadDashboard() {
    if (!user) return
    setLoadingData(true)
    setError('')
    try {
      const [meetingRows, assignmentRows, projectRows, memberRows] = await Promise.all([
        api.get('meetings.php'),
        api.get('role_assignments.php'),
        api.get('speech_projects.php'),
        user.role === 'officer'
          ? api.get('role_assignments.php?action=suggestions')
          : Promise.resolve([]),
      ])
      setMeetings(meetingRows)
      setAssignments(assignmentRows)
      setProjects(projectRows)
      setSuggestions(memberRows)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingData(false)
    }
  }

  useEffect(() => {
    if (user) loadDashboard()
  }, [user])

  useEffect(() => {
    if (meetings.length && !roleForm.meeting_id) {
      setRoleForm((current) => ({ ...current, meeting_id: String(meetings[0].id) }))
    }
  }, [meetings, roleForm.meeting_id])

  useEffect(() => {
    if (suggestions.length && !projectForm.member_id) {
      setProjectForm((current) => ({ ...current, member_id: String(suggestions[0].id) }))
    }
  }, [suggestions, projectForm.member_id])

  function showNotice(message) {
    setNotice(message)
    setError('')
  }

  async function handleLogin(event) {
    event.preventDefault()
    setLoggingIn(true)
    setError('')
    setNotice('')
    try {
      const result = await api.post('auth.php?action=login', { email, password })
      setUser(result.user)
      setActiveTab('overview')
      setPassword('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoggingIn(false)
    }
  }

  async function handleLogout() {
    try {
      await api.post('auth.php?action=logout', {})
      setUser(null)
      setMeetings([])
      setAssignments([])
      setProjects([])
      setSuggestions([])
      setActiveTab('overview')
      setNotice('')
      setError('')
      setEmail('')
      setPassword('')
    } catch (err) {
      setError(err.message)
    }
  }

  
async function saveMeeting(event) {
  event.preventDefault()

  // Prevent past meeting dates
  if (!meetingForm.meeting_date || meetingForm.meeting_date < today()) {
    setError('Past dates are not allowed. Please choose today or a future date.')
    return
  }

  setError('')

  try {
      const payload = {
        ...meetingForm,
        meeting_date: meetingForm.meeting_date,
        start_time: meetingForm.start_time.length === 5 ? `${meetingForm.start_time}:00` : meetingForm.start_time,
      }
      if (editingMeeting) {
        await api.put(`meetings.php?id=${editingMeeting}`, payload)
        showNotice('Meeting updated successfully.')
      } else {
        await api.post('meetings.php', payload)
        showNotice('New meeting added successfully.')
      }
      setMeetingForm(blankMeeting())
      setEditingMeeting(null)
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  function startEditMeeting(meeting) {
    setMeetingForm({
      meeting_title: meeting.meeting_title,
      meeting_date: meeting.meeting_date,
      start_time: meeting.start_time?.slice(0, 5) || '14:00',
      location: meeting.location,
      agenda: meeting.agenda || '',
    })
    setEditingMeeting(meeting.id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function deleteMeeting(id) {
    if (!window.confirm('Delete this meeting? You must remove its role assignments first.')) return
    try {
      await api.del(`meetings.php?id=${id}`)
      showNotice('Meeting deleted.')
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  async function saveRole(event) {
    event.preventDefault()
    try {
      const payload = { meeting_id: Number(roleForm.meeting_id), role_name: roleForm.role_name }
      if (editingRole) {
        await api.put(`role_assignments.php?id=${editingRole}`, { action: 'update', ...payload })
        showNotice('Open role updated.')
      } else {
        await api.post('role_assignments.php', payload)
        showNotice('New open role added.')
      }
      setRoleForm({ ...blankRole(), meeting_id: String(meetings[0]?.id || '') })
      setEditingRole(null)
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  function startEditRole(assignment) {
    setRoleForm({ meeting_id: String(assignment.meeting_id), role_name: assignment.role_name })
    setEditingRole(assignment.id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function roleAction(id, action) {
    try {
      await api.put(`role_assignments.php?id=${id}`, { action })
      const messages = {
        confirm: 'Member sign-up confirmed.',
        complete: 'Role marked as completed.',
        cancel: 'Role assignment cancelled.',
      }
      showNotice(messages[action] || 'Role assignment updated.')
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  async function signUpForRole(id) {
    try {
      await api.post('role_assignments.php', { assignment_id: id })
      showNotice('Your sign-up was sent to the club officer for approval.')
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  async function deleteRole(id) {
    if (!window.confirm('Permanently delete this role assignment?')) return
    try {
      await api.del(`role_assignments.php?id=${id}`)
      showNotice('Role assignment deleted.')
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  async function saveProject(event) {
    event.preventDefault()
    try {
      const payload = { ...projectForm, member_id: Number(projectForm.member_id) }
      if (editingProject) {
        await api.put(`speech_projects.php?id=${editingProject}`, payload)
        showNotice('Speech project updated.')
      } else {
        await api.post('speech_projects.php', payload)
        showNotice('Speech project added.')
      }
      setProjectForm({ ...blankProject(), member_id: String(suggestions[0]?.id || '') })
      setEditingProject(null)
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  function startEditProject(project) {
    setProjectForm({
      member_id: String(project.member_id),
      project_title: project.project_title,
      project_description: project.project_description || '',
      status: project.status,
      notes: project.notes || '',
    })
    setEditingProject(project.id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function deleteProject(id) {
    if (!window.confirm('Delete this speech project?')) return
    try {
      await api.del(`speech_projects.php?id=${id}`)
      showNotice('Speech project deleted.')
      await loadDashboard()
    } catch (err) {
      setError(err.message)
    }
  }

  if (checkingSession) {
    return <div className="screen-loading"><div className="loading-orb">TC</div><p>Opening TalumpatiClub...</p></div>
  }

  if (!user) {
    return (
      <main className="login-page">
        <div className="login-shell">
          <section className="login-intro">
            <div className="brand brand-light"><span className="brand-mark">TC</span><span>TalumpatiClub</span></div>
            <div className="intro-copy">
              <span className="eyebrow">SPEECH CLUB MEETINGS</span>
              <h1>Every voice deserves a chance to be heard.</h1>
              <p>Plan club meetings, share speaking roles fairly, and follow every member's speech journey in one place.</p>
              <div className="intro-stat-row">
                <div><strong>01</strong><span>Meetings</span></div>
                <div><strong>02</strong><span>Role rotation</span></div>
                <div><strong>03</strong><span>Speech progress</span></div>
              </div>
            </div>
            <div className="cloud-decoration cloud-one" />
            <div className="cloud-decoration cloud-two" />
            <div className="sun-decoration" />
          </section>

          <section className="login-side">
            <div className="login-card">
              <span className="eyebrow blue-eyebrow">WELCOME BACK</span>
              <h2>Log in to your account</h2>
              <p className="subtext">Enter your email and password to continue.</p>
              <form className="login-form" onSubmit={handleLogin}>
                <label htmlFor="login-email">Email address</label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
                <label htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                {error && <div className="alert alert-error">{error}</div>}
                <button className="primary-button login-button" type="submit" disabled={loggingIn}>
                  {loggingIn ? 'Logging in...' : 'Log In'} <span>→</span>
                </button>
              </form>
            </div>

            <div className="demo-accounts">
              <div className="demo-heading">
                <div><span className="eyebrow">LOCAL TEST ACCOUNTS</span><h3>Demo accounts</h3></div>
                <span className="demo-count">{DEMO_ACCOUNTS.length} accounts</span>
              </div>
              <p className="demo-note">Choose an account below to fill in the login form.</p>
              <div className="account-list">
                {DEMO_ACCOUNTS.map((account) => (
                  <div className="account-row" key={account.email}>
                    <div className="account-avatar">{account.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</div>
                    <div className="account-info">
                      <strong>{account.name}</strong>
                      <span>{account.email}</span>
                      <small>Password: {account.password}</small>
                    </div>
                    <span className={`role-label ${account.role === 'Officer' ? 'role-officer' : ''}`}>{account.role}</span>
                    <button
                      type="button"
                      className="use-account"
                      onClick={() => { setEmail(account.email); setPassword(account.password); setError('') }}
                    >Use</button>
                  </div>
                ))}
              </div>
              <p className="security-note">Demo credentials are for local testing only. Do not display real user passwords on a public website.</p>
            </div>
            <footer className="login-footer">© {new Date().getFullYear()} TalumpatiClub · Speak, support, grow.</footer>
          </section>
        </div>
      </main>
    )
  }

  const isOfficer = user.role === 'officer'
  const openRoles = assignments.filter((item) => item.status === 'open').length
  const pendingRoles = assignments.filter((item) => item.status === 'pending').length
  const completedProjects = projects.filter((item) => item.status === 'completed').length

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">TC</span><span>TalumpatiClub</span></div>
        <div className="topbar-right">
          <span className="topbar-caption">Speech Club Management</span>
          <div className="user-chip"><span className="user-avatar">{user.full_name?.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span><span><strong>{user.full_name}</strong><small>{readable(user.role)}</small></span></div>
          <button type="button" className="logout-button" onClick={handleLogout}>Log out <span>↗</span></button>
        </div>
      </header>

      <div className="dashboard-layout">
        <aside className="sidebar">
          <div className="sidebar-label">WORKSPACE</div>
          <nav className="side-nav" aria-label="Main navigation">
            <button className={activeTab === 'overview' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveTab('overview')}><span>⌂</span> Overview</button>
            <button className={activeTab === 'meetings' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveTab('meetings')}><span>▦</span> Meetings</button>
            <button className={activeTab === 'roles' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveTab('roles')}><span>◷</span> Role assignments{pendingRoles > 0 && <i>{pendingRoles}</i>}</button>
            <button className={activeTab === 'projects' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveTab('projects')}><span>✦</span> Speech projects</button>
          </nav>
          <div className="sidebar-bottom">
            <div className="sidebar-help-icon">☁</div>
            <strong>Find your voice.</strong>
            <p>Practice, take a role, and help others grow.</p>
            <span className="sidebar-wave">〰 〰 〰</span>
          </div>
          <div className="sidebar-version">TALUMPATICLUB · IT304</div>
        </aside>

        <main className="main-content">
          <div className="page-heading">
            <div>
              <span className="eyebrow blue-eyebrow">{isOfficer ? 'OFFICER WORKSPACE' : 'MEMBER WORKSPACE'}</span>
              <h1>{activeTab === 'overview' ? `Good day, ${user.full_name.split(' ')[0]}!` : ({ meetings: 'Meetings', roles: 'Role assignments', projects: 'Speech projects' }[activeTab])}</h1>
              <p>{activeTab === 'overview' ? 'Here is what is happening in your speech club.' : 'Manage and keep track of your club activities.'}</p>
            </div>
            <div className="date-chip"><span>☼</span>{new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</div>
          </div>

          {error && <div className="alert alert-error dashboard-alert">{error}<button type="button" onClick={() => setError('')}>×</button></div>}
          {notice && <div className="alert alert-success dashboard-alert">✓ {notice}<button type="button" onClick={() => setNotice('')}>×</button></div>}

          {loadingData && <div className="loading-line"><span /> Updating your workspace...</div>}

          {activeTab === 'overview' && (
            <>
              <section className="welcome-banner">
                <div><span className="eyebrow">YOUR CLUB AT A GLANCE</span><h2>Make every meeting count.</h2><p>Keep meetings organized and make space for every member to speak.</p></div>
                <div className="banner-art"><div className="banner-sun" /><div className="banner-cloud">☁</div><div className="banner-note">“</div></div>
              </section>

              <section className="stats-grid">
                <div className="stat-card"><span className="stat-icon icon-blue">▦</span><div><small>Total meetings</small><strong>{meetings.length}</strong><span className="stat-caption">Club schedule</span></div></div>
                <div className="stat-card"><span className="stat-icon icon-amber">◷</span><div><small>Open roles</small><strong>{openRoles}</strong><span className="stat-caption">Ready for sign-up</span></div></div>
                <div className="stat-card"><span className="stat-icon icon-red">⌛</span><div><small>Pending sign-ups</small><strong>{pendingRoles}</strong><span className="stat-caption">Waiting for approval</span></div></div>
                <div className="stat-card"><span className="stat-icon icon-cloud">✦</span><div><small>Projects completed</small><strong>{completedProjects}</strong><span className="stat-caption">Speech milestones</span></div></div>
              </section>

              <div className="content-grid overview-grid">
                <section className="panel upcoming-panel">
                  <div className="panel-heading"><div><h2>Upcoming meetings</h2><p>What's next on the club calendar?</p></div><button className="text-button" onClick={() => setActiveTab('meetings')}>View all →</button></div>
                  {meetings.length ? meetings.slice(0, 4).map((meeting) => (
                    <div className="meeting-row" key={meeting.id}><div className="meeting-date-box"><strong>{new Date(`${meeting.meeting_date}T00:00:00`).getDate()}</strong><span>{new Date(`${meeting.meeting_date}T00:00:00`).toLocaleDateString('en-PH', { month: 'short' })}</span></div><div className="meeting-info"><strong>{meeting.meeting_title}</strong><span>{formatTime(meeting.start_time)} · {meeting.location}</span></div><span className="meeting-arrow">↗</span></div>
                  )) : <EmptyState title="No meetings yet" note="New club meetings will appear here." />}
                </section>

                <section className="panel role-summary-panel">
                  <div className="panel-heading"><div><h2>Role assignments</h2><p>Help everyone get a chance.</p></div><button className="text-button" onClick={() => setActiveTab('roles')}>View all →</button></div>
                  <div className="mini-status"><div><span className="mini-dot dot-open" />Open roles<strong>{openRoles}</strong></div><div><span className="mini-dot dot-pending" />For approval<strong>{pendingRoles}</strong></div></div>
                  {assignments.slice(0, 3).map((assignment) => <div className="compact-role" key={assignment.id}><div><strong>{assignment.role_name}</strong><span>{assignment.meeting_title}</span></div><StatusPill status={assignment.status} /></div>)}
                  {!assignments.length && <p className="muted-text">No role assignments to show.</p>}
                </section>
              </div>

              {isOfficer && <section className="panel suggestion-panel"><div className="panel-heading"><div><h2>Fair role rotation</h2><p>Members with fewer recent speaking roles are suggested first.</p></div><span className="suggestion-mark">✧</span></div><div className="suggestion-list">{suggestions.slice(0, 4).map((member, index) => <div className="suggestion-person" key={member.id}><span className="suggestion-number">{String(index + 1).padStart(2, '0')}</span><div><strong>{member.full_name}</strong><span>{Number(member.recent_roles || 0)} recent roles · {member.last_role_at ? `Last role ${formatDate(member.last_role_at.slice(0, 10))}` : 'No previous role recorded'}</span></div><span className="suggestion-badge">Suggested</span></div>)}</div></section>}
            </>
          )}

          {activeTab === 'meetings' && (
            <>
              {isOfficer && <section className="panel form-panel"><div className="panel-heading"><div><h2>{editingMeeting ? 'Edit meeting' : 'Create a meeting'}</h2><p>{editingMeeting ? 'Update the meeting details below.' : 'Add a new activity to your club calendar.'}</p></div><span className="form-symbol">＋</span></div><form onSubmit={saveMeeting} className="data-form"><div className="form-grid"><div className="field full-field"><label>Meeting title</label><input value={meetingForm.meeting_title} onChange={(e) => setMeetingForm({ ...meetingForm, meeting_title: e.target.value })} placeholder="e.g. Weekly Speech Practice" required maxLength={180} /></div><div className="field"><label>Date</label><input type="date"min={today()}value={meetingForm.meeting_date}onChange={(e) => setMeetingForm({...meetingForm,meeting_date: e.target.value})}required/></div><div className="field"><label>Start time</label><input type="time" value={meetingForm.start_time} onChange={(e) => setMeetingForm({ ...meetingForm, start_time: e.target.value })} required /></div><div className="field full-field"><label>Location</label><input value={meetingForm.location} onChange={(e) => setMeetingForm({ ...meetingForm, location: e.target.value })} placeholder="e.g. Club Room" required maxLength={150} /></div><div className="field full-field"><label>Agenda <span>(optional)</span></label><textarea rows="2" value={meetingForm.agenda} onChange={(e) => setMeetingForm({ ...meetingForm, agenda: e.target.value })} placeholder="What will members discuss or practice?" /></div></div><div className="form-actions"><button type="submit" className="primary-button">{editingMeeting ? 'Save changes' : 'Add meeting'} <span>→</span></button>{editingMeeting && <button type="button" className="secondary-button" onClick={() => { setEditingMeeting(null); setMeetingForm(blankMeeting()) }}>Cancel</button>}</div></form></section>}
              <section className="panel"><div className="panel-heading"><div><h2>Club meetings</h2><p>All scheduled speech club activities.</p></div><span className="count-label">{meetings.length} total</span></div>{meetings.length ? <div className="table-wrap"><table><thead><tr><th>Meeting</th><th>Date & time</th><th>Location</th>{isOfficer && <th>Actions</th>}</tr></thead><tbody>{meetings.map((meeting) => <tr key={meeting.id}><td><strong>{meeting.meeting_title}</strong><small>{meeting.agenda || 'No agenda added'}</small></td><td>{formatDate(meeting.meeting_date)}<small>{formatTime(meeting.start_time)}</small></td><td>{meeting.location}</td>{isOfficer && <td><div className="table-actions"><button className="small-button" onClick={() => startEditMeeting(meeting)}>Edit</button><button className="small-button delete-button" onClick={() => deleteMeeting(meeting.id)}>Delete</button></div></td>}</tr>)}</tbody></table></div> : <EmptyState title="No meetings scheduled" note={isOfficer ? 'Use the form above to create the first meeting.' : 'Check again later for the next club activity.'} />}</section>
            </>
          )}

          {activeTab === 'roles' && (
            <>
              {isOfficer && <section className="panel form-panel"><div className="panel-heading"><div><h2>{editingRole ? 'Edit open role' : 'Create an open role'}</h2><p>Add a speaking or support role to a meeting.</p></div><span className="form-symbol">＋</span></div><form onSubmit={saveRole} className="data-form"><div className="form-grid"><div className="field"><label>Meeting</label><select value={roleForm.meeting_id} onChange={(e) => setRoleForm({ ...roleForm, meeting_id: e.target.value })} required><option value="">Choose a meeting</option>{meetings.map((meeting) => <option key={meeting.id} value={meeting.id}>{meeting.meeting_title}</option>)}</select></div><div className="field"><label>Role name</label><input value={roleForm.role_name} onChange={(e) => setRoleForm({ ...roleForm, role_name: e.target.value })} placeholder="e.g. Speaker, Evaluator, Timer" required maxLength={80} /></div></div><div className="form-actions"><button type="submit" className="primary-button" disabled={!meetings.length}>{editingRole ? 'Save role' : 'Add open role'} <span>→</span></button>{editingRole && <button type="button" className="secondary-button" onClick={() => { setEditingRole(null); setRoleForm({ ...blankRole(), meeting_id: String(meetings[0]?.id || '') }) }}>Cancel</button>}</div></form></section>}
              <section className="panel"><div className="panel-heading"><div><h2>{isOfficer ? 'All role assignments' : 'Available roles & my sign-ups'}</h2><p>{isOfficer ? 'Review sign-ups and manage meeting roles.' : 'Sign up for an open role or check your current status.'}</p></div><span className="count-label">{assignments.length} roles</span></div>{assignments.length ? <div className="assignment-list">{assignments.map((assignment) => <article className="assignment-card" key={assignment.id}><div className="assignment-icon">♧</div><div className="assignment-main"><strong>{assignment.role_name}</strong><span>{assignment.meeting_title}</span><small>{formatDate(assignment.meeting_date)} · {formatTime(assignment.start_time)}{assignment.member_name ? ` · ${assignment.member_name}` : ' · No member yet'}</small></div><StatusPill status={assignment.status} /><div className="assignment-actions">{isOfficer ? <>{assignment.status === 'pending' && <button className="small-button confirm-button" onClick={() => roleAction(assignment.id, 'confirm')}>Confirm</button>}{assignment.status === 'confirmed' && <button className="small-button confirm-button" onClick={() => roleAction(assignment.id, 'complete')}>Complete</button>}{assignment.status === 'open' && <button className="small-button" onClick={() => startEditRole(assignment)}>Edit</button>}{['open', 'pending', 'confirmed'].includes(assignment.status) && <button className="small-button" onClick={() => roleAction(assignment.id, 'cancel')}>Cancel</button>}<button className="small-button delete-button" onClick={() => deleteRole(assignment.id)}>Delete</button></> : assignment.status === 'open' ? <button className="primary-button compact-primary" onClick={() => signUpForRole(assignment.id)}>Sign up <span>→</span></button> : <span className="member-status-note">{assignment.member_id === user.id ? 'Your sign-up' : 'Not available'}</span>}</div></article>)}</div> : <EmptyState title="No role assignments yet" note={isOfficer ? 'Create an open role so members can sign up.' : 'There are no available roles at the moment.'} />}</section>
              {isOfficer && <section className="panel suggestion-panel"><div className="panel-heading"><div><h2>Suggested members</h2><p>Use this list to help rotate roles fairly.</p></div><span className="suggestion-mark">✧</span></div><div className="suggestion-list">{suggestions.map((member, index) => <div className="suggestion-person" key={member.id}><span className="suggestion-number">{String(index + 1).padStart(2, '0')}</span><div><strong>{member.full_name}</strong><span>{Number(member.recent_roles || 0)} recent roles · {member.last_role_at ? `Last role ${formatDate(member.last_role_at.slice(0, 10))}` : 'No previous role recorded'}</span></div><span className="suggestion-badge">Suggested</span></div>)}</div></section>}
            </>
          )}

          {activeTab === 'projects' && (
            <>
              {isOfficer && <section className="panel form-panel"><div className="panel-heading"><div><h2>{editingProject ? 'Edit speech project' : 'Add a speech project'}</h2><p>Assign a speech project and track the member's progress.</p></div><span className="form-symbol">＋</span></div><form onSubmit={saveProject} className="data-form"><div className="form-grid"><div className="field"><label>Member</label><select value={projectForm.member_id} onChange={(e) => setProjectForm({ ...projectForm, member_id: e.target.value })} required><option value="">Choose a member</option>{suggestions.map((member) => <option key={member.id} value={member.id}>{member.full_name}</option>)}</select></div><div className="field"><label>Project status</label><select value={projectForm.status} onChange={(e) => setProjectForm({ ...projectForm, status: e.target.value })}><option value="not_started">Not started</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></div><div className="field full-field"><label>Project title</label><input value={projectForm.project_title} onChange={(e) => setProjectForm({ ...projectForm, project_title: e.target.value })} placeholder="e.g. Informative Speech" required maxLength={180} /></div><div className="field full-field"><label>Description <span>(optional)</span></label><textarea rows="2" value={projectForm.project_description} onChange={(e) => setProjectForm({ ...projectForm, project_description: e.target.value })} placeholder="What should the member prepare?" /></div><div className="field full-field"><label>Notes <span>(optional)</span></label><textarea rows="2" value={projectForm.notes} onChange={(e) => setProjectForm({ ...projectForm, notes: e.target.value })} placeholder="Add feedback or progress notes." /></div></div><div className="form-actions"><button type="submit" className="primary-button" disabled={!suggestions.length}>{editingProject ? 'Save changes' : 'Add project'} <span>→</span></button>{editingProject && <button type="button" className="secondary-button" onClick={() => { setEditingProject(null); setProjectForm({ ...blankProject(), member_id: String(suggestions[0]?.id || '') }) }}>Cancel</button>}</div>{!suggestions.length && <p className="form-hint">No member accounts were returned by the API.</p>}</form></section>}
              <section className="panel"><div className="panel-heading"><div><h2>{isOfficer ? 'All speech projects' : 'My speech progress'}</h2><p>{isOfficer ? 'Track every member’s speaking journey.' : 'Your assigned speeches and current progress.'}</p></div><span className="count-label">{projects.length} projects</span></div>{projects.length ? <div className="project-grid">{projects.map((project) => <article className="project-card" key={project.id}><div className="project-card-top"><span className="project-icon">✦</span><StatusPill status={project.status} /></div><h3>{project.project_title}</h3>{isOfficer && <p className="project-member">{project.member_name}</p>}<p className="project-description">{project.project_description || 'No description added.'}</p>{project.notes && <div className="project-notes"><strong>Notes</strong><span>{project.notes}</span></div>}{project.completed_at && <small className="completed-date">Completed {formatDate(project.completed_at.slice(0, 10))}</small>}{isOfficer && <div className="project-actions"><button className="small-button" onClick={() => startEditProject(project)}>Edit</button><button className="small-button delete-button" onClick={() => deleteProject(project.id)}>Delete</button></div>}</article>)}</div> : <EmptyState title="No speech projects yet" note={isOfficer ? 'Add a project above to start tracking member progress.' : 'Your officer has not assigned a speech project yet.'} />}</section>
            </>
          )}
          <footer className="dashboard-footer">TalumpatiClub · Helping every member find their voice.</footer>
        </main>
      </div>
    </div>
  )
}
