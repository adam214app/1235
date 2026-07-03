/* ============================
   مدرسة المنار - Teachers, Subjects & Schedule
   ============================ */

const Teachers = {

  // ========== TEACHER LIST ==========
  async renderList() {
    const session = Utils.getSession();
    if (session.role !== 'admin') { App.navigate('dashboard'); return; }

    const teachers = await DB.getAll('teachers');
    const users = await DB.getAll('users');
    const subjects = await DB.getAll('subjects');

    let html = '<div class="card"><div class="card-header"><h3>إدارة المدرسين</h3>';
    html += '<button class="btn btn-primary" onclick="Teachers.showTeacherModal()"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> إضافة مدرس</button>';
    html += '</div><div class="card-body"><div class="table-container"><table><thead><tr><th>#</th><th>الاسم</th><th>التخصص</th><th>المواد</th><th>الهاتف</th><th>تاريخ التعيين</th><th>إجراءات</th></tr></thead><tbody>';

    teachers.forEach((t, i) => {
      const user = users.find(u => u.id === t.userId);
      const teacherSubjects = subjects.filter(s => t.subjects.includes(s.id));
      html += '<tr><td>' + (i + 1) + '</td><td>' + (user ? user.fullName : '-') + '</td><td>' + t.specialization + '</td><td>' + teacherSubjects.map(s => s.name).join('، ') + '</td><td>' + t.phone + '</td><td>' + Utils.formatDate(t.hireDate) + '</td>';
      html += '<td class="actions"><button class="btn btn-outline btn-sm" onclick="Teachers.showTeacherModal(\'' + t.id + '\')">تعديل</button><button class="btn btn-danger btn-sm" onclick="Teachers.deleteTeacher(\'' + t.id + '\')">حذف</button></td></tr>';
    });

    html += '</tbody></table></div></div></div>';
    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('إدارة المدرسين');
  },

  async showTeacherModal(teacherId = null) {
    const teacher = teacherId ? await DB.get('teachers', teacherId) : null;
    const users = (await DB.getAll('users')).filter(u => u.role === 'teacher');
    const subjects = await DB.getAll('subjects');

    const userOptions = users.map(u => '<option value="' + u.id + '"' + (teacher && teacher.userId === u.id ? ' selected' : '') + '>' + u.fullName + '</option>').join('');
    const subjectCheckboxes = subjects.map(s => '<label style="display:inline-flex;align-items:center;gap:4px;margin-left:12px;"><input type="checkbox" value="' + s.id + '"' + (teacher && teacher.subjects.includes(s.id) ? ' checked' : '') + '> ' + s.name + '</label>').join('');

    App.openModal(`
      <div class="modal-header"><h3>${teacher ? 'تعديل بيانات مدرس' : 'إضافة مدرس جديد'}</h3><button class="modal-close" onclick="App.closeModal()">&times;</button></div>
      <div class="modal-body">
        <form onsubmit="return false;">
          ${teacher ? '<input type="hidden" id="tId" value="' + teacher.id + '">' : ''}
          <div class="form-group"><label>حساب المستخدم</label><select id="tUserId">${userOptions}</select></div>
          <div class="form-row">
            <div class="form-group"><label>التخصص</label><input type="text" id="tSpec" value="${teacher ? Utils.escapeHTML(teacher.specialization) : ''}" required></div>
            <div class="form-group"><label>الهاتف</label><input type="text" id="tPhone" value="${teacher ? teacher.phone : ''}"></div>
          </div>
          <div class="form-group"><label>العنوان</label><input type="text" id="tAddress" value="${teacher ? teacher.address || '' : ''}"></div>
          <div class="form-group"><label>تاريخ التعيين</label><input type="date" id="tHire" value="${teacher ? teacher.hireDate : Utils.todayISO()}"></div>
          <div class="form-group"><label>المواد التي يدرسها</label><div>${subjectCheckboxes}</div></div>
        </form>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" onclick="App.closeModal()">إلغاء</button>
        <button class="btn btn-primary" onclick="Teachers.saveTeacher(${teacher ? 'true' : 'false'})">${teacher ? 'تحديث' : 'حفظ'}</button>
      </div>
    `);
  },

  async saveTeacher(isEdit = false) {
    const id = document.getElementById('tId')?.value || Utils.generateId();
    const userId = document.getElementById('tUserId').value;
    const specialization = document.getElementById('tSpec').value.trim();
    const phone = document.getElementById('tPhone').value.trim();
    const address = document.getElementById('tAddress').value.trim();
    const hireDate = document.getElementById('tHire').value;
    const subjectCheckboxes = document.querySelectorAll('#modalContent input[type="checkbox"]:checked');
    const subjects = Array.from(subjectCheckboxes).map(cb => cb.value);

    if (!specialization) { Utils.showToast('يرجى إدخال التخصص', 'error'); return; }

    const teacher = { id, userId, specialization, subjects, phone, address, hireDate };
    if (isEdit) {
      const existing = await DB.get('teachers', id);
      await DB.put('teachers', { ...existing, ...teacher });
    } else {
      await DB.add('teachers', teacher);
    }

    App.closeModal();
    Utils.showToast(isEdit ? 'تم تحديث بيانات المدرس' : 'تم إضافة المدرس', 'success');
    this.renderList();
  },

  async deleteTeacher(id) {
    if (!Utils.confirmDialog('هل أنت متأكد من حذف هذا المدرس؟')) return;
    await DB.delete('teachers', id);
    Utils.showToast('تم حذف المدرس', 'success');
    this.renderList();
  },

  // ========== SUBJECTS ==========
  async renderSubjects() {
    const session = Utils.getSession();
    const subjects = await DB.getAll('subjects');

    let html = '<div class="card"><div class="card-header"><h3>إدارة المواد الدراسية</h3>';
    if (session.role === 'admin') {
      html += '<button class="btn btn-primary" onclick="Teachers.showSubjectModal()"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> إضافة مادة</button>';
    }
    html += '</div><div class="card-body"><div class="table-container"><table><thead><tr><th>#</th><th>اسم المادة</th><th>الرمز</th><th>الوصف</th><th>المرحلة</th>';
    if (session.role === 'admin') html += '<th>إجراءات</th>';
    html += '</tr></thead><tbody>';

    subjects.forEach((s, i) => {
      html += '<tr><td>' + (i + 1) + '</td><td>' + s.name + '</td><td>' + s.code + '</td><td>' + (s.description || '-') + '</td><td>' + (s.gradeLevel > 0 ? 'الصف ' + s.gradeLevel : 'عام') + '</td>';
      if (session.role === 'admin') {
        html += '<td class="actions"><button class="btn btn-outline btn-sm" onclick="Teachers.showSubjectModal(\'' + s.id + '\')">تعديل</button><button class="btn btn-danger btn-sm" onclick="Teachers.deleteSubject(\'' + s.id + '\')">حذف</button></td>';
      }
      html += '</tr>';
    });

    html += '</tbody></table></div></div></div>';
    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('المواد الدراسية');
  },

  async showSubjectModal(subjectId = null) {
    const subject = subjectId ? await DB.get('subjects', subjectId) : null;
    App.openModal(`
      <div class="modal-header"><h3>${subject ? 'تعديل مادة' : 'إضافة مادة جديدة'}</h3><button class="modal-close" onclick="App.closeModal()">&times;</button></div>
      <div class="modal-body">
        <form onsubmit="return false;">
          ${subject ? '<input type="hidden" id="subId" value="' + subject.id + '">' : ''}
          <div class="form-row">
            <div class="form-group"><label>اسم المادة</label><input type="text" id="subName" value="${subject ? Utils.escapeHTML(subject.name) : ''}" required></div>
            <div class="form-group"><label>الرمز</label><input type="text" id="subCode" value="${subject ? subject.code : ''}" required></div>
          </div>
          <div class="form-group"><label>الوصف</label><textarea id="subDesc">${subject ? (subject.description || '') : ''}</textarea></div>
          <div class="form-group"><label>المرحلة (0 = عام)</label><input type="number" id="subGrade" value="${subject ? subject.gradeLevel : 0}" min="0" max="12"></div>
        </form>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" onclick="App.closeModal()">إلغاء</button>
        <button class="btn btn-primary" onclick="Teachers.saveSubject(${subject ? 'true' : 'false'})">${subject ? 'تحديث' : 'حفظ'}</button>
      </div>
    `);
  },

  async saveSubject(isEdit = false) {
    const id = document.getElementById('subId')?.value || Utils.generateId();
    const name = document.getElementById('subName').value.trim();
    const code = document.getElementById('subCode').value.trim();
    const description = document.getElementById('subDesc').value.trim();
    const gradeLevel = parseInt(document.getElementById('subGrade').value) || 0;

    if (!name) { Utils.showToast('يرجى إدخال اسم المادة', 'error'); return; }

    const subject = { id, name, code, description, gradeLevel };
    if (isEdit) {
      const existing = await DB.get('subjects', id);
      await DB.put('subjects', { ...existing, ...subject });
    } else {
      await DB.add('subjects', subject);
    }

    App.closeModal();
    Utils.showToast(isEdit ? 'تم تحديث المادة' : 'تم إضافة المادة', 'success');
    this.renderSubjects();
  },

  async deleteSubject(id) {
    if (!Utils.confirmDialog('هل أنت متأكد من حذف هذه المادة؟')) return;
    await DB.delete('subjects', id);
    Utils.showToast('تم حذف المادة', 'success');
    this.renderSubjects();
  },

  // ========== SCHEDULE ==========
  async renderSchedule() {
    const session = Utils.getSession();
    const classes = await DB.getAll('classes');
    const schedules = await DB.getAll('schedules');
    const subjects = await DB.getAll('subjects');
    const teachers = await DB.getAll('teachers');
    const users = await DB.getAll('users');
    const allStudents = await DB.getAll('students');

    // Filter for teacher
    let viewClasses = classes;
    if (session.role === 'teacher') {
      viewClasses = classes.filter(c => c.teacherId === session.userId);
    }
    if (session.role === 'student') {
      const student = allStudents.find(s => s.userId === session.userId);
      if (student) viewClasses = classes.filter(c => c.id === student.classId);
    }

    const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'];

    let html = '<div class="card"><div class="card-header"><h3>الجدول الدراسي</h3>';
    html += '<div class="filter-bar" style="margin:0;">';
    html += '<select id="scheduleClassFilter" onchange="Teachers.renderSchedule()"><option value="">جميع الفصول</option>';
    viewClasses.forEach(c => { html += '<option value="' + c.id + '">' + c.name + '</option>'; });
    html += '</select></div></div><div class="card-body" style="overflow-x:auto;">';

    html += '<div class="schedule-grid">';
    html += '<div class="sg-header">الحصة</div>';
    days.forEach(d => { html += '<div class="sg-header">' + d + '</div>'; });

    for (let period = 1; period <= 7; period++) {
      html += '<div class="sg-period">الحصة ' + period + '</div>';
      for (let day = 0; day < 5; day++) {
        // Find schedule for this day/period/class
        const classFilter = document.getElementById('scheduleClassFilter')?.value || '';
        let daySchedules = schedules.filter(s => s.dayOfWeek === day && s.period === period);
        if (classFilter) daySchedules = daySchedules.filter(s => s.classId === classFilter);
        else if (session.role === 'teacher') {
          // Show only teacher's classes
          const tcIds = viewClasses.map(c => c.id);
          daySchedules = daySchedules.filter(s => tcIds.includes(s.classId));
        }
        else if (session.role === 'student') {
          const classIds = viewClasses.map(c => c.id);
          daySchedules = daySchedules.filter(s => classIds.includes(s.classId));
        }

        if (daySchedules.length > 0) {
          const s = daySchedules[0];
          const subj = subjects.find(su => su.id === s.subjectId);
          const teacher = teachers.find(t => t.userId === s.teacherId);
          const teacherUser = teacher ? users.find(u => u.id === teacher.userId) : null;
          const cls = classes.find(c => c.id === s.classId);
          const colors = ['#DBEAFE','#D1FAE5','#FEF3C7','#FEE2E2','#EDE9FE','#FCE7F3'];
          const colorIdx = (subj ? subj.name.charCodeAt(0) : 0) % colors.length;
          html += '<div class="sg-cell has-slot" style="background:' + colors[colorIdx] + ';border:1px solid rgba(0,0,0,0.1);">';
          html += '<div class="slot-subject">' + (subj ? subj.name : '-') + '</div>';
          html += '<div class="slot-teacher">' + (teacherUser ? teacherUser.fullName : '-') + '</div>';
          html += '<div class="slot-room">' + (s.room || '') + (cls ? ' - ' + cls.name : '') + '</div>';
          html += '</div>';
        } else {
          html += '<div class="sg-cell" onclick="Teachers.showScheduleModal(null, ' + day + ', ' + period + ')" title="إضافة حصة"></div>';
        }
      }
    }
    html += '</div>';

    html += '</div></div>';

    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('الجدول الدراسي');
  },

  async showScheduleModal(scheduleId, day, period) {
    const schedule = scheduleId ? await DB.get('schedules', scheduleId) : null;
    const classes = await DB.getAll('classes');
    const subjects = await DB.getAll('subjects');
    const teachers = await DB.getAll('teachers');
    const users = await DB.getAll('users');
    const allSchedules = await DB.getAll('schedules');

    App.openModal(`
      <div class="modal-header"><h3>${schedule ? 'تعديل حصة' : 'إضافة حصة جديدة'}</h3><button class="modal-close" onclick="App.closeModal()">&times;</button></div>
      <div class="modal-body">
        <form onsubmit="return false;">
          ${schedule ? '<input type="hidden" id="schId" value="' + schedule.id + '">' : ''}
          <div class="form-row">
            <div class="form-group"><label>الفصل</label><select id="schClass">${classes.map(c => '<option value="'+c.id+'"'+(schedule&&schedule.classId===c.id?' selected':'')+'>'+c.name+'</option>').join('')}</select></div>
            <div class="form-group"><label>اليوم</label><select id="schDay">${['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس'].map((d,i) => '<option value="'+i+'"'+((schedule?schedule.dayOfWeek===i:(day===i))?' selected':'')+'>'+d+'</option>').join('')}</select></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>الحصة</label><select id="schPeriod">${[1,2,3,4,5,6,7].map(p => '<option value="'+p+'"'+((schedule?schedule.period===p:(period===p))?' selected':'')+'>الحصة '+p+'</option>').join('')}</select></div>
            <div class="form-group"><label>المادة</label><select id="schSubject">${subjects.map(s => '<option value="'+s.id+'"'+(schedule&&schedule.subjectId===s.id?' selected':'')+'>'+s.name+'</option>').join('')}</select></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>المدرس</label><select id="schTeacher">${teachers.map(t => { const u = users.find(us => us.id === t.userId); return '<option value="'+t.userId+'"'+(schedule&&schedule.teacherId===t.userId?' selected':'')+'>'+(u?u.fullName:'')+'</option>'; }).join('')}</select></div>
            <div class="form-group"><label>القاعة</label><input type="text" id="schRoom" value="${schedule ? (schedule.room || '') : 'فصل ' + (100+period)}"></div>
          </div>
          <div id="scheduleConflict" style="display:none;padding:8px;background:#FEF2F2;color:#DC2626;border-radius:6px;margin-top:8px;">⚠ يوجد تعارض في الجدول!</div>
        </form>
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" onclick="App.closeModal()">إلغاء</button>
        ${schedule ? '<button class="btn btn-danger btn-sm" style="margin-left:auto;" onclick="Teachers.deleteSchedule(\'' + schedule.id + '\')">حذف</button>' : ''}
        <button class="btn btn-primary" onclick="Teachers.saveSchedule(${schedule ? 'true' : 'false'})">${schedule ? 'تحديث' : 'حفظ'}</button>
      </div>
    `);
  },

  async saveSchedule(isEdit = false) {
    const id = document.getElementById('schId')?.value || Utils.generateId();
    const classId = document.getElementById('schClass').value;
    const dayOfWeek = parseInt(document.getElementById('schDay').value);
    const period = parseInt(document.getElementById('schPeriod').value);
    const subjectId = document.getElementById('schSubject').value;
    const teacherId = document.getElementById('schTeacher').value;
    const room = document.getElementById('schRoom').value;

    // Check for conflicts
    const allSchedules = await DB.getAll('schedules');
    const conflict = allSchedules.find(s => {
      if (isEdit && s.id === id) return false;
      return s.dayOfWeek === dayOfWeek && s.period === period && (s.classId === classId || s.teacherId === teacherId);
    });

    if (conflict) {
      Utils.showToast('يوجد تعارض في الجدول! هذا المدرس أو الفصل مشغول في نفس الوقت.', 'error');
      return;
    }

    const schedule = { id, classId, dayOfWeek, period, subjectId, teacherId, room };
    if (isEdit) {
      const existing = await DB.get('schedules', id);
      await DB.put('schedules', { ...existing, ...schedule });
    } else {
      await DB.add('schedules', schedule);
    }

    App.closeModal();
    Utils.showToast(isEdit ? 'تم تحديث الحصة' : 'تم إضافة الحصة', 'success');
    this.renderSchedule();
  },

  async deleteSchedule(id) {
    if (!Utils.confirmDialog('هل أنت متأكد من حذف هذه الحصة؟')) return;
    await DB.delete('schedules', id);
    App.closeModal();
    Utils.showToast('تم حذف الحصة', 'success');
    this.renderSchedule();
  }
};
