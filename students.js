/* ============================
   مدرسة المنار - Student & Class Management
   ============================ */

const Students = {

  // ========== STUDENT LIST PAGE ==========
  async renderList() {
    const session = Utils.getSession();
    let students = await DB.getAll('students');
    const classes = await DB.getAll('classes');
    const parents = await DB.getAll('parents');
    const users = await DB.getAll('users');

    // Filter for teacher (only their classes)
    if (session.role === 'teacher') {
      const teacherClasses = classes.filter(c => c.teacherId === session.userId);
      const classIds = teacherClasses.map(c => c.id);
      students = students.filter(s => classIds.includes(s.classId));
    }

    // Filter for parent (only their children)
    if (session.role === 'parent') {
      const parent = parents.find(p => p.userId === session.userId);
      if (parent) {
        students = students.filter(s => parent.students.includes(s.id));
      } else {
        students = [];
      }
    }

    let html = '<div class="card"><div class="card-header"><h3>إدارة الطلاب</h3>';
    if (session.role === 'admin') {
      html += '<button class="btn btn-primary" onclick="Students.showAddModal()"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> إضافة طالب</button>';
    }
    html += '</div><div class="card-body">';

    // Filter bar
    html += '<div class="filter-bar">';
    html += '<div class="search-box"><input type="text" id="studentSearch" placeholder="بحث عن طالب..." oninput="Students.renderFiltered()"><span class="search-icon">🔍</span></div>';
    html += '<select id="studentClassFilter" onchange="Students.renderFiltered()"><option value="">جميع الفصول</option>';
    classes.forEach(c => { html += '<option value="' + c.id + '">' + c.name + '</option>'; });
    html += '</select>';
    html += '<select id="studentStatusFilter" onchange="Students.renderFiltered()"><option value="">جميع الحالات</option><option value="active">نشط</option><option value="inactive">غير نشط</option></select>';
    html += '</div>';

    // Store students data for filter use
    html += '<div id="studentsData" style="display:none;">' + Utils.escapeHTML(JSON.stringify(students)) + '</div>';
    html += '<div id="classesData" style="display:none;">' + Utils.escapeHTML(JSON.stringify(classes)) + '</div>';
    html += '<div id="parentsData" style="display:none;">' + Utils.escapeHTML(JSON.stringify(parents)) + '</div>';
    html += '<div id="usersData" style="display:none;">' + Utils.escapeHTML(JSON.stringify(users)) + '</div>';

    html += '<div id="studentsTableContainer"><div class="table-container">';
    html += '<table><thead><tr><th>#</th><th>الاسم</th><th>الصف</th><th>تاريخ الميلاد</th><th>ولي الأمر</th><th>الحالة</th>';
    if (session.role === 'admin') html += '<th>إجراءات</th>';
    html += '</tr></thead><tbody id="studentsTableBody"></tbody></table></div></div>';
    html += '</div></div>';

    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('إدارة الطلاب');
    setTimeout(() => this._populateTable(), 50);
  },

  async renderFiltered() {
    // Simple re-render of list
    await this.renderList();
  },

  async _populateTable() {
    const searchTerm = (document.getElementById('studentSearch')?.value || '').toLowerCase();
    const classFilter = document.getElementById('studentClassFilter')?.value || '';
    const statusFilter = document.getElementById('studentStatusFilter')?.value || '';

    let students = await DB.getAll('students');
    const classes = await DB.getAll('classes');
    const parents = await DB.getAll('parents');
    const users = await DB.getAll('users');
    const session = Utils.getSession();

    if (session.role === 'teacher') {
      const teacherClasses = classes.filter(c => c.teacherId === session.userId);
      const classIds = teacherClasses.map(c => c.id);
      students = students.filter(s => classIds.includes(s.classId));
    }
    if (session.role === 'parent') {
      const parent = parents.find(p => p.userId === session.userId);
      if (parent) students = students.filter(s => parent.students.includes(s.id));
      else students = [];
    }

    // Filters
    if (searchTerm) students = students.filter(s => (s.firstName + ' ' + s.lastName).toLowerCase().includes(searchTerm));
    if (classFilter) students = students.filter(s => s.classId === classFilter);
    if (statusFilter) students = students.filter(s => s.status === statusFilter);

    const tbody = document.getElementById('studentsTableBody');
    if (!tbody) return;

    if (students.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-light);">لا يوجد طلاب</td></tr>';
      return;
    }

    tbody.innerHTML = students.map((s, i) => {
      const cls = classes.find(c => c.id === s.classId);
      const parent = parents.find(p => p.id === s.parentId);
      const parentUser = parent ? users.find(u => u.id === parent.userId) : null;
      const statusBadge = s.status === 'active' ? '<span class="badge badge-success">نشط</span>' : '<span class="badge badge-danger">غير نشط</span>';
      let actions = '';
      if (session.role === 'admin') {
        actions = '<button class="btn btn-outline btn-sm" onclick="Students.showEditModal(\'' + s.id + '\')">تعديل</button>';
        actions += '<button class="btn btn-danger btn-sm" onclick="Students.deleteStudent(\'' + s.id + '\')">حذف</button>';
      }
      return '<tr><td>' + (i + 1) + '</td><td>' + s.firstName + ' ' + s.lastName + '</td><td>' + (cls ? cls.name : '-') + '</td><td>' + Utils.formatDate(s.birthDate) + '</td><td>' + (parentUser ? parentUser.fullName : '-') + '</td><td>' + statusBadge + '</td>' + (session.role === 'admin' ? '<td class="actions">' + actions + '</td>' : '') + '</tr>';
    }).join('');
  },

  // ========== CLASS MANAGEMENT PAGE ==========
  async renderClasses() {
    const session = Utils.getSession();
    if (session.role !== 'admin') { this.renderList(); return; }

    const classes = await DB.getAll('classes');
    const users = await DB.getAll('users');
    const students = await DB.getAll('students');

    let html = '<div class="card"><div class="card-header"><h3>إدارة الفصول الدراسية</h3>';
    html += '<button class="btn btn-primary" onclick="Students.showClassModal()"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> إضافة فصل</button>';
    html += '</div><div class="card-body"><div class="table-container"><table><thead><tr><th>#</th><th>اسم الفصل</th><th>الصف</th><th>الشعبة</th><th>السعة</th><th>عدد الطلاب</th><th>معلم الفصل</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>';

    classes.forEach((c, i) => {
      const studentCount = students.filter(s => s.classId === c.id).length;
      const teacherUser = users.find(u => u.id === c.teacherId);
      const capacityStatus = studentCount >= c.capacity ? '<span class="badge badge-danger">مكتمل</span>' : studentCount >= c.capacity * 0.8 ? '<span class="badge badge-warning">يقترب من الامتلاء</span>' : '<span class="badge badge-success">متاح</span>';
      html += '<tr><td>' + (i + 1) + '</td><td>' + c.name + '</td><td>الصف ' + c.grade + '</td><td>' + c.section + '</td><td>' + c.capacity + '</td><td>' + studentCount + ' / ' + c.capacity + '</td><td>' + (teacherUser ? teacherUser.fullName : '-') + '</td><td>' + capacityStatus + '</td>';
      html += '<td class="actions"><button class="btn btn-outline btn-sm" onclick="Students.showClassModal(\'' + c.id + '\')">تعديل</button><button class="btn btn-danger btn-sm" onclick="Students.deleteClass(\'' + c.id + '\')">حذف</button></td></tr>';
    });

    html += '</tbody></table></div></div></div>';
    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('إدارة الفصول');
  },

  // ========== MODALS ==========

  async showAddModal() {
    const classes = await DB.getAll('classes');
    const parents = await DB.getAll('parents');
    const users = await DB.getAll('users');

    App.openModal(`
      <div class="modal-header"><h3>إضافة طالب جديد</h3><button class="modal-close" onclick="App.closeModal()">&times;</button></div>
      <div class="modal-body">
        <form id="studentForm" onsubmit="return false;">
          <div class="form-row">
            <div class="form-group"><label>الاسم الأول</label><input type="text" id="sfName" required></div>
            <div class="form-group"><label>الاسم الأخير</label><input type="text" id="slName" required></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>تاريخ الميلاد</label><input type="date" id="sBirth" required></div>
            <div class="form-group"><label>الصف</label><select id="sClass">${classes.map(c => '<option value="'+c.id+'">'+c.name+'</option>').join('')}</select></div>
          </div>
          <div class="form-group"><label>ولي الأمر</label><select id="sParent"><option value="">بدون</option>${parents.map(p => { const u = users.find(us => us.id === p.userId); return '<option value="'+p.id+'">'+(u?u.fullName:'')+'</option>'; }).join('')}</select></div>
          <div class="form-group"><label>الحالة</label><select id="sStatus"><option value="active">نشط</option><option value="inactive">غير نشط</option></select></div>
        </form>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" onclick="App.closeModal()">إلغاء</button>
        <button class="btn btn-primary" onclick="Students.saveStudent()">حفظ</button>
      </div>
    `);
  },

  async showEditModal(studentId) {
    const student = await DB.get('students', studentId);
    if (!student) return;
    const classes = await DB.getAll('classes');
    const parents = await DB.getAll('parents');
    const users = await DB.getAll('users');

    App.openModal(`
      <div class="modal-header"><h3>تعديل بيانات الطالب</h3><button class="modal-close" onclick="App.closeModal()">&times;</button></div>
      <div class="modal-body">
        <form id="studentForm" onsubmit="return false;">
          <input type="hidden" id="sId" value="${student.id}">
          <div class="form-row">
            <div class="form-group"><label>الاسم الأول</label><input type="text" id="sfName" value="${Utils.escapeHTML(student.firstName)}" required></div>
            <div class="form-group"><label>الاسم الأخير</label><input type="text" id="slName" value="${Utils.escapeHTML(student.lastName)}" required></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>تاريخ الميلاد</label><input type="date" id="sBirth" value="${student.birthDate}" required></div>
            <div class="form-group"><label>الصف</label><select id="sClass">${classes.map(c => '<option value="'+c.id+'"'+(c.id===student.classId?' selected':'')+'>'+c.name+'</option>').join('')}</select></div>
          </div>
          <div class="form-group"><label>ولي الأمر</label><select id="sParent"><option value="">بدون</option>${parents.map(p => { const u = users.find(us => us.id === p.userId); return '<option value="'+p.id+'"'+(p.id===student.parentId?' selected':'')+'>'+(u?u.fullName:'')+'</option>'; }).join('')}</select></div>
          <div class="form-group"><label>الحالة</label><select id="sStatus"><option value="active"${student.status==='active'?' selected':''}>نشط</option><option value="inactive"${student.status==='inactive'?' selected':''}>غير نشط</option></select></div>
        </form>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" onclick="App.closeModal()">إلغاء</button>
        <button class="btn btn-primary" onclick="Students.saveStudent(true)">تحديث</button>
      </div>
    `);
  },

  async saveStudent(isEdit = false) {
    const id = document.getElementById('sId')?.value || Utils.generateId();
    const firstName = document.getElementById('sfName').value.trim();
    const lastName = document.getElementById('slName').value.trim();
    const birthDate = document.getElementById('sBirth').value;
    const classId = document.getElementById('sClass').value;
    const parentId = document.getElementById('sParent').value || null;
    const status = document.getElementById('sStatus').value;

    if (!firstName || !lastName) { Utils.showToast('يرجى إدخال الاسم كاملاً', 'error'); return; }

    const student = { id, firstName, lastName, birthDate, classId, parentId, status, photo: '', enrollmentDate: isEdit ? undefined : Utils.todayISO() };
    if (isEdit) {
      const existing = await DB.get('students', id);
      await DB.put('students', { ...existing, ...student });
    } else {
      await DB.add('students', student);
    }

    // Update parent's children list
    if (parentId) {
      const parent = await DB.get('parents', parentId);
      if (parent && !parent.students.includes(id)) {
        parent.students.push(id);
        await DB.put('parents', parent);
      }
    }

    App.closeModal();
    Utils.showToast(isEdit ? 'تم تحديث بيانات الطالب' : 'تم إضافة الطالب بنجاح', 'success');
    this.renderList();
  },

  async deleteStudent(id) {
    if (!Utils.confirmDialog('هل أنت متأكد من حذف هذا الطالب؟')) return;
    await DB.delete('students', id);
    Utils.showToast('تم حذف الطالب', 'success');
    this.renderList();
  },

  // ========== CLASS MODAL ==========

  async showClassModal(classId = null) {
    const cls = classId ? await DB.get('classes', classId) : null;
    const teachers = await DB.getAll('teachers');
    const users = await DB.getAll('users');

    const teacherOptions = teachers.map(t => {
      const u = users.find(us => us.id === t.userId);
      return '<option value="' + t.userId + '"' + (cls && cls.teacherId === t.userId ? ' selected' : '') + '>' + (u ? u.fullName : t.userId) + '</option>';
    }).join('');

    App.openModal(`
      <div class="modal-header"><h3>${cls ? 'تعديل فصل' : 'إضافة فصل جديد'}</h3><button class="modal-close" onclick="App.closeModal()">&times;</button></div>
      <div class="modal-body">
        <form onsubmit="return false;">
          ${cls ? '<input type="hidden" id="clId" value="' + cls.id + '">' : ''}
          <div class="form-group"><label>اسم الفصل</label><input type="text" id="clName" value="${cls ? Utils.escapeHTML(cls.name) : ''}" required></div>
          <div class="form-row">
            <div class="form-group"><label>الصف</label><input type="number" id="clGrade" value="${cls ? cls.grade : 1}" min="1" max="12" required></div>
            <div class="form-group"><label>الشعبة</label><input type="text" id="clSection" value="${cls ? cls.section : 'أ'}" required></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>السعة</label><input type="number" id="clCapacity" value="${cls ? cls.capacity : 30}" min="1" required></div>
            <div class="form-group"><label>معلم الفصل</label><select id="clTeacher"><option value="">اختر معلماً</option>${teacherOptions}</select></div>
          </div>
        </form>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" onclick="App.closeModal()">إلغاء</button>
        <button class="btn btn-primary" onclick="Students.saveClass(${cls ? 'true' : 'false'})">${cls ? 'تحديث' : 'حفظ'}</button>
      </div>
    `);
  },

  async saveClass(isEdit = false) {
    const id = document.getElementById('clId')?.value || Utils.generateId();
    const name = document.getElementById('clName').value.trim();
    const grade = parseInt(document.getElementById('clGrade').value);
    const section = document.getElementById('clSection').value.trim();
    const capacity = parseInt(document.getElementById('clCapacity').value);
    const teacherId = document.getElementById('clTeacher').value;

    if (!name) { Utils.showToast('يرجى إدخال اسم الفصل', 'error'); return; }

    const cls = { id, name, grade, section, capacity, teacherId, academicYear: '2025-2026' };
    if (isEdit) {
      const existing = await DB.get('classes', id);
      await DB.put('classes', { ...existing, ...cls });
    } else {
      await DB.add('classes', cls);
    }

    App.closeModal();
    Utils.showToast(isEdit ? 'تم تحديث الفصل' : 'تم إضافة الفصل', 'success');
    this.renderClasses();
  },

  async deleteClass(id) {
    if (!Utils.confirmDialog('هل أنت متأكد من حذف هذا الفصل؟')) return;
    // Check if students are assigned
    const students = await DB.getByIndex('students', 'classId', id);
    if (students.length > 0) {
      Utils.showToast('لا يمكن حذف الفصل: يوجد ' + students.length + ' طالب مسجلين فيه', 'error');
      return;
    }
    await DB.delete('classes', id);
    Utils.showToast('تم حذف الفصل', 'success');
    this.renderClasses();
  }
};
