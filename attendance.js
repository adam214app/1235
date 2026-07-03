/* ============================
   مدرسة المنار - Attendance Module
   ============================ */

const Attendance = {

  // ========== ATTENDANCE ENTRY PAGE (Teacher) ==========
  async renderEntry() {
    const session = Utils.getSession();
    const classes = await DB.getAll('classes');
    const allStudents = await DB.getAll('students');

    let viewClasses = classes;
    if (session.role === 'teacher') {
      viewClasses = classes.filter(c => c.teacherId === session.userId);
    }

    let html = '<div class="card"><div class="card-header"><h3>تسجيل الحضور والغياب</h3></div><div class="card-body">';
    html += '<div class="filter-bar">';
    html += '<select id="attClass" onchange="Attendance.loadAttendanceGrid()"><option value="">اختر الفصل</option>';
    viewClasses.forEach(c => { html += '<option value="' + c.id + '">' + c.name + '</option>'; });
    html += '</select>';
    html += '<input type="date" id="attDate" value="' + Utils.todayISO() + '" onchange="Attendance.loadAttendanceGrid()">';
    html += '</div>';
    html += '<div id="attendanceGrid"></div>';
    html += '</div></div>';

    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('تسجيل الحضور والغياب');
  },

  async loadAttendanceGrid() {
    const classId = document.getElementById('attClass')?.value;
    const date = document.getElementById('attDate')?.value;
    if (!classId || !date) { document.getElementById('attendanceGrid').innerHTML = '<p style="text-align:center;color:var(--text-light);padding:24px;">يرجى اختيار الفصل والتاريخ</p>'; return; }

    const students = await DB.getByIndex('students', 'classId', classId);
    const existingAtt = await DB.getByIndex('attendance', 'date', date);
    const classAttendance = existingAtt.filter(a => a.classId === classId);

    if (students.length === 0) {
      document.getElementById('attendanceGrid').innerHTML = '<p style="text-align:center;color:var(--text-light);padding:24px;">لا يوجد طلاب في هذا الفصل</p>';
      return;
    }

    let html = '<div class="table-container"><table class="attendance-table"><thead><tr><th>#</th><th>الطالب</th><th>الحالة</th></tr></thead><tbody>';
    students.forEach((s, i) => {
      const att = classAttendance.find(a => a.studentId === s.id);
      const status = att ? att.status : 'present';
      html += '<tr><td>' + (i + 1) + '</td><td>' + s.firstName + ' ' + s.lastName + '</td><td>';
      html += '<div class="attendance-status">';
      html += '<label class="present"><input type="radio" name="att_' + s.id + '" value="present" ' + (status === 'present' ? 'checked' : '') + ' onchange="Attendance.markStatus(\'' + s.id + '\', \'' + classId + '\', \'' + date + '\', this.value)"><span>حاضر</span></label>';
      html += '<label class="absent"><input type="radio" name="att_' + s.id + '" value="absent" ' + (status === 'absent' ? 'checked' : '') + ' onchange="Attendance.markStatus(\'' + s.id + '\', \'' + classId + '\', \'' + date + '\', this.value)"><span>غائب</span></label>';
      html += '<label class="late"><input type="radio" name="att_' + s.id + '" value="late" ' + (status === 'late' ? 'checked' : '') + ' onchange="Attendance.markStatus(\'' + s.id + '\', \'' + classId + '\', \'' + date + '\', this.value)"><span>متأخر</span></label>';
      html += '<label class="excused"><input type="radio" name="att_' + s.id + '" value="excused" ' + (status === 'excused' ? 'checked' : '') + ' onchange="Attendance.markStatus(\'' + s.id + '\', \'' + classId + '\', \'' + date + '\', this.value)"><span>مستأذن</span></label>';
      html += '</div></td></tr>';
    });
    html += '</tbody></table></div>';
    html += '<div style="margin-top:16px;display:flex;gap:8px;">';
    html += '<button class="btn btn-success btn-sm" onclick="Attendance.markAll(\'' + classId + '\', \'' + date + '\', \'present\')">تعليم الكل حاضر</button>';
    html += '<button class="btn btn-outline btn-sm" onclick="Attendance.loadAttendanceGrid()">تحديث القائمة</button>';
    html += '</div>';

    document.getElementById('attendanceGrid').innerHTML = html;
  },

  async markStatus(studentId, classId, date, status) {
    const session = Utils.getSession();
    const existingList = await DB.getByIndex('attendance', 'date', date);
    const existing = existingList.find(a => a.studentId === studentId && a.classId === classId);

    const record = {
      id: existing ? existing.id : Utils.generateId(),
      studentId, classId, date, status,
      recordedBy: session.userId
    };

    if (existing) {
      await DB.put('attendance', record);
    } else {
      await DB.add('attendance', record);
    }

    // Send notification if absent
    if (status === 'absent') {
      const student = await DB.get('students', studentId);
      if (student && student.parentId) {
        const parent = await DB.get('parents', student.parentId);
        if (parent) {
          await Notifications.add(parent.userId, 'غياب طالب', 'تم تسجيل غياب للطالب ' + student.firstName + ' ' + student.lastName + ' بتاريخ ' + date, 'warning', 'attendance');
        }
      }
    }
  },

  async markAll(classId, date, status) {
    const students = await DB.getByIndex('students', 'classId', classId);
    for (const s of students) {
      await this.markStatus(s.id, classId, date, status);
    }
    Utils.showToast('تم تحديث الحضور لجميع الطلاب', 'success');
    this.loadAttendanceGrid();
  },

  // ========== ATTENDANCE REPORTS ==========
  async renderReports() {
    const session = Utils.getSession();
    const classes = await DB.getAll('classes');
    const allStudents = await DB.getAll('students');
    const attendance = await DB.getAll('attendance');
    const parents = await DB.getAll('parents');

    let viewClasses = classes;
    let viewStudents = allStudents;
    if (session.role === 'teacher') {
      viewClasses = classes.filter(c => c.teacherId === session.userId);
      const classIds = viewClasses.map(c => c.id);
      viewStudents = allStudents.filter(s => classIds.includes(s.classId));
    }
    if (session.role === 'parent') {
      const parent = parents.find(p => p.userId === session.userId);
      if (parent) {
        viewStudents = allStudents.filter(s => parent.students.includes(s.id));
      } else { viewStudents = []; }
    }
    if (session.role === 'student') {
      const student = allStudents.find(s => s.userId === session.userId);
      viewStudents = student ? [student] : [];
    }

    let html = '<div class="card"><div class="card-header"><h3>تقارير الحضور والغياب</h3>';
    html += '<button class="btn btn-outline btn-sm" onclick="Attendance.exportReport()">تصدير CSV</button>';
    html += '</div><div class="card-body">';

    // Summary stats
    const relevantIds = viewStudents.map(s => s.id);
    const relevantAtt = attendance.filter(a => relevantIds.includes(a.studentId));
    const presentCount = relevantAtt.filter(a => a.status === 'present').length;
    const absentCount = relevantAtt.filter(a => a.status === 'absent').length;
    const lateCount = relevantAtt.filter(a => a.status === 'late').length;
    const totalRecords = relevantAtt.length;
    const overallRate = totalRecords > 0 ? Math.round((presentCount / totalRecords) * 100) : 0;

    html += '<div class="stat-cards" style="margin-bottom:20px;">';
    html += '<div class="stat-card"><div class="stat-icon green">✓</div><div class="stat-info"><div class="stat-value">' + Utils.formatPercent(overallRate) + '</div><div class="stat-label">نسبة الحضور العامة</div></div></div>';
    html += '<div class="stat-card"><div class="stat-icon red">✕</div><div class="stat-info"><div class="stat-value">' + absentCount + '</div><div class="stat-label">إجمالي الغياب</div></div></div>';
    html += '<div class="stat-card"><div class="stat-icon amber">⏰</div><div class="stat-info"><div class="stat-value">' + lateCount + '</div><div class="stat-label">التأخير</div></div></div>';
    html += '</div>';

    // Per-student report
    html += '<div class="table-container"><table><thead><tr><th>الطالب</th><th>الفصل</th><th>الحضور</th><th>الغياب</th><th>التأخير</th><th>نسبة الحضور</th><th>تنبيه</th></tr></thead><tbody>';

    const threshold = 15; // absence threshold percentage
    viewStudents.forEach(s => {
      const sAtt = attendance.filter(a => a.studentId === s.id);
      const sPresent = sAtt.filter(a => a.status === 'present').length;
      const sAbsent = sAtt.filter(a => a.status === 'absent').length;
      const sLate = sAtt.filter(a => a.status === 'late').length;
      const sRate = sAtt.length > 0 ? Math.round((sPresent / sAtt.length) * 100) : 100;
      const absencePct = sAtt.length > 0 ? Math.round((sAbsent / sAtt.length) * 100) : 0;
      const alert = absencePct > threshold ? '<span class="badge badge-danger">تجاوز الحد (' + threshold + '%)</span>' : (absencePct > threshold * 0.7 ? '<span class="badge badge-warning">يقترب من الحد</span>' : '<span class="badge badge-success">طبيعي</span>');
      const cls = classes.find(c => c.id === s.classId);
      html += '<tr><td>' + s.firstName + ' ' + s.lastName + '</td><td>' + (cls ? cls.name : '-') + '</td><td>' + sPresent + '</td><td>' + sAbsent + '</td><td>' + sLate + '</td><td>' + Utils.formatPercent(sRate) + '</td><td>' + alert + '</td></tr>';
    });

    html += '</tbody></table></div>';
    html += '</div></div>';

    // Store data for export
    html += '<div id="attendanceExportData" style="display:none;">' + Utils.escapeHTML(JSON.stringify(viewStudents.map(s => {
      const sAtt = attendance.filter(a => a.studentId === s.id);
      const sPresent = sAtt.filter(a => a.status === 'present').length;
      const cls = classes.find(c => c.id === s.classId);
      return {
        'الطالب': s.firstName + ' ' + s.lastName,
        'الفصل': cls ? cls.name : '',
        'الحضور': sPresent,
        'الغياب': sAtt.filter(a => a.status === 'absent').length,
        'التأخير': sAtt.filter(a => a.status === 'late').length,
        'مستأذن': sAtt.filter(a => a.status === 'excused').length,
        'نسبة الحضور': sAtt.length > 0 ? Math.round((sPresent / sAtt.length) * 100) + '%' : '100%'
      };
    }))) + '</div>';

    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('تقارير الحضور');
  },

  exportReport() {
    const dataEl = document.getElementById('attendanceExportData');
    if (!dataEl) return;
    const data = JSON.parse(dataEl.textContent);
    Utils.exportCSV(data, 'تقرير_الحضور_' + Utils.todayISO());
  }
};
