/* ============================
   مدرسة المنار - Core Application
   ============================ */

const App = {

  session: null,

  // Initialize the app
  async init() {
    // Initialize database
    try {
      await DB.init();
    } catch (e) {
      console.error('Failed to initialize database:', e);
      document.getElementById('loginScreen').innerHTML = '<div style="text-align:center;padding:48px;color:red;">فشل تهيئة قاعدة البيانات. يرجى تحديث الصفحة.</div>';
      return;
    }

    // Check for existing session
    const savedSession = localStorage.getItem('almanar_session');
    if (savedSession) {
      try {
        this.session = JSON.parse(savedSession);
        this.showApp();
        this.handleRoute();
        Notifications.updateBadge();
        Notifications.startPolling();
      } catch (e) {
        localStorage.removeItem('almanar_session');
      }
    }

    // Handle hash changes
    window.addEventListener('hashchange', () => this.handleRoute());

    // Handle login form enter key
    document.getElementById('loginPassword').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.login();
    });
  },

  // ========== AUTHENTICATION ==========
  async login() {
    const role = document.getElementById('loginRole').value;
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value.trim();
    const errorEl = document.getElementById('loginError');

    if (!role || !username || !password) {
      errorEl.textContent = 'يرجى إدخال جميع البيانات المطلوبة';
      errorEl.style.display = 'block';
      return;
    }

    const users = await DB.getAll('users');
    const user = users.find(u => u.username === username && u.password === password && u.role === role);

    if (!user) {
      errorEl.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة، أو نوع الحساب غير متطابق';
      errorEl.style.display = 'block';
      return;
    }

    this.session = {
      userId: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      phone: user.phone,
      email: user.email
    };

    // Save session
    localStorage.setItem('almanar_session', JSON.stringify(this.session));
    errorEl.style.display = 'none';

    this.showApp();
    window.location.hash = '#dashboard';
    Notifications.updateBadge();
    Notifications.startPolling();
  },

  // Toggle between login and signup forms
  toggleAuthForm() {
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    const toggleText = document.getElementById('authToggleText');
    const toggleLink = document.getElementById('authToggleLink');
    const loginError = document.getElementById('loginError');
    const signupError = document.getElementById('signupError');

    if (signupForm.style.display === 'none') {
      loginForm.style.display = 'none';
      signupForm.style.display = 'block';
      toggleText.textContent = 'لديك حساب بالفعل؟';
      toggleLink.textContent = 'تسجيل الدخول';
      loginError.style.display = 'none';
    } else {
      loginForm.style.display = 'block';
      signupForm.style.display = 'none';
      toggleText.textContent = 'ليس لديك حساب؟';
      toggleLink.textContent = 'إنشاء حساب جديد';
      signupError.style.display = 'none';
    }
  },

  // Register new account (default role: student)
  async signup() {
    const fullName = document.getElementById('signupFullName').value.trim();
    const username = document.getElementById('signupUsername').value.trim();
    const password = document.getElementById('signupPassword').value.trim();
    const phone = document.getElementById('signupPhone').value.trim();
    const errorEl = document.getElementById('signupError');

    if (!fullName || !username || !password) {
      errorEl.textContent = 'يرجى إدخال جميع البيانات المطلوبة';
      errorEl.style.display = 'block';
      return;
    }

    if (password.length < 6) {
      errorEl.textContent = 'كلمة المرور يجب أن تكون 6 أحرف على الأقل';
      errorEl.style.display = 'block';
      return;
    }

    // Check if username already exists
    const users = await DB.getAll('users');
    if (users.find(u => u.username === username)) {
      errorEl.textContent = 'اسم المستخدم موجود بالفعل، اختر اسماً آخر';
      errorEl.style.display = 'block';
      return;
    }

    // Create new user with student role (default)
    const newUser = {
      id: Utils.generateId(),
      username,
      password,
      role: 'student',
      fullName,
      phone,
      email: ''
    };

    await DB.add('users', newUser);

    // Auto-login the new user
    this.session = {
      userId: newUser.id,
      username: newUser.username,
      fullName: newUser.fullName,
      role: newUser.role,
      phone: newUser.phone,
      email: newUser.email
    };

    localStorage.setItem('almanar_session', JSON.stringify(this.session));
    errorEl.style.display = 'none';

    Utils.showToast('تم إنشاء الحساب بنجاح! مرحباً ' + fullName, 'success');
    this.showApp();
    window.location.hash = '#dashboard';
    Notifications.updateBadge();
    Notifications.startPolling();
  },

  logout() {
    localStorage.removeItem('almanar_session');
    this.session = null;

    document.getElementById('mainApp').style.display = 'none';
    document.getElementById('loginScreen').style.display = 'flex';
    document.getElementById('loginForm').reset();
    document.getElementById('signupForm').reset();
    document.getElementById('loginForm').style.display = 'block';
    document.getElementById('signupForm').style.display = 'none';
    document.getElementById('authToggleText').textContent = 'ليس لديك حساب؟';
    document.getElementById('authToggleLink').textContent = 'إنشاء حساب جديد';
    document.getElementById('loginError').style.display = 'none';
    document.getElementById('signupError').style.display = 'none';
    window.location.hash = '';
  },

  showApp() {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('mainApp').style.display = 'flex';
    this.renderSidebar();
  },

  // ========== ROUTING ==========
  handleRoute() {
    const hash = window.location.hash.replace('#', '') || 'dashboard';
    if (!this.session) return;

    const role = this.session.role;

    // Route mapping with role permissions
    const routes = {
      dashboard: { all: true, handler: () => Dashboard.render() },
      students: { admin: true, teacher: true, parent: true, handler: () => Students.renderList() },
      classes: { admin: true, handler: () => Students.renderClasses() },
      teachers: { admin: true, handler: () => Teachers.renderList() },
      subjects: { all: true, handler: () => Teachers.renderSubjects() },
      schedules: { all: true, handler: () => Teachers.renderSchedule() },
      attendance: { admin: true, teacher: true, handler: () => Attendance.renderEntry() },
      attendance_reports: { all: true, handler: () => Attendance.renderReports() },
      grades: { admin: true, teacher: true, handler: () => Grades.renderEntry() },
      grade_reports: { all: true, handler: () => Grades.renderReports() },
      payments: { all: true, handler: () => Payments.renderPayments() },
      fee_structure: { admin: true, handler: () => Payments.renderFeeStructure() },
      financial_reports: { admin: true, handler: () => Payments.renderReports() },
      users: { admin: true, handler: () => this.renderUsers() },
      notifications: { all: true, handler: () => Notifications.renderPage() },
      settings: { admin: true, handler: () => this.renderSettings() }
    };

    const route = routes[hash];
    if (!route) {
      window.location.hash = '#dashboard';
      return;
    }

    // Check permission
    if (!route.all && !route[role]) {
      Utils.showToast('ليس لديك صلاحية للوصول إلى هذه الصفحة', 'error');
      window.location.hash = '#dashboard';
      return;
    }

    // Update active sidebar link
    document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.remove('active'));
    const activeLink = document.querySelector('.sidebar-nav a[href="#' + hash + '"]');
    if (activeLink) activeLink.classList.add('active');

    // Execute route handler
    route.handler();
  },

  navigate(page) {
    window.location.hash = '#' + page;
  },

  // ========== SIDEBAR ==========
  renderSidebar() {
    if (!this.session) return;
    const role = this.session.role;
    const user = this.session;

    // Build menu items based on role
    const menuItems = [];

    // Dashboard - everyone
    menuItems.push({ id: 'dashboard', label: 'لوحة التحكم', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>', roles: ['admin','teacher','student','parent','supervisor'] });

    // User management (admin only)
    if (role === 'admin') {
      menuItems.push({ id: 'users', label: 'إدارة المستخدمين', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>', roles: ['admin'] });
    }

    // Students section
    if (['admin','teacher'].includes(role)) {
      menuItems.push({ id: 'students', label: 'إدارة الطلاب', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>', roles: ['admin','teacher'] });
    }
    if (role === 'admin') {
      menuItems.push({ id: 'classes', label: 'إدارة الفصول', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 1.1 2.7 2 6 2s6-0.9 6-2v-5"/></svg>', roles: ['admin'] });
    }

    // Teachers section
    if (role === 'admin') {
      menuItems.push({ id: 'teachers', label: 'إدارة المدرسين', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>', roles: ['admin'] });
    }

    // Subjects
    menuItems.push({ id: 'subjects', label: 'المواد الدراسية', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>', roles: ['admin','teacher','student','parent','supervisor'] });

    // Schedule
    menuItems.push({ id: 'schedules', label: 'الجدول الدراسي', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>', roles: ['admin','teacher','student','parent','supervisor'] });

    // Attendance
    if (['admin','teacher'].includes(role)) {
      menuItems.push({ id: 'attendance', label: 'تسجيل الحضور', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>', roles: ['admin','teacher'] });
    }
    menuItems.push({ id: 'attendance_reports', label: 'تقارير الحضور', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>', roles: ['admin','teacher','student','parent','supervisor'] });

    // Grades
    if (['admin','teacher'].includes(role)) {
      menuItems.push({ id: 'grades', label: 'إدخال الدرجات', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>', roles: ['admin','teacher'] });
    }
    menuItems.push({ id: 'grade_reports', label: 'كشف الدرجات', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>', roles: ['admin','teacher','student','parent','supervisor'] });

    // Payments
    menuItems.push({ id: 'payments', label: 'المدفوعات', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>', roles: ['admin','teacher','student','parent','supervisor'] });
    if (role === 'admin') {
      menuItems.push({ id: 'fee_structure', label: 'هيكل الرسوم', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1v22"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>', roles: ['admin'] });
      menuItems.push({ id: 'financial_reports', label: 'تقارير مالية', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>', roles: ['admin'] });
    }

    // Settings (admin only)
    if (role === 'admin') {
      menuItems.push({ id: 'settings', label: 'الإعدادات', icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>', roles: ['admin'] });
    }

    // Render menu
    const nav = document.getElementById('sidebarNav');
    nav.innerHTML = menuItems.map(item =>
      '<a href="#' + item.id + '">' + item.icon + '<span>' + item.label + '</span></a>'
    ).join('');

    // Render user info in sidebar
    const userEl = document.getElementById('sidebarUser');
    if (userEl) {
      userEl.innerHTML = `
        <div class="user-avatar">${user.fullName.charAt(0)}</div>
        <div class="user-info">
          <div class="user-name">${Utils.escapeHTML(user.fullName)}</div>
          <div class="user-role">${Utils.getRoleLabel(user.role)}</div>
        </div>
      `;
    }
  },

  // ========== USER MANAGEMENT (Admin) ==========
  async renderUsers() {
    const users = await DB.getAll('users');
    const parents = await DB.getAll('parents');
    const teachers = await DB.getAll('teachers');
    const students = await DB.getAll('students');

    let html = '<div class="card"><div class="card-header"><h3>إدارة المستخدمين</h3></div><div class="card-body">';
    html += '<p class="help-text" style="margin-bottom:16px;">يمكن للمدير تغيير دور أي مستخدم. الحسابات الجديدة تنشأ تلقائياً كـ "طالب".</p>';
    html += '<div class="table-container"><table><thead><tr><th>#</th><th>الاسم الكامل</th><th>اسم المستخدم</th><th>الدور الحالي</th><th>الهاتف</th><th>تغيير الدور</th></tr></thead><tbody>';

    users.forEach((u, i) => {
      const isSelf = u.id === this.session.userId;
      const roleBadge = '<span class="badge badge-' + this._roleBadgeClass(u.role) + '">' + Utils.getRoleLabel(u.role) + '</span>';

      html += '<tr><td>' + (i + 1) + '</td><td>' + Utils.escapeHTML(u.fullName) + (isSelf ? ' <small style="color:var(--text-light);">(أنت)</small>' : '') + '</td>';
      html += '<td>' + Utils.escapeHTML(u.username) + '</td><td>' + roleBadge + '</td>';
      html += '<td>' + (u.phone || '-') + '</td>';
      html += '<td>';
      if (isSelf) {
        html += '<span style="color:var(--text-light);font-size:0.8rem;">لا يمكن تغيير دورك</span>';
      } else {
        html += '<select onchange="App.changeUserRole(\'' + u.id + '\', this.value)" style="padding:4px 8px;border-radius:6px;border:1px solid var(--border-color);font-family:Tajawal;">';
        html += '<option value="">اختر الدور...</option>';
        html += '<option value="admin"' + (u.role === 'admin' ? ' selected' : '') + '>مدير</option>';
        html += '<option value="teacher"' + (u.role === 'teacher' ? ' selected' : '') + '>مدرس</option>';
        html += '<option value="supervisor"' + (u.role === 'supervisor' ? ' selected' : '') + '>مشرف</option>';
        html += '<option value="parent"' + (u.role === 'parent' ? ' selected' : '') + '>ولي أمر</option>';
        html += '<option value="student"' + (u.role === 'student' ? ' selected' : '') + '>طالب</option>';
        html += '</select>';
      }
      html += '</td></tr>';
    });

    html += '</tbody></table></div></div></div>';

    document.getElementById('contentArea').innerHTML = html;
    this.setPageTitle('إدارة المستخدمين');
  },

  async changeUserRole(userId, newRole) {
    if (!newRole) return;
    if (!Utils.confirmDialog('هل أنت متأكد من تغيير دور هذا المستخدم إلى "' + Utils.getRoleLabel(newRole) + '"؟')) {
      this.renderUsers();
      return;
    }

    const user = await DB.get('users', userId);
    if (!user) return;

    user.role = newRole;
    await DB.put('users', user);

    // Also update linked parent/teacher record if needed
    if (newRole === 'parent') {
      const existingParent = (await DB.getAll('parents')).find(p => p.userId === userId);
      if (!existingParent) {
        await DB.add('parents', { id: Utils.generateId(), userId, students: [], phone: user.phone || '', address: '', relation: 'ولي أمر' });
      }
    }
    if (newRole === 'teacher' || newRole === 'supervisor') {
      const existingTeacher = (await DB.getAll('teachers')).find(t => t.userId === userId);
      if (!existingTeacher) {
        await DB.add('teachers', { id: Utils.generateId(), userId, specialization: '', subjects: [], phone: user.phone || '', address: '', hireDate: Utils.todayISO() });
      }
    }

    Utils.showToast('تم تغيير دور المستخدم بنجاح', 'success');
    this.renderUsers();
  },

  _roleBadgeClass(role) {
    const map = { admin: 'danger', teacher: 'info', supervisor: 'warning', parent: 'success', student: 'default' };
    return map[role] || 'default';
  },

  // ========== HELPERS ==========
  setPageTitle(title) {
    document.getElementById('pageTitle').textContent = title;
  },

  toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
  },

  openModal(content) {
    document.getElementById('modalContent').innerHTML = content;
    document.getElementById('modalOverlay').style.display = 'flex';
  },

  closeModal(event) {
    if (event && event.target !== document.getElementById('modalOverlay')) return;
    document.getElementById('modalOverlay').style.display = 'none';
    document.getElementById('modalContent').innerHTML = '';
  },

  // ========== SETTINGS PAGE ==========
  async renderSettings() {
    const settings = await DB.getAll('settings');
    const schoolName = settings.find(s => s.key === 'schoolName')?.value || '';
    const academicYear = settings.find(s => s.key === 'academicYear')?.value || '';
    const currentTerm = settings.find(s => s.key === 'currentTerm')?.value || '1';
    const absenceThreshold = settings.find(s => s.key === 'absenceThreshold')?.value || '15';

    let html = '<div class="card"><div class="card-header"><h3>إعدادات النظام</h3></div><div class="card-body">';
    html += '<div class="form-group"><label>اسم المدرسة</label><input type="text" id="setSchoolName" value="' + Utils.escapeHTML(schoolName) + '"></div>';
    html += '<div class="form-row">';
    html += '<div class="form-group"><label>العام الدراسي</label><input type="text" id="setAcademicYear" value="' + academicYear + '"></div>';
    html += '<div class="form-group"><label>الفصل الدراسي الحالي</label><select id="setTerm"><option value="1"' + (currentTerm === '1' ? ' selected' : '') + '>الفصل الأول</option><option value="2"' + (currentTerm === '2' ? ' selected' : '') + '>الفصل الثاني</option></select></div>';
    html += '</div>';
    html += '<div class="form-group"><label>نسبة الغياب المسموح بها (%)</label><input type="number" id="setAbsenceThreshold" value="' + absenceThreshold + '" min="1" max="50"></div>';
    html += '<button class="btn btn-primary" onclick="App.saveSettings()">حفظ الإعدادات</button>';
    html += '</div></div>';

    document.getElementById('contentArea').innerHTML = html;
    this.setPageTitle('الإعدادات');
  },

  async saveSettings() {
    const updates = [
      { id: 'schoolName', key: 'schoolName', value: document.getElementById('setSchoolName').value.trim() || 'مدرسة المنار' },
      { id: 'academicYear', key: 'academicYear', value: document.getElementById('setAcademicYear').value.trim() || '2025-2026' },
      { id: 'currentTerm', key: 'currentTerm', value: document.getElementById('setTerm').value },
      { id: 'absenceThreshold', key: 'absenceThreshold', value: document.getElementById('setAbsenceThreshold').value || '15' }
    ];

    for (const u of updates) {
      await DB.put('settings', u);
    }

    Utils.showToast('تم حفظ الإعدادات بنجاح', 'success');
  }
};

// Add getSession to Utils for other modules
Utils.getSession = function() {
  return App.session;
};

