/* ============================
   مدرسة المنار - Grades & Certificates Module
   ============================ */

const Grades = {

  // ========== GRADE ENTRY (Teacher/Admin) ==========
  async renderEntry() {
    const session = Utils.getSession();
    const classes = await DB.getAll('classes');
    const subjects = await DB.getAll('subjects');
    const classSubjects = await DB.getAll('class_subjects');

    let viewClasses = classes;
    if (session.role === 'teacher') {
      viewClasses = classes.filter(c => c.teacherId === session.userId);
    }

    let html = '<div class="card"><div class="card-header"><h3>إدخال الدرجات</h3></div><div class="card-body">';
    html += '<div class="filter-bar">';
    html += '<select id="gradeClass" onchange="Grades.loadSubjectFilter()"><option value="">اختر الفصل</option>';
    viewClasses.forEach(c => { html += '<option value="' + c.id + '">' + c.name + '</option>'; });
    html += '</select>';
    html += '<select id="gradeSubject" onchange="Grades.loadGradeGrid()"><option value="">اختر المادة</option></select>';
    html += '<select id="gradeTerm" onchange="Grades.loadGradeGrid()"><option value="1">الفصل الأول</option><option value="2">الفصل الثاني</option></select>';
    html += '</div>';
    html += '<div id="gradeGrid"></div>';
    html += '</div></div>';

    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('إدخال الدرجات');
  },

  async loadSubjectFilter() {
    const classId = document.getElementById('gradeClass').value;
    const subjectSelect = document.getElementById('gradeSubject');
    subjectSelect.innerHTML = '<option value="">اختر المادة</option>';
    if (!classId) return;

    const classSubjects = await DB.getByIndex('class_subjects', 'classId', classId);
    const subjects = await DB.getAll('subjects');
    classSubjects.forEach(cs => {
      const subj = subjects.find(s => s.id === cs.subjectId);
      if (subj) subjectSelect.innerHTML += '<option value="' + subj.id + '">' + subj.name + '</option>';
    });
    if (document.getElementById('gradeGrid')) document.getElementById('gradeGrid').innerHTML = '';
  },

  async loadGradeGrid() {
    const classId = document.getElementById('gradeClass')?.value;
    const subjectId = document.getElementById('gradeSubject')?.value;
    const term = parseInt(document.getElementById('gradeTerm')?.value) || 1;
    if (!classId || !subjectId) { document.getElementById('gradeGrid').innerHTML = ''; return; }

    const students = await DB.getByIndex('students', 'classId', classId);
    const allGrades = await DB.getAll('grades');
    const subject = await DB.get('subjects', subjectId);

    if (students.length === 0) {
      document.getElementById('gradeGrid').innerHTML = '<p style="text-align:center;color:var(--text-light);padding:24px;">لا يوجد طلاب في هذا الفصل</p>';
      return;
    }

    let html = '<div class="table-container"><table class="grade-input-table"><thead><tr><th>#</th><th>الطالب</th>';
    html += '<th>اختبارات (20)</th><th>واجبات (20)</th><th>مشاركة (20)</th><th>نهائي (40)</th><th>المجموع</th><th>النسبة</th>';
    html += '</tr></thead><tbody>';

    students.forEach((s, i) => {
      const sGrades = allGrades.filter(g => g.studentId === s.id && g.subjectId === subjectId && g.term === term);
      const exam = sGrades.find(g => g.type === 'exam');
      const homework = sGrades.find(g => g.type === 'homework');
      const participation = sGrades.find(g => g.type === 'participation');
      const final = sGrades.find(g => g.type === 'final');

      const examScore = exam ? exam.score : 0;
      const hwScore = homework ? homework.score : 0;
      const partScore = participation ? participation.score : 0;
      const finalScore = final ? final.score : 0;
      const total = examScore + hwScore + partScore + finalScore;
      const maxTotal = 20 + 20 + 20 + 40;
      const pct = Math.round((total / maxTotal) * 100);

      html += '<tr data-sid="' + s.id + '" data-subj="' + subjectId + '" data-term="' + term + '">';
      html += '<td>' + (i + 1) + '</td><td>' + s.firstName + ' ' + s.lastName + '</td>';
      html += '<td><input type="number" value="' + examScore + '" min="0" max="20" data-type="exam" onchange="Grades.updateTotal(this)"></td>';
      html += '<td><input type="number" value="' + hwScore + '" min="0" max="20" data-type="homework" onchange="Grades.updateTotal(this)"></td>';
      html += '<td><input type="number" value="' + partScore + '" min="0" max="20" data-type="participation" onchange="Grades.updateTotal(this)"></td>';
      html += '<td><input type="number" value="' + finalScore + '" min="0" max="40" data-type="final" onchange="Grades.updateTotal(this)"></td>';
      html += '<td class="grade-total">' + total + ' / ' + maxTotal + '</td>';
      html += '<td class="grade-pct">' + Utils.getGradeLetter(pct) + ' (' + pct + '%)</td>';
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    html += '<div style="margin-top:16px;">';
    html += '<button class="btn btn-primary" onclick="Grades.saveAllGrades()">حفظ جميع الدرجات</button>';
    html += '</div>';

    document.getElementById('gradeGrid').innerHTML = html;
  },

  updateTotal(input) {
    const row = input.closest('tr');
    const inputs = row.querySelectorAll('input[type="number"]');
    let total = 0;
    const maxTotal = 20 + 20 + 20 + 40;
    inputs.forEach(inp => { total += parseInt(inp.value) || 0; });
    const pct = Math.round((total / maxTotal) * 100);
    const totalCell = row.querySelector('.grade-total');
    const pctCell = row.querySelector('.grade-pct');
    if (totalCell) totalCell.textContent = total + ' / ' + maxTotal;
    if (pctCell) pctCell.textContent = Utils.getGradeLetter(pct) + ' (' + pct + '%)';
    if (pctCell) pctCell.style.color = pct >= 80 ? 'var(--success-green)' : pct >= 60 ? 'var(--warning-amber)' : 'var(--danger-red)';
  },

  async saveAllGrades() {
    const grid = document.getElementById('gradeGrid');
    if (!grid) return;
    const rows = grid.querySelectorAll('tbody tr');
    const academicYear = '2025-2026';

    for (const row of rows) {
      const studentId = row.dataset.sid;
      const subjectId = row.dataset.subj;
      const term = parseInt(row.dataset.term);
      const inputs = row.querySelectorAll('input[type="number"]');

      for (const input of inputs) {
        const type = input.dataset.type;
        const score = parseInt(input.value) || 0;
        const maxScore = type === 'final' ? 40 : 20;

        // Find existing grade
        const allGrades = await DB.getAll('grades');
        const existing = allGrades.find(g =>
          g.studentId === studentId && g.subjectId === subjectId && g.type === type && g.term === term && g.academicYear === academicYear
        );

        const grade = {
          id: existing ? existing.id : Utils.generateId(),
          studentId, subjectId, type, score, maxScore, term, academicYear
        };
        if (existing) { await DB.put('grades', grade); }
        else { await DB.add('grades', grade); }
      }
    }

    Utils.showToast('تم حفظ جميع الدرجات بنجاح', 'success');

    // Send notifications
    const studentIds = [...new Set(Array.from(rows).map(r => r.dataset.sid))];
    for (const sid of studentIds) {
      const student = await DB.get('students', sid);
      if (student && student.parentId) {
        const parent = await DB.get('parents', student.parentId);
        if (parent) {
          await Notifications.add(parent.userId, 'درجات جديدة', 'تم إضافة درجات جديدة للطالب ' + student.firstName, 'info', 'grades');
        }
      }
    }
  },

  // ========== GRADE REPORTS (Student/Parent/Admin) ==========
  async renderReports() {
    const session = Utils.getSession();
    const allStudents = await DB.getAll('students');
    const allGrades = await DB.getAll('grades');
    const classes = await DB.getAll('classes');
    const subjects = await DB.getAll('subjects');
    const parents = await DB.getAll('parents');

    let viewStudents = allStudents;
    if (session.role === 'teacher') {
      const teacherClasses = classes.filter(c => c.teacherId === session.userId);
      const classIds = teacherClasses.map(c => c.id);
      viewStudents = allStudents.filter(s => classIds.includes(s.classId));
    }
    if (session.role === 'parent') {
      const parent = parents.find(p => p.userId === session.userId);
      viewStudents = parent ? allStudents.filter(s => parent.students.includes(s.id)) : [];
    }
    if (session.role === 'student') {
      const student = allStudents.find(s => s.userId === session.userId);
      viewStudents = student ? [student] : [];
    }

    let html = '<div class="card"><div class="card-header"><h3>كشف الدرجات</h3>';
    html += '<div class="filter-bar" style="margin:0;">';
    html += '<select id="gradeReportTerm" onchange="Grades.renderReports()"><option value="1">الفصل الأول</option><option value="2">الفصل الثاني</option></select>';
    html += '</div></div><div class="card-body">';

    if (viewStudents.length === 0) {
      html += '<p style="text-align:center;color:var(--text-light);padding:24px;">لا توجد بيانات</p>';
    } else {
      html += '<div class="table-container"><table><thead><tr><th>الطالب</th><th>الفصل</th>';
      const allSubjs = subjects;
      allSubjs.forEach(s => { html += '<th>' + s.name + '</th>'; });
      html += '<th>المعدل</th><th>التقدير</th>';
      if (session.role === 'admin' || session.role === 'teacher') {
        html += '<th>شهادة</th>';
      }
      html += '</tr></thead><tbody>';

      viewStudents.forEach(s => {
        const cls = classes.find(c => c.id === s.classId);
        html += '<tr><td>' + s.firstName + ' ' + s.lastName + '</td><td>' + (cls ? cls.name : '-') + '</td>';

        let totalEarned = 0, totalMax = 0;
        allSubjs.forEach(subj => {
          const sGrades = allGrades.filter(g => g.studentId === s.id && g.subjectId === subj.id && g.term === 1);
          const earned = sGrades.reduce((sum, g) => sum + g.score, 0);
          const max = sGrades.reduce((sum, g) => sum + g.maxScore, 0);
          totalEarned += earned;
          totalMax += max;
          const pct = max > 0 ? Math.round((earned / max) * 100) : '-';
          html += '<td>' + (pct !== '-' ? pct + '%' : '-') + '</td>';
        });

        const overall = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;
        const colorClass = overall >= 80 ? 'success' : overall >= 60 ? 'warning' : 'danger';
        html += '<td><strong>' + Utils.formatPercent(overall) + '</strong></td>';
        html += '<td><span class="badge badge-' + colorClass + '">' + Utils.getGradeLetter(overall) + '</span></td>';

        if (session.role === 'admin' || session.role === 'teacher') {
          html += '<td><button class="btn btn-outline btn-sm" onclick="Grades.generateCertificate(\'' + s.id + '\')">إصدار شهادة</button></td>';
        }

        html += '</tr>';
      });
      html += '</tbody></table></div>';
    }

    html += '</div></div>';
    document.getElementById('contentArea').innerHTML = html;
    App.setPageTitle('كشف الدرجات');
  },

  // ========== CERTIFICATE GENERATION (PDF) ==========
  async generateCertificate(studentId) {
    const student = await DB.get('students', studentId);
    if (!student) return;

    const classes = await DB.getAll('classes');
    const subjects = await DB.getAll('subjects');
    const allGrades = await DB.getAll('grades');
    const cls = classes.find(c => c.id === student.classId);
    const settings = await DB.getAll('settings');
    const schoolName = settings.find(s => s.key === 'schoolName')?.value || 'مدرسة المنار';
    const academicYear = settings.find(s => s.key === 'academicYear')?.value || '2025-2026';

    // Calculate grades
    const gradeData = [];
    let totalEarned = 0, totalMax = 0;
    subjects.forEach(subj => {
      const sGrades = allGrades.filter(g => g.studentId === student.id && g.subjectId === subj.id && g.term === 1);
      const earned = sGrades.reduce((sum, g) => sum + g.score, 0);
      const max = sGrades.reduce((sum, g) => sum + g.maxScore, 0);
      totalEarned += earned;
      totalMax += max;
      gradeData.push({ name: subj.name, earned, max, pct: max > 0 ? Math.round((earned / max) * 100) : 0 });
    });

    const overallPct = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;
    const gpa = Utils.calcGPA(overallPct);
    const gradeLetter = Utils.getGradeLetter(overallPct);

    // Calculate rank
    const allStudents = await DB.getAll('students');
    const classStudents = allStudents.filter(s => s.classId === student.classId);
    const rankings = [];
    for (const s of classStudents) {
      let sEarned = 0, sMax = 0;
      subjects.forEach(subj => {
        const sGrades = allGrades.filter(g => g.studentId === s.id && g.subjectId === subj.id && g.term === 1);
        sEarned += sGrades.reduce((sum, g) => sum + g.score, 0);
        sMax += sGrades.reduce((sum, g) => sum + g.maxScore, 0);
      });
      rankings.push({ id: s.id, pct: sMax > 0 ? (sEarned / sMax) * 100 : 0 });
    }
    rankings.sort((a, b) => b.pct - a.pct);
    const rank = rankings.findIndex(r => r.id === student.id) + 1;

    // Generate PDF
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    // Page border
    doc.setDrawColor(37, 99, 235);
    doc.setLineWidth(1.5);
    doc.rect(10, 10, 190, 277);
    doc.setLineWidth(0.5);
    doc.rect(13, 13, 184, 271);

    // School name
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(37, 99, 235);
    doc.text(schoolName, 105, 30, { align: 'center' });

    // Title
    doc.setFontSize(16);
    doc.setTextColor(30, 41, 59);
    doc.text('شهادة درجات - الفصل الدراسي الأول', 105, 42, { align: 'center' });

    // Academic year
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text('العام الدراسي: ' + academicYear, 105, 50, { align: 'center' });

    // Student info
    doc.setFontSize(12);
    doc.setTextColor(30, 41, 59);
    doc.text('اسم الطالب: ' + student.firstName + ' ' + student.lastName, 25, 65);
    doc.text('الصف: ' + (cls ? cls.name : '-'), 25, 73);
    doc.text('تاريخ الميلاد: ' + student.birthDate, 120, 65);

    // Grades table
    const tableHeaders = [['المادة', 'الدرجة', 'الدرجة القصوى', 'النسبة']];
    const tableData = gradeData.map(g => [g.name, String(g.earned), String(g.max), g.pct + '%']);

    doc.autoTable({
      head: tableHeaders,
      body: tableData,
      startY: 80,
      theme: 'grid',
      styles: { font: 'helvetica', fontSize: 10, halign: 'right', cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [241, 245, 249] }
    });

    const finalY = doc.lastAutoTable.finalY + 8;

    // Summary
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('النتيجة النهائية', 25, finalY);
    doc.setFont('helvetica', 'normal');
    doc.text('المجموع الكلي: ' + totalEarned + ' / ' + totalMax, 25, finalY + 8);
    doc.text('النسبة المئوية: ' + overallPct + '%', 25, finalY + 16);
    doc.text('المعدل التراكمي (GPA): ' + gpa.toFixed(2), 105, finalY + 8);
    doc.text('التقدير: ' + gradeLetter, 105, finalY + 16);
    doc.text('الترتيب في الفصل: ' + rank + ' / ' + classStudents.length, 105, finalY + 24);

    // Stamps/Signatures
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('توقيع مدير المدرسة', 50, finalY + 40, { align: 'center' });
    doc.text('توقيع ولي الأمر', 155, finalY + 40, { align: 'center' });
    doc.setDrawColor(150, 150, 150);
    doc.line(25, finalY + 35, 75, finalY + 35);
    doc.line(130, finalY + 35, 180, finalY + 35);

    // Footer
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('تم إصدار هذه الشهادة بواسطة نظام مدرسة المنار - ' + new Date().toLocaleDateString('ar-SA'), 105, 280, { align: 'center' });

    // Save
    const fileName = 'شهادة_' + student.firstName + '_' + student.lastName + '_' + Utils.todayISO() + '.pdf';
    doc.save(fileName);

    // Save certificate record
    const cert = {
      id: Utils.generateId(),
      studentId: student.id,
      term: 1,
      academicYear,
      gpa,
      rank,
      overallPct,
      issuedDate: Utils.todayISO(),
      data: JSON.stringify(gradeData)
    };
    await DB.add('certificates', cert);

    Utils.showToast('تم إصدار الشهادة بنجاح', 'success');
  }
};
